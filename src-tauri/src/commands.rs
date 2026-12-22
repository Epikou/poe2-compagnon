// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Etat partage de l'application et commandes appelees par l'interface.

use crate::geometry::{anchored_position, clamp_to_monitors, placed, monitor_of, popup_position, HAnchor, Rect, VAnchor};
use crate::characters::{self, BuildKind, CharPrefs, Prefs, Store};
use crate::settings::{self, Settings};
use crate::{disposition, logpath, marge, timefmt};
use compagnon_core::presence::Presence;
use compagnon_core::build_import::{self, GemTable};
use compagnon_core::passives::Tree;
use compagnon_core::data::{Build, GameData};
use compagnon_core::journal::SessionJournal;
use compagnon_core::progress::Progress;
use compagnon_core::state::{Alert, GameState, Snapshot};
use compagnon_core::tail::{LogTail, TailItem};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, State, WebviewWindow};

/// Octets du journal existant relus au demarrage pour retrouver personnage et zone.
const HISTORY_BYTES: u64 = 2_000_000;

pub struct Paths {
    pub data: PathBuf,
    pub settings: PathBuf,
    pub progress: PathBuf,
    pub build: PathBuf,
    pub journal: PathBuf,
}

impl Paths {
    /// Dossier des donnees de l'utilisateur (celui des reglages).
    pub fn dir(&self) -> PathBuf {
        self.settings.parent().map(PathBuf::from).unwrap_or_default()
    }
}

pub struct App {
    pub paths: Paths,
    pub settings: Settings,
    pub game: GameState,
    pub tail: Option<LogTail>,
    pub journal: SessionJournal,
    saved_progress: Progress,
    /// Choix par personnage (build, reglages propres).
    pub chars: Prefs,
    /// Personnage dont les reglages propres sont actifs ; aucun : les reglages communs.
    pub profile: Option<String>,
    /// D'ou vient le build affiche.
    pub build_kind: BuildKind,
    /// En jeu, ou pas encore : c'est a l'arrivee qu'on demande quel personnage est joue.
    pub presence: Presence,
    /// Le journal suivi a disparu depuis.
    lost: bool,
    /// Le journal vient d'etre trouve alors que le joueur est deja en jeu : cela vaut une arrivee.
    arriving: bool,
    /// Le personnage a change pendant l'edition : son build et ses reglages attendent la fin.
    late: bool,
}

pub type Shared = Mutex<App>;

/// Ce qu'un tour de lecture du journal a produit.
#[derive(Default)]
pub struct Tick {
    pub alerts: Vec<Alert>,
    pub changed: bool,
    /// Le joueur vient d'arriver en jeu : lui demander quel personnage il joue.
    pub arrived: bool,
    /// Il n'est pas en jeu (ecran titre ou ecran des personnages) : la question n'a pas lieu d'etre.
    pub out: bool,
    /// Les reglages actifs ou leur profil ont change (personnage aux reglages propres).
    pub settings_changed: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BuildSummary {
    pub name: String,
    pub source: String,
    pub steps: u32,
    /// De quoi dire au joueur ce qui manque dans ce qu'il a colle.
    pub passives: u32,
    pub ascendancy: u32,
    pub skills: u32,
    pub quests: u32,
    /// Nom du build dans le planificateur du jeu, a y choisir ; vide s'il n'a pas pu y etre mis.
    pub planner: String,
}

/// Un personnage connu, pour la liste des reglages et la fenetre de choix.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CharacterRow {
    pub name: String,
    pub class: String,
    pub level: Option<u32>,
    pub current: bool,
    /// Build qu'il aurait : nom, source, et d'ou il vient.
    pub build: Option<BuildSummary>,
    pub build_kind: BuildKind,
    /// Choix enregistre : "auto", "default" ou "none".
    pub build_choice: String,
    /// Un build par defaut existe pour sa classe.
    pub has_class_build: bool,
    pub own_settings: bool,
    /// Nom court de la classe, pour son icone.
    pub icon: Option<String>,
}

fn journal_for(paths: &Paths, settings: &Settings) -> SessionJournal {
    SessionJournal::new(settings.journal_path.as_ref().map(PathBuf::from).unwrap_or_else(|| paths.journal.clone()))
}

impl App {
    pub fn new(paths: Paths) -> App {
        Self::with(paths, logpath::detect)
    }

    /// `detect` : la recherche du journal sur cette machine.
    fn with(paths: Paths, detect: impl FnOnce() -> Option<PathBuf>) -> App {
        let settings = settings::load(&paths.settings);
        let data = GameData::load(&paths.data).unwrap_or_default();
        let progress = Progress::load(&paths.progress);
        let game = GameState::new(data, None, progress.clone());
        let journal = journal_for(&paths, &settings);
        let chars = characters::load_prefs(&Store { dir: paths.dir() }.prefs());
        let mut app = App { paths, settings, game, tail: None, journal, saved_progress: progress, chars, profile: None, build_kind: BuildKind::None, presence: Presence::Out, lost: false, arriving: false, late: false };
        app.adopt_character();
        match logpath::choose(app.settings.log_path.as_deref(), detect) {
            Some(log) => app.take_log(log),
            None => app.follow(None),
        }
        // Le lancement regarde lui-meme si le joueur est en jeu.
        app.arriving = false;
        app.follow_place();
        app
    }

    /// Un personnage est-il en jeu ? Sans journal on ne peut pas le savoir : on fait comme si, pour pouvoir le dire au joueur.
    pub fn in_game(&self) -> bool {
        self.log_missing() || self.presence == Presence::In
    }

    /// Aucun journal n'est suivi, ou celui qui l'etait a disparu.
    pub fn log_missing(&self) -> bool {
        self.tail.is_none() || self.lost
    }

    /// Le journal suivi en ce moment.
    pub fn log(&self) -> Option<&std::path::Path> {
        self.tail.as_ref().map(LogTail::path)
    }

    /// Ce journal est le bon : on le suit, avec le personnage qu'il raconte.
    /// Un chemin enregistre qui n'est plus le bon est corrige ; sans chemin enregistre, la detection continue de faire foi.
    pub fn take_log(&mut self, path: PathBuf) {
        let missing = self.log_missing();
        let text = path.to_string_lossy().into_owned();
        let moved = self.settings.log_path.as_ref().is_some_and(|old| *old != text);
        if moved {
            self.settings.log_path = Some(text);
        }
        let before = self.game.current_character();
        self.follow(Some(path));
        self.arriving = missing && self.presence == Presence::In;
        if self.game.current_character() != before {
            self.adopt_character();
        }
        if moved {
            let _ = self.save_settings();
        }
    }

    pub fn store(&self) -> Store {
        Store { dir: self.paths.dir() }
    }

    fn prefs_of(&self, name: &str) -> CharPrefs {
        self.chars.get(name).cloned().unwrap_or_default()
    }

    /// Les choix d'un personnage qu'on retient pour la premiere fois : sans build si aucun n'a encore ete charge.
    fn new_prefs(&self) -> CharPrefs {
        let build = if self.settings.build_source == "none" { "none" } else { "auto" };
        CharPrefs { build: build.into(), ..CharPrefs::default() }
    }

    /// Enregistre les reglages actifs : dans le profil du personnage s'il a les siens, sinon dans les communs.
    /// Les reglages de l'application elle-meme (langue, journal...) vont toujours aussi dans les communs.
    pub fn save_settings(&self) -> std::io::Result<()> {
        match &self.profile {
            None => settings::save(&self.paths.settings, &self.settings),
            Some(name) => {
                settings::save(&self.store().settings_of(name), &self.settings)?;
                let mut common = settings::load(&self.paths.settings);
                characters::keep_app_wide(&mut common, &self.settings);
                settings::save(&self.paths.settings, &common)
            }
        }
    }

    /// Recharge le build du personnage suivi, d'apres son choix.
    pub fn reload_build(&mut self) {
        let (name, class) = self.game.current_character();
        let mut prefs = self.prefs_of(&name);
        // Ancien reglage commun « aucun build » : il vaut tant que le personnage n'a rien choisi.
        if self.settings.build_source == "none" && !self.chars.contains_key(&name) {
            prefs.build = "none".into();
        }
        let (build, kind) = characters::resolve_build(&self.store(), &self.paths.data, &self.paths.build, &name, &class, &prefs);
        self.build_kind = kind;
        self.game.set_build(build);
    }

    /// Le personnage suivi a change (ou vient d'etre connu) : son build et ses reglages prennent la place.
    /// Rend vrai si les reglages ou le profil ont change.
    pub fn adopt_character(&mut self) -> bool {
        self.reload_build();
        let (name, _) = self.game.current_character();
        let wanted = (!name.is_empty() && self.prefs_of(&name).own_settings).then(|| name.clone());
        if wanted == self.profile {
            return false;
        }
        let _ = self.save_settings();
        let (next, profile) = characters::settings_for(&self.store(), &self.paths.settings, &name, &self.prefs_of(&name), &self.settings);
        let changed = next != self.settings;
        // Un autre profil compte meme avec des reglages identiques : les pages oublient ce qu'elles gardaient du precedent.
        let changed = changed || profile != self.profile;
        self.settings = next;
        self.profile = profile;
        changed
    }

    /// Relit les reglages du personnage suivi (les siens ou les communs), sans rien enregistrer de ceux du moment.
    fn reload_settings(&mut self) {
        let (who, _) = self.game.current_character();
        (self.settings, self.profile) = characters::settings_for(&self.store(), &self.paths.settings, &who, &self.prefs_of(&who), &self.settings);
    }

    /// Retire ce personnage, avec son build et ses reglages propres.
    fn forget(&mut self, name: &str) {
        let active = self.profile.as_deref() == Some(name);
        let _ = std::fs::remove_file(self.store().build_of(name));
        let _ = std::fs::remove_file(self.store().settings_of(name));
        self.chars.remove(name);
        let _ = characters::save_prefs(&self.store().prefs(), &self.chars);
        self.game.forget_character(name);
        if active {
            // Avant tout enregistrement : ses reglages ne doivent pas devenir les communs.
            self.reload_settings();
        }
        self.adopt_character();
        self.saved_progress = self.game.progress().clone();
        let _ = self.saved_progress.save(&self.paths.progress);
    }

    /// En ville, en map, ou un menu du jeu ouvert ? `None` : la zone n'est pas connue.
    pub fn place(&self) -> Option<&'static str> {
        let snap = self.snapshot();
        if snap.tree_open {
            return Some("menu");
        }
        snap.zone.is_some().then_some(disposition::place_name(snap.town))
    }

    /// La configuration suit l'endroit seulement : la commande reste celle qui est affichee (manette pas encore reconnue).
    pub fn follow_place(&mut self) -> bool {
        matches!(self.settings.input.as_str(), "pad" | "mouse") && self.follow_input(self.settings.input == "pad")
    }

    /// Fin de l'edition : le personnage reconnu entre-temps prend sa place, avec son build et ses reglages.
    pub fn catch_up(&mut self) -> bool {
        std::mem::take(&mut self.late) && self.adopt_character()
    }

    /// La configuration suit l'endroit et la manette : branchee, la sienne ; sinon, celle du clavier et de la souris.
    pub fn follow_input(&mut self, pad: bool) -> bool {
        let place = self.place();
        let changed = disposition::follow(&mut self.settings, pad, place);
        if changed {
            let _ = self.save_settings();
        }
        changed
    }

    /// Commence a suivre un journal : relit la fin de l'existant, puis ne lit que ce qui s'ajoute.
    fn follow(&mut self, log: Option<PathBuf>) {
        self.lost = false;
        match log {
            Some(path) => {
                self.game.apply(TailItem::Found, timefmt::now_secs());
                let past = LogTail::history(&path, HISTORY_BYTES);
                self.presence = Presence::Out;
                // Jeu ferme : ce que raconte la fin du journal est de l'histoire ancienne.
                if crate::native::game_running() {
                    let now = timefmt::now_secs();
                    for event in &past {
                        self.presence.feed(event, now);
                    }
                }
                self.game.seed_from_history(past);
                self.tail = Some(LogTail::new(path));
            }
            None => {
                self.tail = None;
                self.game.apply(TailItem::Missing, timefmt::now_secs());
            }
        }
    }

    /// Un tour de boucle : lit le journal, met l'etat a jour. `hold` : le mode edition est ouvert, les reglages ne bougent pas.
    pub fn tick(&mut self, hold: bool) -> Tick {
        let Some(tail) = self.tail.as_mut() else { return Tick::default() };
        let before = self.game.current_character();
        let mut arrived = std::mem::take(&mut self.arriving);
        let items = tail.poll();
        let changed = !items.is_empty();
        let now = timefmt::now_secs();
        let mut alerts = Vec::new();
        for item in items {
            if let TailItem::Event(event) = &item {
                let event = event.clone();
                arrived |= self.presence.feed(&event, now);
                alerts.extend(self.game.apply(item, now));
                let snap = self.game.snapshot(now);
                self.journal.record(&timefmt::iso(now), &event, snap.zone.as_ref().map(|z| z.id.as_str()), snap.character.and_then(|c| c.level));
            } else {
                self.lost = item == TailItem::Missing;
                alerts.extend(self.game.apply(item, now));
            }
        }
        if changed && self.game.progress() != &self.saved_progress {
            self.saved_progress = self.game.progress().clone();
            let _ = self.saved_progress.save(&self.paths.progress);
        }
        // Le jeu vient de nommer un autre personnage (ou sa classe) : son build et ses reglages suivent.
        self.late |= self.game.current_character() != before;
        let settings_changed = !hold && self.catch_up();
        arrived |= self.presence.overdue(now);
        Tick { alerts, changed, arrived, out: !self.lost && self.presence == Presence::Out, settings_changed }
    }

    pub fn snapshot(&self) -> Snapshot {
        self.game.snapshot(timefmt::now_secs())
    }
}

fn lock<'a>(state: &'a State<'_, Shared>) -> std::sync::MutexGuard<'a, App> {
    state.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

#[tauri::command]
pub fn get_snapshot(state: State<'_, Shared>) -> Snapshot {
    lock(&state).snapshot()
}

#[tauri::command]
pub fn get_settings(state: State<'_, Shared>) -> Settings {
    lock(&state).settings.clone()
}

/// Ce qu'une page peut changer dans les reglages en cours. Le reste ne change que par ses propres commandes.
/// `from_bar` : envoye par un panneau, pas par le menu. `places` : les places recues comptent aussi (« Annuler » un prereglage).
fn accept(now: &Settings, mut given: serde_json::Value, from_bar: bool, places: bool) -> Settings {
    let same = |name: &str, current: &str| given.get(name).and_then(serde_json::Value::as_str).is_none_or(|v| v == current);
    // La page parle encore de la configuration d'avant (passage de la ville a une map au meme instant) : celle d'a present ne bouge pas.
    let late = !same("place", &now.place) || !same("input", &now.input);
    if let Some(o) = given.as_object_mut() {
        // Une page ne decide pas des configurations en attente, et ce qu'elle envoie n'est jamais un ancien fichier a convertir.
        o.insert("confs".into(), serde_json::json!({}));
    }
    let mut clean = settings::merge_with_defaults(given);
    clean.log_path = now.log_path.clone();
    (clean.input, clean.place, clean.confs) = (now.input.clone(), now.place.clone(), now.confs.clone());
    clean.build_source = now.build_source.clone();
    (clean.mx, clean.my) = (now.mx, now.my);
    if late {
        disposition::set_conf(&mut clean, disposition::conf_of(now));
        return clean;
    }
    (clean.hx, clean.hy, clean.hrw, clean.hrh) = (now.hx, now.hy, now.hrw, now.hrh);
    (clean.gx, clean.gy, clean.grw, clean.grh) = (now.gx, now.gy, now.grw, now.grh);
    // La position d'un panneau ne change que quand on le deplace.
    if !places {
        (clean.x, clean.y, clean.rw, clean.rh) = (now.x, now.y, now.rw, now.rh);
        for p in clean.panels.iter_mut() {
            if let Some(old) = now.panels.iter().find(|o| o.id == p.id) {
                (p.x, p.y, p.rw, p.rh) = (old.x, old.y, old.rw, old.rh);
            }
        }
    }
    // Seul le menu ajoute ou retire des panneaux : une barre qui enregistre sa forme avec une liste perimee ne defait rien.
    if from_bar {
        clean.panels = now.panels.iter().map(|old| clean.panels.iter().find(|p| p.id == old.id).unwrap_or(old).clone()).collect();
    }
    clean
}

/// Enregistre les reglages (nettoyes) et previent toutes les fenetres. `places` : voir `accept`.
#[tauri::command]
pub fn save_settings(app: AppHandle, win: WebviewWindow, state: State<'_, Shared>, settings: serde_json::Value, places: Option<bool>) -> Settings {
    let places = places.unwrap_or(false);
    let mut a = lock(&state);
    let clean = accept(&a.settings, settings, panel_id(win.label()).is_some(), places);
    let panels_changed = clean.panels.iter().map(|p| p.id).collect::<Vec<_>>() != a.settings.panels.iter().map(|p| p.id).collect::<Vec<_>>();
    // Le point d'attache change : la place a retenir est celle d'a present.
    let moved: Vec<u32> = std::iter::once(0).chain(clean.panels.iter().map(|p| p.id)).filter(|id| anchors(&clean, *id) != anchors(&a.settings, *id)).collect();
    let journal_changed = clean.journal_path != a.settings.journal_path;
    a.settings = clean.clone();
    if journal_changed {
        a.journal = journal_for(&a.paths, &a.settings);
    }
    let _ = a.save_settings();
    let _ = app.emit("settings-changed", &clean);
    drop(a);
    if !places {
        for w in bars(&app) {
            if panel_id(w.label()).is_some_and(|id| moved.contains(&id)) {
                let _ = remember_position(&app, &w);
            }
        }
    }
    crate::manette::refresh(&app);
    if panels_changed || places {
        let handle = app.clone();
        std::thread::spawn(move || {
            if panels_changed {
                sync_panels(&handle);
            }
            // Les fenetres reviennent ou ces reglages le disent.
            if places {
                place_all(&handle);
            }
        });
    }
    clean
}

#[tauri::command]
pub fn detect_log_path() -> Option<String> {
    logpath::detect().map(|p| p.to_string_lossy().into_owned())
}

/// Designe le journal a suivre : le fichier, son dossier ou celui du jeu. Rend `false` s'il n'y est pas (rien ne change alors).
#[tauri::command]
pub fn set_log_path(app: AppHandle, state: State<'_, Shared>, path: String) -> bool {
    let Some(p) = logpath::complete(&path) else { return false };
    let mut a = lock(&state);
    a.settings.log_path = Some(p.to_string_lossy().into_owned());
    let _ = a.save_settings();
    a.take_log(p);
    announce_character(&app, a);
    true
}

/// Importe un build colle : un code Path of Building, ou un lien poe.ninja dont on va chercher le code.
#[tauri::command]
pub async fn import_build(app: AppHandle, text: String) -> Result<BuildSummary, String> {
    let (code, from) = match build_import::poe_ninja(&text) {
        Some(link) => {
            let (code, league) = crate::ninja::fetch(&link).await?;
            (code, Origin { author: link.player(), league, page: link.page })
        }
        None => (text, Origin::default()),
    };
    let state = app.state::<Shared>();
    import_code(&app, &state, &code, from)
}

/// Le build part aussi dans le planificateur de build du jeu, qui surligne les points prevus dans son arbre.
/// Seulement si le jeu a deja son dossier dans Documents ; un fichier par personnage (ou un commun, sans nom).
fn send_to_planner(app: &AppHandle, build: &Build, who: &str) -> Option<String> {
    use tauri::Manager as _;
    let file = compagnon_core::planner::planner_file(build)?;
    let docs = app.path().document_dir().ok()?;
    let game = docs.join("My Games").join("Path of Exile 2");
    if !game.is_dir() {
        return None;
    }
    let dir = game.join("BuildPlanner");
    let name = if who.is_empty() { "Compagnon".to_string() } else { format!("Compagnon-{}", characters::file_key(who)) };
    std::fs::create_dir_all(&dir).ok()?;
    std::fs::write(dir.join(format!("{name}.build")), serde_json::to_vec_pretty(&file).ok()?).ok()?;
    file["name"].as_str().map(str::to_string)
}

/// D'ou vient un build importe : la page poe.ninja, son personnage et sa ligue (vides pour un code colle).
#[derive(Default)]
struct Origin {
    page: String,
    author: String,
    league: String,
}

fn import_code(app: &AppHandle, state: &State<'_, Shared>, text: &str, from: Origin) -> Result<BuildSummary, String> {
    let mut a = lock(state);
    let gems = GemTable::load(&a.paths.data.join("gems.json"));
    let tree = Tree::load(&a.paths.data.join("tree.json"));
    let mut build = build_import::import(text, &gems, &tree).map_err(|e| e.code().to_string())?;
    (build.url, build.author, build.league) = (from.page, from.author, from.league);
    if let Some(dir) = a.paths.build.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    let json = serde_json::to_vec_pretty(&build).map_err(|_| "unreadable".to_string())?;
    // Le build appartient au personnage en cours ; tant qu'il n'a pas de nom, il est commun.
    let (who, _) = a.game.current_character();
    let target = if who.is_empty() { a.paths.build.clone() } else { a.store().build_of(&who) };
    if let Some(dir) = target.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    std::fs::write(&target, json).map_err(|_| "unwritable".to_string())?;
    a.settings.build_source = "imported".into();
    if !who.is_empty() {
        a.chars.entry(who.clone()).or_default().build = "auto".into();
        let _ = characters::save_prefs(&a.store().prefs(), &a.chars);
    }
    let planner = send_to_planner(app, &build, &who).unwrap_or_default();
    let _ = a.save_settings();
    let summary = BuildSummary { planner, ..summary(&build) };
    a.reload_build();
    let _ = app.emit("settings-changed", &a.settings);
    let _ = app.emit("snapshot", a.snapshot());
    Ok(summary)
}

#[tauri::command]
pub fn clear_build(app: AppHandle, state: State<'_, Shared>) {
    let mut a = lock(&state);
    let (who, _) = a.game.current_character();
    if who.is_empty() {
        a.settings.build_source = "none".into();
        let _ = std::fs::remove_file(&a.paths.build);
    } else {
        let _ = std::fs::remove_file(a.store().build_of(&who));
        a.chars.entry(who).or_default().build = "none".into();
        let _ = characters::save_prefs(&a.store().prefs(), &a.chars);
    }
    let _ = a.save_settings();
    a.reload_build();
    let _ = app.emit("settings-changed", &a.settings);
    let _ = app.emit("snapshot", a.snapshot());
}

#[tauri::command]
pub fn app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

pub(crate) fn overlay(app: &AppHandle) -> Result<WebviewWindow, String> {
    app.get_webview_window("overlay").ok_or_else(|| "fenetre absente".to_string())
}

/// Numero du panneau d'une fenetre : 0 pour la principale, sinon celui de son nom "panel-N".
pub fn panel_id(label: &str) -> Option<u32> {
    if label == "overlay" {
        return Some(0);
    }
    label.strip_prefix("panel-")?.parse().ok().filter(|n| *n > 0)
}

/// Les fenetres du compagnon qui affichent des sections : la principale et les panneaux de la configuration affichee.
/// Celles qui n'existent que dans l'autre configuration (ville ou map) sont pretes, mais cachees.
/// Jamais en tenant le verrou des reglages.
pub fn bars(app: &AppHandle) -> Vec<WebviewWindow> {
    let (shown, icon) = {
        let state = app.state::<Shared>();
        let a = lock(&state);
        (shown_panels(&a.settings), crate::icone::wanted(&a.settings, crate::clavier::pad_input()))
    };
    let mut all: Vec<WebviewWindow> = app.webview_windows().into_iter().filter(|(label, _)| panel_id(label).is_some_and(|id| shown.contains(&id))).map(|(_, w)| w).collect();
    // Le lecteur media va et vient avec les panneaux ; l'icone du compagnon aussi, au clavier et a la souris.
    all.extend(app.get_webview_window(crate::media::LABEL));
    if icon {
        all.extend(app.get_webview_window(crate::icone::LABEL));
    }
    all
}

/// Les panneaux de la configuration affichee (0 : le principal).
fn shown_panels(s: &Settings) -> BTreeSet<u32> {
    std::iter::once(0).chain(s.panels.iter().map(|p| p.id)).collect()
}

/// Les panneaux dont la fenetre doit exister : ceux de chaque endroit, pour la commande affichee.
fn kept_panels(s: &Settings) -> BTreeSet<u32> {
    let mut ids = shown_panels(s);
    for place in disposition::PLACES {
        if let Some(c) = s.confs.get(&disposition::key(&s.input, place)) {
            ids.extend(c.panels.iter().map(|p| p.id));
        }
    }
    ids
}

/// Ancrages (horizontal, vertical) du panneau donne.
fn anchors(settings: &Settings, id: u32) -> (HAnchor, VAnchor) {
    match settings.panels.iter().find(|p| p.id == id) {
        Some(p) if id > 0 => (HAnchor::parse(&p.anchor), VAnchor::parse(&p.vanchor)),
        _ => (HAnchor::parse(&settings.anchor), VAnchor::parse(&settings.vanchor)),
    }
}

/// La fenetre de l'aide manette.
const HELP: &str = "aide";

/// Ou le joueur a laisse cette fenetre (avec la taille qu'elle avait, si on la connait), et son point d'attache.
/// `playing` : le joueur est en jeu, l'aide manette a alors sa propre place, en haut a droite.
fn saved_place(s: &Settings, label: &str, playing: bool) -> (Option<(i32, i32)>, Option<(u32, u32)>, HAnchor, VAnchor) {
    if label == HELP && playing {
        return (s.gx.zip(s.gy), s.grw.zip(s.grh), HAnchor::Right, VAnchor::Top);
    }
    if label == HELP {
        return (s.hx.zip(s.hy), s.hrw.zip(s.hrh), HAnchor::Center, VAnchor::Top);
    }
    if label == crate::media::LABEL {
        // Deplie vers le haut : c'est le bas qui reste fixe quand il se replie ou se deplie.
        let v = if s.media.up { VAnchor::Bottom } else { VAnchor::Top };
        return (s.media.x.zip(s.media.y), s.media.rw.zip(s.media.rh), HAnchor::Left, v);
    }
    if label == crate::icone::LABEL {
        return (s.icone.x.zip(s.icone.y), s.icone.rw.zip(s.icone.rh), HAnchor::Right, VAnchor::Top);
    }
    let id = panel_id(label).unwrap_or(0);
    let (h, v) = anchors(s, id);
    match s.panels.iter().find(|p| p.id == id && id > 0) {
        Some(p) => (p.x.zip(p.y), p.rw.zip(p.rh), h, v),
        // Fenetre prete pour l'autre configuration : elle n'a pas de place dans celle-ci.
        None if id > 0 => (None, None, h, v),
        None => (s.x.zip(s.y), s.rw.zip(s.rh), h, v),
    }
}

/// Position de cette fenetre pour une taille donnee, d'apres la place retenue. `None` : aucune place retenue.
fn place_for(app: &AppHandle, win: &WebviewWindow, w: u32, h: u32) -> Option<(i32, i32)> {
    let playing = crate::manette::playing();
    let (at, size, ha, va) = {
        let state = app.state::<Shared>();
        let a = lock(&state);
        saved_place(&a.settings, win.label(), playing)
    };
    let (monitors, primary) = monitors_of(win);
    let (x, y) = match (at, size) {
        (Some((x, y)), Some((rw, rh))) => placed(Rect { x, y, w: rw, h: rh }, w, h, ha, va, &monitors),
        (Some(at), None) => at,
        // L'aide manette : en haut de l'ecran du jeu, a droite pendant qu'on joue, au milieu sinon.
        (None, _) if win.label() == HELP => {
            let m = screen_of_bar(app);
            (m.x + (m.w as i32 - w as i32) / if playing { 1 } else { 2 }, m.y)
        }
        // L'icone du compagnon : en haut a droite, la ou est l'aide manette (qui n'est pas la au clavier).
        (None, _) if win.label() == crate::icone::LABEL => {
            let m = screen_of_bar(app);
            (m.x + m.w as i32 - w as i32 - 8, m.y + 8)
        }
        // Le lecteur, au premier lancement : en haut a droite, sous l'aide manette.
        (None, _) if win.label() == crate::media::LABEL => {
            let m = screen_of_bar(app);
            (m.x + m.w as i32 - w as i32 - 24, m.y + 120)
        }
        _ => return None,
    };
    Some(clamp_to_monitors(Rect { x, y, w, h }, &monitors, primary))
}

/// L'ecran ou se trouve le panneau principal.
pub fn screen_of_bar(app: &AppHandle) -> Rect {
    let found = overlay(app).ok().and_then(|o| monitor_of(rect_of(&o).ok()?, &monitors_of(&o).0));
    found.unwrap_or(Rect { x: 0, y: 0, w: 1920, h: 1080 })
}

/// L'ecran du panneau principal, et le zoom que Windows y applique.
pub fn bar_screen(app: &AppHandle) -> (Rect, f64) {
    let screen = screen_of_bar(app);
    let monitors = app.available_monitors().unwrap_or_default();
    let scale = monitors.iter().find(|m| (m.position().x, m.position().y) == (screen.x, screen.y)).map_or(1.0, |m| m.scale_factor());
    (screen, scale)
}

/// L'aide manette change de place avec ce que la manette commande.
pub fn place_help(app: &AppHandle) {
    let Some(w) = app.get_webview_window(HELP) else { return };
    let Ok(r) = rect_of(&w) else { return };
    if let Some((x, y)) = place_for(app, &w, r.w, r.h).filter(|at| *at != (r.x, r.y)) {
        put(&w, x, y);
    }
}

/// Met cette fenetre a sa place retenue.
pub fn place_one(app: &AppHandle, w: &WebviewWindow) {
    let Ok(r) = rect_of(w) else { return };
    match place_for(app, w, r.w, r.h) {
        Some((x, y)) if (x, y) != (r.x, r.y) => put(w, x, y),
        Some(_) => {}
        None => keep_on_screen(w),
    }
}

/// Remet chaque fenetre a sa place retenue (lancement, changement de personnage).
pub fn place_all(app: &AppHandle) {
    for w in bars(app).into_iter().chain(app.get_webview_window(HELP)) {
        let Ok(r) = rect_of(&w) else { continue };
        match place_for(app, &w, r.w, r.h) {
            Some((x, y)) if (x, y) != (r.x, r.y) => {
                put(&w, x, y);
            }
            Some(_) => {}
            None => keep_on_screen(&w),
        }
    }
}

/// Retient la position d'une fenetre dans les reglages de son panneau.
fn remember_position(app: &AppHandle, win: &WebviewWindow) -> Result<(), String> {
    keep_on_screen(win);
    let r = rect_of(win)?;
    let id = panel_id(win.label()).unwrap_or(0);
    let state = app.state::<Shared>();
    let mut a = lock(&state);
    if win.label() == HELP && crate::manette::playing() {
        (a.settings.gx, a.settings.gy, a.settings.grw, a.settings.grh) = (Some(r.x), Some(r.y), Some(r.w), Some(r.h));
    } else if win.label() == HELP {
        (a.settings.hx, a.settings.hy, a.settings.hrw, a.settings.hrh) = (Some(r.x), Some(r.y), Some(r.w), Some(r.h));
    } else if win.label() == crate::media::LABEL {
        // La place du contexte en cours (manette ou clavier, ville ou map) : les trois autres ne bougent pas.
        let k = crate::settings::media_key(&a.settings.input, &a.settings.place);
        let m = &mut a.settings.media;
        (m.x, m.y, m.rw, m.rh) = (Some(r.x), Some(r.y), Some(r.w), Some(r.h));
        m.places.insert(k, crate::settings::MediaPlace { x: r.x, y: r.y, rw: r.w, rh: r.h, pw: m.pw });
    } else if win.label() == crate::icone::LABEL {
        let m = &mut a.settings.icone;
        (m.x, m.y, m.rw, m.rh) = (Some(r.x), Some(r.y), Some(r.w), Some(r.h));
    } else if id == 0 {
        (a.settings.x, a.settings.y, a.settings.rw, a.settings.rh) = (Some(r.x), Some(r.y), Some(r.w), Some(r.h));
    } else if let Some(p) = a.settings.panels.iter_mut().find(|p| p.id == id) {
        p.x = Some(r.x);
        p.y = Some(r.y);
        (p.rw, p.rh) = (Some(r.w), Some(r.h));
    }
    a.save_settings().map_err(|e| e.to_string())
}

/// Met les fenetres des panneaux en accord avec la configuration affichee : celles de l'autre endroit (ville ou map) se cachent,
/// pretes a revenir sans clignoter ; celles qu'aucune des deux ne connait sont fermees.
/// A appeler hors d'une commande synchrone (creer une fenetre depuis une commande bloque sous Windows).
pub fn sync_panels(app: &AppHandle) {
    // Un seul passage a la fois : deux passages simultanes creaient des fenetres en double.
    static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());
    let _guard = ONE_AT_A_TIME.lock().unwrap_or_else(|p| p.into_inner());
    let (shown, kept, ontop, media) = {
        let state = app.state::<Shared>();
        let a = lock(&state);
        (shown_panels(&a.settings), kept_panels(&a.settings), a.settings.ontop, a.settings.media.on)
    };
    let player = crate::media::sync(app, media, ontop);
    for (label, win) in app.webview_windows() {
        let Some(id) = panel_id(&label) else { continue };
        if !kept.contains(&id) {
            let _ = win.destroy();
        } else if !shown.contains(&id) {
            let _ = win.hide();
        }
    }
    for id in kept.iter().filter(|id| **id > 0) {
        let label = format!("panel-{id}");
        if app.get_webview_window(&label).is_some() {
            continue;
        }
        let built = tauri::WebviewWindowBuilder::new(app, &label, tauri::WebviewUrl::App("overlay.html".into()))
            .title(crate::native::app_name())
            .initialization_script(format!("window.__PANEL__ = {id};"))
            .inner_size(420.0, 60.0)
            .decorations(false)
            .transparent(true)
            .always_on_top(ontop)
            .skip_taskbar(true)
            .resizable(false)
            .shadow(false)
            .focused(false)
            .focusable(false)
            .visible(false)
            .drag_and_drop(false)
            .additional_browser_args(BROWSER_ARGS)
            .build();
        if let Ok(win) = built {
            hide_from_switcher(&win);
        }
    }
    // Les panneaux vont avec le principal : montres s'il l'est, apres avoir pris leur place.
    let visible = || overlay(app).is_ok_and(|o| o.is_visible().unwrap_or(false));
    for (n, id) in shown.iter().filter(|id| **id > 0).enumerate() {
        let Some(win) = app.get_webview_window(&format!("panel-{id}")) else { continue };
        if win.is_visible().unwrap_or(false) {
            continue;
        }
        let now = rect_of(&win).map_or((420, 60), |r| (r.w, r.h));
        let saved = place_for(app, &win, now.0, now.1);
        // Nouveau panneau : sous la fenetre principale, en decale.
        let (x, y) = saved.unwrap_or_else(|| {
            let step = 30 * (n as i32 + 1);
            overlay(app).ok().and_then(|o| rect_of(&o).ok()).map_or((120, 160), |r| (r.x + step, r.y + r.h as i32 + step))
        });
        put(&win, x, y);
        // Sa place est retenue tout de suite : il ne bougera plus tout seul au prochain lancement.
        if saved.is_none() {
            let _ = remember_position(app, &win);
        }
        if visible() {
            let _ = win.show();
            // Le compagnon s'est efface au meme instant : ce panneau aussi.
            if !visible() {
                let _ = win.hide();
            }
        }
    }
    if let Some(win) = player.filter(|w| !w.is_visible().unwrap_or(false)) {
        let now = rect_of(&win).map_or((380, 260), |r| (r.w, r.h));
        if let Some((x, y)) = place_for(app, &win, now.0, now.1) {
            put(&win, x, y);
        }
        if visible() && !crate::edition::editing() {
            let _ = win.show();
        }
    }
}

/// Les fenetres du compagnon n'apparaissent pas dans Alt+Tab.
pub fn hide_from_switcher(win: &WebviewWindow) {
    #[cfg(windows)]
    if let Ok(h) = win.hwnd() {
        crate::native::hide_from_switcher(h.0 as *mut std::ffi::c_void);
    }
    #[cfg(not(windows))]
    let _ = win;
}

/// Memes options de navigateur que les fenetres declarees dans tauri.conf.json (elles doivent etre identiques partout).
pub const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,CalculateNativeWinOcclusion --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --autoplay-policy=no-user-gesture-required";

/// Ce que la fenetre occupe a l'ecran, sans la marge ou depassent les ornements : c'est cette place-la qu'on retient et qu'on borne a l'ecran.
fn rect_of(win: &WebviewWindow) -> Result<Rect, String> {
    let pos = win.outer_position().map_err(|e| e.to_string())?;
    let size = win.outer_size().map_err(|e| e.to_string())?;
    Ok(marge::inside(Rect { x: pos.x, y: pos.y, w: size.width, h: size.height }, marge::of(win.label())))
}

/// Pose la fenetre : `x`, `y` est la place de son interieur.
fn put(win: &WebviewWindow, x: i32, y: i32) {
    let m = marge::of(win.label());
    let _ = win.set_position(PhysicalPosition::new(x - m[0], y - m[1]));
}

fn keep_margin(win: &WebviewWindow, m: marge::Marge) {
    #[cfg(windows)]
    if let Ok(h) = win.hwnd() {
        marge::set(win.label(), h.0 as usize, m);
    }
    #[cfg(not(windows))]
    marge::set(win.label(), 0, m);
}

fn monitors_of(win: &WebviewWindow) -> (Vec<Rect>, usize) {
    let all = win.available_monitors().unwrap_or_default();
    let rects: Vec<Rect> = all.iter().map(|m| Rect { x: m.position().x, y: m.position().y, w: m.size().width, h: m.size().height }).collect();
    let primary = win.primary_monitor().ok().flatten().and_then(|p| all.iter().position(|m| m.position() == p.position())).unwrap_or(0);
    (rects, primary)
}

/// Ramene la fenetre a l'ecran si besoin (ecran debranche, position abimee).
pub fn keep_on_screen(win: &WebviewWindow) {
    if let Ok(r) = rect_of(win) {
        let (monitors, primary) = monitors_of(win);
        let (x, y) = clamp_to_monitors(r, &monitors, primary);
        if (x, y) != (r.x, r.y) {
            put(win, x, y);
        }
    }
}

/// Ajuste la fenetre a la taille du contenu ; le bord choisi dans les reglages ne bouge pas.
/// `over` : ce qui depasse (gauche, haut, droite, bas), compris dans la taille mais pas dans la place du panneau.
#[tauri::command]
pub fn fit_window(app: AppHandle, win: WebviewWindow, state: State<'_, Shared>, width: u32, height: u32, over: Option<[u32; 4]>) -> Result<(), String> {
    let (at, size, h_anchor, v_anchor) = saved_place(&lock(&state).settings, win.label(), crate::manette::playing());
    let (width, height) = (width.clamp(24, 8000), height.clamp(16, 8000));
    let scale = win.scale_factor().map_err(|e| e.to_string())?;
    let old = rect_of(&win)?;
    let before = marge::of(win.label());
    let margin = marge::scaled(over.unwrap_or_default(), scale);
    let full = Rect { x: 0, y: 0, w: (width as f64 * scale).round() as u32, h: (height as f64 * scale).round() as u32 };
    let Rect { w: new_w, h: new_h, .. } = marge::inside(full, margin);
    let resized = (new_w, new_h) != (old.w, old.h) || margin != before;
    // Pendant un glisser, la place retenue n'est plus la bonne : on part de la ou est la fenetre.
    let free = MOVING.load(std::sync::atomic::Ordering::Relaxed);
    let target = if free { None } else { place_for(&app, &win, new_w, new_h) };
    let (x, y) = target.unwrap_or_else(|| {
        let (x, y) = anchored_position(old, new_w, new_h, h_anchor, v_anchor);
        let (monitors, primary) = monitors_of(&win);
        clamp_to_monitors(Rect { x, y, w: new_w, h: new_h }, &monitors, primary)
    });
    if resized {
        win.set_size(LogicalSize::new(width as f64, height as f64)).map_err(|e| e.to_string())?;
    }
    if margin != before {
        keep_margin(&win, margin);
    }
    if !free || resized {
        put(&win, x, y);
    }
    // Place retenue par une version precedente, sans sa taille : elle est completee une fois pour toutes.
    if !free && at.is_some() && size.is_none() {
        return remember_position(&app, &win);
    }
    Ok(())
}

/// Une fenetre est en train d'etre deplacee a la souris.
static MOVING: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

/// L'aide manette n'a plus de place choisie, dans aucune configuration.
fn forget_help_places(s: &mut Settings) {
    (s.hx, s.hy, s.hrw, s.hrh) = (None, None, None, None);
    (s.gx, s.gy, s.grw, s.grh) = (None, None, None, None);
    for h in s.confs.values_mut().map(|c| &mut c.help) {
        (h.hx, h.hy, h.hrw, h.hrh) = (None, None, None, None);
        (h.gx, h.gy, h.grw, h.grh) = (None, None, None, None);
    }
}

/// L'aide manette revient a ses places d'origine : en haut, a droite en jeu et au milieu sinon.
#[tauri::command]
pub fn reset_help(app: AppHandle, state: State<'_, Shared>) {
    {
        let mut a = lock(&state);
        forget_help_places(&mut a.settings);
        let _ = a.save_settings();
        let _ = app.emit("settings-changed", &a.settings);
    }
    place_all(&app);
}

#[tauri::command]
pub fn move_window_by(win: WebviewWindow, dx: i32, dy: i32) -> Result<(), String> {
    let r = rect_of(&win)?;
    put(&win, r.x + dx.clamp(-4000, 4000), r.y + dy.clamp(-4000, 4000));
    Ok(())
}

/// Fin d'un deplacement : on borne a l'ecran et on retient la position.
#[tauri::command]
pub fn end_move(app: AppHandle, win: WebviewWindow) -> Result<(), String> {
    remember_position(&app, &win)
}

/// Une fenetre est en train d'etre deplacee ?
pub fn moving() -> bool {
    MOVING.load(std::sync::atomic::Ordering::Relaxed)
}

/// L'ecran principal, et le zoom que Windows y applique.
pub fn main_screen(app: &AppHandle) -> (Rect, f64) {
    match app.primary_monitor() {
        Ok(Some(m)) => (Rect { x: m.position().x, y: m.position().y, w: m.size().width, h: m.size().height }, m.scale_factor()),
        _ => (Rect { x: 0, y: 0, w: 1920, h: 1080 }, 1.0),
    }
}

/// Tout remettre comme au premier lancement ; la langue, le build et les journaux restent.
#[tauri::command]
pub fn reset_to_start(app: AppHandle, state: State<'_, Shared>) {
    let (screen, dpi) = main_screen(&app);
    let mut a = lock(&state);
    a.settings = disposition::start_settings(&a.settings, crate::manette::plugged(), screen, dpi);
    let _ = a.save_settings();
    announce_character(&app, a);
}

/// Remet tous les panneaux a leur place de depart (utile si l'un d'eux est parti hors de vue).
#[tauri::command]
pub fn reset_positions(app: AppHandle, state: State<'_, Shared>) -> Result<(), String> {
    let (screen, dpi) = main_screen(&app);
    {
        let mut a = lock(&state);
        let pad = if a.settings.per_input { a.settings.input == "pad" } else { crate::clavier::pad_input() };
        disposition::replace_panels(&mut a.settings, pad, screen, dpi);
        a.save_settings().map_err(|e| e.to_string())?;
        let _ = app.emit("settings-changed", &a.settings);
    }
    place_all(&app);
    Ok(())
}

/// Numero du glisser en cours : en lancer un nouveau arrete le precedent.
#[derive(Default)]
pub struct DragSession(pub std::sync::atomic::AtomicU64);

#[derive(Clone, Serialize)]
struct DragDelta {
    dx: i32,
    dy: i32,
}

/// Suit la souris tant que le bouton gauche reste enfonce, meme hors de la fenetre.
/// `mode` "move" : la fenetre suit la souris. Sinon : l'ecart est envoye a la page (evenement `drag`),
/// en pixels reels depuis le debut. Dans tous les cas `drag-end` signale le relachement.
#[tauri::command]
pub fn drag_start(app: AppHandle, win: WebviewWindow, session: State<'_, DragSession>, mode: String) -> Result<(), String> {
    use std::sync::atomic::Ordering;
    let label = win.label().to_string();
    let id = session.0.fetch_add(1, Ordering::SeqCst) + 1;
    let moving = mode == "move";
    let origin = rect_of(&win)?;
    MOVING.store(moving, Ordering::Relaxed);
    let Some(start) = crate::native::cursor() else { return Err("souris introuvable".into()) };
    std::thread::spawn(move || {
        let began = std::time::Instant::now();
        let mut last = (0, 0);
        while crate::native::left_button_down() && began.elapsed().as_secs() < 120 && app.state::<DragSession>().0.load(Ordering::SeqCst) == id {
            std::thread::sleep(std::time::Duration::from_millis(8));
            let Some(now) = crate::native::cursor() else { continue };
            let delta = (now.0 - start.0, now.1 - start.1);
            if delta == last {
                continue;
            }
            last = delta;
            if moving {
                put(&win, origin.x + delta.0, origin.y + delta.1);
            } else {
                let _ = app.emit_to(label.as_str(), "drag", DragDelta { dx: delta.0, dy: delta.1 });
            }
        }
        if moving {
            let _ = remember_position(&app, &win);
            MOVING.store(false, Ordering::Relaxed);
        }
        let _ = app.emit_to(label.as_str(), "drag-end", ());
    });
    Ok(())
}

#[tauri::command]
pub fn set_always_on_top(app: AppHandle, on: bool) -> Result<(), String> {
    for (_, w) in app.webview_windows() {
        w.set_always_on_top(on).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Bloc de la barre auquel la fenetre annexe s'attache, en pixels de la page.
#[derive(Debug, Clone, Copy, Deserialize)]
pub struct Anchor {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

/// Demande d'ouverture en attente : la fenetre annexe dessine d'abord, puis annonce sa taille.
pub struct Pending {
    anchor: Anchor,
    up: bool,
    kind: String,
    /// Fenetre (principale ou panneau) qui a demande l'ouverture.
    from: String,
    /// Deja placee : les annonces suivantes ne changent plus que sa taille.
    placed: bool,
}

#[derive(Default)]
pub struct PopupRequest(pub Mutex<Option<Pending>>);

/// Reglages ou tutoriel ouverts : ils restent la jusqu'a ce que le joueur les ferme, meme apres Alt+Tab.
pub fn popup_stays(app: &AppHandle) -> bool {
    let req = app.state::<PopupRequest>();
    let guard = req.0.lock().unwrap_or_else(|p| p.into_inner());
    guard.as_ref().is_some_and(|p| p.kind == "menu" || p.kind == "tuto")
}

const POPUP_KINDS: [&str; 4] = ["menu", "story", "bubble", "tuto"];

/// Cette demande peut-elle prendre la place de ce qui est ouvert ? Reglages et tutoriel ne se ferment que par le joueur ;
/// une bulle de survol ne chasse pas non plus le recit ouvert depuis un autre panneau.
fn may_replace(open: &str, asked: &str, same_panel: bool) -> bool {
    match (open, asked) {
        ("menu" | "tuto", "bubble" | "story") => false,
        ("story", "bubble") => same_panel,
        _ => true,
    }
}

/// Remontre les reglages (ou le tutoriel) laisses ouverts, sans prendre le clavier au jeu.
pub fn popup_back(app: &AppHandle) {
    // Pas encore places : ils se montreront eux-memes une fois dessines.
    let placed = app.state::<PopupRequest>().0.lock().unwrap_or_else(|p| p.into_inner()).as_ref().is_some_and(|p| p.placed);
    if !placed || !popup_stays(app) {
        return;
    }
    if let Some(p) = app.get_webview_window("popup") {
        let _ = p.set_focusable(false);
        let _ = p.show();
        let _ = p.set_focusable(true);
    }
}

#[tauri::command]
pub fn show_popup(app: AppHandle, win: WebviewWindow, req: State<'_, PopupRequest>, kind: String, anchor: Anchor, up: bool, payload: serde_json::Value) -> Result<bool, String> {
    if !POPUP_KINDS.contains(&kind.as_str()) {
        return Err("fenetre inconnue".into());
    }
    // Reglages deja ouverts et redemandes (autre panneau) : ils restent ou ils sont.
    let placed = {
        let current = req.0.lock().unwrap_or_else(|p| p.into_inner());
        if current.as_ref().is_some_and(|p| !may_replace(&p.kind, &kind, p.from == win.label())) {
            return Ok(false);
        }
        kind == "menu" && current.as_ref().is_some_and(|p| p.kind == "menu" && p.placed)
    };
    *req.0.lock().unwrap_or_else(|p| p.into_inner()) = Some(Pending { anchor, up, kind: kind.clone(), from: win.label().to_string(), placed });
    app.emit_to("popup", "popup-open", serde_json::json!({ "kind": kind, "payload": payload, "panel": panel_id(win.label()).unwrap_or(0) })).map_err(|e| e.to_string())?;
    Ok(true)
}

/// La fenetre annexe a dessine son contenu : on la dimensionne, on la place et on la montre.
#[tauri::command]
pub fn popup_ready(app: AppHandle, req: State<'_, PopupRequest>, state: State<'_, Shared>, width: u32, height: u32) -> Result<(), String> {
    let mut guard = req.0.lock().unwrap_or_else(|p| p.into_inner());
    let Some(pending) = guard.as_mut() else { return Ok(()) };
    let bar = app.get_webview_window(&pending.from).map_or_else(|| overlay(&app), Ok)?;
    let popup = app.get_webview_window("popup").ok_or("fenetre absente")?;
    let scale = bar.scale_factor().map_err(|e| e.to_string())?;
    let px = |v: f64| (v * scale).round();
    let (width, height) = (width.clamp(40, 1200), height.clamp(20, 1200));
    popup.set_size(LogicalSize::new(width as f64, height as f64)).map_err(|e| e.to_string())?;
    // Reglages et tutoriel : des fenetres a part, qu'on ne replace plus une fois posees (le joueur peut les deplacer).
    let detached = pending.kind == "menu" || pending.kind == "tuto";
    if detached && pending.placed {
        return Ok(());
    }
    let (w, h) = (px(width as f64) as u32, px(height as f64) as u32);
    let (monitors, primary) = monitors_of(&bar);
    let monitor = monitor_of(rect_of(&bar)?, &monitors).unwrap_or(Rect { x: 0, y: 0, w: 1920, h: 1080 });
    let saved = if pending.kind == "menu" {
        let a = lock(&state);
        a.settings.mx.zip(a.settings.my)
    } else {
        None
    };
    let (x, y) = if let Some((mx, my)) = saved {
        clamp_to_monitors(Rect { x: mx, y: my, w, h }, &monitors, primary)
    } else if pending.kind == "tuto" {
        (monitor.x + (monitor.w as i32 - w as i32) / 2, monitor.y + (monitor.h as i32 - h as i32) / 2)
    } else {
        let origin = bar.inner_position().map_err(|e| e.to_string())?;
        let a = pending.anchor;
        let at = Rect { x: origin.x + px(a.x) as i32, y: origin.y + px(a.y) as i32, w: px(a.w).max(1.0) as u32, h: px(a.h).max(1.0) as u32 };
        popup_position(at, w, h, pending.up, monitor)
    };
    pending.placed = true;
    // Bulle et recit ne prennent jamais le clavier au jeu ; reglages et tutoriel ont un champ de saisie.
    let _ = popup.set_focusable(detached);
    popup.set_position(PhysicalPosition::new(x, y)).map_err(|e| e.to_string())?;
    popup.show().map_err(|e| e.to_string())?;
    if detached {
        let _ = popup.set_focus();
    }
    Ok(())
}

#[tauri::command]
pub fn hide_popup(app: AppHandle, req: State<'_, PopupRequest>, state: State<'_, Shared>) {
    let was = req.0.lock().unwrap_or_else(|p| p.into_inner()).take();
    if let Some(p) = app.get_webview_window("popup") {
        // Les reglages se rouvriront la ou le joueur les a laisses.
        if let (Some(Pending { placed: true, kind, .. }), Ok(pos)) = (&was, p.outer_position()) {
            if kind == "menu" {
                let mut a = lock(&state);
                a.settings.mx = Some(pos.x);
                a.settings.my = Some(pos.y);
                let _ = a.save_settings();
            }
        }
        let _ = p.hide();
    }
    for w in bars(&app) {
        let _ = w.emit("popup-closed", ());
    }
}

/// La barre de titre des reglages : la fenetre suit la souris.
#[tauri::command]
pub fn popup_drag(app: AppHandle) -> Result<(), String> {
    app.get_webview_window("popup").ok_or("fenetre absente")?.start_dragging().map_err(|e| e.to_string())
}

/// Seules adresses que le compagnon accepte d'ouvrir dans le navigateur.
pub const LINKS: [(&str, &str); 2] = [("ninja", "https://poe.ninja/poe2/builds"), ("kofi", "https://ko-fi.com/catconsult")];

/// Ouvre un des liens connus, designe par son nom : aucune adresse libre n'est acceptee.
#[tauri::command]
pub fn open_link(state: State<'_, Shared>, name: String) -> Result<(), String> {
    // « build » : la page du build en cours (son lien poe.ninja ou son guide), a defaut la page generale.
    let page = if name == "build" { lock(&state).game.build_page() } else { None };
    let wanted = if name == "build" { "ninja" } else { name.as_str() };
    let (_, general) = LINKS.iter().find(|(n, _)| *n == wanted).ok_or("lien inconnu")?;
    let url = page.as_deref().unwrap_or(general);
    #[cfg(windows)]
    {
        std::process::Command::new("rundll32").args(["url.dll,FileProtocolHandler", url]).spawn().map_err(|e| e.to_string())?;
    }
    #[cfg(not(windows))]
    let _ = url;
    Ok(())
}

/// Le joueur coche (+1) ou reprend (-1) quelque chose que le jeu ne dit pas.
/// `what` : "passive", "build", "ascend", "quest" ; "no-ascend" : l'epreuve n'a pas ete reussie. `key` : la recompense cochee.
#[tauri::command]
pub fn check_step(app: AppHandle, state: State<'_, Shared>, what: String, delta: i32, key: Option<String>) {
    let mut a = lock(&state);
    let changed = match (what.as_str(), key) {
        ("passive", _) => a.game.step_passive(delta),
        ("build", _) => a.game.step_build(delta),
        ("ascend", _) => a.game.step_ascend(delta),
        ("no-ascend", _) => a.game.dismiss_ascend(),
        ("quest", Some(key)) => a.game.quest_done(&key),
        ("quest", None) => a.game.step_quest(delta),
        _ => false,
    };
    if changed {
        a.saved_progress = a.game.progress().clone();
        let _ = a.saved_progress.save(&a.paths.progress);
        let _ = app.emit("snapshot", a.snapshot());
    }
}

/// Revient au build fourni avec le compagnon.
#[tauri::command]
pub fn use_default_build(app: AppHandle, state: State<'_, Shared>) {
    let mut a = lock(&state);
    let (who, _) = a.game.current_character();
    a.settings.build_source = "default".into();
    a.chars.entry(who).or_default().build = "default".into();
    let _ = characters::save_prefs(&a.store().prefs(), &a.chars);
    let _ = a.save_settings();
    a.reload_build();
    let _ = app.emit("settings-changed", &a.settings);
    let _ = app.emit("snapshot", a.snapshot());
}

fn summary(b: &Build) -> BuildSummary {
    BuildSummary { name: b.name.clone(), source: b.source.clone(), steps: b.steps.len() as u32, passives: b.passives.len() as u32, ascendancy: b.ascendancy.len() as u32, skills: b.skills.len() as u32, quests: b.quests.len() as u32, planner: String::new() }
}

/// Les personnages connus, celui qui est suivi en premier puis par nom.
#[tauri::command]
pub fn list_characters(state: State<'_, Shared>) -> Vec<CharacterRow> {
    let a = lock(&state);
    let (current, _) = a.game.current_character();
    let mut rows: Vec<CharacterRow> = a
        .game
        .known_characters()
        .into_iter()
        .map(|(name, class, level)| {
            let prefs = a.prefs_of(&name);
            let (build, build_kind) = characters::resolve_build(&a.store(), &a.paths.data, &a.paths.build, &name, &class, &prefs);
            CharacterRow {
                current: name == current,
                build: build.as_ref().map(summary),
                build_kind,
                build_choice: prefs.build.clone(),
                has_class_build: characters::class_build(&a.paths.data, &class).is_some(),
                own_settings: prefs.own_settings,
                icon: characters::class_key(&a.paths.data, &class),
                name,
                class,
                level,
            }
        })
        .collect();
    rows.sort_by_key(|r| !r.current);
    rows
}

/// Tout ce qui suit un changement de personnage : fenetres, reglages, etat.
pub fn announce_character(app: &AppHandle, mut a: std::sync::MutexGuard<'_, App>) {
    // La configuration de l'endroit ou est ce personnage, avec la commande presente.
    a.follow_input(crate::clavier::pad_input());
    let settings = a.settings.clone();
    let snapshot = a.snapshot();
    drop(a);
    // D'abord : les pages oublient ce qu'elles gardaient du profil precedent.
    let _ = app.emit("characters-changed", ());
    let _ = app.emit("settings-changed", &settings);
    let _ = app.emit("snapshot", &snapshot);
    let handle = app.clone();
    std::thread::spawn(move || {
        sync_panels(&handle);
        place_all(&handle);
        // L'aide manette fait partie de la configuration : montree ou cachee selon elle.
        crate::manette::refresh(&handle);
        for (_, w) in handle.webview_windows() {
            let _ = w.set_always_on_top(settings.ontop);
        }
    });
}

/// Le joueur dit quel personnage il joue ("" : un autre, que le jeu nommera plus tard).
#[tauri::command]
pub fn pick_character(app: AppHandle, state: State<'_, Shared>, name: String) {
    let mut a = lock(&state);
    if !name.is_empty() && !a.game.known_characters().iter().any(|c| c.0 == name) {
        return;
    }
    a.game.choose_character(&name);
    a.adopt_character();
    if a.game.progress() != &a.saved_progress {
        a.saved_progress = a.game.progress().clone();
        let _ = a.saved_progress.save(&a.paths.progress);
    }
    announce_character(&app, a);
}

/// Donne a un personnage ses propres reglages (copie de ceux du moment), ou le remet sur les communs.
#[tauri::command]
pub fn set_character_own(app: AppHandle, state: State<'_, Shared>, name: String, own: bool) -> Result<(), String> {
    let mut a = lock(&state);
    if name.is_empty() || !a.game.known_characters().iter().any(|c| c.0 == name) {
        return Err("personnage inconnu".into());
    }
    let file = a.store().settings_of(&name);
    if own {
        if !file.is_file() {
            settings::save(&file, &a.settings).map_err(|e| e.to_string())?;
        }
    } else {
        if a.profile.as_deref() == Some(name.as_str()) {
            let _ = a.save_settings();
        }
        let _ = std::fs::remove_file(&file);
    }
    let fresh = a.new_prefs();
    a.chars.entry(name).or_insert(fresh).own_settings = own;
    characters::save_prefs(&a.store().prefs(), &a.chars).map_err(|e| e.to_string())?;
    if !own {
        // Si c'etait le personnage en cours, on revient tout de suite aux communs.
        a.profile = a.profile.take().filter(|p| a.chars.get(p).is_some_and(|c| c.own_settings));
        if a.profile.is_none() {
            a.reload_settings();
        }
    } else {
        a.adopt_character();
    }
    announce_character(&app, a);
    Ok(())
}

/// Choisit le build d'un personnage : "auto" (le sien, sinon celui de sa classe), "default" (celui de sa classe) ou "none".
#[tauri::command]
pub fn set_character_build(app: AppHandle, state: State<'_, Shared>, name: String, choice: String) -> Result<(), String> {
    if !["auto", "default", "none"].contains(&choice.as_str()) {
        return Err("choix inconnu".into());
    }
    let mut a = lock(&state);
    if name.is_empty() || !a.game.known_characters().iter().any(|c| c.0 == name) {
        return Err("personnage inconnu".into());
    }
    a.chars.entry(name).or_default().build = choice;
    characters::save_prefs(&a.store().prefs(), &a.chars).map_err(|e| e.to_string())?;
    a.reload_build();
    announce_character(&app, a);
    Ok(())
}

/// Retire un personnage de la liste, avec son build et ses reglages propres.
#[tauri::command]
pub fn forget_character(app: AppHandle, state: State<'_, Shared>, name: String) {
    let mut a = lock(&state);
    if name.is_empty() {
        return;
    }
    a.forget(&name);
    announce_character(&app, a);
}

/// L'application se lance-t-elle a l'ouverture de Windows ?
#[tauri::command]
pub fn get_autostart() -> bool {
    crate::native::autostart().is_some()
}

/// Active ou coupe le lancement a l'ouverture de Windows (pour cet utilisateur seulement).
#[tauri::command]
pub fn set_autostart(on: bool) -> Result<bool, String> {
    crate::native::set_autostart(on).map_err(|e| e.to_string())?;
    Ok(crate::native::autostart().is_some())
}

/// Texte des credits et licences, affiche dans les reglages.
#[tauri::command]
pub fn credits(state: State<'_, Shared>) -> String {
    std::fs::read_to_string(lock(&state).paths.data.join("CREDITS.md")).unwrap_or_default()
}

#[cfg(test)]
mod window_tests {
    use super::*;
    use crate::settings::Panel;
    use std::collections::BTreeMap;

    fn panel(id: u32) -> Panel {
        Panel { id, secs: BTreeMap::new(), ..disposition::conf_of(&Settings::default()).main }
    }

    /// Panneau 2 partout, 3 en ville seulement, 4 en map seulement, 5 au clavier seulement.
    fn four() -> Settings {
        let mut s = Settings { input: "pad".into(), place: "town".into(), ..Settings::default() };
        let base = disposition::conf_of(&s);
        s.panels = vec![panel(2), panel(3)];
        for (k, ids) in [("pad/map", [2, 4]), ("mouse/town", [2, 5]), ("mouse/map", [2, 5])] {
            s.confs.insert(k.into(), settings::Conf { panels: ids.map(panel).to_vec(), ..base.clone() });
        }
        s
    }

    #[test]
    fn town_and_map_windows_both_exist_but_only_one_set_is_shown() {
        let mut s = four();
        assert_eq!(shown_panels(&s), BTreeSet::from([0, 2, 3]));
        assert_eq!(kept_panels(&s), BTreeSet::from([0, 2, 3, 4]), "la map de la meme commande est prete, pas le clavier");
        assert!(disposition::follow(&mut s, true, Some("map")));
        assert_eq!(shown_panels(&s), BTreeSet::from([0, 2, 4]));
        assert_eq!(kept_panels(&s), BTreeSet::from([0, 2, 3, 4]), "aucune fenetre a recreer");
    }

    #[test]
    fn a_window_waiting_for_the_other_place_never_takes_the_main_one() {
        let s = Settings { x: Some(10), y: Some(20), rw: Some(30), rh: Some(40), ..four() };
        assert_eq!(saved_place(&s, "overlay", true).0, Some((10, 20)));
        let (at, size, ..) = saved_place(&s, "panel-4", true);
        assert_eq!((at, size), (None, None));
    }

    #[test]
    fn the_help_reset_reaches_every_configuration() {
        let mut s = four();
        s.confs.get_mut("pad/map").unwrap().help.gx = Some(5);
        forget_help_places(&mut s);
        assert_eq!(s.confs["pad/map"].help.gx, None);
    }

    #[test]
    fn undoing_a_preset_brings_the_places_back_and_nothing_else_moves_them() {
        let mut now = four();
        (now.x, now.gx) = (Some(500), Some(7));
        now.panels[0].x = Some(600);
        let mut sent = now.clone();
        (sent.x, sent.y, sent.rw, sent.rh, sent.gx) = (Some(1), Some(2), Some(3), Some(4), Some(9));
        sent.panels[0].x = Some(5);
        sent.theme = "vaal".into();
        sent.confs.clear();
        let usual = accept(&now, serde_json::json!(sent), false, false);
        assert_eq!((usual.x, usual.panels[0].x, usual.theme.as_str()), (Some(500), Some(600), "vaal"));
        let undo = accept(&now, serde_json::json!(sent), false, true);
        assert_eq!((undo.x, undo.y, undo.rw, undo.rh, undo.panels[0].x), (Some(1), Some(2), Some(3), Some(4), Some(5)));
        assert_eq!((undo.gx, &undo.confs), (Some(7), &now.confs));
    }

    #[test]
    fn a_page_one_place_late_never_writes_the_town_layout_over_the_map_one() {
        let town = four();
        let mut now = town.clone();
        assert!(disposition::follow(&mut now, true, Some("map")));
        let mut sent = town;
        (sent.fs, sent.vvol.f) = (30, 12);
        for places in [false, true] {
            let got = accept(&now, serde_json::json!(sent), false, places);
            assert_eq!(disposition::conf_of(&got), disposition::conf_of(&now));
            assert_eq!((got.place.as_str(), got.vvol.f, &got.confs), ("map", 12, &now.confs));
        }
    }

    #[test]
    fn a_bar_with_an_old_list_neither_adds_nor_removes_a_panel() {
        let now = four();
        let mut sent = now.clone();
        sent.panels = vec![Panel { fs: 22, ..panel(3) }, panel(9)];
        let got = accept(&now, serde_json::json!(sent), true, false);
        assert_eq!(got.panels.iter().map(|p| (p.id, p.fs)).collect::<Vec<_>>(), [(2, now.panels[0].fs), (3, 22)]);
    }

    #[test]
    fn only_the_player_closes_the_settings() {
        for asked in ["bubble", "story"] {
            assert!(!may_replace("menu", asked, true) && !may_replace("tuto", asked, false), "{asked}");
        }
        assert!(may_replace("menu", "menu", false) && may_replace("bubble", "story", false));
        assert!(may_replace("story", "bubble", true) && !may_replace("story", "bubble", false));
    }

    #[test]
    fn the_pad_help_has_its_own_place_in_game() {
        let s = Settings { hx: Some(1), hy: Some(2), gx: Some(3), gy: Some(4), ..Settings::default() };
        let (game, _, h, _) = saved_place(&s, HELP, true);
        assert!(game == Some((3, 4)) && matches!(h, HAnchor::Right));
        let (other, _, h, _) = saved_place(&s, HELP, false);
        assert!(other == Some((1, 2)) && matches!(h, HAnchor::Center));
    }
}

#[cfg(test)]
mod log_tests {
    use super::*;
    use std::io::Write;

    const TOWN: &str = "2026/12/20 10:00:00 1 2caa1679 [DEBUG Client 1] Generating level 1 area \"G1_town\" with seed 1\n";
    const MAP: &str = "2026/12/20 10:05:00 1 2caa1679 [DEBUG Client 1] Generating level 2 area \"G1_2\" with seed 1\n";

    struct Place(PathBuf);
    impl Drop for Place {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    fn place(name: &str) -> Place {
        let dir = std::env::temp_dir().join(format!("compagnon-app-{}-{name}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(dir.join("logs")).unwrap();
        Place(dir)
    }

    impl Place {
        fn settings(&self) -> PathBuf {
            self.0.join("settings.json")
        }
        fn log(&self) -> PathBuf {
            self.0.join("logs").join("Client.txt")
        }
        fn write(&self, text: &str) {
            std::fs::OpenOptions::new().create(true).append(true).open(self.log()).unwrap().write_all(text.as_bytes()).unwrap();
        }
        /// L'application, avec ce dossier pour seules donnees ; `found` : ce que la recherche du journal rend.
        fn app(&self, found: bool) -> App {
            let d = &self.0;
            let data = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../data");
            let paths = Paths { data, settings: self.settings(), progress: d.join("progress.json"), build: d.join("build.json"), journal: d.join("sessions.jsonl") };
            App::with(paths, || found.then(|| self.log()))
        }
    }

    #[test]
    fn without_a_log_the_companion_still_shows_then_follows_the_one_it_finds() {
        let p = place("trouve");
        let saved = Settings { log_path: Some("X:/disparu/Client.txt".into()), input: "mouse".into(), ..Settings::default() };
        settings::save(&p.settings(), &saved).unwrap();
        let mut a = p.app(false);
        assert!(a.log_missing() && a.in_game(), "un chemin disparu ne cache pas le compagnon");
        assert!(!a.tick(false).out);
        p.write(TOWN);
        a.take_log(p.log());
        assert!(!a.log_missing());
        assert_eq!(a.log(), Some(p.log().as_path()));
        assert_eq!(settings::load(&p.settings()).log_path.as_deref(), p.log().to_str(), "le chemin enregistre est corrige");
    }

    #[test]
    fn a_detected_log_is_not_written_in_the_settings() {
        let p = place("detecte");
        p.write(TOWN);
        let a = p.app(true);
        assert!(!a.log_missing() && a.settings.log_path.is_none());
    }

    #[test]
    fn a_log_that_vanishes_then_comes_back_is_seen() {
        let p = place("revient");
        p.write(TOWN);
        let mut a = p.app(true);
        a.tick(false);
        assert!(!a.log_missing());
        std::fs::remove_file(p.log()).unwrap();
        a.tick(false);
        assert!(a.log_missing() && a.in_game());
        p.write(TOWN);
        a.tick(false);
        assert!(!a.log_missing());
    }

    #[test]
    fn the_configuration_follows_town_and_map_even_before_the_pad_is_known() {
        let p = place("ville");
        p.write(TOWN);
        let saved = Settings { input: "pad".into(), place: "map".into(), ..Settings::default() };
        settings::save(&p.settings(), &saved).unwrap();
        let mut a = p.app(true);
        assert_eq!((a.settings.input.as_str(), a.settings.place.as_str()), ("pad", "town"), "des le lancement");
        p.write(MAP);
        a.tick(false);
        assert!(a.follow_place());
        assert_eq!((a.settings.input.as_str(), a.settings.place.as_str()), ("pad", "map"));
        assert!(!a.follow_place(), "rien n'a bouge");
    }

    #[test]
    fn a_character_met_while_editing_waits_for_the_end() {
        let p = place("edition");
        p.write(TOWN);
        let mut a = p.app(true);
        // Ce personnage a ses propres reglages.
        a.chars.insert("Exilee".into(), CharPrefs { own_settings: true, ..CharPrefs::default() });
        let common = a.settings.theme.clone();
        let own = Settings { theme: "vaal".into(), ..a.settings.clone() };
        assert_ne!(common, own.theme);
        let file = a.store().settings_of("Exilee");
        std::fs::create_dir_all(file.parent().unwrap()).unwrap();
        settings::save(&file, &own).unwrap();
        p.write("2026/12/20 10:06:00 1 3ef2336d [INFO Client 1] : Exilee (Witch) is now level 3\n");
        assert!(!a.tick(true).settings_changed);
        assert_eq!((a.profile.as_deref(), &a.settings.theme), (None, &common));
        assert!(a.tick(false).settings_changed, "rattrape");
        assert_eq!((a.profile.as_deref(), a.settings.theme.as_str()), (Some("Exilee"), "vaal"));
        // Oublie alors qu'on le joue : les reglages communs reviennent, et le restent sur le disque.
        a.forget("Exilee");
        assert_eq!((a.profile.as_deref(), &a.settings.theme), (None, &common));
        p.write(MAP);
        a.tick(false);
        a.follow_place();
        a.save_settings().unwrap();
        assert_eq!(settings::load(&p.settings()).theme, common);
    }

    #[test]
    fn a_new_profile_is_announced_even_with_the_same_settings() {
        let p = place("pareils");
        p.write(TOWN);
        let mut a = p.app(true);
        a.chars.insert("Exilee".into(), CharPrefs { own_settings: true, ..CharPrefs::default() });
        a.save_settings().unwrap();
        settings::save(&a.store().settings_of("Exilee"), &a.settings).unwrap();
        p.write("2026/12/20 10:06:00 1 3ef2336d [INFO Client 1] : Exilee (Witch) is now level 3\n");
        assert!(a.tick(false).settings_changed, "les pages doivent oublier ce qu'elles gardaient de l'autre profil");
        assert_eq!(a.profile.as_deref(), Some("Exilee"));
    }

    #[test]
    fn a_character_remembered_before_any_build_still_has_none() {
        let p = place("sans-build");
        p.write(TOWN);
        let mut a = p.app(true);
        assert_eq!(a.settings.build_source, "none", "aucun build charge au premier lancement");
        assert_eq!(a.new_prefs().build, "none");
        a.settings.build_source = "imported".into();
        assert_eq!(a.new_prefs().build, "auto");
    }
}

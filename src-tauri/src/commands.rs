// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Etat partage de l'application et commandes appelees par l'interface.

use crate::geometry::{anchored_position, clamp_to_monitors, placed, monitor_of, popup_position, HAnchor, Rect, VAnchor};
use crate::characters::{self, BuildKind, CharPrefs, Prefs, Store};
use crate::settings::{self, Settings};
use crate::{disposition, logpath, timefmt};
use compagnon_core::presence::Presence;
use compagnon_core::build_import::{self, GemTable};
use compagnon_core::passives::Tree;
use compagnon_core::data::{Build, GameData};
use compagnon_core::journal::SessionJournal;
use compagnon_core::progress::Progress;
use compagnon_core::state::{Alert, GameState, Snapshot};
use compagnon_core::tail::{LogTail, TailItem};
use serde::{Deserialize, Serialize};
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
    /// Les reglages actifs ont change (personnage aux reglages propres).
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
        let settings = settings::load(&paths.settings);
        let data = GameData::load(&paths.data).unwrap_or_default();
        let progress = Progress::load(&paths.progress);
        let game = GameState::new(data, None, progress.clone());
        let journal = journal_for(&paths, &settings);
        let chars = characters::load_prefs(&Store { dir: paths.dir() }.prefs());
        let mut app = App { paths, settings, game, tail: None, journal, saved_progress: progress, chars, profile: None, build_kind: BuildKind::None, presence: Presence::Out };
        app.adopt_character();
        let log = app.settings.log_path.as_ref().map(PathBuf::from).or_else(logpath::detect);
        app.follow(log);
        app
    }

    /// Un personnage est-il en jeu ? Sans journal on ne peut pas le savoir : on fait comme si, pour pouvoir le dire au joueur.
    pub fn in_game(&self) -> bool {
        self.tail.is_none() || self.presence == Presence::In
    }

    pub fn store(&self) -> Store {
        Store { dir: self.paths.dir() }
    }

    fn prefs_of(&self, name: &str) -> CharPrefs {
        self.chars.get(name).cloned().unwrap_or_default()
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
    /// Rend vrai si les reglages ont change.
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
        self.settings = next;
        self.profile = profile;
        changed
    }

    /// La disposition suit la manette : branchee, la sienne ; sinon, celle du clavier et de la souris.
    pub fn follow_input(&mut self, pad: bool) -> bool {
        let changed = disposition::follow(&mut self.settings, pad);
        if changed {
            let _ = self.save_settings();
        }
        changed
    }

    /// Commence a suivre un journal : relit la fin de l'existant, puis ne lit que ce qui s'ajoute.
    fn follow(&mut self, log: Option<PathBuf>) {
        match log {
            Some(path) => {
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

    /// Un tour de boucle : lit le journal, met l'etat a jour.
    pub fn tick(&mut self) -> Tick {
        let Some(tail) = self.tail.as_mut() else { return Tick::default() };
        let before = self.game.current_character();
        let mut arrived = false;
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
                alerts.extend(self.game.apply(item, now));
            }
        }
        if changed && self.game.progress() != &self.saved_progress {
            self.saved_progress = self.game.progress().clone();
            let _ = self.saved_progress.save(&self.paths.progress);
        }
        // Le jeu vient de nommer un autre personnage (ou sa classe) : son build et ses reglages suivent.
        let settings_changed = self.game.current_character() != before && self.adopt_character();
        arrived |= self.presence.overdue(now);
        Tick { alerts, changed, arrived, out: self.presence == Presence::Out, settings_changed }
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

/// Enregistre les reglages (nettoyes) et previent les deux fenetres.
#[tauri::command]
pub fn save_settings(app: AppHandle, win: WebviewWindow, state: State<'_, Shared>, settings: serde_json::Value) -> Settings {
    let mut a = lock(&state);
    let mut clean = settings::merge_with_defaults(settings);
    // Ces champs ne changent que par leurs propres commandes.
    clean.log_path = a.settings.log_path.clone();
    (clean.input, clean.alt) = (a.settings.input.clone(), a.settings.alt.clone());
    clean.build_source = a.settings.build_source.clone();
    clean.x = a.settings.x;
    clean.y = a.settings.y;
    (clean.rw, clean.rh) = (a.settings.rw, a.settings.rh);
    (clean.hx, clean.hy, clean.hrw, clean.hrh) = (a.settings.hx, a.settings.hy, a.settings.hrw, a.settings.hrh);
    (clean.gx, clean.gy, clean.grw, clean.grh) = (a.settings.gx, a.settings.gy, a.settings.grw, a.settings.grh);
    clean.mx = a.settings.mx;
    clean.my = a.settings.my;
    // La position d'un panneau ne change que quand on le deplace.
    for p in clean.panels.iter_mut() {
        if let Some(old) = a.settings.panels.iter().find(|o| o.id == p.id) {
            p.x = old.x;
            p.y = old.y;
            (p.rw, p.rh) = (old.rw, old.rh);
        }
    }
    // Seul le menu ajoute ou retire des panneaux : une barre qui enregistre sa forme avec une liste perimee ne defait rien.
    if panel_id(win.label()).is_some() {
        let mut kept = Vec::new();
        for old in &a.settings.panels {
            kept.push(clean.panels.iter().find(|p| p.id == old.id).cloned().unwrap_or_else(|| old.clone()));
        }
        clean.panels = kept;
    }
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
    for w in bars(&app) {
        if panel_id(w.label()).is_some_and(|id| moved.contains(&id)) {
            let _ = remember_position(&app, &w);
        }
    }
    crate::manette::refresh(&app);
    if panels_changed {
        let handle = app.clone();
        std::thread::spawn(move || sync_panels(&handle));
    }
    clean
}

#[tauri::command]
pub fn detect_log_path() -> Option<String> {
    logpath::detect().map(|p| p.to_string_lossy().into_owned())
}

/// Designe le journal a suivre. Rend `false` si le fichier n'existe pas (rien ne change alors).
#[tauri::command]
pub fn set_log_path(app: AppHandle, state: State<'_, Shared>, path: String) -> bool {
    let p = PathBuf::from(&path);
    if !p.is_file() {
        return false;
    }
    let mut a = lock(&state);
    a.settings.log_path = Some(path);
    let _ = a.save_settings();
    a.game.apply(TailItem::Found, timefmt::now_secs());
    a.follow(Some(p));
    let _ = app.emit("settings-changed", &a.settings);
    let _ = app.emit("snapshot", a.snapshot());
    true
}

/// Importe un build colle : un code Path of Building, ou un lien poe.ninja dont on va chercher le code.
#[tauri::command]
pub async fn import_build(app: AppHandle, text: String) -> Result<BuildSummary, String> {
    let (code, page) = match build_import::poe_ninja(&text) {
        Some(link) => (crate::ninja::fetch(&link).await?, link.page),
        None => (text, String::new()),
    };
    let state = app.state::<Shared>();
    import_code(&app, &state, &code, page)
}

fn import_code(app: &AppHandle, state: &State<'_, Shared>, text: &str, page: String) -> Result<BuildSummary, String> {
    let mut a = lock(state);
    let gems = GemTable::load(&a.paths.data.join("gems.json"));
    let tree = Tree::load(&a.paths.data.join("tree.json"));
    let mut build = build_import::import(text, &gems, &tree).map_err(|e| e.code().to_string())?;
    build.url = page;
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
        a.chars.entry(who).or_default().build = "auto".into();
        let _ = characters::save_prefs(&a.store().prefs(), &a.chars);
    }
    // Le palier de build doit etre visible quelque part ; s'il l'est deja dans un panneau, on n'y touche pas.
    if !a.settings.panels.iter().any(|p| p.secs.get("build") == Some(&true)) {
        a.settings.secs.insert("build".into(), true);
    }
    let _ = a.save_settings();
    let summary = summary(&build);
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

fn overlay(app: &AppHandle) -> Result<WebviewWindow, String> {
    app.get_webview_window("overlay").ok_or_else(|| "fenetre absente".to_string())
}

/// Numero du panneau d'une fenetre : 0 pour la principale, sinon celui de son nom "panel-N".
pub fn panel_id(label: &str) -> Option<u32> {
    if label == "overlay" {
        return Some(0);
    }
    label.strip_prefix("panel-")?.parse().ok().filter(|n| *n > 0)
}

/// Toutes les fenetres du compagnon qui affichent des sections (la principale et les panneaux).
pub fn bars(app: &AppHandle) -> Vec<WebviewWindow> {
    app.webview_windows().into_iter().filter(|(label, _)| panel_id(label).is_some()).map(|(_, w)| w).collect()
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
    let id = panel_id(label).unwrap_or(0);
    let (h, v) = anchors(s, id);
    match s.panels.iter().find(|p| p.id == id && id > 0) {
        Some(p) => (p.x.zip(p.y), p.rw.zip(p.rh), h, v),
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
        _ => return None,
    };
    Some(clamp_to_monitors(Rect { x, y, w, h }, &monitors, primary))
}

/// L'ecran ou se trouve le panneau principal.
pub fn screen_of_bar(app: &AppHandle) -> Rect {
    let found = overlay(app).ok().and_then(|o| monitor_of(rect_of(&o).ok()?, &monitors_of(&o).0));
    found.unwrap_or(Rect { x: 0, y: 0, w: 1920, h: 1080 })
}

/// L'aide manette change de place avec ce que la manette commande.
pub fn place_help(app: &AppHandle) {
    let Some(w) = app.get_webview_window(HELP) else { return };
    let Ok(r) = rect_of(&w) else { return };
    if let Some((x, y)) = place_for(app, &w, r.w, r.h).filter(|at| *at != (r.x, r.y)) {
        let _ = w.set_position(PhysicalPosition::new(x, y));
    }
}

/// Remet chaque fenetre a sa place retenue (lancement, changement de personnage).
pub fn place_all(app: &AppHandle) {
    for w in bars(app).into_iter().chain(app.get_webview_window(HELP)) {
        let Ok(r) = rect_of(&w) else { continue };
        match place_for(app, &w, r.w, r.h) {
            Some((x, y)) if (x, y) != (r.x, r.y) => {
                let _ = w.set_position(PhysicalPosition::new(x, y));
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
    } else if id == 0 {
        (a.settings.x, a.settings.y, a.settings.rw, a.settings.rh) = (Some(r.x), Some(r.y), Some(r.w), Some(r.h));
    } else if let Some(p) = a.settings.panels.iter_mut().find(|p| p.id == id) {
        p.x = Some(r.x);
        p.y = Some(r.y);
        (p.rw, p.rh) = (Some(r.w), Some(r.h));
    }
    a.save_settings().map_err(|e| e.to_string())
}

/// Cree les fenetres des panneaux supplementaires et ferme celles qui n'existent plus dans les reglages.
/// A appeler hors d'une commande synchrone (creer une fenetre depuis une commande bloque sous Windows).
pub fn sync_panels(app: &AppHandle) {
    // Un seul passage a la fois : deux passages simultanes creaient des fenetres en double.
    static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());
    let _guard = ONE_AT_A_TIME.lock().unwrap_or_else(|p| p.into_inner());
    let (panels, ontop) = {
        let state = app.state::<Shared>();
        let a = lock(&state);
        (a.settings.panels.clone(), a.settings.ontop)
    };
    for (label, win) in app.webview_windows() {
        if let Some(id) = panel_id(&label).filter(|id| *id > 0) {
            if !panels.iter().any(|p| p.id == id) {
                let _ = win.destroy();
            }
        }
    }
    for (n, p) in panels.iter().enumerate() {
        let label = format!("panel-{}", p.id);
        if app.get_webview_window(&label).is_some() {
            continue;
        }
        let built = tauri::WebviewWindowBuilder::new(app, &label, tauri::WebviewUrl::App("overlay.html".into()))
            .title("Compagnon POE2")
            .initialization_script(format!("window.__PANEL__ = {};", p.id))
            .inner_size(420.0, 60.0)
            .decorations(false)
            .transparent(true)
            .always_on_top(ontop)
            .skip_taskbar(true)
            .resizable(false)
            .shadow(false)
            .focused(false)
            .focusable(false)
            .visible(!crate::manette::AWAY.load(std::sync::atomic::Ordering::Relaxed))
            .drag_and_drop(false)
            .additional_browser_args(BROWSER_ARGS)
            .build();
        if let Ok(win) = built {
            hide_from_switcher(&win);
            let now = rect_of(&win).map_or((420, 60), |r| (r.w, r.h));
            let saved = place_for(app, &win, now.0, now.1);
            let known = saved.is_some();
            let (x, y) = match saved {
                Some(at) => at,
                // Nouveau panneau : sous la fenetre principale, en decale.
                None => overlay(app).ok().and_then(|o| rect_of(&o).ok()).map_or((120, 160), |r| (r.x + 30 * (n as i32 + 1), r.y + r.h as i32 + 30 * (n as i32 + 1))),
            };
            let _ = win.set_position(PhysicalPosition::new(x, y));
            // Sa place est retenue tout de suite : il ne bougera plus tout seul au prochain lancement.
            if !known {
                let _ = remember_position(app, &win);
            }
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
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required";

fn rect_of(win: &WebviewWindow) -> Result<Rect, String> {
    let pos = win.outer_position().map_err(|e| e.to_string())?;
    let size = win.outer_size().map_err(|e| e.to_string())?;
    Ok(Rect { x: pos.x, y: pos.y, w: size.width, h: size.height })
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
            let _ = win.set_position(PhysicalPosition::new(x, y));
        }
    }
}

/// Ajuste la fenetre a la taille du contenu ; le bord choisi dans les reglages ne bouge pas.
#[tauri::command]
pub fn fit_window(app: AppHandle, win: WebviewWindow, state: State<'_, Shared>, width: u32, height: u32) -> Result<(), String> {
    let (at, size, h_anchor, v_anchor) = saved_place(&lock(&state).settings, win.label(), crate::manette::playing());
    let (width, height) = (width.clamp(24, 8000), height.clamp(16, 8000));
    let scale = win.scale_factor().map_err(|e| e.to_string())?;
    let old = rect_of(&win)?;
    let (new_w, new_h) = ((width as f64 * scale).round() as u32, (height as f64 * scale).round() as u32);
    // Pendant un glisser, la place retenue n'est plus la bonne : on part de la ou est la fenetre.
    let free = MOVING.load(std::sync::atomic::Ordering::Relaxed);
    let target = if free { None } else { place_for(&app, &win, new_w, new_h) };
    let (x, y) = target.unwrap_or_else(|| {
        let (x, y) = anchored_position(old, new_w, new_h, h_anchor, v_anchor);
        let (monitors, primary) = monitors_of(&win);
        clamp_to_monitors(Rect { x, y, w: new_w, h: new_h }, &monitors, primary)
    });
    if (new_w, new_h) != (old.w, old.h) {
        win.set_size(LogicalSize::new(width as f64, height as f64)).map_err(|e| e.to_string())?;
    }
    if !free || (new_w, new_h) != (old.w, old.h) {
        win.set_position(PhysicalPosition::new(x, y)).map_err(|e| e.to_string())?;
    }
    // Place retenue par une version precedente, sans sa taille : elle est completee une fois pour toutes.
    if !free && at.is_some() && size.is_none() {
        return remember_position(&app, &win);
    }
    Ok(())
}

/// Une fenetre est en train d'etre deplacee a la souris.
static MOVING: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

/// L'aide manette revient a ses places d'origine : en haut, a droite en jeu et au milieu sinon.
#[tauri::command]
pub fn reset_help(app: AppHandle, state: State<'_, Shared>) {
    {
        let mut a = lock(&state);
        (a.settings.hx, a.settings.hy, a.settings.hrw, a.settings.hrh) = (None, None, None, None);
        (a.settings.gx, a.settings.gy, a.settings.grw, a.settings.grh) = (None, None, None, None);
        let _ = a.save_settings();
        let _ = app.emit("settings-changed", &a.settings);
    }
    place_all(&app);
}

#[tauri::command]
pub fn move_window_by(win: WebviewWindow, dx: i32, dy: i32) -> Result<(), String> {
    let r = rect_of(&win)?;
    win.set_position(PhysicalPosition::new(r.x + dx.clamp(-4000, 4000), r.y + dy.clamp(-4000, 4000))).map_err(|e| e.to_string())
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
    let unknown = {
        let mut a = lock(&state);
        let pad = if a.settings.per_input { a.settings.input == "pad" } else { crate::manette::plugged() };
        let unknown = disposition::replace_panels(&mut a.settings, pad, screen, dpi);
        a.save_settings().map_err(|e| e.to_string())?;
        let _ = app.emit("settings-changed", &a.settings);
        unknown
    };
    place_all(&app);
    // Les panneaux ajoutes par le joueur n'ont pas de place de depart : en escalier, en haut a gauche.
    let mut wins = bars(&app);
    wins.retain(|w| panel_id(w.label()).is_some_and(|id| unknown.contains(&id)));
    wins.sort_by_key(|w| panel_id(w.label()).unwrap_or(0));
    for (n, win) in wins.iter().enumerate() {
        let step = 40 * n as i32;
        win.set_position(PhysicalPosition::new(screen.x + 60 + step, screen.y + 60 + 2 * step)).map_err(|e| e.to_string())?;
        remember_position(&app, win)?;
    }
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
                let _ = win.set_position(PhysicalPosition::new(origin.x + delta.0, origin.y + delta.1));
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
    if !popup_stays(app) {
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
    BuildSummary { name: b.name.clone(), source: b.source.clone(), steps: b.steps.len() as u32, passives: b.passives.len() as u32, ascendancy: b.ascendancy.len() as u32, skills: b.skills.len() as u32, quests: b.quests.len() as u32 }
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
fn announce_character(app: &AppHandle, a: std::sync::MutexGuard<'_, App>) {
    let settings = a.settings.clone();
    let snapshot = a.snapshot();
    drop(a);
    let _ = app.emit("settings-changed", &settings);
    let _ = app.emit("snapshot", &snapshot);
    let _ = app.emit("characters-changed", ());
    let handle = app.clone();
    std::thread::spawn(move || {
        sync_panels(&handle);
        place_all(&handle);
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
    a.chars.entry(name).or_default().own_settings = own;
    characters::save_prefs(&a.store().prefs(), &a.chars).map_err(|e| e.to_string())?;
    if !own {
        // Si c'etait le personnage en cours, on revient tout de suite aux communs.
        a.profile = a.profile.take().filter(|p| a.chars.get(p).is_some_and(|c| c.own_settings));
        if a.profile.is_none() {
            let (who, _) = a.game.current_character();
            let (next, profile) = characters::settings_for(&a.store(), &a.paths.settings, &who, &a.prefs_of(&who), &a.settings);
            a.settings = next;
            a.profile = profile;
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
    if a.profile.as_deref() == Some(name.as_str()) {
        a.profile = None;
    }
    let _ = std::fs::remove_file(a.store().build_of(&name));
    let _ = std::fs::remove_file(a.store().settings_of(&name));
    a.chars.remove(&name);
    let _ = characters::save_prefs(&a.store().prefs(), &a.chars);
    a.game.forget_character(&name);
    a.adopt_character();
    a.saved_progress = a.game.progress().clone();
    let _ = a.saved_progress.save(&a.paths.progress);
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

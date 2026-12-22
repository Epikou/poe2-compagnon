// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Manette, aide a l'ecran et fenetre « Quel personnage joues-tu ? ».
//! Les boutons sont seulement lus : rien n'est jamais envoye a la manette ni au jeu.

use crate::commands::{self, Shared};
use crate::settings::Settings;
use serde::Serialize;
use serde_json::json;
use std::sync::atomic::{AtomicBool, AtomicU8, Ordering::Relaxed};
use tauri::{AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, WebviewWindow};

/// Manette branchee : 0 aucune, 1 PlayStation, 2 Xbox (ou compatible).
static KIND: AtomicU8 = AtomicU8::new(0);
/// Mode Play (choisi dans le menu radial) : la manette passe de bouton lecture en bouton lecture.
static ACTIVE: AtomicBool = AtomicBool::new(false);
/// La fenetre du choix du personnage est ouverte.
static PICKING: AtomicBool = AtomicBool::new(false);
/// Cette fenetre montre le menu radial (L3 + R3, appui court).
static RADIAL: AtomicBool = AtomicBool::new(false);
/// Cette fenetre demande ou est le journal du jeu : tutoriel et personnage attendent.
static LOG: AtomicBool = AtomicBool::new(false);
/// Le joueur a masque le compagnon (L3 + R3 ou menu de la barre des taches).
pub static HIDDEN: AtomicBool = AtomicBool::new(false);
/// Le compagnon s'efface parce que le jeu n'est pas au premier plan.
pub static AWAY: AtomicBool = AtomicBool::new(true);

/// L3 + R3 tenus au moins ce temps (millisecondes) : appui long.
pub const LONG_PRESS: u64 = 600;

/// Ce que font les deux sticks enfonces ensemble.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Gesture {
    /// Lache avant `LONG_PRESS` : le menu radial.
    Short,
    /// Tenu `LONG_PRESS` : masquer ou montrer, tout de suite, une seule fois.
    Long,
}

/// Suit l'appui sur une combinaison, pour distinguer court et long.
#[derive(Debug, Default)]
pub struct Hold {
    since: Option<u64>,
    fired: bool,
}

impl Hold {
    /// `down` : la combinaison est tenue ; `ms` : l'heure. Rend le geste quand il est fait.
    pub fn step(&mut self, down: bool, ms: u64) -> Option<Gesture> {
        match (down, self.since) {
            (true, None) => {
                (self.since, self.fired) = (Some(ms), false);
                None
            }
            (true, Some(t)) if !self.fired && ms.saturating_sub(t) >= LONG_PRESS => {
                self.fired = true;
                Some(Gesture::Long)
            }
            (false, Some(_)) => {
                self.since = None;
                (!std::mem::take(&mut self.fired)).then_some(Gesture::Short)
            }
            _ => None,
        }
    }

    /// Plus de manette, ou combinaison en cours de choix : l'appui en cours est oublie.
    pub fn reset(&mut self) {
        (self.since, self.fired) = (None, false);
    }
}

/// Ce que la manette commande en ce moment.
pub fn context(active: bool, picking: bool) -> &'static str {
    if picking {
        "pick"
    } else if active {
        "ctl"
    } else {
        "game"
    }
}

/// La fenetre du milieu ecoute-t-elle la manette ? `front` : le programme devant (son nom, et si c'est nous).
/// Celle du journal s'ouvre meme sans le jeu : un autre programme devant garde sa manette.
fn pick_hears(asking_log: bool, front: impl FnOnce() -> Option<(String, bool)>) -> bool {
    !asking_log || front().is_some_and(|(exe, ours)| ours || crate::native::is_game(&exe))
}

/// L'aide a l'ecran est-elle montree ? Chaque contexte a son reglage, et la configuration peut s'en passer ; sans manette, jamais.
pub fn help_shown(s: &Settings, kind: u8, ctx: &str, hidden: bool, away: bool) -> bool {
    let wanted = match ctx {
        "game" => s.haide && s.hgame != "off",
        "ctl" => s.haide && s.hctl != "off",
        _ => true,
    };
    kind != 0 && wanted && !hidden && (!away || matches!(ctx, "pick" | "radial"))
}

#[derive(Clone, Serialize)]
pub struct Help {
    kind: &'static str,
    ctx: &'static str,
}

/// La manette branchee : "none", "ps" ou "xbox".
pub fn kind_name() -> &'static str {
    ["none", "ps", "xbox"][usize::from(KIND.load(Relaxed)).min(2)]
}

/// Le contexte de l'aide : le menu radial a la sienne.
fn help_ctx(active: bool, picking: bool, radial: bool) -> &'static str {
    if picking && radial {
        "radial"
    } else {
        context(active, picking)
    }
}

fn help() -> Help {
    Help { kind: kind_name(), ctx: help_ctx(ACTIVE.load(Relaxed), PICKING.load(Relaxed), RADIAL.load(Relaxed)) }
}

/// Le joueur est en jeu (ni aux commandes, ni au choix du personnage) ?
pub fn playing() -> bool {
    help().ctx == "game"
}

/// Une manette est-elle branchee ?
pub fn plugged() -> bool {
    KIND.load(Relaxed) != 0
}

/// La meme question au tout debut, avant que la surveillance ne commence.
pub fn plugged_at_start() -> bool {
    #[cfg(windows)]
    return crate::native::pad::read().is_some();
    #[cfg(not(windows))]
    false
}

#[tauri::command]
pub fn pad_state() -> Help {
    help()
}

/// Met l'aide a l'ecran en accord avec la manette, le contexte et les reglages.
pub fn refresh(app: &AppHandle) {
    let h = help();
    let show = !crate::edition::editing() && {
        let state = app.state::<Shared>();
        let a = state.lock().unwrap_or_else(|p| p.into_inner());
        // Au clavier et a la souris (manette branchee mais posee), l'aide manette s'efface ; le choix du personnage la garde.
        let kind = if crate::clavier::pad_input() || matches!(h.ctx, "pick" | "radial") { KIND.load(Relaxed) } else { 0 };
        help_shown(&a.settings, kind, h.ctx, HIDDEN.load(Relaxed), AWAY.load(Relaxed))
    };
    crate::icone::show(app);
    commands::place_help(app);
    let _ = app.emit("pad-help", &h);
    if let Some(w) = app.get_webview_window("aide") {
        if w.is_visible().unwrap_or(false) != show {
            let _ = if show { w.show() } else { w.hide() };
        }
    }
}

/// Fin du mode Play sans rendre la main au jeu : une de nos fenetres va la prendre.
pub fn release(app: &AppHandle) {
    if ACTIVE.swap(false, Relaxed) {
        let _ = app.emit("pad-mode", false);
        if let Some(w) = app.get_webview_window("overlay") {
            let _ = w.set_focusable(false);
        }
    }
}

fn set_active(app: &AppHandle, on: bool) {
    ACTIVE.store(on, Relaxed);
    if on && HIDDEN.load(Relaxed) {
        crate::toggle_overlay(app);
    }
    let _ = app.emit("pad-mode", on);
    if let Some(w) = app.get_webview_window("overlay") {
        // Le temps des commandes, le compagnon prend la main : le jeu n'est plus au premier plan.
        let _ = w.set_focusable(on);
        if on {
            let _ = w.set_focus();
        } else {
            crate::native::focus_game();
        }
    }
    refresh(app);
}

/// L3 + R3 : appui court, le menu radial ; appui long, masquer ou montrer. En mode Play, le stick passe de bouton lecture en bouton lecture.
#[cfg(windows)]
pub fn watch(app: AppHandle) {
    use crate::native::pad;
    use std::time::{Duration, Instant};
    const MOVES: [(u32, &str); 4] = [(pad::UP, "up"), (pad::DOWN, "down"), (pad::LEFT, "left"), (pad::RIGHT, "right")];
    const KEYS: [(u32, &str); 4] = [(pad::A, "ok"), (pad::B, "back"), (pad::LB, "tabprev"), (pad::RB, "tabnext")];
    std::thread::spawn(move || {
        let mut before = 0u32;
        let mut repeat = Instant::now();
        let mut hold = Hold::default();
        let start = Instant::now();
        pad::watch_sony();
        loop {
            let read = pad::read();
            let kind = read.map_or(0, |r| r.0);
            let was = KIND.swap(kind, Relaxed);
            if was != kind {
                // Une manette arrive : elle prend la place, comme avant.
                if was == 0 {
                    crate::clavier::pad_arrived();
                }
                refresh(&app);
            }
            // La combinaison telle que le joueur l'a reglee (0 : desactivee) ; jamais pendant qu'il en choisit une.
            let sticks = if capturing() { 0 } else { combo(&app) };
            let Some((_, now)) = read else {
                before = 0;
                hold.reset();
                if ACTIVE.load(Relaxed) {
                    set_active(&app, false);
                }
                std::thread::sleep(Duration::from_millis(1000));
                continue;
            };
            let pressed = now & !before;
            let (active, picking) = (ACTIVE.load(Relaxed), PICKING.load(Relaxed));
            if sticks == 0 {
                hold.reset();
            }
            let gesture = hold.step(sticks != 0 && now & sticks == sticks, start.elapsed().as_millis() as u64);
            // Un vrai bouton (ou le stick pousse franchement) : la manette redevient l'appareil du joueur.
            if pressed != 0 && !AWAY.load(Relaxed) {
                crate::clavier::pad_pressed();
            }
            if crate::edition::editing() {
                // Mode edition (le menu) : la souris et le clavier. L3 + R3 : le tutoriel l'attend (court : le menu, long : masquer) ;
                // rien n'est masque pendant l'edition.
                match gesture {
                    Some(Gesture::Short) => {
                        let _ = app.emit_to("edition", "edition-touche", "edit");
                    }
                    Some(Gesture::Long) => {
                        let _ = app.emit_to("edition", "edition-touche", "hide");
                    }
                    None => {}
                }
                // A / ✕ : valide une etape du tutoriel ; B / ○ : comme Echap (ferme ce qui est ouvert, sinon sort). Pas pendant le choix d'un raccourci.
                if !capturing() && sticks & pad::A == 0 && pressed & pad::A != 0 {
                    let _ = app.emit_to("edition", "edition-touche", "valider");
                }
                if !capturing() && sticks & pad::B == 0 && pressed & pad::B != 0 && now & !pad::B & sticks == 0 {
                    let _ = app.emit_to("edition", "edition-pad", "back");
                }
                // Stick ou croix : le tutoriel s'en sert pour choisir Oui ou Non (« Tu es sur ? »).
                for (bit, name) in MOVES {
                    if !capturing() && pressed & bit != 0 {
                        let _ = app.emit_to("edition", "edition-pad", name);
                    }
                }
            } else if AWAY.load(Relaxed) && !active && !picking {
                // Un autre jeu ou programme est devant : la manette ne nous concerne pas.
            } else if matches!(gesture, Some(Gesture::Short) if radial_press(RADIAL.load(Relaxed), picking) == Radial::Close) {
                // L3 + R3 court, menu radial ouvert : il se referme.
                close_radial(&app);
            } else if picking {
                if pressed != 0 && pick_hears(asking_log(), crate::native::foreground) {
                    for (bit, name) in MOVES.iter().chain(&KEYS) {
                        if pressed & bit != 0 {
                            let _ = app.emit("pick-pad", name);
                        }
                    }
                }
            } else if gesture.is_some() {
                // En mode Play aussi : le radial prend la main ; masquer la rend au jeu.
                match gesture {
                    Some(Gesture::Short) => {
                        release(&app);
                        open_radial(&app, true)
                    }
                    Some(Gesture::Long) => {
                        if active {
                            set_active(&app, false);
                        }
                        crate::toggle_overlay(&app)
                    }
                    None => {}
                }
            } else if active && pressed & pad::B != 0 {
                set_active(&app, false);
            } else if active {
                for (bit, name) in MOVES {
                    // Stick maintenu : on continue d'avancer, apres une courte attente.
                    let held = now & bit != 0 && Instant::now() >= repeat;
                    if pressed & bit != 0 || held {
                        repeat = Instant::now() + Duration::from_millis(if pressed & bit != 0 { 400 } else { 160 });
                        let _ = app.emit("pad", name);
                    }
                }
                for (bit, name) in KEYS {
                    if pressed & bit != 0 {
                        let _ = app.emit("pad", name);
                    }
                }
            }
            before = now;
            std::thread::sleep(Duration::from_millis(if active || picking { 16 } else { 50 }));
        }
    });
}
#[cfg(not(windows))]
pub fn watch(_app: AppHandle) {}

/// La combinaison reglee (L3 + R3 d'habitude) : menu radial ou masquer.
#[cfg(windows)]
fn combo(app: &AppHandle) -> u32 {
    let state = app.state::<Shared>();
    let a = state.lock().unwrap_or_else(|p| p.into_inner());
    crate::settings::pad_combo(&a.settings.keys.pad_hide).map_or(0, |[x, y]| crate::native::pad::bit(x) | crate::native::pad::bit(y))
}

/// Le menu radial, dans la fenetre du milieu : sa page se dessine, puis la montre (`pick_ready`) et prend la main.
/// Le choix « Masquer » dit « Afficher » quand le compagnon est masque. `pad` : ouvert a la manette (L3 + R3), sinon au clavier (F2).
pub fn open_radial(app: &AppHandle, pad: bool) {
    if asking_log() || asking_lang() || PICKING.load(Relaxed) {
        return;
    }
    RADIAL.store(true, Relaxed);
    let _ = app.emit_to("choix", "radial-open", json!({ "hidden": HIDDEN.load(Relaxed), "pad": pad }));
}

/// Ce que fait F2 (ou L3 + R3 court) : ouvrir le menu radial, ou le refermer s'il est deja a l'ecran.
#[derive(Debug, PartialEq, Eq)]
pub enum Radial {
    Open,
    Close,
}
pub fn radial_press(radial: bool, picking: bool) -> Radial {
    if radial && picking {
        Radial::Close
    } else {
        Radial::Open
    }
}

/// F2 : le menu radial ; rappuyer le referme et rend la main au jeu, comme Echap.
pub fn toggle_radial(app: &AppHandle, pad: bool) {
    match radial_press(RADIAL.load(Relaxed), PICKING.load(Relaxed)) {
        Radial::Close => close_radial(app),
        Radial::Open => open_radial(app, pad),
    }
}

/// Referme le menu radial (la page l'apprend) et rend la main au jeu.
fn close_radial(app: &AppHandle) {
    let _ = app.emit_to("choix", "radial-close", ());
    dismiss(app);
}

/// Le choix fait dans le menu radial : masquer (ou afficher), le mode edition, le mode Play, ou merci (la page Ko-fi, ouverte par la page
/// avec `open_link` : le navigateur prend la main). Autre chose : retour au jeu.
#[tauri::command]
pub fn radial_pick(app: AppHandle, what: String) {
    conceal(&app);
    match what.as_str() {
        "hide" => {
            crate::toggle_overlay(&app);
            crate::native::focus_game();
        }
        "edit" => {
            let a = app.clone();
            std::thread::spawn(move || {
                let _ = crate::edition::open(&a, 0);
            });
        }
        "play" => set_active(&app, true),
        "kofi" => {}
        _ => crate::native::focus_game(),
    }
}

/// Le menu attend une combinaison de la manette : les combinaisons du compagnon se taisent un instant.
static CAPTURE: std::sync::Mutex<Option<std::time::Instant>> = std::sync::Mutex::new(None);
fn capturing() -> bool {
    CAPTURE.lock().ok().and_then(|c| *c).is_some_and(|t| t.elapsed() < std::time::Duration::from_millis(800))
}

/// Les boutons tenus en ce moment, par leur nom (pour choisir une combinaison dans le menu). Lecture seule.
#[tauri::command]
pub fn pad_held() -> Vec<&'static str> {
    if let Ok(mut c) = CAPTURE.lock() {
        *c = Some(std::time::Instant::now());
    }
    #[cfg(windows)]
    {
        let now = crate::native::pad::read().map_or(0, |r| r.1);
        crate::settings::PAD_BUTTONS.iter().copied().filter(|b| now & crate::native::pad::bit(b) != 0).collect()
    }
    #[cfg(not(windows))]
    Vec::new()
}

/// Ce qu'on montre au joueur quand il arrive en jeu.
#[derive(Debug, PartialEq, Eq)]
pub enum Ask {
    Tutorial,
    Character,
    Nothing,
}

/// Le tutoriel d'abord ; une fois vu, « Quel personnage joues-tu ? ». `after` : le tutoriel vient d'etre ferme,
/// la question ne suit alors que s'il y a plusieurs personnages.
pub fn question(tuto_seen: bool, pickstart: bool, known: usize, after: bool) -> Ask {
    if !tuto_seen {
        Ask::Tutorial
    } else if pickstart && known > usize::from(after) {
        Ask::Character
    } else {
        Ask::Nothing
    }
}

/// Pages chargees : un ordre envoye a une page qui n'ecoute pas encore serait perdu.
static READY: AtomicU8 = AtomicU8::new(0);
const PAGES: [&str; 3] = ["overlay", "popup", "choix"];

#[tauri::command]
pub fn page_ready(win: WebviewWindow) {
    if let Some(i) = PAGES.iter().position(|p| *p == win.label()) {
        READY.fetch_or(1 << i, Relaxed);
    }
}

/// La page de la fenetre du choix est-elle chargee ?
pub fn choice_ready() -> bool {
    READY.load(Relaxed) & 0b100 != 0
}

/// Les pages du tutoriel et de la question sont-elles chargees ?
pub fn pages_ready() -> bool {
    READY.load(Relaxed) == 0b111
}

/// Le joueur est en jeu : le tutoriel ou la question (la page annonce sa taille, puis la fenetre se montre).
pub fn ask(app: &AppHandle, after: bool) {
    let what = {
        let state = app.state::<Shared>();
        let a = state.lock().unwrap_or_else(|p| p.into_inner());
        question(a.settings.tuto, a.settings.pickstart, a.game.known_characters().len(), after)
    };
    match what {
        // Deja ouvert (le joueur est repasse par l'ecran des personnages) : il revient tout seul la ou il en etait.
        // Le tutoriel se joue dans le mode edition, par-dessus tout.
        Ask::Tutorial if !crate::edition::editing() => {
            let a = app.clone();
            std::thread::spawn(move || {
                let _ = crate::edition::open_tuto(&a);
            });
        }
        Ask::Character if !PICKING.load(Relaxed) => {
            RADIAL.store(false, Relaxed);
            let _ = app.emit_to("choix", "pick-open", ());
        }
        _ => {}
    }
}

/// Journal introuvable : la fenetre du milieu, tout de suite, meme jeu ferme.
pub fn ask_log(app: &AppHandle) {
    LOG.store(true, Relaxed);
    RADIAL.store(false, Relaxed);
    let _ = app.emit_to("choix", "log-open", ());
}

/// La question du journal est a l'ecran : tout le reste attend.
pub fn asking_log() -> bool {
    LOG.load(Relaxed)
}

/// Le joueur dit avoir quitte le plein ecran : on peut rouvrir ce qui attendait.
pub static RETRY: AtomicBool = AtomicBool::new(false);

/// Jeu en plein ecran : le message, dans la fenetre du choix.
pub fn warn_fullscreen(app: &AppHandle) {
    let _ = app.emit_to("choix", "full-open", ());
}

#[tauri::command]
pub fn fullscreen_done(app: AppHandle) {
    RETRY.store(true, Relaxed);
    dismiss(&app);
}

/// La question d'apres le tutoriel attend la fin de la fermeture du mode edition.
static ASK_AFTER: AtomicBool = AtomicBool::new(false);

/// Poser la question maintenant ? Pas tant que le mode edition se ferme : il rend ensuite la main au jeu, et la fenetre du choix,
/// ouverte trop tot, la perdrait (l'aide manette resterait alors sur le choix du personnage).
fn ask_now(editing: bool) -> bool {
    !editing
}

/// Le tutoriel vient d'etre ferme.
#[tauri::command]
pub fn tuto_done(app: AppHandle) {
    if ask_now(crate::edition::editing()) {
        ask(&app, true);
    } else {
        ASK_AFTER.store(true, Relaxed);
    }
}

/// Le mode edition est ferme : la question qui attendait la fin du tutoriel peut venir ; sinon l'aide manette se remet a jour.
pub fn after_edition(app: &AppHandle) {
    if ASK_AFTER.swap(false, Relaxed) {
        ask(app, true);
    }
    refresh(app);
}

/// Le tutoriel a ete vu (fini) : seul ce drapeau est enregistre, rien d'autre ne change.
#[tauri::command]
pub fn tuto_seen(app: AppHandle) -> Result<(), String> {
    let state = app.state::<Shared>();
    let mut a = state.lock().unwrap_or_else(|p| p.into_inner());
    if a.settings.tuto {
        return Ok(());
    }
    a.settings.tuto = true;
    a.save_settings().map_err(|e| e.to_string())?;
    let _ = app.emit("settings-changed", &a.settings);
    Ok(())
}

/// Un tutoriel est a l'ecran : silence partout (sons, voix, lecteur). Ce qui arrive pendant n'est pas rejoue apres.
static TUTO_ON: AtomicBool = AtomicBool::new(false);

#[tauri::command]
pub fn tuto_actif(app: AppHandle, on: bool) {
    TUTO_ON.store(on, Relaxed);
    let _ = app.emit("silence", on);
    if on {
        let _ = app.emit_to(crate::media::LABEL, "media-pause", ());
    }
}

/// La langue n'a jamais ete choisie (premier lancement) : on la demande avant tout le reste.
static LANG: AtomicBool = AtomicBool::new(false);

pub fn must_ask_lang(s: &Settings) -> bool {
    !s.lang_asked && !s.tuto
}

/// La question de la langue, dans la fenetre du milieu.
pub fn ask_lang(app: &AppHandle) {
    if LANG.swap(true, Relaxed) {
        return;
    }
    RADIAL.store(false, Relaxed);
    let _ = app.emit_to("choix", "lang-open", ());
}

/// La question de la langue est a l'ecran : tout le reste attend.
pub fn asking_lang() -> bool {
    LANG.load(Relaxed)
}

/// La langue choisie : enregistree, toutes les pages la prennent, puis le reste peut venir (journal, tutoriel, personnage).
#[tauri::command]
pub fn lang_pick(app: AppHandle, lang: String) -> Result<(), String> {
    if !["fr", "us", "es"].contains(&lang.as_str()) {
        return Err("langue inconnue".into());
    }
    {
        let state = app.state::<Shared>();
        let mut a = state.lock().unwrap_or_else(|p| p.into_inner());
        a.settings.lang = lang;
        a.settings.lang_asked = true;
        a.save_settings().map_err(|e| e.to_string())?;
        let _ = app.emit("settings-changed", &a.settings);
    }
    LANG.store(false, Relaxed);
    dismiss(&app);
    Ok(())
}

/// Place de la fenetre : la question au milieu, le message du plein ecran pres du haut.
fn spot(screen: crate::geometry::Rect, w: i32, h: i32, top: bool) -> (i32, i32) {
    let y = if top { screen.h as i32 / 25 } else { (screen.h as i32 - h) / 2 };
    (screen.x + (screen.w as i32 - w) / 2, screen.y + y)
}

#[tauri::command]
pub fn pick_ready(app: AppHandle, win: WebviewWindow, width: u32, height: u32, top: bool) -> Result<(), String> {
    let size = LogicalSize::new(f64::from(width.clamp(200, 900)), f64::from(height.clamp(80, 1000)));
    win.set_size(size).map_err(|e| e.to_string())?;
    let screen = commands::screen_of_bar(&app);
    let scale = win.scale_factor().unwrap_or(1.0);
    let (w, h) = ((size.width * scale) as i32, (size.height * scale) as i32);
    let (x, y) = spot(screen, w, h, top);
    let _ = win.set_position(PhysicalPosition::new(x, y));
    if !PICKING.swap(true, Relaxed) {
        win.show().map_err(|e| e.to_string())?;
        let _ = win.set_focus();
        refresh(&app);
    }
    Ok(())
}

/// Ferme la fenetre du choix et rend la main au jeu.
#[tauri::command]
pub fn pick_close(app: AppHandle) {
    dismiss(&app);
}

/// Le personnage ou le mode d'ecran a change : la question en cours n'a plus lieu d'etre. Celle du journal, elle, reste.
pub fn withdraw(app: &AppHandle) {
    if !asking_log() && !asking_lang() {
        dismiss(app);
    }
}

/// Retire la fenetre du choix si elle est ouverte.
pub fn dismiss(app: &AppHandle) {
    if conceal(app) {
        crate::native::focus_game();
    }
}

/// La cache sans rendre la main au jeu. Rend vrai si elle etait ouverte.
pub fn conceal(app: &AppHandle) -> bool {
    LOG.store(false, Relaxed);
    // Cachee avant d'avoir repondu (plein ecran) : la langue sera redemandee.
    LANG.store(false, Relaxed);
    RADIAL.store(false, Relaxed);
    if !PICKING.swap(false, Relaxed) {
        return false;
    }
    if let Some(w) = app.get_webview_window("choix") {
        let _ = w.hide();
    }
    refresh(app);
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn both_sticks_short_opens_the_radial_long_hides_once_without_waiting_for_release() {
        let mut h = Hold::default();
        assert_eq!(h.step(false, 0), None);
        assert_eq!(h.step(true, 100), None);
        assert_eq!(h.step(true, 300), None);
        assert_eq!(h.step(false, 400), Some(Gesture::Short), "lache avant le delai : appui court");
        assert_eq!(h.step(false, 500), None);
        assert_eq!(h.step(true, 1000), None);
        assert_eq!(h.step(true, 1000 + LONG_PRESS - 1), None);
        assert_eq!(h.step(true, 1000 + LONG_PRESS), Some(Gesture::Long), "tenu : masque tout de suite");
        assert_eq!(h.step(true, 5000), None, "une seule fois");
        assert_eq!(h.step(false, 5100), None, "et rien au lacher");
        assert_eq!(h.step(true, 6000), None);
        h.reset();
        assert_eq!(h.step(false, 6100), None, "manette debranchee : rien ne part");
    }

    #[test]
    fn pressing_f2_or_both_sticks_again_closes_the_radial() {
        assert_eq!(radial_press(false, false), Radial::Open);
        assert_eq!(radial_press(true, false), Radial::Open, "pas encore a l'ecran : il s'ouvre");
        assert_eq!(radial_press(true, true), Radial::Close, "a l'ecran : il se referme, la main au jeu");
        assert_eq!(radial_press(false, true), Radial::Open, "le choix du personnage : rien ne se ferme (open_radial attend)");
        let clavier = include_str!("clavier.rs");
        assert!(clavier.contains("crate::manette::toggle_radial(&app, false);"));
        let me = include_str!("manette.rs");
        assert!(me.contains("matches!(gesture, Some(Gesture::Short) if radial_press(RADIAL.load(Relaxed), picking) == Radial::Close)"));
    }

    #[test]
    fn the_radial_has_its_own_help() {
        assert_eq!(help_ctx(false, true, true), "radial");
        assert_eq!(help_ctx(false, true, false), "pick");
        assert_eq!(help_ctx(true, false, false), "ctl");
        let s = Settings::default();
        assert!(help_shown(&s, 1, "radial", false, true), "comme le choix du personnage");
    }

    #[test]
    fn the_fullscreen_message_sits_at_the_top_and_the_question_in_the_middle() {
        let screen = crate::geometry::Rect { x: 100, y: 50, w: 2000, h: 1000 };
        assert_eq!(spot(screen, 400, 200, false), (900, 450));
        assert_eq!(spot(screen, 400, 200, true), (900, 90), "en haut, centre");
    }

    #[test]
    fn another_program_in_front_keeps_its_pad() {
        let front = |exe: &str, ours: bool| { let f = Some((exe.to_string(), ours)); move || f };
        assert!(!pick_hears(true, front("autre-jeu.exe", false)));
        assert!(!pick_hears(true, || None));
        assert!(pick_hears(true, front("", true)) && pick_hears(true, front("PathOfExileSteam.exe", false)));
        assert!(pick_hears(false, front("autre-jeu.exe", false)), "la question du personnage ne change pas");
    }

    /// Fin du premier tutoriel : la question du personnage attend que le mode edition soit vraiment ferme. Posee pendant sa fermeture,
    /// la fenetre du choix s'ouvrait puis perdait la main (le jeu reprend le focus a la fin) : l'aide manette restait sur « Selection ».
    #[test]
    fn after_the_tutorial_the_question_waits_for_the_edition_to_close() {
        assert!(!ask_now(true), "edition encore ouverte : plus tard");
        assert!(ask_now(false));
        let me = include_str!("manette.rs");
        assert!(me.contains("ASK_AFTER.store(true, Relaxed);"));
        let ed = include_str!("edition.rs");
        let close = &ed[ed.find("fn close(").unwrap()..];
        let (stop, after) = (close.find("EDITING.store(false, SeqCst);").unwrap(), close.find("manette::after_edition(&app);").unwrap());
        assert!(stop < after, "la question vient une fois l'edition finie");
    }

    #[test]
    fn the_tutorial_comes_first_then_the_character_question() {
        assert_eq!(question(false, true, 0, false), Ask::Tutorial, "premiere arrivee, aucun personnage connu");
        assert_eq!(question(false, false, 3, false), Ask::Tutorial);
        assert_eq!(question(true, true, 1, false), Ask::Character);
        assert_eq!(question(true, true, 0, false), Ask::Nothing);
        assert_eq!(question(true, false, 3, false), Ask::Nothing, "question coupee dans les reglages");
        // Juste apres le tutoriel : seulement s'il y a un vrai choix a faire.
        assert_eq!(question(true, true, 1, true), Ask::Nothing);
        assert_eq!(question(true, true, 2, true), Ask::Character);
    }

    #[test]
    fn no_window_is_created_before_the_app_is_ready() {
        // Creees par la configuration, les pages demandaient leurs reglages avant qu'ils existent : barre bloquee, pas de tutoriel.
        let conf: serde_json::Value = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        for w in conf["app"]["windows"].as_array().unwrap() {
            assert_eq!(w["create"], false, "{}", w["label"]);
            assert_eq!(w["visible"], false, "{}", w["label"]);
        }
    }

    #[test]
    fn every_window_may_talk_to_the_app() {
        let conf: serde_json::Value = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        let rights: serde_json::Value = serde_json::from_str(include_str!("../capabilities/default.json")).unwrap();
        let labels: Vec<_> = conf["app"]["windows"].as_array().unwrap().iter().map(|w| w["label"].clone()).collect();
        assert!(labels.iter().any(|l| l == "edition"));
        for l in labels {
            assert!(rights["windows"].as_array().unwrap().contains(&l), "{l}");
        }
    }

    #[test]
    fn the_help_follows_the_pad_the_context_and_its_two_switches() {
        let mut s = Settings::default();
        assert_eq!((s.hgame.as_str(), s.hctl.as_str()), ("compact", "normal"));
        assert!(!help_shown(&s, 0, "game", false, false), "sans manette");
        assert!(help_shown(&s, 1, "game", false, false));
        assert!(!help_shown(&s, 1, "game", true, false), "compagnon masque");
        assert!(!help_shown(&s, 1, "game", false, true), "jeu en arriere-plan");
        s.hgame = "off".into();
        assert!(!help_shown(&s, 2, "game", false, false));
        assert!(help_shown(&s, 2, "ctl", false, false), "les deux reglages sont separes");
        s.hgame = "compact".into();
        s.haide = false;
        assert!(!help_shown(&s, 2, "game", false, false) && !help_shown(&s, 2, "ctl", false, false), "retiree de cette configuration");
        assert!(help_shown(&s, 2, "pick", false, true), "le choix du personnage garde son mode d'emploi");
        assert_eq!((context(false, false), context(true, false), context(true, true)), ("game", "ctl", "pick"));
    }
}

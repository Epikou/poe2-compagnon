// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Manette, aide a l'ecran et fenetre « Quel personnage joues-tu ? ».
//! Les boutons sont seulement lus : rien n'est jamais envoye a la manette ni au jeu.

use crate::commands::{self, Shared};
use crate::settings::Settings;
use serde::Serialize;
use std::sync::atomic::{AtomicBool, AtomicU8, Ordering::Relaxed};
use tauri::{AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, WebviewWindow};

/// Manette branchee : 0 aucune, 1 PlayStation, 2 Xbox (ou compatible).
static KIND: AtomicU8 = AtomicU8::new(0);
/// Start + Select : le joueur est aux commandes du compagnon.
static ACTIVE: AtomicBool = AtomicBool::new(false);
/// La fenetre du choix du personnage est ouverte.
static PICKING: AtomicBool = AtomicBool::new(false);
/// Cette fenetre demande ou est le journal du jeu : tutoriel et personnage attendent.
static LOG: AtomicBool = AtomicBool::new(false);
/// Le joueur a masque le compagnon (L3 + R3 ou menu de la barre des taches).
pub static HIDDEN: AtomicBool = AtomicBool::new(false);
/// Le compagnon s'efface parce que le jeu n'est pas au premier plan.
pub static AWAY: AtomicBool = AtomicBool::new(true);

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
    kind != 0 && wanted && !hidden && (!away || ctx == "pick")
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

fn help() -> Help {
    Help { kind: kind_name(), ctx: context(ACTIVE.load(Relaxed), PICKING.load(Relaxed)) }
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
        let kind = if crate::clavier::pad_input() || h.ctx == "pick" { KIND.load(Relaxed) } else { 0 };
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

/// Fin des commandes a la manette sans rendre la main au jeu : une de nos fenetres va la prendre.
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

/// Start + Select : focus sur un bouton du compagnon, puis le stick passe de bouton en bouton.
#[cfg(windows)]
pub fn watch(app: AppHandle) {
    use crate::native::pad;
    use std::time::{Duration, Instant};
    const MOVES: [(u32, &str); 4] = [(pad::UP, "up"), (pad::DOWN, "down"), (pad::LEFT, "left"), (pad::RIGHT, "right")];
    const KEYS: [(u32, &str); 4] = [(pad::A, "ok"), (pad::B, "back"), (pad::LB, "tabprev"), (pad::RB, "tabnext")];
    std::thread::spawn(move || {
        let mut before = 0u32;
        let mut repeat = Instant::now();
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
            // Les deux combinaisons, telles que le joueur les a reglees (0 : desactivee) ; jamais pendant qu'il en choisit une.
            let (combo, sticks) = if capturing() { (0, 0) } else { combos(&app) };
            let Some((_, now)) = read else {
                before = 0;
                if ACTIVE.load(Relaxed) {
                    set_active(&app, false);
                }
                std::thread::sleep(Duration::from_millis(1000));
                continue;
            };
            let pressed = now & !before;
            let (active, picking) = (ACTIVE.load(Relaxed), PICKING.load(Relaxed));
            // Un vrai bouton (ou le stick pousse franchement) : la manette redevient l'appareil du joueur.
            if pressed != 0 && !AWAY.load(Relaxed) {
                crate::clavier::pad_pressed();
            }
            if crate::edition::editing() {
                // Mode edition (le menu) : la souris et le clavier ; Start + Select en sort, comme Echap (il demande si rien n'est enregistre).
                if combo != 0 && now & combo == combo && before & combo != combo {
                    let _ = app.emit_to("edition", "edition-pad", "quit");
                }
                // L3 + R3 : le tutoriel l'attend ; rien n'est masque pendant l'edition.
                if sticks != 0 && now & sticks == sticks && before & sticks != sticks {
                    let _ = app.emit_to("edition", "edition-touche", "hide");
                }
                // A / ✕ : valide une etape du tutoriel ; B / ○ : comme Echap (ferme ce qui est ouvert, sinon sort). Pas pendant le choix d'un raccourci.
                if !capturing() && combo & pad::A == 0 && pressed & pad::A != 0 {
                    let _ = app.emit_to("edition", "edition-touche", "valider");
                }
                if !capturing() && combo & pad::B == 0 && pressed & pad::B != 0 && now & !pad::B & combo == 0 {
                    let _ = app.emit_to("edition", "edition-pad", "back");
                }
            } else if AWAY.load(Relaxed) && !active && !picking {
                // Un autre jeu ou programme est devant : la manette ne nous concerne pas.
            } else if picking {
                if pressed != 0 && pick_hears(asking_log(), crate::native::foreground) {
                    for (bit, name) in MOVES.iter().chain(&KEYS) {
                        if pressed & bit != 0 {
                            let _ = app.emit("pick-pad", name);
                        }
                    }
                }
            } else if combo != 0 && now & combo == combo && before & combo != combo {
                // Start + Select : ouvre directement le mode edition (le menu), sans passer par la roue.
                if active {
                    set_active(&app, false);
                }
                let a = app.clone();
                std::thread::spawn(move || {
                    let _ = crate::edition::open(&a, 0);
                });
            } else if sticks != 0 && now & sticks == sticks && before & sticks != sticks {
                // L3 + R3 : affiche ou masque le compagnon.
                if active {
                    set_active(&app, false);
                }
                crate::toggle_overlay(&app);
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

/// Les deux combinaisons reglees : mode edition (Start + Select), masquer (L3 + R3).
#[cfg(windows)]
fn combos(app: &AppHandle) -> (u32, u32) {
    let state = app.state::<Shared>();
    let a = state.lock().unwrap_or_else(|p| p.into_inner());
    let bits = |c: &str| crate::settings::pad_combo(c).map_or(0, |[x, y]| crate::native::pad::bit(x) | crate::native::pad::bit(y));
    (bits(&a.settings.keys.pad_edit), bits(&a.settings.keys.pad_hide))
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
            let _ = app.emit_to("choix", "pick-open", ());
        }
        _ => {}
    }
}

/// Journal introuvable : la fenetre du milieu, tout de suite, meme jeu ferme.
pub fn ask_log(app: &AppHandle) {
    LOG.store(true, Relaxed);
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

/// Le tutoriel vient d'etre ferme.
#[tauri::command]
pub fn tuto_done(app: AppHandle) {
    ask(&app, true);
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

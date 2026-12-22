// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Mode edition : une seule fenetre, de la taille de l'ecran du jeu, ou le joueur dispose ses panneaux.
//! Pendant ce temps les vrais panneaux sont caches et rien ne change ; rien n'est enregistre avant « Enregistrer ».

use crate::commands::{self, Shared};
use crate::geometry::Rect;
use crate::settings::Settings;
use crate::{disposition, manette, native};
use serde_json::{json, Value};
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering::{Relaxed, SeqCst}};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, State, WebviewWindow};

/// Le mode edition est ouvert (de la demande jusqu'au retour des panneaux).
static EDITING: AtomicBool = AtomicBool::new(false);
/// Sa page est dessinee : la fenetre peut se montrer.
static READY: AtomicBool = AtomicBool::new(false);
/// Il se ferme deja.
static CLOSING: AtomicBool = AtomicBool::new(false);
/// Numero de l'ouverture en cours.
static SESSION: AtomicU64 = AtomicU64::new(0);
/// Panneau d'ou il a ete ouvert.
static FROM: AtomicU32 = AtomicU32::new(0);
/// Mesures de suite sans le jeu ni nous au premier plan.
static AWAY: AtomicU32 = AtomicU32::new(0);
/// La prochaine ouverture montre le tutoriel (premier lancement).
static TUTO: AtomicBool = AtomicBool::new(false);

/// Au-dela, la page ne repondra plus : le joueur retrouve ses panneaux.
const TOO_LONG: Duration = Duration::from_secs(10);

pub fn editing() -> bool {
    EDITING.load(SeqCst)
}

fn window(app: &AppHandle) -> Result<WebviewWindow, String> {
    app.get_webview_window("edition").ok_or_else(|| "fenetre absente".to_string())
}

/// Ce que la page recoit. `pad` : une manette est branchee. Places en pixels reels de l'ecran.
fn opening(s: &Settings, kind: &str, screen: Rect, scale: f64, id: u32, tuto: bool) -> Value {
    json!({
        "tuto": tuto,
        "settings": s,
        "place": s.place,
        "pad": kind != "none",
        "kind": kind,
        "screen": { "x": screen.x, "y": screen.y, "w": screen.w, "h": screen.h },
        "scale": scale,
        "id": id,
    })
}

/// Faut-il montrer (`true`) ou cacher (`false`) la fenetre ? `away` : mesures de suite avec un autre programme devant.
/// `running` : le jeu tourne (demande seulement au moment de cacher).
fn turn(ready: bool, visible: bool, away: u32, running: impl FnOnce() -> bool) -> Option<bool> {
    match (ready, visible) {
        (true, false) if away == 0 => Some(true),
        // Deux mesures : un changement de fenetre passe par un instant sans premier plan.
        // Sans le jeu, rien ne la ramenerait : elle reste.
        (true, true) if away >= 2 && running() => Some(false),
        _ => None,
    }
}

/// Exactement l'ecran. La place d'abord : sur un ecran au zoom different, Windows change la taille en route.
fn cover(win: &WebviewWindow, screen: Rect) {
    for _ in 0..2 {
        let _ = win.set_position(PhysicalPosition::new(screen.x, screen.y));
        let _ = win.set_size(PhysicalSize::new(screen.w, screen.h));
    }
}

/// Ouvre le mode edition : les panneaux, l'aide et les reglages se cachent, la page dessine, puis appelle `edit_ready`.
#[tauri::command]
pub fn edit_start(app: AppHandle, id: u32) -> Result<(), String> {
    open(&app, id)
}

/// Ouvre le mode edition, qui est aussi le menu (roue d'un panneau, manette, icone de la barre des taches).
pub fn open(app: &AppHandle, id: u32) -> Result<(), String> {
    let app = app.clone();
    let state = app.state::<Shared>();
    let win = window(&app)?;
    if EDITING.swap(true, SeqCst) {
        return Ok(());
    }
    READY.store(false, SeqCst);
    CLOSING.store(false, SeqCst);
    AWAY.store(0, SeqCst);
    FROM.store(id, SeqCst);
    let session = SESSION.fetch_add(1, SeqCst) + 1;
    commands::hide_popup(app.clone(), app.state(), app.state());
    manette::release(&app);
    for w in commands::bars(&app) {
        let _ = w.hide();
    }
    manette::refresh(&app);
    let (screen, scale) = commands::bar_screen(&app);
    let _ = win.set_always_on_top(true);
    cover(&win, screen);
    let settings = state.lock().unwrap_or_else(|p| p.into_inner()).settings.clone();
    if let Err(e) = app.emit_to("edition", "edition-open", opening(&settings, manette::kind_name(), screen, scale, id, TUTO.swap(false, SeqCst))) {
        close(&app);
        return Err(e.to_string());
    }
    std::thread::spawn(move || {
        std::thread::sleep(TOO_LONG);
        if SESSION.load(SeqCst) == session && !READY.load(SeqCst) {
            close(&app);
        }
    });
    Ok(())
}

/// Ouvre le mode edition avec le tutoriel par-dessus (premier lancement) : il ne change rien, il montre.
pub fn open_tuto(app: &AppHandle) -> Result<(), String> {
    if editing() {
        return Ok(());
    }
    TUTO.store(true, SeqCst);
    let r = open(app, 0);
    if r.is_err() {
        TUTO.store(false, SeqCst);
    }
    r
}

/// Tout est dessine : la fenetre se montre et prend le clavier.
#[tauri::command]
pub fn edit_ready(app: AppHandle) -> Result<(), String> {
    if !editing() || CLOSING.load(SeqCst) {
        return Ok(());
    }
    let win = window(&app)?;
    READY.store(true, SeqCst);
    AWAY.store(0, SeqCst);
    win.show().map_err(|e| e.to_string())?;
    let _ = win.set_focus();
    Ok(())
}

/// Enregistre tout d'un coup. Refuse (donnees illisibles, disque plein) : rien ne change et l'edition reste ouverte.
#[tauri::command]
pub fn edit_save(app: AppHandle, state: State<'_, Shared>, edited: Value) -> Result<(), String> {
    if !editing() || CLOSING.load(SeqCst) {
        return Err("edition fermee".into());
    }
    {
        let mut a = state.lock().unwrap_or_else(|p| p.into_inner());
        let place = a.place();
        let before = a.settings.clone();
        disposition::apply_edit(&mut a.settings, edited, crate::clavier::pad_input(), place)?;
        if let Err(e) = a.save_settings() {
            a.settings = before;
            return Err(e.to_string());
        }
    }
    close(&app);
    Ok(())
}

/// Ferme sans rien enregistrer.
#[tauri::command]
pub fn edit_cancel(app: AppHandle) {
    close(&app);
}

/// La fenetre est fermee de force (Alt+F4) : comme annuler.
pub fn abandon(app: &AppHandle) {
    close(app);
}

/// Fin de l'edition : rattrape ce qui a change entre-temps, remet les panneaux puis rouvre les reglages.
fn close(app: &AppHandle) {
    if !editing() || CLOSING.swap(true, SeqCst) {
        return;
    }
    let app = app.clone();
    // Hors de la commande : des fenetres de panneaux peuvent etre a creer.
    std::thread::spawn(move || {
        let (settings, snapshot, in_game) = {
            let state = app.state::<Shared>();
            let mut a = state.lock().unwrap_or_else(|p| p.into_inner());
            a.catch_up();
            a.follow_input(crate::clavier::pad_input());
            (a.settings.clone(), a.snapshot(), a.in_game())
        };
        let _ = app.emit("characters-changed", ());
        let _ = app.emit("settings-changed", &settings);
        let _ = app.emit("snapshot", &snapshot);
        commands::sync_panels(&app);
        commands::place_all(&app);
        // « Toujours au-dessus du jeu » change seulement a l'enregistrement.
        let _ = commands::set_always_on_top(app.clone(), settings.ontop);
        let front = native::foreground();
        let show = native::should_show(settings.gameonly, front.as_ref().map(|f| f.0.as_str()), front.as_ref().is_some_and(|f| f.1), in_game);
        // Les panneaux reviennent : le compagnon n'est plus masque (sinon l'aide manette et l'icone resteraient cachees avec des panneaux visibles).
        manette::HIDDEN.store(false, Relaxed);
        if show {
            for w in commands::bars(&app) {
                let _ = w.show();
            }
        }
        if let Ok(w) = window(&app) {
            let _ = w.hide();
        }
        // La manette et le clavier reviennent au jeu (○ comme Echap ou Enregistrer) ; sans jeu ouvert, rien ne change.
        native::focus_game();
        READY.store(false, SeqCst);
        EDITING.store(false, SeqCst);
        // Fin de l'edition : retour direct au jeu, sans rouvrir les reglages (la question d'apres le tutoriel vient maintenant).
        manette::after_edition(&app);
    });
}

/// La fenetre s'efface quand un programme autre que le jeu ou nous est devant, et revient avec eux.
pub fn follow_foreground(app: &AppHandle, ours: bool) {
    let away = if ours { 0 } else { AWAY.load(SeqCst).saturating_add(1) };
    AWAY.store(away, SeqCst);
    let Ok(win) = window(app) else { return };
    let ready = READY.load(SeqCst) && !CLOSING.load(SeqCst);
    match turn(ready, win.is_visible().unwrap_or(false), away, native::game_running) {
        Some(true) => come_back(app),
        Some(false) => {
            let _ = win.hide();
        }
        None => {}
    }
}

/// Remontre la fenetre d'edition et lui rend le clavier (retour au jeu, ou menu de la barre des taches).
pub fn come_back(app: &AppHandle) {
    if !READY.load(SeqCst) || CLOSING.load(SeqCst) {
        return;
    }
    AWAY.store(0, SeqCst);
    if let Ok(win) = window(app) {
        let _ = win.show();
        let _ = win.set_focus();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_window_leaves_with_the_game_and_comes_back_with_it() {
        let game = || true;
        assert_eq!(turn(false, false, 0, game), None, "page pas encore dessinee");
        assert_eq!(turn(true, false, 0, game), Some(true));
        assert_eq!(turn(true, true, 0, game), None);
        assert_eq!(turn(true, true, 1, game), None, "un instant sans premier plan");
        assert_eq!(turn(true, true, 2, game), Some(false));
        assert_eq!(turn(true, false, 5, game), None, "elle attend le retour du jeu");
    }

    #[test]
    fn without_the_game_the_window_stays_since_nothing_would_bring_it_back() {
        assert_eq!(turn(true, true, 2, || false), None);
        assert_eq!(turn(true, true, 50, || false), None);
    }

    #[test]
    fn the_page_gets_everything_it_needs_in_real_pixels() {
        let mut s = Settings { place: "town".into(), input: "mouse".into(), ..Settings::default() };
        s.confs.insert("mouse/map".into(), disposition::conf_of(&s));
        let d = opening(&s, "ps", Rect { x: -1920, y: 0, w: 1920, h: 1080 }, 1.25, 3, true);
        assert_eq!((d["place"].as_str(), d["kind"].as_str(), d["pad"].as_bool(), d["id"].as_u64()), (Some("town"), Some("ps"), Some(true), Some(3)));
        assert_eq!(d["screen"], json!({ "x": -1920, "y": 0, "w": 1920, "h": 1080 }));
        assert_eq!(d["scale"], 1.25);
        assert!(d["settings"]["confs"]["mouse/map"]["main"].is_object());
        assert_eq!(opening(&s, "none", Rect { x: 0, y: 0, w: 1, h: 1 }, 1.0, 0, false)["pad"], false);
    }
}

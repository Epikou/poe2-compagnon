// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
#![recursion_limit = "512"]
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod characters;
mod clavier;
mod commands;
mod disposition;
mod edition;
mod geometry;
mod icone;
mod logpath;
mod manette;
mod marge;
mod media;
mod ninja;
mod native;
mod plein_ecran;
mod settings;
mod timefmt;
mod update;

use commands::{App, Paths, Shared};
use plein_ecran::{shrunk, Act, Screen, Seen};
use std::path::PathBuf;
use std::sync::atomic::Ordering::Relaxed;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager};

fn data_dir(app: &AppHandle) -> PathBuf {
    let bundled = app.path().resource_dir().map(|d| d.join("data")).unwrap_or_default();
    if bundled.join("zones.json").is_file() {
        return bundled;
    }
    // En developpement, les donnees sont a la racine du depot.
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../data")
}

pub(crate) fn toggle_overlay(app: &AppHandle) {
    if edition::editing() {
        // Les panneaux attendent la fin de l'edition ; si sa fenetre s'etait effacee, elle revient.
        edition::come_back(app);
        return;
    }
    let bars = commands::bars(app);
    let visible = bars.iter().any(|w| w.is_visible().unwrap_or(true));
    manette::HIDDEN.store(visible, Relaxed);
    for w in &bars {
        let _ = if visible { w.hide() } else { w.show() };
    }
    // Les reglages ouverts reviennent avec le compagnon ; une bulle ou le recit se ferment.
    let kept = commands::popup_stays(app);
    if let Some(p) = app.get_webview_window("popup") {
        if visible {
            let _ = p.hide();
        } else if kept {
            commands::popup_back(app);
        }
    }
    if visible && !kept {
        let _ = app.emit("popup-closed", ());
    }
    manette::refresh(app);
}

fn tray(app: &AppHandle) -> tauri::Result<()> {
    let toggle = MenuItem::with_id(app, "toggle", "Show / Hide", true, None::<&str>)?;
    let settings = MenuItem::with_id(app, "settings", "Settings", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&toggle, &settings, &quit])?;
    let mut builder = TrayIconBuilder::new().tooltip(native::app_name()).menu(&menu).on_menu_event(|app, event| match event.id.as_ref() {
        "toggle" => toggle_overlay(app),
        // Les reglages sont le mode edition : il s'ouvre sur le panneau principal.
        "settings" => {
            let _ = edition::open(app, 0);
        }
        "quit" => app.exit(0),
        _ => {}
    });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}

/// Attente entre la fin du chargement et le tutoriel ou la question : une seconde environ, en comptant les tours de boucle (500 ms).
const ARRIVAL: Duration = Duration::from_millis(450);

/// Suit le journal du jeu : un sondage toutes les 500 ms, et un rappel par minute pour la duree.
fn watch(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last_emit = Instant::now();
        // Application ouverte alors que le joueur est deja en jeu : comme s'il venait d'arriver.
        let (already_in, missing) = {
            let state = app.state::<Shared>();
            let a = state.lock().unwrap_or_else(|p| p.into_inner());
            (a.in_game(), a.log_missing())
        };
        let mut hunt = logpath::Hunt::new(missing, Instant::now());
        let mut ask_at = already_in.then(|| Instant::now() + ARRIVAL);
        let mut screen = Screen::default();
        let mut opened: Option<Instant> = None;
        let mut pad = disposition::Steady::new(manette::plugged(), Instant::now());
        // La disposition montree : manette ou clavier et souris (le dernier appareil utilise, manette branchee).
        let mut shown_input: Option<bool> = None;
        loop {
            std::thread::sleep(Duration::from_millis(500));
            let state = app.state::<Shared>();
            let editing = edition::editing();
            let (tick, snapshot, settings) = {
                let mut a = state.lock().unwrap_or_else(|p| p.into_inner());
                let tick = a.tick(editing);
                // Ville ou map, manette branchee ou debranchee : la configuration voulue prend la place (jamais pendant un glisser ni l'edition).
                // Tant que la manette n'est pas sure, seul l'endroit compte.
                // Le journal dit si la boutique ou le clavier du jeu sont ouverts : la disposition n'y change pas.
                let log = a.snapshot();
                clavier::from_log(log.shop, log.virtual_keyboards);
                let plugged = pad.see(manette::plugged(), Instant::now()).map(|p| p && clavier::pad_input());
                let held = editing || commands::moving();
                let swapped = match plugged {
                    _ if held => false,
                    Some(p) => a.follow_input(p),
                    None => a.follow_place(),
                };
                let settings = (tick.settings_changed || swapped).then(|| a.settings.clone());
                (tick, a.snapshot(), settings)
            };
            // Manette posee pour le clavier (ou reprise) : l'aide manette et l'icone du compagnon suivent.
            let input = clavier::pad_input();
            if shown_input.replace(input) != Some(input) && !editing {
                manette::refresh(&app);
            }
            let (alerts, changed) = (tick.alerts, tick.changed);
            if let Some(settings) = settings {
                // Autre profil : dit avant les reglages, les pages oublient ce qu'elles gardaient du precedent (pas au simple passage ville / map).
                if tick.settings_changed {
                    let _ = app.emit("characters-changed", ());
                }
                let _ = app.emit("settings-changed", &settings);
                commands::sync_panels(&app);
                commands::place_all(&app);
                // L'aide manette fait partie de la configuration : montree ou cachee selon elle.
                manette::refresh(&app);
            }
            // Premier lancement : la langue avant tout (journal, tutoriel, personnage attendent).
            let lang_first = { let a = state.lock().unwrap_or_else(|p| p.into_inner()); manette::must_ask_lang(&a.settings) };
            if lang_first {
                if manette::choice_ready() && !editing {
                    manette::ask_lang(&app);
                }
            } else {
                hunt_log(&app, &mut hunt, editing);
            }
            if tick.arrived {
                ask_at = Some(Instant::now() + ARRIVAL);
            }
            if tick.out {
                // Retour a l'ecran des personnages : la question attendra la prochaine arrivee en jeu.
                (ask_at, opened) = (None, None);
                screen.reset();
                manette::withdraw(&app);
            }
            // On n'interrompt pas ce que le joueur fait ailleurs : tutoriel et question s'affichent quand le jeu est devant.
            let place = native::foreground();
            let seen = Seen {
                front: place.as_ref().is_some_and(|f| native::is_game(&f.0)),
                exclusive: native::exclusive_fullscreen(),
                reduced: shrunk(opened.map(|t| t.elapsed()), native::game_minimized()),
                // L'edition et la question du journal passent avant ; tutoriel et personnage attendent leur tour.
                due: ask_at.is_some_and(|t| Instant::now() >= t) && manette::pages_ready() && !editing && !manette::asking_log() && !lang_first,
                retry: manette::RETRY.swap(false, Relaxed),
            };
            match screen.next(seen) {
                Act::Ask => {
                    manette::ask(&app, false);
                    (ask_at, opened) = (None, Some(Instant::now()));
                }
                Act::Warn => {
                    manette::warn_fullscreen(&app);
                }
                Act::Replace => {
                    commands::hide_popup(app.clone(), app.state(), app.state());
                    manette::conceal(&app);
                    manette::warn_fullscreen(&app);
                    (ask_at, opened) = (Some(Instant::now()), None);
                }
                Act::Clear => manette::withdraw(&app),
                Act::Nothing => {}
            }
            if changed || last_emit.elapsed() >= Duration::from_secs(60) {
                last_emit = Instant::now();
                let _ = app.emit("snapshot", &snapshot);
            }
            if !alerts.is_empty() {
                let _ = app.emit("alerts", &alerts);
            }
        }
    });
}

/// Le journal du jeu manque : on le dit une fois au joueur, et on continue de le chercher.
fn hunt_log(app: &AppHandle, hunt: &mut logpath::Hunt, editing: bool) {
    let state = app.state::<Shared>();
    let (missing, saved, current) = {
        let a = state.lock().unwrap_or_else(|p| p.into_inner());
        (a.log_missing(), a.settings.log_path.clone(), a.log().map(PathBuf::from))
    };
    let todo = hunt.next(missing, manette::choice_ready() && !editing, Instant::now());
    if todo.found {
        let _ = app.emit("log-found", ());
    }
    if todo.open {
        manette::ask_log(app);
    }
    // Pendant l'edition, rien ne doit changer sous les yeux du joueur : la recherche attend.
    if todo.search && !editing {
        // Le disque d'abord, le verrou ensuite. Le meme fichier revenu est repris tout seul par sa lecture.
        if let Some(log) = logpath::choose(saved.as_deref(), logpath::detect).filter(|p| current.as_ref() != Some(p)) {
            let mut a = state.lock().unwrap_or_else(|p| p.into_inner());
            a.take_log(log);
            commands::announce_character(app, a);
        }
    }
}

/// Cache le compagnon quand le jeu n'est pas au premier plan (si le reglage le demande), le remontre ensuite.
fn watch_foreground(app: AppHandle) {
    std::thread::spawn(move || {
        // Les fenetres naissent cachees : elles se montrent une fois le joueur en jeu.
        let mut hidden_by_us = true;
        let mut away = 2u32;
        loop {
            std::thread::sleep(Duration::from_millis(250));
            let (game_only, in_game) = {
                let state = app.state::<Shared>();
                let a = state.lock().unwrap_or_else(|p| p.into_inner());
                (a.settings.gameonly, a.in_game())
            };
            let front = native::foreground();
            let show = native::should_show(game_only, front.as_ref().map(|f| f.0.as_str()), front.as_ref().is_some_and(|f| f.1), in_game);
            // Deux mesures de suite avant de cacher : un changement de fenetre passe par un instant sans premier plan.
            away = if show { 0 } else { away + 1 };
            if manette::AWAY.swap(away >= 2, Relaxed) != (away >= 2) {
                manette::refresh(&app);
            }
            if edition::editing() {
                // Les panneaux restent caches ; la fenetre d'edition s'efface et revient avec le jeu.
                hidden_by_us = true;
                edition::follow_foreground(&app, front.as_ref().is_some_and(|f| f.1 || native::is_game(&f.0)));
                continue;
            }
            let bars = commands::bars(&app);
            let popup = app.get_webview_window("popup");
            if away >= 2 && (!hidden_by_us || !in_game) && bars.iter().chain(&popup).any(|w| w.is_visible().unwrap_or(false)) {
                hidden_by_us = true;
                for w in &bars {
                    let _ = w.hide();
                }
                if let Some(p) = &popup {
                    let _ = p.hide();
                }
                // Reglages et tutoriel reviendront avec les panneaux : seul le joueur les ferme. Une bulle ou le recit se ferment.
                if !commands::popup_stays(&app) {
                    let _ = app.emit("popup-closed", ());
                }
            } else if show && hidden_by_us && !manette::HIDDEN.load(Relaxed) {
                // Un compagnon que le joueur a masque reste masque.
                hidden_by_us = false;
                for w in &bars {
                    let _ = w.show();
                }
                commands::popup_back(&app);
            }
        }
    });
}

/// Repere de cette edition.
#[used]
static EDITION: [u8; 12] = *b"1de5698a1a1a";

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        // Les fichiers du PC que lit le lecteur media : seulement ceux des dossiers que le joueur lui a donnes.
        .register_uri_scheme_protocol("media", |_ctx, request| media::serve(&request))
        .setup(|app| {
            let handle = app.handle().clone();
            media::watch_game(handle.clone());
            let dir = handle.path().app_data_dir()?;
            let paths = Paths {
                data: data_dir(&handle),
                settings: dir.join("settings.json"),
                progress: dir.join("progress.json"),
                build: dir.join("build.json"),
                journal: dir.join("sessions.jsonl"),
            };
            let mut state = App::new(paths);
            if state.settings.input == "new" {
                // Premier lancement : la disposition de depart, calculee pour cet ecran.
                let (screen, dpi) = commands::main_screen(&handle);
                state.settings = disposition::start_settings(&state.settings, manette::plugged_at_start(), screen, dpi);
                let _ = state.save_settings();
            }
            let ontop = state.settings.ontop;
            app.manage(Mutex::new(state));
            app.manage(commands::PopupRequest::default());
            app.manage(update::Pending::default());
            app.manage(commands::DragSession::default());
            // Les fenetres seulement maintenant : leurs pages demandent aussitot les reglages, qui doivent exister.
            for config in app.config().app.windows.clone() {
                tauri::WebviewWindowBuilder::from_config(&handle, &config)?.build()?;
            }
            for label in ["overlay", "popup", "aide", "choix", "edition"] {
                if let Some(w) = handle.get_webview_window(label) {
                    commands::hide_from_switcher(&w);
                }
            }
            if let Some(win) = handle.get_webview_window("overlay") {
                let _ = win.set_always_on_top(ontop);
            }
            icone::create(&handle, ontop);
            commands::place_all(&handle);
            commands::sync_panels(&handle);
            tray(&handle)?;
            update::watch(handle.clone());
            watch_foreground(handle.clone());
            manette::watch(handle.clone());
            clavier::watch(handle.clone());
            marge::watch();
            watch(handle);
            Ok(())
        })
        .on_window_event(|window, event| {
            // Alt+F4 : celles que le joueur a ouvertes se cachent, les autres restent ; aucune ne meurt (rien ne la recreerait).
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let app = window.app_handle();
                match window.label() {
                    "edition" => edition::abandon(app),
                    "choix" => manette::dismiss(app),
                    "popup" => commands::hide_popup(app.clone(), app.state(), app.state()),
                    _ => {}
                }
                api.prevent_close();
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_snapshot,
            media::media_files,
            media::media_keyboard,
            manette::pad_held,
            media::media_spotify,
            media::media_remote,
            commands::get_settings,
            commands::save_settings,
            commands::detect_log_path,
            commands::set_log_path,
            commands::import_build,
            commands::clear_build,
            commands::app_version,
            commands::fit_window,
            commands::move_window_by,
            commands::end_move,
            commands::reset_positions,
            commands::reset_to_start,
            commands::list_characters,
            commands::pick_character,
            commands::set_character_own,
            commands::set_character_build,
            commands::forget_character,
            commands::get_autostart,
            commands::check_step,
            commands::reset_help,
            manette::pad_state,
            manette::pick_ready,
            manette::pick_close,
            manette::radial_pick,
            manette::page_ready,
            manette::tuto_done,
            manette::tuto_seen,
            manette::tuto_actif,
            manette::lang_pick,
            manette::fullscreen_done,
            commands::set_autostart,
            commands::set_always_on_top,
            commands::show_popup,
            commands::popup_ready,
            commands::hide_popup,
            commands::popup_drag,
            commands::open_link,
            commands::use_default_build,
            commands::credits,
            commands::drag_start,
            edition::edit_start,
            edition::edit_ready,
            edition::edit_save,
            edition::edit_cancel,
            update::check_update,
            update::install_update,
        ])
        .run(tauri::generate_context!())
        .expect("erreur au lancement du compagnon");
}

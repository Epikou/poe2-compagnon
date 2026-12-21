// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! L'icone du compagnon, en jaune : au clavier et a la souris seulement (a la manette, Start + Select ouvre le menu).
//! Ce n'est pas un panneau : un clic ouvre le mode edition ; elle se deplace et se redimensionne dans le mode edition.

use crate::commands::Shared;
use crate::settings::Settings;
use tauri::{AppHandle, Manager, WebviewWindow};

pub const LABEL: &str = "icone";

/// L'icone a-t-elle sa place maintenant ? Le joueur peut la masquer ; a la manette, jamais.
pub fn wanted(s: &Settings, pad: bool) -> bool {
    s.icone.on && !pad
}

/// Cree la fenetre de l'icone, cachee (au lancement, hors d'une commande).
pub fn create(app: &AppHandle, ontop: bool) -> Option<WebviewWindow> {
    if let Some(w) = app.get_webview_window(LABEL) {
        return Some(w);
    }
    let built = tauri::WebviewWindowBuilder::new(app, LABEL, tauri::WebviewUrl::App("icone.html".into()))
        .title(crate::native::app_name())
        .inner_size(40.0, 40.0)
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
        .additional_browser_args(crate::commands::BROWSER_ARGS)
        .build()
        .ok()?;
    crate::commands::hide_from_switcher(&built);
    Some(built)
}

/// Montre ou cache l'icone : avec les panneaux, au clavier et a la souris, hors du mode edition.
pub fn show(app: &AppHandle) {
    let Some(w) = app.get_webview_window(LABEL) else { return };
    let want = {
        let state = app.state::<Shared>();
        let a = state.lock().unwrap_or_else(|p| p.into_inner());
        wanted(&a.settings, crate::clavier::pad_input())
    };
    let panels = crate::commands::overlay(app).is_ok_and(|o| o.is_visible().unwrap_or(false));
    let on = want && panels && !crate::edition::editing() && !crate::manette::HIDDEN.load(std::sync::atomic::Ordering::Relaxed);
    if w.is_visible().unwrap_or(false) != on {
        if on {
            crate::commands::place_one(app, &w);
            let _ = w.show();
        } else {
            let _ = w.hide();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_icon_is_for_the_keyboard_and_mouse_only_and_can_be_hidden() {
        let mut s = Settings::default();
        assert!(wanted(&s, false));
        assert!(!wanted(&s, true), "a la manette : Start + Select");
        s.icone.on = false;
        assert!(!wanted(&s, false));
    }
}

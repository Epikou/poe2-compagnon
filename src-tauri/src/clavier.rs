// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Le clavier : la touche du mode edition (F2), celle qui masque le compagnon (F3), et le dernier appareil utilise
//! quand une manette est branchee (la manette, ou le clavier et la souris).
//! Ecoute passive : l'etat de quelques touches seulement, jamais une saisie ; rien n'est envoye au jeu.

use crate::commands::Shared;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering::Relaxed};
use tauri::{AppHandle, Manager};

/// Les touches qui disent « je joue au clavier » : Espace, Z Q S D et W A S D (deplacements), A E et Q E (competences).
pub const PLAY_KEYS: [char; 8] = [' ', 'Z', 'Q', 'S', 'D', 'W', 'A', 'E'];

/// Manette branchee, mais le joueur s'est remis au clavier et a la souris.
static KEYBOARD: AtomicBool = AtomicBool::new(false);
/// La boutique est ouverte (le journal le dit) : on y tape, la disposition ne change pas.
static SHOP: AtomicBool = AtomicBool::new(false);
/// Le jeu a ouvert son clavier a l'ecran : on tape a la manette, jusqu'a ce qu'elle soit retouchee.
static TYPING: AtomicBool = AtomicBool::new(false);
/// Le dernier compte des claviers a l'ecran (u32::MAX : pas encore lu).
static SEEN: AtomicU32 = AtomicU32::new(u32::MAX);

/// La disposition affichee est-elle celle de la manette ? Sans manette, jamais.
pub fn pad_input() -> bool {
    crate::manette::plugged() && !KEYBOARD.load(Relaxed)
}

/// Le dernier appareil, apres un appui. `keyboard` : on est au clavier ; `key` : une touche de jeu ; `pad` : un bouton de la manette.
/// Dans la boutique, rien ne change ; clavier du jeu ouvert, seule la manette compte.
pub fn next(keyboard: bool, key: bool, pad: bool, shop: bool, typing: bool) -> bool {
    if shop {
        keyboard
    } else if pad {
        false
    } else if key && !typing {
        true
    } else {
        keyboard
    }
}

/// Ce que le journal vient de dire : boutique ouverte, nombre de claviers a l'ecran ouverts.
pub fn from_log(shop: bool, keyboards: u32) {
    SHOP.store(shop, Relaxed);
    let before = SEEN.swap(keyboards, Relaxed);
    if before != u32::MAX && before != keyboards {
        TYPING.store(true, Relaxed);
    }
}

/// Un bouton de la manette : le clavier du jeu est ferme, et la manette reprend (sauf dans la boutique).
pub fn pad_pressed() {
    let k = KEYBOARD.load(Relaxed);
    KEYBOARD.store(next(k, false, true, SHOP.load(Relaxed), TYPING.load(Relaxed)), Relaxed);
    TYPING.store(false, Relaxed);
}

/// Une manette vient d'arriver : elle prend la place, comme avant.
pub fn pad_arrived() {
    KEYBOARD.store(false, Relaxed);
}

fn key_pressed() {
    let k = KEYBOARD.load(Relaxed);
    KEYBOARD.store(next(k, true, false, SHOP.load(Relaxed), TYPING.load(Relaxed)), Relaxed);
}

/// Les codes des touches a surveiller : mode edition, masquer, puis les touches de jeu.
fn codes(app: &AppHandle) -> (Option<i32>, Option<i32>) {
    let state = app.state::<Shared>();
    let a = state.lock().unwrap_or_else(|p| p.into_inner());
    (crate::settings::key_code(&a.settings.keys.edit), crate::settings::key_code(&a.settings.keys.hide))
}

/// Lit les touches quand le jeu (ou le compagnon) est devant, sans jamais rien en garder.
#[cfg(windows)]
pub fn watch(app: AppHandle) {
    use std::time::Duration;
    std::thread::spawn(move || {
        let mut before = (false, false, false);
        loop {
            std::thread::sleep(Duration::from_millis(30));
            if crate::manette::AWAY.load(Relaxed) {
                before = (false, false, false);
                continue;
            }
            let (edit, hide) = codes(&app);
            let down = |c: Option<i32>| c.is_some_and(crate::native::key_down);
            let play = PLAY_KEYS.iter().any(|c| crate::native::key_down(*c as i32));
            let now = (down(edit), down(hide), play);
            if !crate::edition::editing() {
                if now.0 && !before.0 {
                    let a = app.clone();
                    std::thread::spawn(move || {
                        let _ = crate::edition::open(&a, 0);
                    });
                } else if now.1 && !before.1 {
                    crate::toggle_overlay(&app);
                }
                if now.2 && !before.2 && crate::manette::plugged() {
                    key_pressed();
                }
            } else {
                // Pendant l'edition, les raccourcis ne font rien : ils sont seulement annonces (le tutoriel les attend).
                use tauri::Emitter;
                if now.0 && !before.0 {
                    let _ = app.emit_to("edition", "edition-touche", "edit");
                }
                if now.1 && !before.1 {
                    let _ = app.emit_to("edition", "edition-touche", "hide");
                }
            }
            before = now;
        }
    });
}
#[cfg(not(windows))]
pub fn watch(_app: AppHandle) {}

#[cfg(test)]
mod tests {
    use super::next;

    #[test]
    fn the_last_device_used_wins_except_in_the_shop_or_while_typing_with_the_pad() {
        // (au clavier, touche, bouton, boutique, clavier du jeu) -> au clavier
        assert!(next(false, true, false, false, false), "une touche de jeu : clavier et souris");
        assert!(!next(true, false, true, false, false), "un bouton : la manette");
        assert!(!next(false, true, false, true, false), "boutique : rien ne change");
        assert!(next(true, false, true, true, false), "boutique : meme la manette ne change rien");
        assert!(!next(false, true, false, false, true), "clavier du jeu ouvert : on tape, la manette reste");
        assert!(!next(true, false, true, false, true), "la manette retouchee reprend");
        assert!(next(true, false, false, false, false));
    }

    #[test]
    fn only_space_and_the_movement_and_skill_keys_count() {
        let keys: String = super::PLAY_KEYS.iter().collect();
        assert_eq!(keys, " ZQSDWAE");
    }
}

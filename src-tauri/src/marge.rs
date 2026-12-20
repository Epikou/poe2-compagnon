// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! La marge transparente autour d'une fenetre : les ornements du cadre artistique y depassent.
//! La place d'un panneau est toujours celle de son interieur, et un clic sur un ornement va au jeu.

use crate::geometry::Rect;
use std::collections::BTreeMap;
use std::sync::Mutex;
use std::time::Duration;

/// Gauche, haut, droite, bas, en pixels reels.
pub type Marge = [i32; 4];

/// Fenetre (nom) : son identifiant Windows et sa marge. Seules celles qui en ont une y sont.
static MARGES: Mutex<BTreeMap<String, (usize, Marge)>> = Mutex::new(BTreeMap::new());

fn marges() -> std::sync::MutexGuard<'static, BTreeMap<String, (usize, Marge)>> {
    MARGES.lock().unwrap_or_else(|p| p.into_inner())
}

pub fn of(label: &str) -> Marge {
    marges().get(label).map_or([0; 4], |(_, m)| *m)
}

/// Retient la marge de cette fenetre ; sans marge, elle redevient une fenetre ordinaire.
pub fn set(label: &str, hwnd: usize, marge: Marge) {
    let mut all = marges();
    if marge != [0; 4] {
        all.insert(label.to_string(), (hwnd, marge));
    } else if all.remove(label).is_some() {
        crate::native::click_through(hwnd, false);
    }
}

/// Marge demandee par la page (pixels de la page), en pixels reels.
pub fn scaled(over: [u32; 4], scale: f64) -> Marge {
    over.map(|v| (f64::from(v.min(200)) * scale).round() as i32)
}

/// L'interieur d'une fenetre : ce qu'elle occupe, sans sa marge.
pub fn inside(r: Rect, m: Marge) -> Rect {
    Rect { x: r.x + m[0], y: r.y + m[1], w: (r.w as i32 - m[0] - m[2]).max(1) as u32, h: (r.h as i32 - m[1] - m[3]).max(1) as u32 }
}

fn holds(r: Rect, (x, y): (i32, i32)) -> bool {
    x >= r.x && y >= r.y && x < r.x + r.w as i32 && y < r.y + r.h as i32
}

/// Suit la souris tant qu'une fenetre a une marge : au-dessus d'elle, les clics passent au travers.
pub fn watch() {
    std::thread::spawn(|| loop {
        let all: Vec<(usize, Marge)> = marges().values().copied().collect();
        std::thread::sleep(Duration::from_millis(if all.is_empty() { 300 } else { 30 }));
        // Pendant un glisser, la fenetre garde la souris.
        if all.is_empty() || crate::native::left_button_down() {
            continue;
        }
        let Some(at) = crate::native::cursor() else { continue };
        for (hwnd, m) in all {
            if let Some(r) = crate::native::window_rect(hwnd) {
                crate::native::click_through(hwnd, !holds(inside(r, m), at));
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    const R: Rect = Rect { x: 100, y: 50, w: 660, h: 90 };

    #[test]
    fn the_inside_is_the_window_without_its_margin() {
        assert_eq!(inside(R, [30, 20, 30, 10]), Rect { x: 130, y: 70, w: 600, h: 60 });
        assert_eq!(inside(R, [0; 4]), R);
    }

    #[test]
    fn a_click_in_the_margin_goes_to_the_game() {
        let r = inside(R, [30, 20, 30, 10]);
        assert!(holds(r, (130, 70)) && holds(r, (729, 129)));
        for p in [(129, 80), (730, 80), (400, 69), (400, 130)] {
            assert!(!holds(r, p), "{p:?}");
        }
    }

    #[test]
    fn the_margin_follows_the_zoom_and_stays_reasonable() {
        assert_eq!(scaled([22, 20, 22, 0], 1.5), [33, 30, 33, 0]);
        assert_eq!(scaled([9999, 0, 0, 0], 1.0), [200, 0, 0, 0]);
    }

    #[test]
    fn a_window_without_margin_is_forgotten() {
        set("essai", 0, [1, 2, 3, 4]);
        assert_eq!(of("essai"), [1, 2, 3, 4]);
        set("essai", 0, [0; 4]);
        assert_eq!(of("essai"), [0; 4]);
    }
}

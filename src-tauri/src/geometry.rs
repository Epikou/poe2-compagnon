// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Calculs de position de la fenetre, sans dependance au systeme.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub w: u32,
    pub h: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HAnchor {
    Left,
    Center,
    Right,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum VAnchor {
    Top,
    Center,
    Bottom,
}

impl HAnchor {
    pub fn parse(s: &str) -> Self {
        match s {
            "right" => HAnchor::Right,
            "center" => HAnchor::Center,
            _ => HAnchor::Left,
        }
    }
}

impl VAnchor {
    pub fn parse(s: &str) -> Self {
        match s {
            "bottom" => VAnchor::Bottom,
            "center" => VAnchor::Center,
            _ => VAnchor::Top,
        }
    }
}

/// Part minimale de la fenetre qui doit rester a l'ecran.
const MIN_VISIBLE: i32 = 40;

/// Nouvelle position quand la fenetre change de taille, selon le bord qui ne doit pas bouger.
pub fn anchored_position(old: Rect, new_w: u32, new_h: u32, h_anchor: HAnchor, v_anchor: VAnchor) -> (i32, i32) {
    let dw = old.w as i32 - new_w as i32;
    let dh = old.h as i32 - new_h as i32;
    let x = match h_anchor {
        HAnchor::Left => old.x,
        HAnchor::Center => old.x + dw / 2,
        HAnchor::Right => old.x + dw,
    };
    let y = match v_anchor {
        VAnchor::Top => old.y,
        VAnchor::Center => old.y + dh / 2,
        VAnchor::Bottom => old.y + dh,
    };
    (x, y)
}

/// Un bord a moins de quelques pixels de l'ecran compte comme colle a ce bord.
const EDGE: i32 = 4;

/// Place d'une fenetre de taille `w` x `h`, d'apres celle ou le joueur l'a laissee (`saved`).
/// Toujours calculee depuis cette place, jamais depuis la precedente : elle ne peut pas deriver.
/// Une fenetre collee a un bord de l'ecran y reste collee ; sinon, c'est le point d'attache qui ne bouge pas.
pub fn placed(saved: Rect, w: u32, h: u32, h_anchor: HAnchor, v_anchor: VAnchor, monitors: &[Rect]) -> (i32, i32) {
    let (mut ha, mut va) = (h_anchor, v_anchor);
    if let Some(m) = monitor_of(saved, monitors) {
        let left = saved.x <= m.x + EDGE;
        let right = saved.x + saved.w as i32 >= m.x + m.w as i32 - EDGE;
        let top = saved.y <= m.y + EDGE;
        let bottom = saved.y + saved.h as i32 >= m.y + m.h as i32 - EDGE;
        match (left, right) {
            (true, false) => ha = HAnchor::Left,
            (false, true) => ha = HAnchor::Right,
            _ => {}
        }
        match (top, bottom) {
            (true, false) => va = VAnchor::Top,
            (false, true) => va = VAnchor::Bottom,
            _ => {}
        }
    }
    anchored_position(saved, w, h, ha, va)
}

fn overlap(a0: i32, a_len: u32, b0: i32, b_len: u32) -> i32 {
    ((a0 + a_len as i32).min(b0 + b_len as i32) - a0.max(b0)).max(0)
}

/// Ramene la fenetre a l'ecran : ecran disparu -> ecran principal ; presque sortie -> au moins 40 px visibles.
pub fn clamp_to_monitors(win: Rect, monitors: &[Rect], primary: usize) -> (i32, i32) {
    if monitors.is_empty() {
        return (win.x, win.y);
    }
    let area = |m: &Rect| overlap(win.x, win.w, m.x, m.w) as i64 * overlap(win.y, win.h, m.y, m.h) as i64;
    let best = monitors.iter().max_by_key(|m| area(m)).filter(|m| area(m) > 0);
    match best {
        Some(m) => {
            let (vw, vh) = (MIN_VISIBLE.min(win.w as i32), MIN_VISIBLE.min(win.h as i32));
            let x = win.x.clamp(m.x - win.w as i32 + vw, m.x + m.w as i32 - vw);
            let y = win.y.clamp(m.y - win.h as i32 + vh, m.y + m.h as i32 - vh);
            (x, y)
        }
        None => {
            let m = monitors.get(primary).unwrap_or(&monitors[0]);
            let max_x = (m.x + m.w as i32 - win.w as i32).max(m.x);
            let max_y = (m.y + m.h as i32 - win.h as i32).max(m.y);
            (win.x.clamp(m.x, max_x), win.y.clamp(m.y, max_y))
        }
    }
}

/// Ecart entre la barre et la fenetre annexe.
const POPUP_GAP: i32 = 8;

/// L'ecran qui contient le plus la fenetre ; a defaut le premier.
pub fn monitor_of(win: Rect, monitors: &[Rect]) -> Option<Rect> {
    let area = |m: &Rect| overlap(win.x, win.w, m.x, m.w) as i64 * overlap(win.y, win.h, m.y, m.h) as i64;
    monitors.iter().max_by_key(|m| area(m)).filter(|m| area(m) > 0).or(monitors.first()).copied()
}

/// Place la fenetre annexe au-dessus ou en dessous de son point d'attache, sans sortir de l'ecran.
pub fn popup_position(anchor: Rect, w: u32, h: u32, up: bool, monitor: Rect) -> (i32, i32) {
    let (w, h) = (w as i32, h as i32);
    let above = anchor.y - h - POPUP_GAP;
    let below = anchor.y + anchor.h as i32 + POPUP_GAP;
    let (top, bottom) = (monitor.y, monitor.y + monitor.h as i32);
    let y = match (up, above >= top, below + h <= bottom) {
        (true, true, _) | (false, true, false) => above,
        _ => below,
    };
    let max_x = (monitor.x + monitor.w as i32 - w).max(monitor.x);
    let max_y = (bottom - h).max(top);
    (anchor.x.clamp(monitor.x, max_x), y.clamp(top, max_y))
}

#[cfg(test)]
mod tests {
    use super::*;

    const OLD: Rect = Rect { x: 100, y: 200, w: 600, h: 36 };
    const SCREEN: Rect = Rect { x: 0, y: 0, w: 2560, h: 1440 };

    #[test]
    fn a_window_comes_back_exactly_where_it_was_left() {
        let left = Rect { x: 1900, y: 700, w: 484, h: 120 };
        // Au lancement la fenetre est petite, puis elle prend la taille de son contenu, qui change sans cesse.
        for (w, h) in [(600, 36), (24, 16), (300, 90), (484, 120)] {
            let (x, y) = placed(left, w, h, HAnchor::Right, VAnchor::Center, &[SCREEN]);
            assert_eq!(x + w as i32, 2384, "le bord droit ne bouge pas");
            assert_eq!(y + h as i32 / 2, 760, "le milieu ne bouge pas");
        }
        assert_eq!(placed(left, 484, 120, HAnchor::Right, VAnchor::Center, &[SCREEN]), (1900, 700));
    }

    #[test]
    fn a_window_stuck_to_an_edge_stays_stuck_to_it() {
        let corner = Rect { x: 2076, y: 1392, w: 484, h: 48 };
        assert_eq!(placed(corner, 300, 148, HAnchor::Left, VAnchor::Center, &[SCREEN]), (2260, 1292));
        let top = Rect { x: 0, y: 0, w: 484, h: 48 };
        assert_eq!(placed(top, 300, 148, HAnchor::Right, VAnchor::Bottom, &[SCREEN]), (0, 0));
    }

    #[test]
    fn anchored_left_keeps_x() {
        assert_eq!(anchored_position(OLD, 800, 36, HAnchor::Left, VAnchor::Top), (100, 200));
    }
    #[test]
    fn anchored_right_keeps_right_edge() {
        assert_eq!(anchored_position(OLD, 800, 36, HAnchor::Right, VAnchor::Top), (-100, 200));
    }
    #[test]
    fn anchored_center_keeps_center() {
        assert_eq!(anchored_position(OLD, 800, 36, HAnchor::Center, VAnchor::Top), (0, 200));
    }
    #[test]
    fn anchored_top_keeps_y() {
        assert_eq!(anchored_position(OLD, 600, 100, HAnchor::Left, VAnchor::Top), (100, 200));
    }
    #[test]
    fn anchored_bottom_keeps_bottom_edge() {
        assert_eq!(anchored_position(OLD, 600, 100, HAnchor::Left, VAnchor::Bottom), (100, 136));
    }
    #[test]
    fn anchored_middle_keeps_middle() {
        assert_eq!(anchored_position(OLD, 600, 100, HAnchor::Left, VAnchor::Center), (100, 168));
    }

    #[test]
    fn clamp_returns_to_primary_when_monitor_is_gone() {
        let (x, y) = clamp_to_monitors(Rect { x: 5000, y: 300, w: 600, h: 36 }, &[SCREEN], 0);
        assert!(x >= 0 && x + 600 <= 2560, "x = {x}");
        assert!(y >= 0 && y + 36 <= 1440, "y = {y}");
    }

    #[test]
    fn clamp_keeps_at_least_40px_visible() {
        // Presque sortie a droite : ramenee pour montrer 40 px.
        assert_eq!(clamp_to_monitors(Rect { x: 2550, y: 10, w: 600, h: 36 }, &[SCREEN], 0), (2520, 10));
        // Presque sortie a gauche.
        assert_eq!(clamp_to_monitors(Rect { x: -590, y: 10, w: 600, h: 36 }, &[SCREEN], 0), (-560, 10));
        // Sous le bas : la barre fait 36 px de haut, elle reste entiere.
        assert_eq!(clamp_to_monitors(Rect { x: 10, y: 1430, w: 600, h: 36 }, &[SCREEN], 0).1, 1404);
    }

    #[test]
    fn clamp_leaves_a_visible_window_alone_even_on_second_monitor() {
        let second = Rect { x: -768, y: 0, w: 768, h: 1366 };
        let win = Rect { x: -700, y: 500, w: 420, h: 300 };
        assert_eq!(clamp_to_monitors(win, &[SCREEN, second], 0), (-700, 500));
    }

    #[test]
    fn clamp_without_monitors_does_not_panic() {
        assert_eq!(clamp_to_monitors(Rect { x: 7, y: 8, w: 10, h: 10 }, &[], 0), (7, 8));
        let _ = clamp_to_monitors(Rect { x: 9000, y: 8, w: 10, h: 10 }, &[SCREEN], 5);
    }

    #[test]
    fn popup_opens_above_or_below_the_anchor() {
        let bar = Rect { x: 100, y: 500, w: 600, h: 36 };
        assert_eq!(popup_position(bar, 400, 300, true, SCREEN), (100, 192));
        assert_eq!(popup_position(bar, 400, 300, false, SCREEN), (100, 544));
    }

    #[test]
    fn popup_flips_when_there_is_no_room() {
        let top = Rect { x: 100, y: 10, w: 600, h: 36 };
        assert_eq!(popup_position(top, 400, 300, true, SCREEN).1, 54, "pas de place au-dessus");
        let bottom = Rect { x: 100, y: 1400, w: 600, h: 36 };
        assert_eq!(popup_position(bottom, 400, 300, false, SCREEN).1, 1092, "pas de place en dessous");
    }

    #[test]
    fn popup_stays_inside_the_monitor() {
        let right = Rect { x: 2400, y: 500, w: 150, h: 36 };
        assert_eq!(popup_position(right, 400, 300, false, SCREEN).0, 2560 - 400);
        let left = Rect { x: -50, y: 500, w: 150, h: 36 };
        assert_eq!(popup_position(left, 400, 300, false, SCREEN).0, 0);
        // Plus grand que l'ecran : colle en haut a gauche, sans panique.
        assert_eq!(popup_position(right, 5000, 3000, true, SCREEN), (0, 0));
    }

    #[test]
    fn monitor_of_picks_the_one_holding_the_window() {
        let second = Rect { x: -768, y: 0, w: 768, h: 1366 };
        assert_eq!(monitor_of(Rect { x: -700, y: 100, w: 300, h: 36 }, &[SCREEN, second]), Some(second));
        assert_eq!(monitor_of(Rect { x: 9000, y: 100, w: 300, h: 36 }, &[SCREEN, second]), Some(SCREEN));
        assert_eq!(monitor_of(SCREEN, &[]), None);
    }
}

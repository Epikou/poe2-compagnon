// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Deux dispositions : une quand une manette est branchee, une au clavier et a la souris.
//! Celles de depart ont ete faites sur un ecran 2560 x 1440 ; elles sont recalculees pour l'ecran du joueur.

use crate::geometry::Rect;
use crate::settings::{self, Layout, Panel, Settings};
use serde_json::{json, Value};
use std::time::{Duration, Instant};

/// Disposition et apparence d'une installation neuve.
const START: &str = include_str!("depart.json");
/// Ecran sur lequel elle a ete faite.
const MODEL: Rect = Rect { x: 0, y: 0, w: 2560, h: 1440 };
/// Plus petit texte lisible, en pixels de l'ecran.
const READABLE: f64 = 12.0;
/// Espace entre deux panneaux qu'il a fallu ecarter.
const GAP: i32 = 8;
/// Une manette sans fil se coupe parfois un instant : on attend qu'elle soit vraiment la (ou partie).
const STEADY: Duration = Duration::from_secs(2);

/// Nom de la disposition : celle de la manette, ou celle du clavier et de la souris.
pub fn input_name(pad: bool) -> &'static str {
    if pad {
        "pad"
    } else {
        "mouse"
    }
}

/// Manette branchee ou non, une fois que cela n'a plus change depuis un moment.
pub struct Steady {
    pad: bool,
    since: Instant,
}

impl Steady {
    pub fn new(pad: bool, now: Instant) -> Steady {
        Steady { pad, since: now }
    }
    pub fn see(&mut self, pad: bool, now: Instant) -> Option<bool> {
        if pad != self.pad {
            *self = Steady::new(pad, now);
        }
        (now.duration_since(self.since) >= STEADY).then_some(self.pad)
    }
}

/// La disposition affichee en ce moment.
pub fn layout_of(s: &Settings) -> Layout {
    Layout {
        main: Panel {
            id: 1,
            dens: s.dens.clone(),
            mode: s.mode.clone(),
            rows: s.rows,
            pdir: s.pdir.clone(),
            secs: s.secs.clone(),
            order: s.order.clone(),
            fs: s.fs,
            anchor: s.anchor.clone(),
            vanchor: s.vanchor.clone(),
            w: s.w.clone(),
            pw: s.pw,
            ph: s.ph,
            lw: s.lw,
            x: s.x,
            y: s.y,
            rw: s.rw,
            rh: s.rh,
        },
        panels: s.panels.clone(),
    }
}

pub fn set_layout(s: &mut Settings, l: Layout) {
    let m = l.main;
    (s.dens, s.mode, s.rows, s.pdir) = (m.dens, m.mode, m.rows, m.pdir);
    (s.secs, s.order, s.fs) = (m.secs, m.order, m.fs);
    (s.anchor, s.vanchor, s.w) = (m.anchor, m.vanchor, m.w);
    (s.pw, s.ph, s.lw) = (m.pw, m.ph, m.lw);
    (s.x, s.y, s.rw, s.rh) = (m.x, m.y, m.rw, m.rh);
    s.panels = l.panels;
}

/// La manette vient d'etre branchee ou debranchee : l'autre disposition prend la place, celle-ci est gardee.
/// Rend vrai si ce qui est enregistre a change.
pub fn follow(s: &mut Settings, pad: bool) -> bool {
    let input = input_name(pad);
    if !s.per_input || s.input == input {
        return false;
    }
    // Reglages d'avant cette option : leur disposition vaut pour les deux, rien ne bouge.
    if matches!(s.input.as_str(), "pad" | "mouse") {
        let now = layout_of(s);
        let next = s.alt.take().unwrap_or_else(|| now.clone());
        s.alt = Some(now);
        set_layout(s, next);
    }
    s.input = input.into();
    true
}

fn start() -> Value {
    serde_json::from_str(START).expect("la disposition de depart est valide")
}

/// Distance au bord le plus proche gardee, a l'echelle de la hauteur de l'ecran (comme l'interface du jeu).
fn along(at: i32, len: i32, model: i32, new_len: i32, screen: i32, k: f64) -> i32 {
    let (before, after) = (at, model - at - len);
    if before <= after {
        (f64::from(before) * k).round() as i32
    } else {
        screen - (f64::from(after) * k).round() as i32 - new_len
    }
}

/// Recalcule un panneau pour cet ecran (`dpi` : zoom de Windows) et le pose dans l'ecran, sans recouvrir les precedents.
fn fit(p: &mut Panel, screen: Rect, dpi: f64, taken: &mut Vec<Rect>) {
    let ky = f64::from(screen.h) / f64::from(MODEL.h);
    let k = ky.min(f64::from(screen.w) / f64::from(MODEL.w));
    // Le texte reste lisible sur un petit ecran ; la largeur du panneau suit le texte, pour que les lignes tiennent.
    let fs = ((f64::from(p.fs) * k).max(READABLE) / dpi).round().clamp(10.0, 34.0);
    let grow = fs * dpi / f64::from(p.fs);
    let css = |v: u32| (f64::from(v) * grow / dpi).round() as u32;
    (p.pw, p.ph, p.lw) = (css(p.pw).max(180), css(p.ph), css(p.lw));
    p.fs = fs as u32;
    let (Some(x), Some(y), Some(rw), Some(rh)) = (p.x, p.y, p.rw, p.rh) else { return };
    let w = ((f64::from(rw) * grow).round() as i32).min(screen.w as i32);
    let h = ((f64::from(rh) * grow).round() as i32).min(screen.h as i32);
    let x = along(x, rw as i32, MODEL.w as i32, w, screen.w as i32, ky).clamp(0, screen.w as i32 - w);
    let mut y = along(y, rh as i32, MODEL.h as i32, h, screen.h as i32, ky).clamp(0, screen.h as i32 - h);
    // Deux panneaux ne se recouvrent jamais : celui-ci monte au-dessus de l'autre.
    for _ in 0..=taken.len() {
        let Some(other) = taken.iter().find(|o| x < o.x + o.w as i32 && o.x < x + w && y < o.y + o.h as i32 && o.y < y + h) else { break };
        y = (other.y - h - GAP).max(0);
    }
    taken.push(Rect { x, y, w: w as u32, h: h as u32 });
    (p.x, p.y, p.rw, p.rh) = (Some(screen.x + x), Some(screen.y + y), Some(w as u32), Some(h as u32));
}

/// La disposition de depart pour cet ecran.
pub fn start_layout(pad: bool, screen: Rect, dpi: f64) -> Layout {
    let mut l: Layout = settings::merge_layout(&start()[input_name(pad)]).expect("la disposition de depart est complete");
    let mut taken = Vec::new();
    fit(&mut l.main, screen, dpi, &mut taken);
    for p in &mut l.panels {
        fit(p, screen, dpi, &mut taken);
    }
    l
}

/// Reglages d'une installation neuve : apparence et dispositions de depart.
/// Ce qui tient au joueur (langue, tutoriel, menu complet, journaux, build) vient de `from`.
pub fn start_settings(from: &Settings, pad: bool, screen: Rect, dpi: f64) -> Settings {
    let mut raw = json!(Settings::default());
    for (k, v) in start()["look"].as_object().into_iter().flatten() {
        raw[k] = v.clone();
    }
    let mut s = settings::merge_with_defaults(raw);
    crate::characters::keep_app_wide(&mut s, from);
    s.build_source = from.build_source.clone();
    s.per_input = true;
    let k = f64::from(screen.h) / f64::from(MODEL.h);
    s.hfs = ((f64::from(s.hfs) * k).max(READABLE) / dpi).round().clamp(10.0, 34.0) as u32;
    set_layout(&mut s, start_layout(pad, screen, dpi));
    s.alt = Some(start_layout(!pad, screen, dpi));
    s.input = input_name(pad).into();
    s
}

/// Place et taille de depart pour les panneaux du joueur ; ce qu'ils affichent ne change pas.
/// Rend les panneaux que la disposition de depart ne connait pas.
pub fn replace_panels(s: &mut Settings, pad: bool, screen: Rect, dpi: f64) -> Vec<u32> {
    fn put(to: &mut Panel, from: &Panel) {
        (to.x, to.y, to.rw, to.rh) = (from.x, from.y, from.rw, from.rh);
        (to.pw, to.ph, to.lw, to.w) = (from.pw, from.ph, from.lw, from.w.clone());
        (to.anchor, to.vanchor, to.pdir) = (from.anchor.clone(), from.vanchor.clone(), from.pdir.clone());
    }
    let model = start_layout(pad, screen, dpi);
    let mut l = layout_of(s);
    put(&mut l.main, &model.main);
    let mut unknown = Vec::new();
    for (i, p) in l.panels.iter_mut().enumerate() {
        match model.panels.get(i) {
            Some(m) => put(p, m),
            None => unknown.push(p.id),
        }
    }
    set_layout(s, l);
    unknown
}

#[cfg(test)]
mod tests {
    use super::*;

    const SCREENS: [(u32, u32, f64); 9] =
        [(1280, 720, 1.0), (1366, 768, 1.0), (1280, 1024, 1.0), (1920, 1080, 1.0), (1920, 1200, 1.25), (2560, 1440, 1.0), (3440, 1440, 1.0), (3840, 2160, 1.5), (5120, 1440, 1.0)];

    fn at(w: u32, h: u32) -> Rect {
        Rect { x: 0, y: 0, w, h }
    }
    fn all(l: &Layout) -> Vec<&Panel> {
        std::iter::once(&l.main).chain(&l.panels).collect()
    }
    fn place(p: &Panel) -> (i32, i32, i32, i32) {
        (p.x.unwrap(), p.y.unwrap(), p.rw.unwrap() as i32, p.rh.unwrap() as i32)
    }

    #[test]
    fn the_model_screen_gets_the_layout_exactly_as_it_was_made() {
        let pad = start_layout(true, MODEL, 1.0);
        assert_eq!(all(&pad).iter().map(|p| (p.fs, p.lw, p.pw)).collect::<Vec<_>>(), [(14, 414, 420), (15, 0, 367), (16, 428, 300)]);
        assert_eq!(place(&pad.main), (353, 1358, 422, 82));
        assert_eq!(place(&pad.panels[0]), (2184, 754, 375, 363));
        let mouse = start_layout(false, MODEL, 1.0);
        assert_eq!(place(&mouse.main), (302, 1179, 328, 82));
        assert_eq!(place(&mouse.panels[1]), (1922, 1165, 333, 92));
    }

    #[test]
    fn on_every_screen_panels_are_readable_inside_and_apart() {
        for (w, h, dpi) in SCREENS {
            for pad in [true, false] {
                let l = start_layout(pad, at(w, h), dpi);
                let panels = all(&l);
                assert_eq!(panels.len(), 3);
                for (i, p) in panels.iter().enumerate() {
                    let (x, y, pw, ph) = place(p);
                    assert!(x >= 0 && y >= 0 && x + pw <= w as i32 && y + ph <= h as i32, "{w}x{h} manette={pad} panneau {i} dehors : {:?}", place(p));
                    assert!(f64::from(p.fs) * dpi >= 11.5, "{w}x{h} texte {} trop petit", p.fs);
                    for q in &panels[i + 1..] {
                        let (a, b, c, d) = place(q);
                        assert!(!(x < a + c && a < x + pw && y < b + d && b < y + ph), "{w}x{h} manette={pad} se recouvrent : {:?} {:?}", place(p), place(q));
                    }
                }
            }
        }
    }

    #[test]
    fn panels_keep_their_distance_to_the_nearest_edge() {
        // Deux fois plus haut : tout double. Seulement plus large : chacun reste pres de son bord.
        let big = start_layout(true, at(5120, 2880), 1.0);
        assert_eq!((big.main.x, big.main.fs, big.main.lw), (Some(706), 28, 828));
        let wide = start_layout(true, at(3440, 1440), 1.0);
        assert_eq!((wide.main.x, wide.main.fs), (Some(353), 14));
        assert_eq!(wide.panels[0].x, Some(2184 + 880));
        // Zoom de Windows : la page grossit deja le texte, la place reste en pixels de l'ecran.
        let zoomed = start_layout(true, at(3840, 2160), 1.5);
        assert_eq!((zoomed.main.fs, zoomed.main.lw, zoomed.main.x), (14, 414, Some(530)));
        // Ecran principal qui ne commence pas a zero.
        let moved = start_layout(true, Rect { x: 100, y: 50, w: 2560, h: 1440 }, 1.0);
        assert_eq!((moved.main.x, moved.main.y), (Some(453), Some(1408)));
    }

    #[test]
    fn a_new_player_keeps_his_language_and_gets_both_layouts() {
        let from = Settings { lang: "es".into(), log_path: Some("X:/Client.txt".into()), ..Settings::default() };
        let s = start_settings(&from, false, at(1920, 1080), 1.0);
        assert_eq!((s.lang.as_str(), s.log_path.as_deref(), s.tuto, s.advanced, s.build_source.as_str()), ("es", Some("X:/Client.txt"), false, false, "default"));
        assert_eq!((s.input.as_str(), s.per_input, s.bg.as_str(), s.c_title.as_str()), ("mouse", true, "ardoise", "#ba974f"));
        assert_eq!(layout_of(&s), start_layout(false, at(1920, 1080), 1.0));
        assert_eq!(s.alt, Some(start_layout(true, at(1920, 1080), 1.0)));
        assert_eq!(settings::parse(&serde_json::to_string(&s).unwrap()), s, "relu a l'identique");
    }

    #[test]
    fn plugging_the_pad_swaps_layouts_and_each_keeps_its_changes() {
        let mut s = start_settings(&Settings::default(), false, MODEL, 1.0);
        assert!(!follow(&mut s, false), "rien n'a change");
        s.x = Some(7);
        s.theme = "givre".into();
        assert!(follow(&mut s, true));
        assert_eq!((s.x, s.input.as_str(), s.theme.as_str()), (Some(353), "pad", "givre"));
        s.x = Some(9);
        assert!(follow(&mut s, false));
        assert_eq!(s.x, Some(7));
        assert!(follow(&mut s, true));
        assert_eq!(s.x, Some(9));
        s.per_input = false;
        assert!(!follow(&mut s, false));
        assert_eq!(s.x, Some(9), "option coupee : une seule disposition");
    }

    #[test]
    fn older_settings_keep_their_layout_for_both() {
        let mut s = settings::merge_with_defaults(json!({"lang": "fr", "x": 50, "y": 60}));
        assert_eq!((s.input.as_str(), s.per_input), ("", true));
        assert!(follow(&mut s, false));
        assert_eq!((s.x, s.input.as_str()), (Some(50), "mouse"));
        assert!(follow(&mut s, true));
        assert_eq!(s.x, Some(50));
        assert_eq!(Settings::default().input, "new");
    }

    #[test]
    fn a_pad_that_blinks_changes_nothing() {
        let t = Instant::now();
        let s = |n| t + Duration::from_millis(n);
        let mut k = Steady::new(true, t);
        assert_eq!(k.see(true, s(500)), None);
        assert_eq!(k.see(true, s(2000)), Some(true));
        assert_eq!(k.see(false, s(2500)), None);
        assert_eq!(k.see(true, s(3000)), None);
        assert_eq!(k.see(true, s(5000)), Some(true));
        assert_eq!(k.see(false, s(5500)), None);
        assert_eq!(k.see(false, s(7500)), Some(false));
    }

    #[test]
    fn putting_panels_back_leaves_their_content_alone() {
        let mut s = start_settings(&Settings::default(), true, MODEL, 1.0);
        s.secs.insert("time".into(), true);
        s.x = Some(1);
        s.panels[0].y = Some(1);
        let mut third = s.panels[0].clone();
        third.id = 9;
        s.panels.push(third);
        assert_eq!(replace_panels(&mut s, true, MODEL, 1.0), [9]);
        assert_eq!((s.x, s.panels[0].y), (Some(353), Some(754)));
        assert!(s.secs["time"]);
    }

    /// Sert a fabriquer les images de controle : `cargo test dispositions_pour_images -- --ignored --nocapture`.
    #[test]
    #[ignore]
    fn dispositions_pour_images() {
        for (w, h, dpi) in SCREENS {
            for pad in [true, false] {
                println!("IMG {}", json!({"w": w, "h": h, "dpi": dpi, "pad": pad, "s": start_settings(&Settings { lang: "fr".into(), ..Settings::default() }, pad, at(w, h), dpi)}));
            }
        }
    }
}

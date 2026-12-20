// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Quatre configurations : avec une manette ou au clavier et a la souris, en ville ou en map.
//! Celles de depart ont ete faites sur un ecran 2560 x 1440 ; elles sont recalculees pour l'ecran du joueur.

use crate::geometry::Rect;
use crate::settings::{self, Conf, Help, Panel, Settings};
use serde_json::{json, Value};
use std::collections::BTreeMap;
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

/// Nom de la commande : celle de la manette, ou celle du clavier et de la souris.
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

fn place_name(town: bool) -> &'static str {
    if town {
        "town"
    } else {
        "map"
    }
}

/// Nom d'une configuration : "pad/town", "mouse/map"...
pub fn key(input: &str, place: &str) -> String {
    format!("{input}/{place}")
}

/// La configuration affichee en ce moment.
pub fn conf_of(s: &Settings) -> Conf {
    Conf {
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
        help: Help {
            haide: s.haide,
            hgame: s.hgame.clone(),
            hctl: s.hctl.clone(),
            hmode: s.hmode.clone(),
            hfs: s.hfs,
            hx: s.hx,
            hy: s.hy,
            hrw: s.hrw,
            hrh: s.hrh,
            gx: s.gx,
            gy: s.gy,
            grw: s.grw,
            grh: s.grh,
        },
    }
}

pub fn set_conf(s: &mut Settings, c: Conf) {
    let m = c.main;
    (s.dens, s.mode, s.rows, s.pdir) = (m.dens, m.mode, m.rows, m.pdir);
    (s.secs, s.order, s.fs) = (m.secs, m.order, m.fs);
    (s.anchor, s.vanchor, s.w) = (m.anchor, m.vanchor, m.w);
    (s.pw, s.ph, s.lw) = (m.pw, m.ph, m.lw);
    (s.x, s.y, s.rw, s.rh) = (m.x, m.y, m.rw, m.rh);
    s.panels = c.panels;
    let h = c.help;
    (s.haide, s.hgame, s.hctl, s.hmode, s.hfs) = (h.haide, h.hgame, h.hctl, h.hmode, h.hfs);
    (s.hx, s.hy, s.hrw, s.hrh) = (h.hx, h.hy, h.hrw, h.hrh);
    (s.gx, s.gy, s.grw, s.grh) = (h.gx, h.gy, h.grw, h.grh);
}

/// La configuration de cette commande a cet endroit. Elle n'existe pas encore : celle de l'autre commande au meme endroit, sinon celle d'a present.
pub fn conf_at(s: &Settings, pad: bool, town: bool) -> Conf {
    let place = place_name(town);
    let find = |pad| {
        let k = key(input_name(pad), place);
        if k == key(&s.input, &s.place) {
            Some(conf_of(s))
        } else {
            s.confs.get(&k).cloned()
        }
    };
    find(pad).or_else(|| find(!pad)).unwrap_or_else(|| conf_of(s))
}

/// La manette vient d'etre branchee ou debranchee, ou le joueur change d'endroit (`town` ; `None` : zone inconnue) :
/// la configuration voulue prend la place, celle d'avant est gardee. Rend vrai si ce qui est enregistre a change.
pub fn follow(s: &mut Settings, pad: bool, town: Option<bool>) -> bool {
    let mut changed = false;
    if !matches!(s.input.as_str(), "pad" | "mouse") {
        // Reglages d'avant cette option : leur configuration est celle de la commande presente, rien ne bouge.
        s.input = input_name(pad).into();
        // La migration avait range la meme chose pour les deux commandes : une seule suffit, l'autre suivra.
        for place in ["town", "map"] {
            let other = key(input_name(!pad), place);
            if s.confs.contains_key(&other) && s.confs.get(&other) == s.confs.get(&key(&s.input, place)) {
                s.confs.remove(&other);
            }
        }
        let active = key(&s.input, &s.place);
        s.confs.remove(&active);
        changed = true;
    }
    let pad = if s.per_input { pad } else { s.input == "pad" };
    let town = town.unwrap_or(s.place == "town");
    let (from, to) = (key(&s.input, &s.place), key(input_name(pad), place_name(town)));
    if from == to {
        return changed;
    }
    let next = conf_at(s, pad, town);
    let now = conf_of(s);
    s.confs.insert(from, now);
    s.confs.remove(&to);
    set_conf(s, next);
    (s.input, s.place) = (input_name(pad).into(), place_name(town).into());
    true
}

/// Ce que le mode edition enregistre : `{ perInput, hl, hsym, input, confs }`. Tout est nettoye comme un fichier lu.
/// Une configuration illisible : erreur, et rien ne change. `pad` et `town` disent laquelle afficher ensuite.
pub fn apply_edit(s: &mut Settings, edited: Value, pad: bool, town: Option<bool>) -> Result<(), String> {
    let given = edited.get("confs").and_then(Value::as_object).ok_or("configurations absentes")?;
    let mut next = s.clone();
    next.per_input = edited.get("perInput").and_then(Value::as_bool).unwrap_or(s.per_input);
    let input = match edited.get("input").and_then(Value::as_str) {
        Some(i @ ("pad" | "mouse")) => i,
        _ if matches!(s.input.as_str(), "pad" | "mouse") => &s.input,
        _ => input_name(pad),
    };
    // Memes regles que le fichier pour la couleur et les symboles ; absents, ils ne changent pas.
    let look = |name: &str, old: &str| edited.get(name).cloned().unwrap_or_else(|| json!(old));
    let look = settings::merge_with_defaults(json!({ "confs": {}, "hl": look("hl", &s.hl), "hsym": look("hsym", &s.hsym) }));
    (next.hl, next.hsym) = (look.hl, look.hsym);
    let inputs: &[&str] = if next.per_input { &["pad", "mouse"] } else { &[input] };
    let mut confs = BTreeMap::new();
    let mut read = false;
    for (input, town) in inputs.iter().flat_map(|i| [(*i, true), (*i, false)]) {
        let k = key(input, place_name(town));
        let conf = match given.get(&k) {
            Some(raw) => {
                read = true;
                settings::merge_conf(raw).ok_or_else(|| format!("configuration illisible : {k}"))?
            }
            // Pas envoyee : elle reste comme elle etait.
            None => conf_at(s, input == "pad", town),
        };
        confs.insert(k, conf);
    }
    if !read {
        return Err("aucune configuration".into());
    }
    next.input = if next.per_input { input_name(pad) } else { input }.into();
    if let Some(town) = town {
        next.place = place_name(town).into();
    }
    let active = confs.remove(&key(&next.input, &next.place)).ok_or("configuration absente")?;
    set_conf(&mut next, active);
    next.confs = confs;
    *s = next;
    Ok(())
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
fn start_layout(pad: bool, screen: Rect, dpi: f64) -> Conf {
    let mut l = settings::merge_conf(&start()[input_name(pad)]).expect("la disposition de depart est complete");
    let mut taken = Vec::new();
    fit(&mut l.main, screen, dpi, &mut taken);
    for p in &mut l.panels {
        fit(p, screen, dpi, &mut taken);
    }
    l
}

/// Et ce qu'elle montre a cet endroit : les competences, en ville seulement.
fn start_conf(pad: bool, town: bool, screen: Rect, dpi: f64) -> Conf {
    let when = BTreeMap::from([("skills".to_string(), "town".to_string())]);
    settings::at_place(start_layout(pad, screen, dpi), &when, place_name(town))
}

/// Reglages d'une installation neuve : apparence et configurations de depart.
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
    let help = conf_of(&s).help;
    (s.input, s.place) = (input_name(pad).into(), from.place.clone());
    s.confs.clear();
    for (pad, town) in [(true, true), (true, false), (false, true), (false, false)] {
        let conf = Conf { help: help.clone(), ..start_conf(pad, town, screen, dpi) };
        let k = key(input_name(pad), place_name(town));
        if k == key(&s.input, &s.place) {
            set_conf(&mut s, conf);
        } else {
            s.confs.insert(k, conf);
        }
    }
    s
}

/// Place et taille de depart pour les panneaux du joueur, en ville comme en map ; ce qu'ils affichent ne change pas.
/// Ceux que la disposition de depart ne connait pas vont en escalier, en haut a gauche.
pub fn replace_panels(s: &mut Settings, pad: bool, screen: Rect, dpi: f64) {
    fn put(to: &mut Panel, from: &Panel) {
        (to.x, to.y, to.rw, to.rh) = (from.x, from.y, from.rw, from.rh);
        (to.pw, to.ph, to.lw, to.w) = (from.pw, from.ph, from.lw, from.w.clone());
        (to.anchor, to.vanchor, to.pdir) = (from.anchor.clone(), from.vanchor.clone(), from.pdir.clone());
    }
    let model = start_layout(pad, screen, dpi);
    let replace = |c: &mut Conf| {
        put(&mut c.main, &model.main);
        let mut step = 0;
        for p in &mut c.panels {
            // Par numero : le meme panneau va au meme endroit en ville et en map.
            if let Some(m) = model.panels.iter().find(|m| m.id == p.id) {
                put(p, m);
            } else {
                (p.x, p.y) = (Some(screen.x + 60 + step), Some(screen.y + 60 + 2 * step));
                step += 40;
            }
        }
    };
    let mut now = conf_of(s);
    replace(&mut now);
    set_conf(s, now);
    for place in ["town", "map"] {
        if let Some(c) = s.confs.get_mut(&key(input_name(pad), place)) {
            replace(c);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SCREENS: [(u32, u32, f64); 9] =
        [(1280, 720, 1.0), (1366, 768, 1.0), (1280, 1024, 1.0), (1920, 1080, 1.0), (1920, 1200, 1.25), (2560, 1440, 1.0), (3440, 1440, 1.0), (3840, 2160, 1.5), (5120, 1440, 1.0)];

    fn at(w: u32, h: u32) -> Rect {
        Rect { x: 0, y: 0, w, h }
    }
    fn all(l: &Conf) -> Vec<&Panel> {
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
    fn a_new_player_keeps_his_language_and_gets_the_four_configurations() {
        let from = Settings { lang: "es".into(), log_path: Some("X:/Client.txt".into()), ..Settings::default() };
        let s = start_settings(&from, false, at(1920, 1080), 1.0);
        assert_eq!((s.lang.as_str(), s.log_path.as_deref(), s.tuto, s.advanced, s.build_source.as_str()), ("es", Some("X:/Client.txt"), false, false, "default"));
        assert_eq!((s.input.as_str(), s.place.as_str(), s.per_input, s.bg.as_str(), s.c_title.as_str()), ("mouse", "map", true, "ardoise", "#ba974f"));
        assert_eq!(s.confs.keys().collect::<Vec<_>>(), ["mouse/town", "pad/map", "pad/town"]);
        for (pad, town) in [(true, true), (true, false), (false, true), (false, false)] {
            let c = conf_at(&s, pad, town);
            assert_eq!(all(&c).iter().filter(|p| p.secs["skills"]).count(), usize::from(town), "competences en ville seulement");
            assert_eq!(all(&c).iter().filter(|p| p.secs["pts"] && p.secs["asc"]).count(), 1);
            let model = start_layout(pad, at(1920, 1080), 1.0);
            assert_eq!(all(&c).iter().map(|p| place(p)).collect::<Vec<_>>(), all(&model).iter().map(|p| place(p)).collect::<Vec<_>>());
            assert_eq!((c.help.hfs, c.help.haide), (12, true));
        }
        assert_eq!(settings::parse(&serde_json::to_string(&s).unwrap()), s, "relu a l'identique");
        // Remis a neuf en ville : c'est la configuration de la ville qui s'affiche.
        let s = start_settings(&Settings { place: "town".into(), ..from }, true, MODEL, 1.0);
        assert_eq!((s.place.as_str(), s.confs.contains_key("pad/town"), s.confs.len()), ("town", false, 3));
    }

    #[test]
    fn each_command_and_each_place_keeps_its_changes() {
        let mut s = start_settings(&Settings::default(), false, MODEL, 1.0);
        assert!(!follow(&mut s, false, Some(false)) && !follow(&mut s, false, None), "rien n'a change");
        let before = s.clone();
        s.theme = "givre".into();
        // Chaque configuration recoit sa marque (place, et aide manette).
        for (n, (pad, town)) in [(false, false), (false, true), (true, true), (true, false)].into_iter().enumerate() {
            assert_eq!(follow(&mut s, pad, Some(town)), n > 0);
            (s.x, s.gx) = (Some(n as i32), Some(100 + n as i32));
            assert_eq!(s.confs.len(), 3);
            assert!(!s.confs.contains_key(&key(&s.input, &s.place)));
        }
        for (n, (pad, town)) in [(false, false), (false, true), (true, true), (true, false)].into_iter().enumerate() {
            assert_eq!(conf_at(&s, pad, town).main.x, Some(n as i32));
            assert!(follow(&mut s, pad, Some(town)));
            assert_eq!((s.x, s.gx, s.theme.as_str()), (Some(n as i32), Some(100 + n as i32), "givre"));
        }
        // Zone inconnue : on reste au meme endroit.
        follow(&mut s, true, Some(true));
        assert!(follow(&mut s, false, None));
        assert_eq!((s.x, s.place.as_str(), s.input.as_str()), (Some(1), "town", "mouse"));
        // Un aller-retour sans toucher a rien ne change rien.
        let mut t = before.clone();
        follow(&mut t, true, Some(true));
        follow(&mut t, false, Some(false));
        assert_eq!(t, before);
    }

    #[test]
    fn with_the_option_off_only_the_place_counts() {
        let mut s = start_settings(&Settings::default(), true, MODEL, 1.0);
        s.per_input = false;
        assert!(!follow(&mut s, false, Some(false)));
        assert!(follow(&mut s, false, Some(true)));
        assert_eq!((s.input.as_str(), s.place.as_str()), ("pad", "town"));
    }

    #[test]
    fn older_settings_keep_their_panels_for_both_commands() {
        for (pad, name) in [(false, "mouse"), (true, "pad")] {
            for per_input in [true, false] {
                let mut s = settings::merge_with_defaults(json!({"lang": "fr", "x": 50, "y": 60, "perInput": per_input}));
                assert_eq!((s.input.as_str(), s.place.as_str()), ("", "map"));
                let before = conf_of(&s);
                assert!(follow(&mut s, pad, None));
                assert_eq!((s.input.as_str(), s.confs.keys().cloned().collect::<Vec<_>>()), (name, vec![key(name, "town")]));
                assert_eq!(conf_of(&s), before, "rien ne bouge");
                assert!(follow(&mut s, pad, Some(true)));
                assert!(s.secs["skills"]);
                // L'autre commande part de la meme chose, endroit par endroit.
                let town = conf_of(&s);
                assert_eq!(follow(&mut s, !pad, Some(true)), per_input);
                assert_eq!(conf_of(&s), town);
                assert!(follow(&mut s, !pad, Some(false)));
                assert_eq!(conf_of(&s), before);
            }
        }
        assert_eq!(Settings::default().input, "new");
    }

    #[test]
    fn a_missing_configuration_falls_back() {
        let mut s = start_settings(&Settings::default(), true, MODEL, 1.0);
        s.confs.remove("mouse/town");
        s.confs.remove("mouse/map");
        assert_eq!(conf_at(&s, false, true), s.confs["pad/town"]);
        assert_eq!(conf_at(&s, false, false), conf_of(&s));
        s.confs.clear();
        assert_eq!(conf_at(&s, false, true), conf_of(&s));
    }

    /// Ce que la page envoie : les quatre configurations, chacune avec sa marque.
    fn edited(s: &Settings) -> Value {
        let mut confs = serde_json::Map::new();
        for (n, (pad, town)) in [(true, true), (true, false), (false, true), (false, false)].into_iter().enumerate() {
            let mut c = conf_at(s, pad, town);
            (c.main.x, c.help.hx) = (Some(-1000 - n as i32), Some(n as i32));
            confs.insert(key(input_name(pad), place_name(town)), json!(c));
        }
        json!({"perInput": true, "hl": "#FF9D2E", "hsym": "xbox", "input": "pad", "confs": confs})
    }

    #[test]
    fn saving_the_edition_replaces_every_configuration() {
        let start = start_settings(&Settings::default(), true, MODEL, 1.0);
        let mut s = start.clone();
        apply_edit(&mut s, edited(&start), false, Some(true)).unwrap();
        assert_eq!((s.input.as_str(), s.place.as_str(), s.x, s.hx, s.y), ("mouse", "town", Some(-1002), Some(2), Some(1179)));
        assert_eq!((s.hl.as_str(), s.hsym.as_str(), s.theme.as_str()), ("#ff9d2e", "xbox", start.theme.as_str()));
        assert_eq!(s.confs.iter().map(|(k, c)| (k.as_str(), c.main.x.unwrap())).collect::<Vec<_>>(), [("mouse/map", -1003), ("pad/map", -1001), ("pad/town", -1000)]);
        assert_eq!(settings::parse(&serde_json::to_string(&s).unwrap()), s);
        // Zone inconnue : l'endroit d'avant.
        let mut s = start.clone();
        apply_edit(&mut s, edited(&start), true, None).unwrap();
        assert_eq!((s.place.as_str(), s.x), ("map", Some(-1001)));
    }

    #[test]
    fn the_same_panels_for_both_commands_forget_the_other_one() {
        let start = start_settings(&Settings::default(), false, MODEL, 1.0);
        let mut e = edited(&start);
        e["perInput"] = json!(false);
        e["confs"].as_object_mut().unwrap().retain(|k, _| k.starts_with("pad/"));
        let mut s = start.clone();
        apply_edit(&mut s, e, false, Some(false)).unwrap();
        assert_eq!((s.per_input, s.input.as_str(), s.x), (false, "pad", Some(-1001)));
        assert_eq!(s.confs.keys().collect::<Vec<_>>(), ["pad/town"]);
    }

    #[test]
    fn a_broken_edition_changes_nothing() {
        let start = start_settings(&Settings::default(), true, MODEL, 1.0);
        let mut broken = edited(&start);
        broken["confs"]["mouse/town"] = json!({"main": "x"});
        for e in [Value::Null, json!({}), json!({"confs": {}}), json!({"confs": {"pirate": {}}}), broken] {
            let mut s = start.clone();
            assert!(apply_edit(&mut s, e, true, Some(true)).is_err());
            assert_eq!(s, start);
        }
        // Une configuration pas envoyee reste telle quelle ; les valeurs folles sont nettoyees.
        let mut e = edited(&start);
        e["confs"].as_object_mut().unwrap().remove("mouse/map");
        e["confs"]["pad/map"]["main"]["fs"] = json!(900);
        e["confs"]["pad/map"]["help"]["hgame"] = json!("geant");
        e["hl"] = json!("rouge");
        let mut s = start.clone();
        apply_edit(&mut s, e, true, Some(false)).unwrap();
        assert_eq!(s.confs["mouse/map"], start.confs["mouse/map"]);
        assert_eq!((s.fs, s.hgame.as_str(), s.hl.as_str()), (15, "compact", "#22d3ee"));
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
        let town = s.confs.get_mut("pad/town").unwrap();
        (town.main.x, town.panels[0].x) = (Some(3), Some(3));
        town.panels.remove(1);
        s.confs.get_mut("mouse/map").unwrap().main.x = Some(5);
        replace_panels(&mut s, true, MODEL, 1.0);
        assert_eq!((s.x, s.panels[0].y), (Some(353), Some(754)));
        assert_eq!((s.panels[2].x, s.panels[2].y), (Some(60), Some(60)), "inconnu : en haut a gauche");
        let town = &s.confs["pad/town"];
        assert_eq!((town.main.x, town.panels[0].x, town.panels.len()), (Some(353), Some(2184), 1));
        assert_eq!(s.confs["mouse/map"].main.x, Some(5), "l'autre commande ne bouge pas");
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

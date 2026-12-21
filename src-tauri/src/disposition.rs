// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Six configurations : avec une manette ou au clavier et a la souris, en ville, en map, ou un menu du jeu ouvert
//! (arbre des passifs, inventaire, personnage : le journal ne dit pas lequel).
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

/// Les endroits qui ont chacun leur configuration.
pub const PLACES: [&str; 3] = ["town", "map", "menu"];

pub fn place_name(town: bool) -> &'static str {
    if town {
        "town"
    } else {
        "map"
    }
}

/// Ou chaque contenu se montre d'office : les competences en ville, les points passifs dans les menus.
fn start_when() -> BTreeMap<String, String> {
    BTreeMap::from([("skills".to_string(), "town".to_string()), ("pts".to_string(), "menu".to_string())])
}

/// La configuration des menus, faite d'une autre : les points passifs s'y montrent toujours.
pub fn menu_from(c: Conf) -> Conf {
    let mut c = settings::at_place(c, &BTreeMap::new(), "menu");
    let shown = std::iter::once(&c.main).chain(&c.panels).any(|p| p.secs.get("pts").copied().unwrap_or(false));
    if !shown {
        c.main.secs.insert("pts".into(), true);
        if !c.main.order.iter().any(|n| n == "pts") {
            c.main.order.push("pts".into());
        }
    }
    c
}

/// Reglages d'avant les menus : chaque commande recoit la configuration des menus, faite de celle des maps,
/// et les points passifs ne se montrent plus d'office en ville ni en map (le joueur peut les y remettre).
pub fn add_menus(s: &mut Settings) {
    if s.place == "menu" || s.confs.keys().any(|k| k.ends_with("/menu")) {
        return;
    }
    let when = BTreeMap::from([("pts".to_string(), "menu".to_string())]);
    for input in ["pad", "mouse"] {
        let map = key(input, "map");
        let source = if map == key(&s.input, &s.place) { Some(conf_of(s)) } else { s.confs.get(&map).cloned() };
        if let Some(c) = source {
            s.confs.insert(key(input, "menu"), menu_from(c));
        }
    }
    for (k, c) in s.confs.iter_mut().filter(|(k, _)| !k.ends_with("/menu")) {
        let place = if k.ends_with("/town") { "town" } else { "map" };
        *c = settings::at_place(c.clone(), &when, place);
    }
    if matches!(s.place.as_str(), "town" | "map") {
        let now = settings::at_place(conf_of(s), &when, &s.place.clone());
        set_conf(s, now);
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
            disp: s.disp.clone(),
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
            look: s.look.clone(),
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
    (s.dens, s.mode, s.rows, s.pdir, s.disp) = (m.dens, m.mode, m.rows, m.pdir, m.disp);
    (s.secs, s.order, s.fs) = (m.secs, m.order, m.fs);
    (s.anchor, s.vanchor, s.w) = (m.anchor, m.vanchor, m.w);
    (s.pw, s.ph, s.lw) = (m.pw, m.ph, m.lw);
    (s.x, s.y, s.rw, s.rh) = (m.x, m.y, m.rw, m.rh);
    s.look = m.look;
    s.panels = c.panels;
    let h = c.help;
    (s.haide, s.hgame, s.hctl, s.hmode, s.hfs) = (h.haide, h.hgame, h.hctl, h.hmode, h.hfs);
    (s.hx, s.hy, s.hrw, s.hrh) = (h.hx, h.hy, h.hrw, h.hrh);
    (s.gx, s.gy, s.grw, s.grh) = (h.gx, h.gy, h.grw, h.grh);
}

/// La configuration de cette commande a cet endroit. Elle n'existe pas encore : celle de l'autre commande au meme endroit, sinon celle d'a present.
pub fn conf_at(s: &Settings, pad: bool, place: &str) -> Conf {
    let find = |pad| {
        let k = key(input_name(pad), place);
        if k == key(&s.input, &s.place) {
            Some(conf_of(s))
        } else {
            s.confs.get(&k).cloned()
        }
    };
    let found = find(pad).or_else(|| find(!pad));
    match found {
        Some(c) => c,
        // Pas encore de configuration des menus : celle des maps, avec les points passifs.
        None if place == "menu" => menu_from(conf_at(s, pad, "map")),
        None => conf_of(s),
    }
}

/// La manette vient d'etre branchee ou debranchee, ou le joueur change d'endroit (`place` ; `None` : inconnu) :
/// la configuration voulue prend la place, celle d'avant est gardee. Rend vrai si ce qui est enregistre a change.
pub fn follow(s: &mut Settings, pad: bool, place: Option<&str>) -> bool {
    let mut changed = false;
    if !matches!(s.input.as_str(), "pad" | "mouse") {
        // Reglages d'avant cette option : leur configuration est celle de la commande presente, rien ne bouge.
        s.input = input_name(pad).into();
        // La migration avait range la meme chose pour les deux commandes : une seule suffit, l'autre suivra.
        for place in PLACES {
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
    let place = place.unwrap_or(if PLACES.contains(&s.place.as_str()) { &s.place } else { "map" }).to_string();
    let (from, to) = (key(&s.input, &s.place), key(input_name(pad), &place));
    if from == to {
        return changed;
    }
    let next = conf_at(s, pad, &place);
    let now = conf_of(s);
    s.confs.insert(from, now);
    s.confs.remove(&to);
    set_conf(s, next);
    // Le lecteur a sa place dans chacun des quatre contextes (manette ou clavier, ville ou map).
    let (mf, mt) = (settings::media_key(&s.input, &s.place), settings::media_key(input_name(pad), &place));
    settings::media_follow(&mut s.media, &mf, &mt);
    (s.input, s.place) = (input_name(pad).into(), place);
    true
}

/// Ce que le mode edition enregistre : `{ perInput, hl, hsym, input, confs }`. Tout est nettoye comme un fichier lu.
/// Une configuration illisible : erreur, et rien ne change. `pad` et `place` disent laquelle afficher ensuite.
pub fn apply_edit(s: &mut Settings, edited: Value, pad: bool, place: Option<&str>) -> Result<(), String> {
    let given = edited.get("confs").and_then(Value::as_object).ok_or("configurations absentes")?;
    // Le menu du mode edition : les reglages communs d'abord, la disposition ensuite.
    let mut next = match edited.get("settings").and_then(Value::as_object) {
        Some(g) => settings::with_general(s, g),
        None => s.clone(),
    };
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
    for (input, place) in inputs.iter().flat_map(|i| PLACES.map(|p| (*i, p))) {
        let k = key(input, place);
        let conf = match given.get(&k) {
            Some(raw) => {
                read = true;
                settings::merge_conf(raw).ok_or_else(|| format!("configuration illisible : {k}"))?
            }
            // Pas envoyee : elle reste comme elle etait.
            None => conf_at(s, input == "pad", place),
        };
        confs.insert(k, conf);
    }
    if !read {
        return Err("aucune configuration".into());
    }
    next.input = if next.per_input { input_name(pad) } else { input }.into();
    if let Some(place) = place {
        next.place = place.into();
    }
    let active = confs.remove(&key(&next.input, &next.place)).ok_or("configuration absente")?;
    set_conf(&mut next, active);
    next.confs = confs;
    // Le lecteur reprend la place retenue pour le contexte affiche (l'edition a pu en montrer un autre en dernier).
    if let Some(p) = next.media.places.get(&settings::media_key(&next.input, &next.place)).cloned() {
        let m = &mut next.media;
        (m.x, m.y, m.rw, m.rh, m.pw) = (Some(p.x), Some(p.y), Some(p.rw), Some(p.rh), p.pw);
    }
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
    // Jamais plus petit que lisible, sauf si la configuration de base l'a voulu plus petit.
    let fs = ((f64::from(p.fs) * k).max(READABLE.min(f64::from(p.fs))) / dpi).round().clamp(10.0, 34.0);
    let grow = fs * dpi / f64::from(p.fs);
    let css = |v: u32| (f64::from(v) * grow / dpi).round() as u32;
    (p.pw, p.ph, p.lw) = (css(p.pw).max(90), css(p.ph), css(p.lw));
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

/// Et ce qu'elle montre a cet endroit : celle faite pour cet endroit si la configuration de base l'a,
/// sinon celle des maps, avec les competences en ville et les points passifs dans les menus.
fn start_conf(pad: bool, place: &str, screen: Rect, dpi: f64) -> Conf {
    let made = start()["confs"].get(key(input_name(pad), place)).and_then(settings::merge_conf);
    let Some(mut c) = made else { return settings::at_place(start_layout(pad, screen, dpi), &start_when(), place) };
    let mut taken = Vec::new();
    fit(&mut c.main, screen, dpi, &mut taken);
    for p in &mut c.panels {
        fit(p, screen, dpi, &mut taken);
    }
    fit_help(&mut c.help, screen, dpi);
    c
}

/// Une fenetre faite sur l'ecran de base, posee sur celui-ci : meme distance au bord le plus proche, a l'echelle.
fn fit_rect(x: i32, y: i32, rw: u32, rh: u32, w: u32, h: u32, screen: Rect) -> (i32, i32) {
    let ky = f64::from(screen.h) / f64::from(MODEL.h);
    let nx = along(x, rw as i32, MODEL.w as i32, w as i32, screen.w as i32, ky);
    let ny = along(y, rh as i32, MODEL.h as i32, h as i32, screen.h as i32, ky);
    (screen.x + nx, screen.y + ny)
}

/// L'echelle de l'ecran : la plus petite des deux, pour que tout tienne.
fn scale_of(screen: Rect) -> f64 {
    (f64::from(screen.h) / f64::from(MODEL.h)).min(f64::from(screen.w) / f64::from(MODEL.w))
}

/// L'aide manette : texte a l'echelle, et ses deux places (menu, en jeu) gardees pres du meme bord.
fn fit_help(h: &mut Help, screen: Rect, dpi: f64) {
    let k = scale_of(screen);
    let fs = ((f64::from(h.hfs) * k).max(READABLE.min(f64::from(h.hfs))) / dpi).round().clamp(10.0, 34.0);
    let grow = fs * dpi / f64::from(h.hfs.max(1));
    h.hfs = fs as u32;
    let size = |v: u32| ((f64::from(v) * grow).round() as u32).max(1);
    if let (Some(x), Some(y), Some(rw), Some(rh)) = (h.hx, h.hy, h.hrw, h.hrh) {
        let (w, hh) = (size(rw), size(rh));
        let (nx, ny) = fit_rect(x, y, rw, rh, w, hh, screen);
        (h.hx, h.hy, h.hrw, h.hrh) = (Some(nx), Some(ny), Some(w), Some(hh));
    }
    if let (Some(x), Some(y), Some(rw), Some(rh)) = (h.gx, h.gy, h.grw, h.grh) {
        let (w, hh) = (size(rw), size(rh));
        let (nx, ny) = fit_rect(x, y, rw, rh, w, hh, screen);
        (h.gx, h.gy, h.grw, h.grh) = (Some(nx), Some(ny), Some(w), Some(hh));
    }
}

/// Le lecteur (ses quatre places) et l'icone du compagnon, poses sur cet ecran.
fn fit_media_icone(s: &mut Settings, screen: Rect, dpi: f64) {
    let k = scale_of(screen);
    let px = |v: u32| ((f64::from(v) * k).round() as u32).max(1);
    let css = |pw: u32| ((f64::from(pw) * k / dpi).round() as u32).clamp(200, 1600);
    for p in s.media.places.values_mut() {
        let (w, h) = (px(p.rw), px(p.rh));
        (p.x, p.y) = fit_rect(p.x, p.y, p.rw, p.rh, w, h, screen);
        (p.rw, p.rh, p.pw) = (w, h, css(p.pw));
    }
    let m = &mut s.media;
    if let (Some(x), Some(y), Some(rw), Some(rh)) = (m.x, m.y, m.rw, m.rh) {
        let (w, h) = (px(rw), px(rh));
        let (nx, ny) = fit_rect(x, y, rw, rh, w, h, screen);
        (m.x, m.y, m.rw, m.rh, m.pw) = (Some(nx), Some(ny), Some(w), Some(h), css(m.pw));
    }
    let i = &mut s.icone;
    if let (Some(x), Some(y), Some(rw), Some(rh)) = (i.x, i.y, i.rw, i.rh) {
        let (w, h) = (px(rw), px(rh));
        let (nx, ny) = fit_rect(x, y, rw, rh, w, h, screen);
        (i.x, i.y, i.rw, i.rh) = (Some(nx), Some(ny), Some(w), Some(h));
    }
}

/// Reglages d'une installation neuve : la configuration de base (disposition, apparence, lecteur, raccourcis...), posee sur cet ecran.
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
    fit_media_icone(&mut s, screen, dpi);
    (s.input, s.place) = (input_name(pad).into(), from.place.clone());
    s.confs.clear();
    for (pad, place) in [true, false].into_iter().flat_map(|p| PLACES.map(|x| (p, x))) {
        let conf = start_conf(pad, place, screen, dpi);
        let k = key(input_name(pad), place);
        if k == key(&s.input, &s.place) {
            set_conf(&mut s, conf);
        } else {
            s.confs.insert(k, conf);
        }
    }
    // Le lecteur est a la place du contexte affiche.
    if let Some(p) = s.media.places.get(&settings::media_key(&s.input, &s.place)).cloned() {
        let m = &mut s.media;
        (m.x, m.y, m.rw, m.rh, m.pw) = (Some(p.x), Some(p.y), Some(p.rw), Some(p.rh), p.pw);
    }
    s
}

/// Place et taille de depart pour les panneaux du joueur, a chaque endroit ; ce qu'ils affichent ne change pas.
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
    for place in PLACES {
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

    /// La configuration de base telle qu'elle a ete faite, pour une commande et un endroit.
    fn made(pad: bool, place: &str) -> Conf {
        settings::merge_conf(&start()["confs"][key(input_name(pad), place)]).unwrap()
    }

    #[test]
    fn the_model_screen_gets_the_layout_exactly_as_it_was_made() {
        for (pad, here) in [true, false].into_iter().flat_map(|p| PLACES.map(|x| (p, x))) {
            let (c, m) = (start_conf(pad, here, MODEL, 1.0), made(pad, here));
            assert_eq!(all(&c).iter().map(|p| (place(p), p.fs, p.pw, p.lw)).collect::<Vec<_>>(), all(&m).iter().map(|p| (place(p), p.fs, p.pw, p.lw)).collect::<Vec<_>>(), "{pad} {here}");
            assert_eq!(c.help, m.help, "{pad} {here}");
            assert_eq!(all(&c).iter().map(|p| &p.secs).collect::<Vec<_>>(), all(&m).iter().map(|p| &p.secs).collect::<Vec<_>>(), "ce qu'ils montrent : tel quel");
        }
        let s = start_settings(&Settings::default(), false, MODEL, 1.0);
        let base = start()["look"]["media"].clone();
        assert_eq!((s.media.on, s.media.mini, s.media.src.as_str()), (true, true, "yt"), "le lecteur replie, YouTube choisi");
        assert_eq!(s.media.url, settings::MEDIA_PLAYLIST, "la playlist chargee");
        assert_eq!(s.media.places.keys().collect::<Vec<_>>(), settings::MEDIA_PLACES.iter().copied().collect::<std::collections::BTreeSet<_>>().into_iter().collect::<Vec<_>>());
        assert_eq!((s.media.x, s.media.y), (base["x"].as_i64().map(|v| v as i32), base["y"].as_i64().map(|v| v as i32)));
        assert_eq!(s.icone.x, start()["look"]["icone"]["x"].as_i64().map(|v| v as i32));
    }

    #[test]
    fn on_every_screen_panels_are_readable_inside_and_apart() {
        for (w, h, dpi) in SCREENS {
            for (pad, here) in [true, false].into_iter().flat_map(|p| PLACES.map(|x| (p, x))) {
                let l = start_conf(pad, here, at(w, h), dpi);
                let panels = all(&l);
                assert_eq!(panels.len(), all(&made(pad, here)).len());
                for (i, p) in panels.iter().enumerate() {
                    let (x, y, pw, ph) = place(p);
                    assert!(x >= 0 && y >= 0 && x + pw <= w as i32 && y + ph <= h as i32, "{w}x{h} manette={pad} panneau {i} dehors : {:?}", place(p));
                    let want = all(&made(pad, here))[i].fs;
                    assert!(f64::from(p.fs) * dpi >= 11.5_f64.min(f64::from(want) - 0.5), "{w}x{h} texte {} trop petit", p.fs);
                    for q in &panels[i + 1..] {
                        let (a, b, c, d) = place(q);
                        assert!(!(x < a + c && a < x + pw && y < b + d && b < y + ph), "{w}x{h} manette={pad} {here} se recouvrent : {:?} {:?}", place(p), place(q));
                    }
                }
            }
            // Le lecteur et l'icone restent dans l'ecran, quel qu'il soit.
            let s = start_settings(&Settings::default(), true, at(w, h), dpi);
            for p in s.media.places.values() {
                assert!(p.x > -40 && p.y > -40 && p.x + p.rw as i32 <= w as i32 + 40 && p.y + p.rh as i32 <= h as i32 + 40, "{w}x{h} lecteur dehors : {p:?}");
            }
            let i = &s.icone;
            assert!(i.x.unwrap() >= 0 && i.x.unwrap() + i.rw.unwrap() as i32 <= w as i32, "{w}x{h} icone dehors");
        }
    }

    #[test]
    fn panels_keep_their_distance_to_the_nearest_edge() {
        // Deux fois plus haut : tout double, chacun reste a la meme distance (doublee) de son bord.
        let m = start_layout(true, MODEL, 1.0);
        let big = start_layout(true, at(5120, 2880), 1.0);
        assert_eq!(big.main.fs, (m.main.fs * 2).min(34));
        let near = |x: i32, w: i32, sw: i32, nx: i32, nw: i32, nsw: i32, k: i32| if x <= sw - x - w { nx == x * k } else { nsw - nx - nw == (sw - x - w) * k };
        for (a, b) in all(&m).iter().zip(all(&big)) {
            let ((x, _, w, _), (nx, _, nw, _)) = (place(a), place(b));
            assert!(near(x, w, 2560, nx, nw, 5120, 2), "{:?} -> {:?}", place(a), place(b));
        }
        // Seulement plus large : ceux de droite restent a droite, ceux de gauche a gauche, a la meme taille.
        let wide = start_layout(true, at(3440, 1440), 1.0);
        for (a, b) in all(&m).iter().zip(all(&wide)) {
            let ((x, _, w, _), (nx, _, nw, _)) = (place(a), place(b));
            assert_eq!(w, nw);
            assert!(near(x, w, 2560, nx, nw, 3440, 1), "{:?} -> {:?}", place(a), place(b));
        }
        // Ecran principal qui ne commence pas a zero.
        let moved = start_layout(true, Rect { x: 100, y: 50, w: 2560, h: 1440 }, 1.0);
        assert_eq!((moved.main.x, moved.main.y), (m.main.x.map(|v| v + 100), m.main.y.map(|v| v + 50)));
    }

    #[test]
    fn a_new_player_keeps_his_language_and_gets_the_six_configurations() {
        let from = Settings { lang: "es".into(), log_path: Some("X:/Client.txt".into()), ..Settings::default() };
        let s = start_settings(&from, false, at(1920, 1080), 1.0);
        assert_eq!((s.lang.as_str(), s.log_path.as_deref(), s.tuto, s.advanced, s.build_source.as_str()), ("es", Some("X:/Client.txt"), false, false, "default"));
        let look = &start()["look"];
        assert_eq!((s.input.as_str(), s.place.as_str(), s.per_input, s.bg.as_str(), s.police.as_str()), ("mouse", "map", true, look["bg"].as_str().unwrap(), "fontin"));
        assert_eq!(s.confs.keys().collect::<Vec<_>>(), ["mouse/menu", "mouse/town", "pad/map", "pad/menu", "pad/town"]);
        for (pad, here) in [true, false].into_iter().flat_map(|p| PLACES.map(|x| (p, x))) {
            let c = conf_at(&s, pad, here);
            let model = start_conf(pad, here, at(1920, 1080), 1.0);
            assert_eq!(all(&c).iter().map(|p| place(p)).collect::<Vec<_>>(), all(&model).iter().map(|p| place(p)).collect::<Vec<_>>());
            assert_eq!(c.help, model.help);
        }
        assert_eq!(settings::parse(&serde_json::to_string(&s).unwrap()), s, "relu a l'identique");
        // Remis a neuf en ville : c'est la configuration de la ville qui s'affiche, et le lecteur a sa place de ville.
        let s = start_settings(&Settings { place: "town".into(), ..from }, true, MODEL, 1.0);
        assert_eq!((s.place.as_str(), s.confs.contains_key("pad/town"), s.confs.len()), ("town", false, 5));
        assert_eq!(s.media.x, Some(s.media.places["pad/town"].x));
    }

    #[test]
    fn the_base_configuration_holds_nothing_personal() {
        let raw = START.to_lowercase();
        for word in ["users", "appdata", "client.txt", "\\\\", "c:/", "d:/", "@", "logpath", "journalpath", "buildsource", "\"lang\"", "vlang", "\"tuto\"", "\"advanced\"", "characters", "update", "\"mx\"", "\"my\"", "langasked"] {
            assert!(!raw.contains(word), "la configuration de base contient {word}");
        }
        // Les seules adresses : celles du lecteur par defaut.
        let urls: Vec<&str> = raw.match_indices("http").map(|(i, _)| &raw[i..raw[i..].find('"').map(|e| i + e).unwrap()]).collect();
        assert!(urls.iter().all(|u| u.starts_with("https://www.youtube.com/") || u.starts_with("https://www.twitch.tv/lofigirl")), "{urls:?}");
        let look = start()["look"].as_object().unwrap().clone();
        for k in ["lang", "vlang", "tuto", "advanced", "logPath", "journalPath", "buildSource", "input", "place", "confs", "panels", "mx", "my"] {
            assert!(!look.contains_key(k), "{k}");
        }
        // Une installation neuve garde ce qui tient au joueur, rien de la machine qui a fait la configuration.
        let s = start_settings(&Settings::default(), true, MODEL, 1.0);
        assert_eq!((s.lang.as_str(), s.tuto, s.advanced, s.log_path.as_deref(), s.journal_path.as_deref()), (Settings::default().lang.as_str(), false, false, None, None));
    }

    #[test]
    fn each_command_and_each_place_keeps_its_changes() {
        let mut s = start_settings(&Settings::default(), false, MODEL, 1.0);
        assert!(!follow(&mut s, false, Some("map")) && !follow(&mut s, false, None), "rien n'a change");
        let before = s.clone();
        s.theme = "givre".into();
        // Chaque configuration recoit sa marque (place, et aide manette).
        let all6 = [(false, "map"), (false, "town"), (false, "menu"), (true, "menu"), (true, "town"), (true, "map")];
        for (n, (pad, place)) in all6.into_iter().enumerate() {
            assert_eq!(follow(&mut s, pad, Some(place)), n > 0);
            (s.x, s.gx) = (Some(n as i32), Some(100 + n as i32));
            assert_eq!(s.confs.len(), 5);
            assert!(!s.confs.contains_key(&key(&s.input, &s.place)));
        }
        for (n, (pad, place)) in all6.into_iter().enumerate() {
            assert_eq!(conf_at(&s, pad, place).main.x, Some(n as i32));
            assert!(follow(&mut s, pad, Some(place)));
            assert_eq!((s.x, s.gx, s.theme.as_str()), (Some(n as i32), Some(100 + n as i32), "givre"));
        }
        // Zone inconnue : on reste au meme endroit.
        follow(&mut s, true, Some("town"));
        assert!(follow(&mut s, false, None));
        assert_eq!((s.x, s.place.as_str(), s.input.as_str()), (Some(1), "town", "mouse"));
        // Un aller-retour sans toucher a rien ne change rien.
        let mut t = before.clone();
        follow(&mut t, true, Some("town"));
        follow(&mut t, false, Some("map"));
        assert_eq!(t, before);
    }

    #[test]
    fn with_the_option_off_only_the_place_counts() {
        let mut s = start_settings(&Settings::default(), true, MODEL, 1.0);
        s.per_input = false;
        assert!(!follow(&mut s, false, Some("map")));
        assert!(follow(&mut s, false, Some("town")));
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
                assert!(follow(&mut s, pad, Some("town")));
                assert!(s.secs["skills"]);
                // L'autre commande part de la meme chose, endroit par endroit.
                let town = conf_of(&s);
                assert_eq!(follow(&mut s, !pad, Some("town")), per_input);
                assert_eq!(conf_of(&s), town);
                assert!(follow(&mut s, !pad, Some("map")));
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
        assert_eq!(conf_at(&s, false, "town"), s.confs["pad/town"]);
        assert_eq!(conf_at(&s, false, "map"), conf_of(&s));
        s.confs.clear();
        assert_eq!(conf_at(&s, false, "town"), conf_of(&s));
    }

    /// Ce que la page envoie : les quatre configurations, chacune avec sa marque.
    fn edited(s: &Settings) -> Value {
        let mut confs = serde_json::Map::new();
        for (n, (pad, place)) in [(true, "town"), (true, "map"), (false, "town"), (false, "map"), (true, "menu"), (false, "menu")].into_iter().enumerate() {
            let mut c = conf_at(s, pad, place);
            (c.main.x, c.help.hx) = (Some(-1000 - n as i32), Some(n as i32));
            confs.insert(key(input_name(pad), place), json!(c));
        }
        json!({"perInput": true, "hl": "#FF9D2E", "hsym": "xbox", "input": "pad", "confs": confs})
    }

    #[test]
    fn saving_the_edition_replaces_every_configuration() {
        let start = start_settings(&Settings::default(), true, MODEL, 1.0);
        let mut s = start.clone();
        apply_edit(&mut s, edited(&start), false, Some("town")).unwrap();
        assert_eq!((s.input.as_str(), s.place.as_str(), s.x, s.hx, s.y), ("mouse", "town", Some(-1002), Some(2), conf_at(&start, false, "town").main.y));
        assert_eq!((s.hl.as_str(), s.hsym.as_str(), s.theme.as_str()), ("#ff9d2e", "xbox", start.theme.as_str()));
        assert_eq!(s.confs.iter().map(|(k, c)| (k.as_str(), c.main.x.unwrap())).collect::<Vec<_>>(), [("mouse/map", -1003), ("mouse/menu", -1005), ("pad/map", -1001), ("pad/menu", -1004), ("pad/town", -1000)]);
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
        apply_edit(&mut s, e, false, Some("map")).unwrap();
        assert_eq!((s.per_input, s.input.as_str(), s.x), (false, "pad", Some(-1001)));
        assert_eq!(s.confs.keys().collect::<Vec<_>>(), ["pad/menu", "pad/town"]);
    }

    #[test]
    fn opening_a_menu_shows_its_own_configuration_then_the_place_comes_back() {
        let mut s = start_settings(&Settings::default(), false, MODEL, 1.0);
        s.x = Some(7);
        assert!(follow(&mut s, false, Some("menu")));
        let pts = |s: &Settings| all(&conf_of(s)).iter().any(|p| p.secs["pts"]);
        assert!(pts(&s), "les points passifs dans le menu");
        assert!(follow(&mut s, false, Some("map")));
        assert_eq!((s.x, pts(&s)), (Some(7), false));
    }

    #[test]
    fn older_settings_get_menus_made_from_the_maps() {
        let mut s = start_settings(&Settings::default(), true, MODEL, 1.0);
        s.confs.retain(|k, _| !k.ends_with("/menu"));
        // Avant les menus, les points passifs se montraient partout.
        s.secs.insert("pts".into(), true);
        s.confs.get_mut("pad/town").unwrap().main.secs.insert("pts".into(), true);
        let map = conf_of(&s);
        add_menus(&mut s);
        let shows = |c: &Conf| all(c).iter().any(|p| p.secs["pts"]);
        assert!(shows(&s.confs["pad/menu"]) && shows(&s.confs["mouse/menu"]));
        assert_eq!(s.confs["pad/menu"].main.x, map.main.x, "meme disposition que la map");
        assert!(!shows(&conf_of(&s)) && !shows(&s.confs["pad/town"]), "plus d'office en ville ni en map");
        // Une seule fois : le joueur peut ensuite les remettre en ville.
        s.confs.get_mut("pad/town").unwrap().main.secs.insert("pts".into(), true);
        let again = s.clone();
        add_menus(&mut s);
        assert_eq!(s, again);
    }

    #[test]
    fn a_broken_edition_changes_nothing() {
        let start = start_settings(&Settings::default(), true, MODEL, 1.0);
        let mut broken = edited(&start);
        broken["confs"]["mouse/town"] = json!({"main": "x"});
        for e in [Value::Null, json!({}), json!({"confs": {}}), json!({"confs": {"pirate": {}}}), broken] {
            let mut s = start.clone();
            assert!(apply_edit(&mut s, e, true, Some("town")).is_err());
            assert_eq!(s, start);
        }
        // Une configuration pas envoyee reste telle quelle ; les valeurs folles sont nettoyees.
        let mut e = edited(&start);
        e["confs"].as_object_mut().unwrap().remove("mouse/map");
        e["confs"]["pad/map"]["main"]["fs"] = json!(900);
        e["confs"]["pad/map"]["help"]["hgame"] = json!("geant");
        e["hl"] = json!("rouge");
        let mut s = start.clone();
        apply_edit(&mut s, e, true, Some("map")).unwrap();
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
        let left = town.panels.len() - 1;
        town.panels.remove(1);
        s.confs.get_mut("mouse/map").unwrap().main.x = Some(5);
        replace_panels(&mut s, true, MODEL, 1.0);
        let m = start_layout(true, MODEL, 1.0);
        assert_eq!((s.x, s.panels[0].y), (m.main.x, m.panels[0].y));
        let last = s.panels.last().unwrap();
        assert_eq!((last.id, last.x, last.y), (9, Some(60), Some(60)), "inconnu : en haut a gauche");
        let town = &s.confs["pad/town"];
        assert_eq!((town.main.x, town.panels[0].x, town.panels.len()), (m.main.x, m.panels[0].x, left));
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

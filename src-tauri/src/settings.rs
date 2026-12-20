// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Reglages de l'utilisateur. Un fichier abime ou ancien ne doit jamais empecher de demarrer.

use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::collections::BTreeMap;
use std::path::Path;

pub const SECTIONS: [&str; 8] = ["zone", "miss", "build", "skills", "pts", "adv", "lore", "time"];
const SOUNDS: [&str; 5] = ["none", "bip", "cloche", "goutte", "carillon"];
/// Reglages propres a chaque panneau (le panneau principal les garde a la racine).
const PANEL_KEYS: [&str; 17] = ["rw", "rh", "dens", "mode", "rows", "pdir", "secs", "order", "fs", "anchor", "vanchor", "w", "pw", "ph", "lw", "x", "y"];
const MAX_PANELS: usize = 7;
const EVENTS: [&str; 8] = ["zone", "level", "palier", "death", "under", "perm", "advice", "lore"];

/// Memes noms de champs que l'objet `DEF` de la maquette.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub mode: String,
    pub theme: String,
    pub secs: BTreeMap<String, bool>,
    pub order: Vec<String>,
    pub fs: u32,
    pub alpha: u32,
    /// Fond : "none" (uni) ou une texture de `ui/public/art/fonds`.
    pub bg: String,
    /// Cadre ornemental du format panneau et de la fenetre des reglages : "none" ou un cadre de `ui/public/art/cadres`.
    pub frame: String,
    pub texo: u32,
    pub icons: bool,
    pub details: bool,
    pub gamecolors: bool,
    pub fx: bool,
    pub particles: bool,
    pub ambient: bool,
    pub trans: bool,
    pub pulse: bool,
    pub intensity: u32,
    pub ev: BTreeMap<String, String>,
    /// Son joue pour chaque evenement : "none" ou le nom d'un son.
    pub evs: BTreeMap<String, String>,
    pub hold: u32,
    /// Densite d'affichage du panneau principal, et secondes de depliage automatique (0 = jamais).
    pub dens: String,
    pub peek: u32,
    pub toast: bool,
    pub lang: String,
    pub anchor: String,
    pub vanchor: String,
    pub pop: String,
    pub lock: bool,
    pub ontop: bool,
    pub autohide: bool,
    /// Panneau : les cases s'empilent vers le bas ("down") ou vers le haut ("up").
    pub pdir: String,
    /// Format ligne : nombre de lignes.
    pub rows: u32,
    /// Un texte trop long defile doucement de temps en temps.
    pub scroll: bool,
    /// Couleur de la fenetre ("#rrggbb"), sous la texture ; vide = celle du theme.
    pub plain: String,
    /// Visible seulement quand le jeu est au premier plan.
    pub gameonly: bool,
    /// Largeur choisie par section (px) ; absente = automatique.
    pub w: BTreeMap<String, u32>,
    pub pw: u32,
    pub ph: u32,
    pub lw: u32,
    pub log_path: Option<String>,
    pub journal_path: Option<String>,
    pub auto_check_updates: bool,
    /// "default" (build fourni), "imported" ou "none".
    pub build_source: String,
    pub x: Option<i32>,
    pub y: Option<i32>,
    /// Taille qu'avait la fenetre quand cette place a ete retenue : c'est d'elle que se calcule toute nouvelle place.
    pub rw: Option<u32>,
    pub rh: Option<u32>,
    /// Aide manette : "off", "compact", "normal" ou "full", en jeu puis aux commandes ; format, symboles, taille, place.
    pub hgame: String,
    pub hctl: String,
    pub hmode: String,
    pub hsym: String,
    pub hfs: u32,
    pub hx: Option<i32>,
    pub hy: Option<i32>,
    pub hrw: Option<u32>,
    pub hrh: Option<u32>,
    /// Place de l'aide manette en jeu (elle a la sienne : en haut a droite).
    pub gx: Option<i32>,
    pub gy: Option<i32>,
    pub grw: Option<u32>,
    pub grh: Option<u32>,
    /// Demander quel personnage est joue, au lancement et a la connexion.
    pub pickstart: bool,
    /// Derniere position de la fenetre des reglages.
    pub mx: Option<i32>,
    pub my: Option<i32>,
    /// Le tutoriel du premier lancement a ete vu.
    pub tuto: bool,
    /// Menu complet (sinon : l'essentiel).
    pub advanced: bool,
    /// Couleur d'accentuation ("#rrggbb"), vide = celle du theme.
    pub accent: String,
    /// Couleurs propres aux titres, au niveau, au bouton lecture, a la duree et aux compteurs ; vide = celle du theme.
    pub c_title: String,
    pub c_level: String,
    pub c_play: String,
    pub c_time: String,
    pub c_more: String,
    /// Lecture a voix haute : generale, volume, puis par type de texte.
    pub voice: bool,
    pub vvol: u32,
    /// Langue de la voix : « auto » suit celle de l'application.
    pub vlang: String,
    pub vstory: bool,
    pub vtown: bool,
    pub vbonus: bool,
    pub vadvice: bool,
    pub vbuild: bool,
    /// Ou montrer chaque contenu : "both", "town" (en ville) ou "map" (hors de la ville). Les competences ont leur propre entree.
    pub when: BTreeMap<String, String>,
    /// Volume des sons d'alerte.
    pub svol: u32,
    /// Panneaux supplementaires, chacun dans sa fenetre.
    pub panels: Vec<Panel>,
    /// Une disposition avec la manette, une autre au clavier et a la souris.
    pub per_input: bool,
    /// A qui est la disposition ci-dessus : "pad" ou "mouse" ; "" : reglages d'avant cette option ; "new" : installation neuve.
    pub input: String,
    /// L'autre disposition, en attente.
    pub alt: Option<Layout>,
}

/// La disposition des panneaux, sans l'apparence.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Layout {
    pub main: Panel,
    pub panels: Vec<Panel>,
}

/// Un panneau supplementaire : ses sections, son format, sa place.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Panel {
    pub id: u32,
    pub dens: String,
    pub mode: String,
    pub rows: u32,
    pub pdir: String,
    pub secs: BTreeMap<String, bool>,
    pub order: Vec<String>,
    pub fs: u32,
    pub anchor: String,
    pub vanchor: String,
    pub w: BTreeMap<String, u32>,
    pub pw: u32,
    pub ph: u32,
    pub lw: u32,
    pub x: Option<i32>,
    pub y: Option<i32>,
    pub rw: Option<u32>,
    pub rh: Option<u32>,
}

fn defaults() -> Value {
    json!({
        "mode": "line", "theme": "exile",
        "secs": {"zone": true, "miss": true, "build": true, "skills": true, "pts": true, "adv": true, "lore": true, "time": false},
        "order": SECTIONS,
        "fs": 15, "alpha": 100, "bg": "muraille", "frame": "tresse", "texo": 100,
        "icons": true, "details": true, "gamecolors": false,
        "fx": true, "particles": true, "ambient": true, "trans": true, "pulse": true, "intensity": 60,
        "ev": {"zone": "hl", "level": "flash", "palier": "hl", "death": "flash", "under": "hl", "perm": "hl", "advice": "hl", "lore": "hl"},
        "evs": {"zone": "none", "level": "none", "palier": "none", "death": "none", "under": "none", "perm": "none", "advice": "none", "lore": "none"},
        "hold": 12, "dens": "normal", "peek": 6, "toast": true, "lang": "us",
        "anchor": "left", "vanchor": "top", "pop": "up",
        "lock": false, "ontop": true, "autohide": true,
        "pdir": "down", "rows": 1, "scroll": false, "plain": "", "gameonly": true,
        "w": {}, "pw": 420, "ph": 0, "lw": 0,
        "logPath": null, "journalPath": null, "autoCheckUpdates": true, "buildSource": "default",
        "x": null, "y": null, "rw": null, "rh": null,
        "hgame": "compact", "hctl": "normal", "hmode": "line", "hsym": "auto", "hfs": 15, "hx": null, "hy": null, "hrw": null, "hrh": null, "gx": null, "gy": null, "grw": null, "grh": null, "pickstart": true,
        "mx": null, "my": null, "tuto": false, "advanced": false,
        "accent": "", "cTitle": "", "cLevel": "", "cPlay": "", "cTime": "", "cMore": "", "voice": true, "vvol": 80, "vlang": "auto", "vstory": true, "vtown": true, "vbonus": true, "vadvice": true, "vbuild": true, "svol": 70,
        "when": {"zone": "both", "miss": "both", "build": "both", "pts": "both", "adv": "both", "lore": "both", "time": "both", "skills": "town"},
        "panels": [], "perInput": true, "input": "new", "alt": null
    })
}

impl Default for Settings {
    fn default() -> Self {
        serde_json::from_value(defaults()).expect("les reglages par defaut sont valides")
    }
}

/// Valeurs admises pour les champs a choix, et bornes des nombres.
fn choices(key: &str) -> Option<&'static [&'static str]> {
    Some(match key {
        "mode" | "hmode" => &["line", "panel"],
        "hgame" | "hctl" => &["off", "compact", "normal", "full"],
        "hsym" => &["auto", "ps", "xbox"],
        "vlang" => &["auto", "fr", "us"],
        "theme" => &["reliquaire", "givre", "vaal", "sobre", "wraeclast", "exile"],
        "bg" => &["none", "pierre", "ardoise", "obsidienne", "muraille", "cuir", "parchemin", "fer", "fer-rouille", "bois-noirci", "damas", "damas-cramoisi", "brocart"],
        "frame" => &["none", "gothique", "volute", "rinceaux", "tresse", "enluminure", "fer-forge"],
        "lang" => &["us", "es", "fr"],
        "anchor" => &["left", "center", "right"],
        "vanchor" => &["top", "center", "bottom"],
        "pop" => &["up", "down"],
        "pdir" => &["down", "up"],
        "dens" => &["compact", "normal", "full"],
        "buildSource" => &["default", "imported", "none"],
        "input" => &["", "pad", "mouse", "new"],
        _ => return None,
    })
}

fn bounds(key: &str) -> Option<(u64, u64)> {
    Some(match key {
        "fs" | "hfs" => (10, 34),
        "alpha" => (10, 100),
        "texo" | "intensity" => (0, 100),
        "hold" => (0, 120),
        "peek" => (0, 30),
        "vvol" | "svol" => (0, 100),
        "rows" => (1, 4),
        "pw" => (180, 4000),
        "ph" | "lw" => (0, 4000),
        _ => return None,
    })
}

fn bool_like(v: &Value) -> Option<bool> {
    match v {
        Value::Bool(b) => Some(*b),
        // La maquette enregistrait 0 / 1.
        Value::Number(n) => n.as_u64().filter(|n| *n <= 1).map(|n| n == 1),
        _ => None,
    }
}

fn merge_field(key: &str, default: &Value, raw: &Value) -> Value {
    match (key, default) {
        ("order", _) => {
            let mut order: Vec<&str> = Vec::new();
            for s in raw.as_array().into_iter().flatten().filter_map(Value::as_str) {
                if SECTIONS.contains(&s) && !order.contains(&s) {
                    order.push(s);
                }
            }
            if order.len() < 2 {
                order.clear();
            }
            // Une section absente se range juste apres celle qui la precede d'habitude.
            for (i, s) in SECTIONS.iter().enumerate() {
                if !order.contains(s) {
                    let after = SECTIONS[..i].iter().rev().find_map(|p| order.iter().position(|o| o == p));
                    order.insert(after.map_or(0, |a| a + 1), s);
                }
            }
            json!(order)
        }
        ("secs", Value::Object(def)) => {
            let mut out = def.clone();
            for (k, v) in raw.as_object().into_iter().flatten() {
                if let (true, Some(b)) = (def.contains_key(k), bool_like(v)) {
                    out.insert(k.clone(), json!(b));
                }
            }
            if !out.values().any(|v| v == &json!(true)) {
                out.insert("zone".into(), json!(true));
            }
            Value::Object(out)
        }
        ("ev", Value::Object(def)) => {
            let mut out = def.clone();
            for (k, v) in raw.as_object().into_iter().flatten() {
                if EVENTS.contains(&k.as_str()) && matches!(v.as_str(), Some("none" | "hl" | "flash")) {
                    out.insert(k.clone(), v.clone());
                }
            }
            Value::Object(out)
        }
        ("when", Value::Object(def)) => {
            let mut out = def.clone();
            for (k, v) in raw.as_object().into_iter().flatten() {
                if def.contains_key(k) && matches!(v.as_str(), Some("both" | "town" | "map")) {
                    out.insert(k.clone(), v.clone());
                }
            }
            Value::Object(out)
        }
        ("evs", Value::Object(def)) => {
            let mut out = def.clone();
            for (k, v) in raw.as_object().into_iter().flatten() {
                if EVENTS.contains(&k.as_str()) && v.as_str().is_some_and(|s| SOUNDS.contains(&s)) {
                    out.insert(k.clone(), v.clone());
                }
            }
            Value::Object(out)
        }
        ("w", _) => {
            let mut out = Map::new();
            for (k, v) in raw.as_object().into_iter().flatten() {
                if let (true, Some(n)) = (SECTIONS.contains(&k.as_str()), v.as_u64()) {
                    out.insert(k.clone(), json!(n.clamp(24, 4000)));
                }
            }
            Value::Object(out)
        }
        ("logPath" | "journalPath", _) => raw.as_str().filter(|s| !s.is_empty()).map(|s| json!(s)).unwrap_or(Value::Null),
        ("alt", _) => merge_layout(raw).map_or(Value::Null, |l| json!(l)),
        ("panels", _) => json!(raw.as_array().into_iter().flatten().filter_map(merge_panel).take(MAX_PANELS).collect::<Vec<_>>()),
        ("plain" | "accent" | "cTitle" | "cLevel" | "cPlay" | "cTime" | "cMore", _) => {
            let s = raw.as_str().unwrap_or("").to_ascii_lowercase();
            let ok = s.len() == 7 && s.starts_with('#') && s[1..].chars().all(|c| c.is_ascii_hexdigit());
            json!(if ok { s } else { String::new() })
        }
        ("rw" | "rh" | "hrw" | "hrh" | "grw" | "grh", _) => raw.as_u64().filter(|n| (1..20_000).contains(n)).map(|n| json!(n)).unwrap_or(Value::Null),
        ("x" | "y" | "mx" | "my" | "hx" | "hy" | "gx" | "gy", _) => raw.as_i64().filter(|n| n.abs() < 100_000).map(|n| json!(n)).unwrap_or(Value::Null),
        (_, Value::Bool(_)) => bool_like(raw).map(|b| json!(b)).unwrap_or_else(|| default.clone()),
        (_, Value::Number(_)) => match (raw.as_u64(), bounds(key)) {
            (Some(n), Some((lo, hi))) if (lo..=hi).contains(&n) => json!(n),
            _ => default.clone(),
        },
        (_, Value::String(_)) => match (raw.as_str(), choices(key)) {
            (Some(s), Some(allowed)) if allowed.contains(&s) => json!(s),
            _ => default.clone(),
        },
        _ => default.clone(),
    }
}

/// Un panneau supplementaire lu : memes regles que le panneau principal, mais aucune section d'office.
fn merge_panel(raw: &Value) -> Option<Value> {
    let id = raw.get("id")?.as_u64().filter(|n| (1..=99).contains(n))?;
    let defaults = defaults();
    let mut out = Map::new();
    out.insert("id".into(), json!(id));
    for key in PANEL_KEYS {
        let default = &defaults[key];
        let value = match (key, raw.get(key)) {
            ("secs", given) => {
                let mut secs: Map<String, Value> = SECTIONS.iter().map(|s| (s.to_string(), json!(false))).collect();
                for (k, v) in given.and_then(Value::as_object).into_iter().flatten() {
                    if let (true, Some(b)) = (secs.contains_key(k), bool_like(v)) {
                        secs.insert(k.clone(), json!(b));
                    }
                }
                if !secs.values().any(|v| v == &json!(true)) {
                    secs.insert("time".into(), json!(true));
                }
                Value::Object(secs)
            }
            ("order", None) => merge_field(key, default, &Value::Null),
            (_, Some(v)) => merge_field(key, default, v),
            (_, None) => default.clone(),
        };
        out.insert(key.to_string(), value);
    }
    Some(Value::Object(out))
}

/// Une disposition lue : memes regles que les panneaux. `None` si elle est illisible.
pub fn merge_layout(raw: &Value) -> Option<Layout> {
    let main = merge_panel(raw.get("main")?)?;
    let panels = merge_field("panels", &Value::Null, raw.get("panels").unwrap_or(&Value::Null));
    serde_json::from_value(json!({ "main": main, "panels": panels })).ok()
}

/// Anciens reglages : un interrupteur general « son », un son commun, et oui/non par evenement.
fn upgrade_sounds(raw: &mut Map<String, Value>) {
    let legacy = raw.get("evs").and_then(Value::as_object).is_some_and(|m| m.values().any(|v| bool_like(v).is_some()));
    let on = raw.get("sound").and_then(bool_like);
    if !legacy && on.is_none() {
        return;
    }
    let beep = raw.get("beep").and_then(Value::as_str).filter(|s| SOUNDS.contains(s) && *s != "none").unwrap_or("bip").to_string();
    let old = raw.get("evs").and_then(Value::as_object).cloned().unwrap_or_default();
    let mut evs = Map::new();
    for e in EVENTS {
        let allowed = old.get(e).and_then(bool_like).unwrap_or(true);
        evs.insert(e.to_string(), json!(if on == Some(true) && allowed { beep.as_str() } else { "none" }));
    }
    raw.insert("evs".into(), Value::Object(evs));
}

/// Cadre conseille pour chaque theme (docs/design/charte.md) ; le theme sobre n'en a pas.
fn theme_frame(theme: &str) -> &'static str {
    match theme {
        "givre" => "tresse",
        "vaal" => "rinceaux",
        "sobre" => "none",
        "wraeclast" => "fer-forge",
        "exile" => "tresse",
        "reliquaire" => "gothique",
        // theme absent ou inconnu : celui d'une installation neuve (exile)
        _ => "tresse",
    }
}

/// Anciens fonds (motifs dessines et photos retirees) : la texture la plus proche.
/// Fichier d'avant les cadres (pas de champ `frame`) : il recoit le cadre conseille de son theme, et la couleur
/// de fenetre, qui ne servait alors qu'au fond uni, est oubliee des qu'une texture est choisie.
fn upgrade_look(raw: &mut Map<String, Value>) {
    let moved = match raw.get("bg").and_then(Value::as_str) {
        Some("gothique") => Some("muraille"),
        Some("boiserie" | "stalle") => Some("bois-noirci"),
        Some("ferronnerie") => Some("fer"),
        Some("remplage" | "frise") => Some("pierre"),
        _ => None,
    };
    if let Some(bg) = moved {
        raw.insert("bg".into(), json!(bg));
    }
    if raw.contains_key("frame") {
        return;
    }
    let theme = raw.get("theme").and_then(Value::as_str).unwrap_or("").to_string();
    raw.insert("frame".into(), json!(theme_frame(&theme)));
    if raw.get("bg").and_then(Value::as_str).is_some_and(|bg| bg != "none") {
        raw.insert("plain".into(), json!(""));
    }
}

/// Avant, les competences vivaient dans la section du palier : elles restent dans le panneau ou il etait.
/// Et l'accent teintait aussi les titres, le niveau, la lecture et les compteurs : ils gardent la couleur choisie.
fn upgrade_split(raw: &mut Map<String, Value>) {
    fn follow(secs: Option<&mut Value>) {
        let Some(secs) = secs.and_then(Value::as_object_mut) else { return };
        if let (false, Some(build)) = (secs.contains_key("skills"), secs.get("build").cloned()) {
            secs.insert("skills".into(), build);
        }
    }
    follow(raw.get_mut("secs"));
    for p in raw.get_mut("panels").and_then(Value::as_array_mut).into_iter().flatten() {
        follow(p.get_mut("secs"));
    }
    if !raw.contains_key("cTitle") {
        if let Some(accent) = raw.get("accent").cloned() {
            for key in ["cTitle", "cLevel", "cPlay", "cMore"] {
                raw.insert(key.into(), accent.clone());
            }
        }
    }
}

/// Complete et nettoie des reglages lus : champs manquants, inconnus ou de mauvais type -> valeur par defaut.
pub fn merge_with_defaults(raw: Value) -> Settings {
    let defaults = defaults();
    let empty = Map::new();
    let mut raw = raw.as_object().unwrap_or(&empty).clone();
    // Reglages d'avant les deux dispositions : celle du joueur vaut pour les deux.
    if !raw.is_empty() && !raw.contains_key("input") {
        raw.insert("input".into(), json!(""));
    }
    upgrade_sounds(&mut raw);
    upgrade_look(&mut raw);
    upgrade_split(&mut raw);
    let raw = &raw;
    let mut out = Map::new();
    for (key, default) in defaults.as_object().expect("objet") {
        let value = match raw.get(key) {
            Some(v) => merge_field(key, default, v),
            None if key == "order" || key == "secs" => merge_field(key, default, &Value::Null),
            None => default.clone(),
        };
        out.insert(key.clone(), value);
    }
    serde_json::from_value(Value::Object(out)).unwrap_or_default()
}

pub fn parse(text: &str) -> Settings {
    merge_with_defaults(serde_json::from_str(text).unwrap_or(Value::Null))
}

pub fn load(path: &Path) -> Settings {
    std::fs::read_to_string(path).map(|t| parse(&t)).unwrap_or_default()
}

pub fn save(path: &Path, settings: &Settings) -> std::io::Result<()> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)?;
    }
    let tmp = path.with_extension("tmp");
    std::fs::write(&tmp, serde_json::to_vec_pretty(settings).map_err(std::io::Error::other)?)?;
    std::fs::rename(&tmp, path)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn skills_follow_the_build_of_older_settings() {
        // Avant, les competences vivaient dans la section du palier : elles restent la ou il etait, et nulle part ailleurs.
        let s = merge_with_defaults(json!({"secs": {"build": false, "zone": true}, "panels": [{"id": 1, "secs": {"build": true}}, {"id": 2, "secs": {"miss": true}}]}));
        assert!(!s.secs["skills"] && s.panels[0].secs["skills"] && !s.panels[1].secs["skills"]);
        let s = merge_with_defaults(json!({"secs": {"build": true, "skills": false}}));
        assert!(s.secs["build"] && !s.secs["skills"]);
        assert!(Settings::default().secs["skills"]);
    }

    #[test]
    fn own_colors_start_from_the_accent_already_chosen() {
        let s = merge_with_defaults(json!({"accent": "#11aa99"}));
        assert_eq!((s.c_title.as_str(), s.c_level.as_str(), s.c_play.as_str(), s.c_more.as_str(), s.c_time.as_str()), ("#11aa99", "#11aa99", "#11aa99", "#11aa99", ""));
        let s = merge_with_defaults(json!({"accent": "#11aa99", "cTitle": "", "cPlay": "#FF0000", "cTime": "bleu"}));
        assert_eq!((s.c_title.as_str(), s.c_level.as_str(), s.c_play.as_str(), s.c_time.as_str()), ("", "", "#ff0000", ""));
    }

    #[test]
    fn each_content_has_its_place_and_old_settings_get_the_default() {
        let old = merge_with_defaults(json!({"fs": 15}));
        assert_eq!((old.when["skills"].as_str(), old.when["zone"].as_str(), old.when.len()), ("town", "both", 8));
        let s = merge_with_defaults(json!({"when": {"skills": "both", "miss": "map", "lore": "lune", "pirate": "town"}}));
        assert_eq!((s.when["skills"].as_str(), s.when["miss"].as_str(), s.when["lore"].as_str(), s.when.len()), ("both", "map", "both", 8));
    }
    use serde_json::json;

    #[test]
    fn merge_fills_missing_fields() {
        let s = merge_with_defaults(json!({}));
        assert_eq!((s.mode.as_str(), s.lang.as_str(), s.hold), ("line", "us", 12));
        assert!(!s.secs["time"] && s.secs["zone"] && s.secs["lore"]);
        assert_eq!(s.order, ["zone", "miss", "build", "skills", "pts", "adv", "lore", "time"]);
        assert_eq!((s.theme.as_str(), s.bg.as_str(), s.frame.as_str(), s.fs, s.alpha), ("exile", "muraille", "tresse", 15, 100));
        assert_eq!((s.anchor.as_str(), s.vanchor.as_str(), s.pop.as_str()), ("left", "top", "up"));
        assert!(s.ontop && !s.lock && s.auto_check_updates && s.log_path.is_none());
        assert_eq!(s.ev["death"], "flash");
        assert_eq!(s, Settings::default());
    }

    #[test]
    fn defaults_of_second_batch() {
        let s = Settings::default();
        assert_eq!((s.theme.as_str(), s.bg.as_str(), s.frame.as_str(), s.plain.as_str(), s.texo, s.alpha), ("exile", "muraille", "tresse", "", 100, 100));
        assert!(!s.tuto && !s.advanced && s.mx.is_none() && s.my.is_none());
        assert!(EVENTS.iter().all(|e| s.evs[*e] == "none"));
        assert!(s.voice && s.vstory && s.vtown && s.vbonus && s.vadvice && s.vbuild && s.panels.is_empty());
        assert_eq!((s.vvol, s.svol, s.accent.as_str(), s.vlang.as_str()), (80, 70, "", "auto"));
        assert_eq!(merge_with_defaults(json!({"vlang":"us"})).vlang, "us");
        assert_eq!(merge_with_defaults(json!({"vlang":"klingon"})).vlang, "auto");
    }

    #[test]
    fn merge_keeps_event_sounds_and_menu_position() {
        let s = merge_with_defaults(json!({"evs":{"death":"carillon","pirate":"bip","zone":"sirene"},"mx":-40,"my":900,"tuto":true,"advanced":1,"accent":"#AABBCC","vvol":30}));
        assert_eq!((s.evs["death"].as_str(), s.evs["zone"].as_str()), ("carillon", "none"));
        assert!(!s.evs.contains_key("pirate"));
        assert_eq!((s.mx, s.my, s.tuto, s.advanced), (Some(-40), Some(900), true, true));
        assert_eq!((s.accent.as_str(), s.vvol), ("#aabbcc", 30));
        assert_eq!(merge_with_defaults(json!({"mx":"loin","accent":"rouge"})).accent, "");
    }

    #[test]
    fn old_sound_settings_become_one_sound_per_event() {
        let s = merge_with_defaults(json!({"sound":true,"beep":"cloche","evs":{"death":false,"zone":true}}));
        assert_eq!((s.evs["zone"].as_str(), s.evs["death"].as_str(), s.evs["level"].as_str()), ("cloche", "none", "cloche"));
        let off = merge_with_defaults(json!({"sound":false,"beep":"cloche","evs":{"zone":true}}));
        assert!(off.evs.values().all(|v| v == "none"));
    }

    #[test]
    fn extra_panels_are_cleaned_like_the_main_one() {
        let s = merge_with_defaults(json!({"panels":[
            {"id":1,"mode":"panel","secs":{"time":true,"pts":true},"x":10,"y":20,"fs":99},
            {"id":"deux"},
            {"id":2}
        ]}));
        assert_eq!(s.panels.len(), 2);
        let p = &s.panels[0];
        assert_eq!((p.id, p.mode.as_str(), p.x, p.y, p.fs, p.dens.as_str()), (1, "panel", Some(10), Some(20), 15, "normal"));
        assert!(p.secs["time"] && p.secs["pts"] && !p.secs["zone"]);
        assert_eq!(p.order.len(), SECTIONS.len());
        assert!(s.panels[1].secs["time"], "jamais un panneau sans section");
        let many: Vec<_> = (1..=20).map(|i| json!({"id": i})).collect();
        assert_eq!(merge_with_defaults(json!({"panels": many})).panels.len(), MAX_PANELS);
    }

    #[test]
    fn merge_keeps_valid_values() {
        let s = merge_with_defaults(json!({"mode":"panel","lang":"fr","fs":18,"secs":{"time":true},"ev":{"zone":"none"},"w":{"zone":140},"logPath":"X:/Client.txt","x":50}));
        assert_eq!((s.mode.as_str(), s.lang.as_str(), s.fs), ("panel", "fr", 18));
        assert!(s.secs["time"] && s.secs["zone"]);
        assert_eq!((s.ev["zone"].as_str(), s.ev["level"].as_str()), ("none", "flash"));
        assert_eq!(s.w["zone"], 140);
        assert_eq!((s.log_path.as_deref(), s.x), (Some("X:/Client.txt"), Some(50)));
    }

    #[test]
    fn merge_ignores_garbage() {
        let s = merge_with_defaults(json!({"fs":"gros","order":"x","secs":null,"mode":"hologramme","lang":"de","ev":{"zone":"boum","inconnu":"hl"},"w":{"zone":"large","pirate":50},"champInconnu":1,"alpha":-5,"hold":9999}));
        let d = Settings::default();
        assert_eq!((s.fs, &s.order, &s.secs, &s.mode, &s.lang), (d.fs, &d.order, &d.secs, &d.mode, &d.lang));
        assert_eq!(s.ev, d.ev);
        assert!(s.w.is_empty());
        assert!((10..=100).contains(&s.alpha) && s.hold <= 120);
        assert_eq!(parse("pas du json"), d);
        assert_eq!(merge_with_defaults(json!([1, 2])), d);
    }

    #[test]
    fn merge_adds_new_sections_to_saved_order() {
        let s = merge_with_defaults(json!({"order":["time","zone","miss","build","adv"]}));
        // Une section nouvelle se range apres celle qui la precede d'habitude, pas au bout.
        assert_eq!(s.order, ["time", "zone", "miss", "build", "skills", "pts", "adv", "lore"]);
        let s = merge_with_defaults(json!({"order":["zone","miss","build","adv","lore","time"]}));
        assert_eq!(s.order, ["zone", "miss", "build", "skills", "pts", "adv", "lore", "time"]);
        assert!(s.secs["pts"]);
        let s = merge_with_defaults(json!({"order":["zone","zone","pirate","miss"]}));
        assert_eq!(s.order, ["zone", "miss", "build", "skills", "pts", "adv", "lore", "time"]);
    }

    #[test]
    fn new_options_have_safe_defaults_and_reject_garbage() {
        let d = Settings::default();
        assert_eq!((d.pdir.as_str(), d.rows, d.scroll, d.plain.as_str(), d.gameonly), ("down", 1, false, "", true));
        let s = merge_with_defaults(json!({"pdir":"up","rows":3,"scroll":true,"plain":"#1A2b3C","gameonly":false}));
        assert_eq!((s.pdir.as_str(), s.rows, s.scroll, s.plain.as_str(), s.gameonly), ("up", 3, true, "#1a2b3c", false));
        let s = merge_with_defaults(json!({"pdir":"diagonale","rows":9,"plain":"red; background:url(x)"}));
        assert_eq!((s.pdir.as_str(), s.rows, s.plain.as_str()), ("down", 1, ""));
    }

    #[test]
    fn backgrounds_and_frames_accept_only_known_values() {
        for bg in ["none", "pierre", "ardoise", "obsidienne", "muraille", "cuir", "parchemin", "fer", "fer-rouille", "bois-noirci", "damas", "damas-cramoisi", "brocart"] {
            assert_eq!(merge_with_defaults(json!({"bg": bg, "frame": "none"})).bg, bg);
        }
        for frame in ["none", "gothique", "volute", "rinceaux", "tresse", "enluminure", "fer-forge"] {
            assert_eq!(merge_with_defaults(json!({"frame": frame})).frame, frame);
        }
        let s = merge_with_defaults(json!({"bg": "plage", "frame": "neon"}));
        assert_eq!((s.bg.as_str(), s.frame.as_str()), ("muraille", "tresse"));
    }

    #[test]
    fn removed_backgrounds_move_to_the_closest_texture() {
        for (old, new) in [("gothique", "muraille"), ("boiserie", "bois-noirci"), ("stalle", "bois-noirci"), ("ferronnerie", "fer"), ("remplage", "pierre"), ("frise", "pierre"), ("pierre", "pierre"), ("damas", "damas"), ("fer", "fer")] {
            assert_eq!(merge_with_defaults(json!({"bg": old, "theme": "givre"})).bg, new, "{old}");
        }
        // meme dans un fichier deja passe au nouveau format
        assert_eq!(merge_with_defaults(json!({"bg": "frise", "frame": "none"})).bg, "pierre");
    }

    #[test]
    fn old_files_keep_their_look() {
        // Avant les cadres : la couleur de fenetre ne servait qu'au fond uni ; elle ne doit pas teinter une texture apres coup.
        let s = merge_with_defaults(json!({"theme": "givre", "bg": "damas", "plain": "#292828"}));
        assert_eq!((s.bg.as_str(), s.plain.as_str(), s.frame.as_str()), ("damas", "", "tresse"));
        // Fond uni colore : inchange.
        let s = merge_with_defaults(json!({"theme": "reliquaire", "bg": "none", "plain": "#292828"}));
        assert_eq!((s.bg.as_str(), s.plain.as_str(), s.frame.as_str()), ("none", "#292828", "gothique"));
        // Le cadre conseille du theme enregistre ; sobre n'en a pas.
        for (theme, frame) in [("vaal", "rinceaux"), ("wraeclast", "fer-forge"), ("exile", "tresse"), ("sobre", "none")] {
            assert_eq!(merge_with_defaults(json!({"theme": theme, "bg": "none"})).frame, frame, "{theme}");
        }
        // Fichier au nouveau format : le choix du joueur est garde tel quel.
        let s = merge_with_defaults(json!({"theme": "givre", "bg": "damas", "plain": "#0d1830", "frame": "none"}));
        assert_eq!((s.plain.as_str(), s.frame.as_str()), ("#0d1830", "none"));
    }

    #[test]
    fn merge_keeps_at_least_one_section() {
        let s = merge_with_defaults(json!({"secs":{"zone":false,"miss":false,"build":false,"adv":false,"lore":false,"time":false}}));
        assert!(s.secs.values().any(|v| *v));
    }

    #[test]
    fn settings_serialize_with_mockup_field_names() {
        let v = serde_json::to_value(Settings::default()).unwrap();
        for k in ["mode", "theme", "secs", "order", "fs", "alpha", "bg", "texo", "frame", "gamecolors", "ev", "hold", "lang", "anchor", "vanchor", "pop", "lock", "ontop", "autohide", "w", "pw", "ph", "lw", "logPath", "journalPath", "autoCheckUpdates", "buildSource"] {
            assert!(v.get(k).is_some(), "champ {k} absent");
        }
        assert_eq!(merge_with_defaults(v), Settings::default(), "aller-retour");
    }
}

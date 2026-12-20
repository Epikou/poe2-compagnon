// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Reglages de l'utilisateur. Un fichier abime ou ancien ne doit jamais empecher de demarrer.

use crate::disposition;
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::collections::BTreeMap;
use std::path::Path;

pub const SECTIONS: [&str; 9] = ["zone", "miss", "build", "skills", "pts", "asc", "adv", "lore", "time"];
const SOUNDS: [&str; 5] = ["none", "bip", "cloche", "goutte", "carillon"];
/// Reglages propres a chaque panneau (le panneau principal les garde a la racine).
const PANEL_KEYS: [&str; 17] = ["rw", "rh", "dens", "mode", "rows", "pdir", "secs", "order", "fs", "anchor", "vanchor", "w", "pw", "ph", "lw", "x", "y"];
const MAX_PANELS: usize = 7;
/// Reglages de l'aide manette : chaque configuration a les siens.
const HELP_KEYS: [&str; 13] = ["haide", "hgame", "hctl", "hmode", "hfs", "hx", "hy", "hrw", "hrh", "gx", "gy", "grw", "grh"];
/// Les quatre configurations : avec la manette ou au clavier, en ville ou en map.
pub const CONF_KEYS: [&str; 4] = ["pad/town", "pad/map", "mouse/town", "mouse/map"];
/// Phrases que le joueur peut faire taire une par une.
const VOICES: [&str; 11] = ["first", "back", "choice", "survive", "behind2", "behind1", "ahead", "palier", "keystone", "skills", "ascend"];
/// « miss.3.0 » : la part du premier element quand « A ne pas rater » en montre trois (voir `partage`, layout.js).
fn is_share(key: &str) -> bool {
    let nums: Option<Vec<u8>> = key.strip_prefix("miss.").map(|k| k.split('.').map_while(|n| n.parse().ok()).collect());
    nums.is_some_and(|v| v.len() == 2 && key == format!("miss.{}.{}", v[0], v[1]) && (2..=9).contains(&v[0]) && v[1] < v[0])
}
const HIGHLIGHT: &str = "#22d3ee";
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
    pub art_pierre: String,
    pub art_or: String,
    pub art_haut: String,
    pub art_bas: String,
    pub art_cotes: String,
    pub art_pointes: String,
    pub art_taille: String,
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
    /// L'aide manette fait partie de cette configuration.
    pub haide: bool,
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
    /// Phrases coupees une par une, niveaux d'avance avant de le dire, et ce qui se repete ("never", "some" ou "always") par type de texte.
    pub voff: Vec<String>,
    pub vahead: u32,
    pub vrep: BTreeMap<String, String>,
    /// Volume des sons d'alerte.
    pub svol: u32,
    /// Panneaux supplementaires, chacun dans sa fenetre.
    pub panels: Vec<Panel>,
    /// Couleur de surbrillance des panneaux ("#rrggbb").
    pub hl: String,
    /// Des configurations pour la manette, d'autres pour le clavier et la souris.
    pub per_input: bool,
    /// A qui est la configuration ci-dessus : "pad" ou "mouse" ; "" : reglages d'avant cette option ; "new" : installation neuve.
    pub input: String,
    /// Endroit de la configuration ci-dessus : "town" ou "map".
    pub place: String,
    /// Les autres configurations, en attente (voir `CONF_KEYS`) ; jamais celle qui est affichee.
    pub confs: BTreeMap<String, Conf>,
}

/// Une configuration complete : les panneaux et l'aide manette, sans l'apparence.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Conf {
    /// Le panneau principal (son numero ne sert pas : toujours 1).
    pub main: Panel,
    pub panels: Vec<Panel>,
    pub help: Help,
}

/// L'aide manette d'une configuration : memes noms que dans `Settings`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Help {
    pub haide: bool,
    pub hgame: String,
    pub hctl: String,
    pub hmode: String,
    pub hfs: u32,
    pub hx: Option<i32>,
    pub hy: Option<i32>,
    pub hrw: Option<u32>,
    pub hrh: Option<u32>,
    pub gx: Option<i32>,
    pub gy: Option<i32>,
    pub grw: Option<u32>,
    pub grh: Option<u32>,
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
        "secs": {"zone": true, "miss": true, "build": true, "skills": true, "pts": true, "asc": true, "adv": true, "lore": true, "time": false},
        "order": SECTIONS,
        "fs": 15, "alpha": 100, "bg": "muraille", "frame": "tresse", "artPierre": "grise", "artOr": "discret", "artHaut": "grosse", "artBas": "petite", "artCotes": "avec", "artPointes": "deux", "artTaille": "normale", "texo": 100,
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
        "haide": true, "hgame": "compact", "hctl": "normal", "hmode": "line", "hsym": "auto", "hfs": 15, "hx": null, "hy": null, "hrw": null, "hrh": null, "gx": null, "gy": null, "grw": null, "grh": null, "pickstart": true,
        "mx": null, "my": null, "tuto": false, "advanced": false,
        "accent": "", "cTitle": "", "cLevel": "", "cPlay": "", "cTime": "", "cMore": "", "voice": true, "vvol": 80, "vlang": "auto", "vstory": true, "vtown": true, "vbonus": true, "vadvice": true, "vbuild": true, "svol": 70,
        "voff": [], "vahead": 1, "vrep": {"vstory": "never", "vtown": "never", "vbonus": "never", "vadvice": "some", "vbuild": "never"},
        "panels": [], "hl": HIGHLIGHT, "perInput": true, "input": "new", "place": "map", "confs": {}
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
        "frame" => &["none", "gothique", "volute", "rinceaux", "tresse", "enluminure", "fer-forge", "artistique"],
        // Le cadre artistique : matiere, or, fleurs du haut et du bas, ornements et pointes des cotes, taille.
        "artPierre" => &["grise", "sombre"],
        "artOr" => &["discret", "sans", "complet"],
        "artHaut" | "artBas" => &["grosse", "petite", "rien"],
        "artCotes" => &["avec", "sans"],
        "artPointes" => &["deux", "gauche", "droite", "aucune"],
        "artTaille" => &["normale", "petite", "grande"],
        "lang" => &["us", "es", "fr"],
        "anchor" => &["left", "center", "right"],
        "vanchor" => &["top", "center", "bottom"],
        "pop" => &["up", "down"],
        "pdir" => &["down", "up"],
        "dens" => &["compact", "normal", "full"],
        "buildSource" => &["default", "imported", "none"],
        "input" => &["", "pad", "mouse", "new"],
        "place" => &["town", "map"],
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
        "vahead" => (1, 8),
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

/// Un nombre entier ; un nombre a virgule est arrondi.
fn whole(v: &Value) -> Option<i64> {
    v.as_i64().or_else(|| v.as_f64().filter(|n| n.abs() < 1e9).map(|n| n.round() as i64))
}

/// "#rrggbb" en minuscules, ou rien.
fn color(v: &Value) -> Option<String> {
    let s = v.as_str()?.to_ascii_lowercase();
    (s.len() == 7 && s.starts_with('#') && s[1..].chars().all(|c| c.is_ascii_hexdigit())).then_some(s)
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
        ("voff", _) => json!(VOICES.iter().filter(|v| raw.as_array().is_some_and(|a| a.contains(&json!(v)))).collect::<Vec<_>>()),
        ("vrep", Value::Object(def)) => {
            let mut out = def.clone();
            for (k, v) in raw.as_object().into_iter().flatten() {
                if def.contains_key(k) && matches!(v.as_str(), Some("never" | "some" | "always")) {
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
                if let (true, Some(n)) = (SECTIONS.contains(&k.as_str()) || is_share(k), whole(v)) {
                    out.insert(k.clone(), json!(n.clamp(24, 4000)));
                }
            }
            Value::Object(out)
        }
        ("logPath" | "journalPath", _) => raw.as_str().filter(|s| !s.is_empty()).map(|s| json!(s)).unwrap_or(Value::Null),
        ("confs", _) => json!(CONF_KEYS.iter().filter_map(|k| Some((*k, merge_conf(raw.get(k)?)?))).collect::<BTreeMap<_, _>>()),
        ("hl", _) => json!(color(raw).unwrap_or_else(|| HIGHLIGHT.into())),
        ("panels", _) => json!(raw.as_array().into_iter().flatten().filter_map(merge_panel).take(MAX_PANELS).collect::<Vec<_>>()),
        ("plain" | "accent" | "cTitle" | "cLevel" | "cPlay" | "cTime" | "cMore", _) => json!(color(raw).unwrap_or_default()),
        ("rw" | "rh" | "hrw" | "hrh" | "grw" | "grh", _) => whole(raw).filter(|n| (1..20_000).contains(n)).map(|n| json!(n)).unwrap_or(Value::Null),
        ("x" | "y" | "mx" | "my" | "hx" | "hy" | "gx" | "gy", _) => whole(raw).filter(|n| n.abs() < 100_000).map(|n| json!(n)).unwrap_or(Value::Null),
        (_, Value::Bool(_)) => bool_like(raw).map(|b| json!(b)).unwrap_or_else(|| default.clone()),
        (_, Value::Number(_)) => match (whole(raw).and_then(|n| u64::try_from(n).ok()), bounds(key)) {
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

/// Une configuration lue : memes regles que les panneaux et que la racine. `None` si elle est illisible.
pub fn merge_conf(raw: &Value) -> Option<Conf> {
    let mut main = raw.get("main")?.as_object()?.clone();
    main.insert("id".into(), json!(1));
    let main = merge_panel(&Value::Object(main))?;
    let panels = merge_field("panels", &Value::Null, raw.get("panels").unwrap_or(&Value::Null));
    let defaults = defaults();
    let given = raw.get("help");
    let help: Map<String, Value> = HELP_KEYS
        .iter()
        .map(|k| (k.to_string(), given.and_then(|h| h.get(k)).map_or_else(|| defaults[k].clone(), |v| merge_field(k, &defaults[k], v))))
        .collect();
    serde_json::from_value(json!({ "main": main, "panels": panels, "help": help })).ok()
}

/// Ce qu'une configuration montre a un seul endroit. `when` : "both", "town" ou "map" pour chaque contenu.
/// Un panneau qui n'y montrerait rien s'en va ; si c'est le principal, le suivant prend sa place, tel quel.
pub fn at_place(mut c: Conf, when: &BTreeMap<String, String>, place: &str) -> Conf {
    fn on(secs: &BTreeMap<String, bool>) -> Vec<String> {
        secs.iter().filter(|(_, on)| **on).map(|(k, _)| k.clone()).collect()
    }
    let here = |name: &String| when.get(name).is_none_or(|w| w == "both" || w == place);
    let only_here = |secs: &BTreeMap<String, bool>| -> BTreeMap<String, bool> { secs.iter().map(|(k, on)| (k.clone(), *on && here(k))).collect() };
    let mut seen = on(&c.main.secs);
    let mut panels = Vec::new();
    for mut p in std::mem::take(&mut c.panels) {
        // Un contenu deja montre par un panneau precedent ne s'affiche pas deux fois : il ne retient pas celui-ci.
        let all = on(&p.secs);
        let own: Vec<String> = all.iter().filter(|s| !seen.contains(s)).cloned().collect();
        if (if own.is_empty() { &all } else { &own }).iter().any(here) {
            p.secs = only_here(&p.secs);
            panels.push(p);
        }
        seen.extend(all);
    }
    let main = only_here(&c.main.secs);
    if main.values().any(|on| *on) {
        c.main.secs = main;
    } else if !panels.is_empty() {
        c.main = Panel { id: 1, ..panels.remove(0) };
    }
    c.panels = panels;
    c
}

/// Reglages d'avant les configurations : chaque contenu disait ou se montrer, et l'autre disposition attendait dans `alt`.
/// Chaque disposition en donne deux, une pour la ville et une pour les maps.
fn upgrade_confs(s: &mut Settings, raw: &Map<String, Value>) {
    let given = |name: &str| raw.get("when").and_then(|w| w.get(name)).and_then(Value::as_str).filter(|w| ["both", "town", "map"].contains(w));
    let when: BTreeMap<String, String> = SECTIONS
        .iter()
        .map(|name| {
            let place = given(name).unwrap_or(match *name {
                "skills" => "town",
                // L'ascendance vivait dans la section des points : elle se montre aux memes endroits.
                "asc" => given("pts").unwrap_or("both"),
                _ => "both",
            });
            (name.to_string(), place.to_string())
        })
        .collect();
    let now = disposition::conf_of(s);
    let alt = raw.get("alt").and_then(merge_conf).map(|c| Conf { help: now.help.clone(), ..c });
    if alt.is_some() && s.input.is_empty() {
        s.input = "mouse".into();
    }
    let town = at_place(now.clone(), &when, "town");
    // Commande pas encore connue : pour les deux, `follow` fera le tri.
    for input in ["pad", "mouse"] {
        if s.input == input || !matches!(s.input.as_str(), "pad" | "mouse") {
            s.confs.insert(disposition::key(input, "town"), town.clone());
        }
    }
    if let Some(alt) = alt {
        let other = disposition::input_name(s.input != "pad");
        for place in ["town", "map"] {
            s.confs.insert(disposition::key(other, place), at_place(alt.clone(), &when, place));
        }
    }
    s.place = "map".into();
    disposition::set_conf(s, at_place(now, &when, "map"));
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

/// Avant, les competences vivaient dans la section du palier, et l'ascendance dans celle des points : elles restent dans le meme panneau.
/// Et l'accent teintait aussi les titres, le niveau, la lecture et les compteurs : ils gardent la couleur choisie.
fn upgrade_split(raw: &mut Map<String, Value>) {
    fn follow(secs: Option<&mut Value>) {
        let Some(secs) = secs.and_then(Value::as_object_mut) else { return };
        for (new, old) in [("skills", "build"), ("asc", "pts")] {
            if let (false, Some(shown)) = (secs.contains_key(new), secs.get(old).cloned()) {
                secs.insert(new.into(), shown);
            }
        }
    }
    fn follow_all(panels: Option<&mut Value>) {
        for p in panels.and_then(Value::as_array_mut).into_iter().flatten() {
            follow(p.get_mut("secs"));
        }
    }
    follow(raw.get_mut("secs"));
    follow_all(raw.get_mut("panels"));
    if let Some(alt) = raw.get_mut("alt") {
        follow(alt.get_mut("main").and_then(|m| m.get_mut("secs")));
        follow_all(alt.get_mut("panels"));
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
    // Reglages d'avant les deux dispositions (ou champ abime) : celle du joueur vaut pour les deux. Surtout pas "new", qui remettrait tout a neuf.
    if !raw.is_empty() && !raw.get("input").and_then(Value::as_str).is_some_and(|i| ["", "pad", "mouse", "new"].contains(&i)) {
        raw.insert("input".into(), json!(""));
    }
    let older = !raw.is_empty() && !raw.contains_key("confs") && !raw.contains_key("place");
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
    let mut s: Settings = serde_json::from_value(Value::Object(out)).unwrap_or_default();
    if older {
        upgrade_confs(&mut s, raw);
    }
    // Commande perdue : c'est celle dont la configuration de cet endroit n'attend pas.
    if s.input.is_empty() {
        let waits = |input| s.confs.contains_key(&disposition::key(input, &s.place));
        match (waits("pad"), waits("mouse")) {
            (true, false) => s.input = "mouse".into(),
            (false, true) => s.input = "pad".into(),
            _ => {}
        }
    }
    let active = disposition::key(&s.input, &s.place);
    s.confs.remove(&active);
    s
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
        let s = merge_with_defaults(json!({"when": {"skills": "both"}, "secs": {"build": false, "zone": true}, "panels": [{"id": 1, "secs": {"build": true}}, {"id": 2, "secs": {"miss": true}}]}));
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
    fn voice_choices_and_highlight_are_cleaned() {
        let d = Settings::default();
        assert_eq!((d.hl.as_str(), d.haide, d.voff.len(), d.vahead, d.vrep["vadvice"].as_str(), d.vrep["vstory"].as_str(), d.vrep.len()), ("#22d3ee", true, 0, 1, "some", "never", 5));
        let s = merge_with_defaults(json!({"hl": "#FF9D2E", "haide": false, "voff": ["ahead", "pirate", "back", "ahead", 3], "vahead": 8, "vrep": {"vstory": "always", "vtown": "peut-etre", "x": "some"}}));
        assert_eq!((s.hl.as_str(), s.haide, s.voff.join(",").as_str(), s.vahead), ("#ff9d2e", false, "back,ahead", 8));
        assert_eq!((s.vrep["vstory"].as_str(), s.vrep["vtown"].as_str(), s.vrep.len()), ("always", "never", 5));
        let s = merge_with_defaults(json!({"hl": "", "haide": "oui", "voff": "ahead", "vahead": 9, "vrep": []}));
        assert_eq!((&s.hl, s.haide, &s.voff, s.vahead, &s.vrep), (&d.hl, true, &d.voff, 1, &d.vrep));
    }

    // ---------- passage aux quatre configurations ----------

    /// Un panneau tel que la 0.1.4 l'enregistrait (sans l'ascendance).
    fn panel(id: u32, on: &[&str], x: i32) -> Value {
        let secs: BTreeMap<&str, bool> = ["zone", "miss", "build", "skills", "pts", "adv", "lore", "time"].iter().map(|s| (*s, on.contains(s))).collect();
        json!({"id": id, "rw": 300 + x, "rh": 90, "dens": "full", "mode": "panel", "rows": 3, "pdir": "up", "secs": secs, "order": ["time", "zone", "miss", "build", "skills", "pts", "adv", "lore"],
            "fs": 17, "anchor": "right", "vanchor": "bottom", "w": {"zone": 140}, "pw": 367, "ph": 357, "lw": 12, "x": x, "y": x + 1})
    }
    /// Des reglages complets de la 0.1.4.
    fn v014(main: &[&str], panels: &[Value], alt: Value, when: Value) -> Value {
        let mut raw = json!({"theme": "vaal", "lang": "fr", "bg": "damas", "frame": "volute", "logPath": "X:/Client.txt", "alpha": 80, "cTitle": "#ba974f", "evs": {"death": "bip"}, "vvol": 33, "mx": 5, "my": 6, "tuto": true,
            "hgame": "normal", "hctl": "off", "hmode": "panel", "hsym": "ps", "hfs": 20, "hx": 1, "hy": 2, "hrw": 3, "hrh": 4, "gx": 5, "gy": 6, "grw": 7, "grh": 8,
            "perInput": true, "input": "pad", "panels": panels, "alt": alt, "when": when});
        for (k, v) in panel(1, main, 10).as_object().unwrap() {
            raw[k] = v.clone();
        }
        raw
    }
    fn on(p: &Panel) -> String {
        p.order.iter().filter(|s| p.secs[*s]).cloned().collect::<Vec<_>>().join(",")
    }
    /// Contenus de chaque panneau d'une configuration, le principal d'abord.
    fn shown(c: &Conf) -> Vec<String> {
        std::iter::once(&c.main).chain(&c.panels).map(on).collect()
    }
    /// Un panneau sans ses contenus ni son numero : sa forme et sa place.
    fn form(p: &Panel) -> Panel {
        Panel { id: 0, secs: BTreeMap::new(), ..p.clone() }
    }
    fn again(s: &Settings) -> Settings {
        parse(&serde_json::to_string(s).unwrap())
    }

    #[test]
    fn older_settings_give_four_configurations_and_lose_nothing() {
        let alt = json!({"main": panel(1, &["adv", "skills"], 500), "panels": [panel(4, &["zone", "lore"], 600)]});
        let s = merge_with_defaults(v014(&["miss", "adv"], &[panel(1, &["build", "pts", "skills"], 20), panel(2, &["zone", "lore"], 30)], alt, json!({"skills": "town", "lore": "map"})));
        assert_eq!((s.input.as_str(), s.place.as_str()), ("pad", "map"));
        assert_eq!(s.confs.keys().collect::<Vec<_>>(), ["mouse/map", "mouse/town", "pad/town"]);
        assert_eq!(shown(&disposition::conf_of(&s)), ["miss,adv", "build,pts,asc", "zone,lore"]);
        assert_eq!(shown(&s.confs["pad/town"]), ["miss,adv", "build,skills,pts,asc", "zone"]);
        assert_eq!(shown(&s.confs["mouse/town"]), ["skills,adv", "zone"]);
        assert_eq!(shown(&s.confs["mouse/map"]), ["adv", "zone,lore"]);
        // Forme, taille, place et largeurs de chaque panneau : telles quelles des deux cotes.
        let (here, town) = (disposition::conf_of(&s), &s.confs["pad/town"]);
        let (mine, others): (&[i32], &[i32]) = (&[10, 20, 30], &[500, 600]);
        for (c, places) in [(&here, mine), (town, mine), (&s.confs["mouse/town"], others), (&s.confs["mouse/map"], others)] {
            let all: Vec<&Panel> = std::iter::once(&c.main).chain(&c.panels).collect();
            assert_eq!(all.iter().map(|p| p.x.unwrap()).collect::<Vec<_>>(), places);
            for (p, x) in all.iter().zip(places) {
                let raw: Panel = serde_json::from_value(merge_panel(&panel(1, &["zone"], *x)).unwrap()).unwrap();
                assert_eq!(form(p), form(&raw));
                assert_eq!((p.w["zone"], p.rows, p.fs, p.rw, p.lw), (140, 3, 17, Some(300 + *x as u32), 12));
            }
            assert_eq!(json!(c.help), json!({"haide": true, "hgame": "normal", "hctl": "off", "hmode": "panel", "hfs": 20, "hx": 1, "hy": 2, "hrw": 3, "hrh": 4, "gx": 5, "gy": 6, "grw": 7, "grh": 8}));
        }
        assert_eq!((s.panels[0].id, town.panels[1].id, s.confs["mouse/map"].panels[0].id), (1, 2, 4), "les numeros restent");
        // Tout ce qui ne depend pas d'une configuration.
        assert_eq!((s.theme.as_str(), s.lang.as_str(), s.bg.as_str(), s.frame.as_str(), s.log_path.as_deref(), s.alpha), ("vaal", "fr", "damas", "volute", Some("X:/Client.txt"), 80));
        assert_eq!((s.c_title.as_str(), s.evs["death"].as_str(), s.vvol, s.mx, s.tuto, s.hsym.as_str(), s.per_input), ("#ba974f", "bip", 33, Some(5), true, "ps", true));
    }

    #[test]
    fn migration_happens_once() {
        let alt = json!({"main": panel(1, &["skills"], 500), "panels": [panel(4, &["zone", "lore"], 600)]});
        for raw in [
            v014(&["skills"], &[panel(3, &["pts"], 20)], alt.clone(), json!({})),
            v014(&["zone", "skills"], &[], Value::Null, json!({"zone": "town"})),
            json!({"lang": "fr"}),
            json!({"lang": "fr", "input": "mouse", "alt": alt}),
            json!({"lang": "fr", "alt": alt}),
        ] {
            let s = merge_with_defaults(raw);
            assert_eq!(again(&s), s);
            let written = serde_json::to_value(&s).unwrap();
            assert!(written.get("when").is_none() && written.get("alt").is_none(), "plus ecrits");
            // Un champ d'avant qui traine ne relance rien.
            let mut stale = written;
            stale["when"] = json!({"pts": "town"});
            stale["alt"] = json!({"main": panel(1, &["time"], 1), "panels": []});
            assert_eq!(merge_with_defaults(stale), s);
        }
    }

    #[test]
    fn without_another_layout_the_other_command_gets_nothing() {
        for alt in [Value::Null, json!("abime"), json!({"panels": []}), json!({"main": 3})] {
            let s = merge_with_defaults(v014(&["zone", "skills"], &[], alt, json!({})));
            assert_eq!(s.confs.keys().collect::<Vec<_>>(), ["pad/town"]);
            assert_eq!((shown(&s.confs["pad/town"]), shown(&disposition::conf_of(&s))), (vec!["zone,skills".to_string()], vec!["zone".to_string()]));
        }
    }

    #[test]
    fn the_layout_of_the_other_command_is_kept_even_when_the_option_is_off() {
        let mut raw = v014(&["zone"], &[], json!({"main": panel(1, &["miss"], 500), "panels": []}), json!({}));
        raw["perInput"] = json!(false);
        raw["input"] = json!("mouse");
        let s = merge_with_defaults(raw);
        assert_eq!((s.per_input, s.input.as_str(), s.x), (false, "mouse", Some(10)));
        assert_eq!((s.confs["pad/map"].main.x, s.confs["pad/town"].main.x), (Some(500), Some(500)));
    }

    #[test]
    fn a_panel_with_nothing_left_goes_and_the_next_one_replaces_the_main_one() {
        // Un panneau de competences seules : en ville seulement (aucune consigne enregistree).
        let mut raw = v014(&["zone"], &[panel(1, &["skills"], 20), panel(2, &["time"], 30)], Value::Null, Value::Null);
        raw.as_object_mut().unwrap().remove("when");
        let s = merge_with_defaults(raw);
        assert_eq!((shown(&disposition::conf_of(&s)), s.panels[0].id), (vec!["zone".to_string(), "time".to_string()], 2));
        assert_eq!(shown(&s.confs["pad/town"]), ["zone", "skills", "time"]);
        // Principal vide en map : le premier qui reste prend sa place, avec sa forme.
        let s = merge_with_defaults(v014(&["skills", "pts"], &[panel(1, &["miss"], 20), panel(2, &["time"], 30), panel(3, &["zone"], 40)], Value::Null, json!({"pts": "town", "miss": "town"})));
        let map = disposition::conf_of(&s);
        assert_eq!(shown(&map), ["time", "zone"]);
        assert_eq!((map.main.id, map.main.x, map.main.rw, map.panels[0].id), (1, Some(30), Some(330), 3));
        assert_eq!(shown(&s.confs["pad/town"]), ["skills,pts,asc", "miss", "time", "zone"]);
        assert_eq!(s.confs["pad/town"].main.x, Some(10));
        // Plus rien du tout en ville : le principal garde ses contenus.
        let s = merge_with_defaults(v014(&["zone", "adv"], &[panel(1, &["miss"], 20)], Value::Null, json!({"zone": "map", "adv": "map", "miss": "map"})));
        assert_eq!(shown(&s.confs["pad/town"]), ["zone,adv"]);
        assert_eq!(shown(&disposition::conf_of(&s)), ["zone,adv", "miss"]);
    }

    #[test]
    fn a_content_already_shown_elsewhere_does_not_keep_a_panel() {
        // « build » est deja dans le principal : ce panneau ne montrait que les competences, donc rien en map.
        let s = merge_with_defaults(v014(&["build"], &[panel(1, &["build", "skills"], 20)], Value::Null, json!({})));
        assert_eq!(shown(&disposition::conf_of(&s)), ["build"]);
        assert_eq!(shown(&s.confs["pad/town"]), ["build", "build,skills"]);
    }

    #[test]
    fn ascendancy_follows_the_points_of_older_settings() {
        let alt = json!({"main": panel(1, &["zone"], 500), "panels": [panel(1, &["pts"], 600)]});
        let s = merge_with_defaults(v014(&["zone"], &[panel(1, &["pts"], 20)], alt, json!({"pts": "map"})));
        assert_eq!(shown(&disposition::conf_of(&s)), ["zone", "pts,asc"], "memes panneau et endroit que les points");
        assert_eq!(shown(&s.confs["pad/town"]), ["zone"]);
        assert_eq!(shown(&s.confs["mouse/map"]), ["zone", "pts,asc"]);
        assert!(!merge_with_defaults(json!({"secs": {"pts": false}})).secs["asc"]);
        let s = merge_with_defaults(json!({"secs": {"pts": true, "asc": false}}));
        assert!(s.secs["pts"] && !s.secs["asc"]);
    }

    #[test]
    fn a_damaged_file_still_starts_and_keeps_what_can_be_read() {
        let good = merge_with_defaults(v014(&["zone", "skills"], &[panel(1, &["pts"], 20)], json!({"main": panel(1, &["miss"], 500), "panels": []}), json!({})));
        for bad in [Value::Null, json!(3), json!("x"), json!([]), json!([[null]]), json!({}), json!({"zone": {"a": 1}, "main": []})] {
            for key in ["when", "alt", "panels", "secs", "order", "w", "input", "perInput", "x", "rw", "hfs", "gx"] {
                let mut raw = v014(&["zone", "skills"], &[panel(1, &["pts"], 20)], Value::Null, json!({}));
                raw[key] = bad.clone();
                let s = merge_with_defaults(raw);
                assert_eq!((s.theme.as_str(), s.log_path.as_deref()), ("vaal", Some("X:/Client.txt")), "{key} = {bad}");
                assert_ne!(s.input, "new", "{key} = {bad} : surtout pas remis a neuf");
                assert_eq!(again(&s), s, "{key} = {bad}");
            }
            // Au nouveau format : ce qui est affiche ne bouge pas.
            for key in ["confs", "place", "haide"] {
                let mut raw = serde_json::to_value(&good).unwrap();
                raw[key] = bad.clone();
                assert_eq!(disposition::conf_of(&merge_with_defaults(raw)), disposition::conf_of(&good), "{key} = {bad}");
            }
            // Une configuration abimee s'en va seule.
            let mut raw = serde_json::to_value(&good).unwrap();
            raw["confs"]["pad/town"] = bad.clone();
            raw["confs"]["pirate"] = json!(good.confs["mouse/map"]);
            let s = merge_with_defaults(raw);
            assert_eq!(s.confs.keys().collect::<Vec<_>>(), ["mouse/map", "mouse/town"]);
            assert_eq!(s.confs["mouse/map"], good.confs["mouse/map"]);
        }
        // La commande perdue se retrouve : c'est celle dont la configuration n'attend pas.
        let mut raw = serde_json::to_value(&good).unwrap();
        raw["input"] = json!(12);
        assert_eq!(merge_with_defaults(raw), good);
    }

    #[test]
    fn the_active_configuration_never_waits() {
        let good = merge_with_defaults(v014(&["zone"], &[], Value::Null, json!({})));
        let mut raw = serde_json::to_value(&good).unwrap();
        raw["confs"]["pad/map"] = json!(good.confs["pad/town"]);
        assert_eq!(merge_with_defaults(raw), good);
    }

    #[test]
    fn decimal_places_are_rounded_not_forgotten() {
        let s = merge_with_defaults(json!({"x": -10.6, "y": 20.0, "rw": 300.4, "pw": 420.5}));
        assert_eq!((s.x, s.y, s.rw, s.pw), (Some(-11), Some(20), Some(300), 421));
    }
    use serde_json::json;

    #[test]
    fn merge_fills_missing_fields() {
        let s = merge_with_defaults(json!({}));
        assert_eq!((s.mode.as_str(), s.lang.as_str(), s.hold), ("line", "us", 12));
        assert!(!s.secs["time"] && s.secs["zone"] && s.secs["lore"]);
        assert_eq!(s.order, ["zone", "miss", "build", "skills", "pts", "asc", "adv", "lore", "time"]);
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
        let s = merge_with_defaults(json!({"mode":"panel","lang":"fr","fs":18,"secs":{"time":true},"ev":{"zone":"none"},"w":{"zone":140,"miss.2.0":750,"miss.2.1":250,"miss.2.2":5,"miss.x.0":5,"miss.1.0":50},"logPath":"X:/Client.txt","x":50}));
        assert_eq!((s.mode.as_str(), s.lang.as_str(), s.fs), ("panel", "fr", 18));
        assert!(s.secs["time"] && s.secs["zone"]);
        assert_eq!((s.ev["zone"].as_str(), s.ev["level"].as_str()), ("none", "flash"));
        assert_eq!(s.w, BTreeMap::from([("zone".into(), 140), ("miss.2.0".into(), 750), ("miss.2.1".into(), 250)]));
        assert_eq!((s.log_path.as_deref(), s.x), (Some("X:/Client.txt"), Some(50)));
    }

    #[test]
    fn merge_ignores_garbage() {
        let s = merge_with_defaults(json!({"fs":"gros","order":"x","secs":null,"mode":"hologramme","lang":"de","ev":{"zone":"boum","inconnu":"hl"},"w":{"zone":"large","pirate":50},"champInconnu":1,"alpha":-5,"hold":9999}));
        let d = Settings::default();
        assert_eq!((s.fs, &s.order, &s.mode, &s.lang), (d.fs, &d.order, &d.mode, &d.lang));
        assert_eq!(s.confs["pad/town"].main.secs, d.secs);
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
        assert_eq!(s.order, ["time", "zone", "miss", "build", "skills", "pts", "asc", "adv", "lore"]);
        let s = merge_with_defaults(json!({"order":["zone","miss","build","adv","lore","time"]}));
        assert_eq!(s.order, ["zone", "miss", "build", "skills", "pts", "asc", "adv", "lore", "time"]);
        assert!(s.secs["pts"]);
        let s = merge_with_defaults(json!({"order":["zone","zone","pirate","miss"]}));
        assert_eq!(s.order, ["zone", "miss", "build", "skills", "pts", "asc", "adv", "lore", "time"]);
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
        for frame in ["none", "gothique", "volute", "rinceaux", "tresse", "enluminure", "fer-forge", "artistique"] {
            assert_eq!(merge_with_defaults(json!({"frame": frame})).frame, frame);
        }
        let s = merge_with_defaults(json!({"bg": "plage", "frame": "neon"}));
        assert_eq!((s.bg.as_str(), s.frame.as_str()), ("muraille", "tresse"));
    }

    #[test]
    fn the_artistic_frame_keeps_the_player_choices() {
        let d = Settings::default();
        assert_eq!([&d.art_pierre, &d.art_or, &d.art_haut, &d.art_bas, &d.art_cotes, &d.art_pointes, &d.art_taille], ["grise", "discret", "grosse", "petite", "avec", "deux", "normale"]);
        let s = merge_with_defaults(json!({"artPierre": "sombre", "artOr": "complet", "artHaut": "rien", "artBas": "grosse", "artCotes": "sans", "artPointes": "gauche", "artTaille": "grande"}));
        assert_eq!([&s.art_pierre, &s.art_or, &s.art_haut, &s.art_bas, &s.art_cotes, &s.art_pointes, &s.art_taille], ["sombre", "complet", "rien", "grosse", "sans", "gauche", "grande"]);
        assert_eq!(merge_with_defaults(json!({"artTaille": "immense"})).art_taille, "normale");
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

    /// A la main, sur une copie d'un vrai fichier : `REGLAGES=... cargo test vrai_fichier -- --ignored --nocapture`.
    #[test]
    #[ignore]
    fn vrai_fichier() {
        let Ok(path) = std::env::var("REGLAGES") else { return };
        let raw: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
        let s = merge_with_defaults(raw.clone());
        assert_eq!(again(&s), s);
        let new = serde_json::to_value(&s).unwrap();
        let moved: Vec<&String> = raw.as_object().unwrap().iter().filter(|(k, v)| new.get(*k) != Some(*v)).map(|(k, _)| k).collect();
        println!("changes a la racine : {moved:?}");
        println!("{}/{} {:?}", s.input, s.place, shown(&disposition::conf_of(&s)));
        for (k, c) in &s.confs {
            println!("{k} {:?}", shown(c));
        }
    }
}

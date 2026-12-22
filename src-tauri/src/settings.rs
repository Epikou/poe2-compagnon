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
const PANEL_KEYS: [&str; 19] = ["rw", "rh", "dens", "mode", "rows", "pdir", "disp", "secs", "order", "fs", "anchor", "vanchor", "w", "pw", "ph", "lw", "x", "y", "look"];
/// Tout ce que regle l'onglet Apparence : ce qu'un panneau a l'apparence personnalisee garde pour lui (copie complete).
const LOOK_KEYS: [&str; 30] = ["theme", "bg", "texo", "alpha", "calpha", "balpha", "frame", "artPierre", "artOr", "artHaut", "artBas", "artCotes", "artPointes", "artTaille",
    "accent", "cTitle", "cLevel", "cPlay", "cTime", "cMore", "plain", "police", "gamecolors", "fx", "intensity", "particles", "ambient", "trans", "pulse", "toast"];
/// La playlist du lecteur a l'installation.
#[cfg(test)]
pub const MEDIA_PLAYLIST: &str = "https://www.youtube.com/watch?v=hYvK824FQK8&list=PLQZuxG28VdTo"; // la meme, ecrite telle quelle dans defaults() (lu aussi par les tests des pages)
/// Sources du lecteur media.
const MEDIA_SOURCES: [&str; 4] = ["yt", "tw", "pc", "sp"];
/// Les boutons de la manette qu'une combinaison peut prendre (deux, jamais un seul).
pub const PAD_BUTTONS: [&str; 16] = ["START", "BACK", "L3", "R3", "LB", "RB", "LT", "RT", "A", "B", "X", "Y", "UP", "DOWN", "LEFT", "RIGHT"];
const MAX_PANELS: usize = 7;
/// Reglages de l'aide manette : chaque configuration a les siens.
const HELP_KEYS: [&str; 13] = ["haide", "hgame", "hctl", "hmode", "hfs", "hx", "hy", "hrw", "hrh", "gx", "gy", "grw", "grh"];
/// Les quatre configurations : avec la manette ou au clavier, en ville ou en map.
pub const CONF_KEYS: [&str; 6] = ["pad/town", "pad/map", "pad/menu", "mouse/town", "mouse/map", "mouse/menu"];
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
    /// Opacite du cadre choisi et de la bordure des panneaux (0 = invisibles).
    pub calpha: u32,
    pub balpha: u32,
    /// Fond : "none" (uni), un fondu ("ombre-g", "-d", "-h", "-b" : le cote ou il s'efface) ou une texture de `ui/public/art/fonds`.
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
    /// Police du texte : "fontin" (embarquee, celle des quetes du jeu), "avant" (Cinzel et Source Sans 3), "spectral".
    pub police: String,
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
    /// Disposition : "h" (le texte reste sur une ligne, coupe par « ... ») ou "v" (il passe a la ligne, les parties l'une sous l'autre).
    pub disp: String,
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
    /// La langue a ete choisie au premier lancement (avant le tutoriel).
    pub lang_asked: bool,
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
    /// Lecture a voix haute : generale, volume de chaque voix (la conteuse et le conteur), puis par type de texte.
    pub voice: bool,
    pub vvol: Volumes,
    /// Langue de la voix : « auto » suit celle de l'application.
    pub vlang: String,
    /// En francais, la voix de chaque type de lecture : "f" (la conteuse) ou "h" (le conteur).
    pub vg: BTreeMap<String, String>,
    /// La vitesse de chaque voix, de 0,90 a 1,10 (1 : sa vitesse de base).
    pub vrate: Vitesses,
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
    /// Couleur de surbrillance des panneaux ("#rrggbb"), ou "none" : aucune.
    pub hl: String,
    /// Le voile sombre du mode edition sur le jeu.
    pub voile: bool,
    /// Des configurations pour la manette, d'autres pour le clavier et la souris.
    pub per_input: bool,
    /// A qui est la configuration ci-dessus : "pad" ou "mouse" ; "" : reglages d'avant cette option ; "new" : installation neuve.
    pub input: String,
    /// Endroit de la configuration ci-dessus : "town" ou "map".
    pub place: String,
    /// Les autres configurations, en attente (voir `CONF_KEYS`) ; jamais celle qui est affichee.
    pub confs: BTreeMap<String, Conf>,
    /// Apparence propre du panneau principal (copie complete de `LOOK_KEYS`) ; absente : celle de tous.
    pub look: Option<Map<String, Value>>,
    /// Apparence propre de l'aide manette.
    pub hlook: Option<Map<String, Value>>,
    /// Apparence propre du mode edition (barre, onglets, fiches) ; absente : celle de tous.
    pub elook: Option<Map<String, Value>>,
    /// Le lecteur media : un seul, le meme a chaque endroit.
    pub media: Media,
    /// Les raccourcis du compagnon : touches du clavier et combinaisons de la manette ("" : desactive).
    pub keys: Keys,
    /// L'icone du compagnon (au clavier et a la souris) : un clic ouvre le mode edition.
    pub icone: Icone,
}

/// La vitesse de la conteuse (`f`) et du conteur (`h`) : 1 pour le joueur, multipliee ensuite par la vitesse de base de la voix.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Vitesses {
    pub f: f64,
    pub h: f64,
}

/// Le volume de la conteuse (`f`) et du conteur (`h`), de 0 a 100 ; chaque lecture est en plus ramenee au meme niveau percu.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Volumes {
    pub f: u32,
    pub h: u32,
}

/// Raccourcis : une touche du clavier ("F2"), ou deux boutons de la manette ("L3+R3") ; vide : desactive.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Keys {
    /// Ouvre le menu radial (au clavier ; F2 d'habitude).
    pub edit: String,
    /// Masque ou montre le compagnon.
    pub hide: String,
    /// A la manette, une seule combinaison : appui court, le menu radial ; appui long, masquer ou montrer.
    pub pad_hide: String,
}

/// L'icone du compagnon : sa place (pixels reels de l'ecran) et sa taille.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Icone {
    pub on: bool,
    pub x: Option<i32>,
    pub y: Option<i32>,
    pub rw: Option<u32>,
    pub rh: Option<u32>,
    /// Cote de l'icone, pixels de la page.
    pub size: u32,
}

/// Une touche du clavier que le compagnon sait lire : F1 a F24, une lettre, un chiffre, ou quelques touches nommees.
pub fn key_code(name: &str) -> Option<i32> {
    let n = name.trim().to_ascii_uppercase();
    if let Some(f) = n.strip_prefix('F').and_then(|d| d.parse::<i32>().ok()).filter(|f| (1..=24).contains(f)) {
        return Some(0x6F + f);
    }
    if n.len() == 1 && n.chars().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit()) {
        return Some(i32::from(n.as_bytes()[0]));
    }
    Some(match n.as_str() {
        "INSERT" => 0x2D,
        "DELETE" => 0x2E,
        "HOME" => 0x24,
        "END" => 0x23,
        "PAGEUP" => 0x21,
        "PAGEDOWN" => 0x22,
        "PAUSE" => 0x13,
        "SCROLLLOCK" => 0x91,
        _ => return None,
    })
}

/// Deux boutons distincts de la manette, dans l'ordre de `PAD_BUTTONS`.
pub fn pad_combo(text: &str) -> Option<[&'static str; 2]> {
    let parts: Vec<&str> = text.split('+').map(str::trim).collect();
    let mut found: Vec<&'static str> = PAD_BUTTONS.iter().copied().filter(|b| parts.iter().any(|p| p.eq_ignore_ascii_case(b))).collect();
    found.dedup();
    (parts.len() == 2 && found.len() == 2).then(|| [found[0], found[1]])
}

/// Les raccourcis lus : une touche connue ou rien, deux boutons ou rien ; deux raccourcis identiques, le second s'eteint.
fn clean_keys(raw: &Value) -> Value {
    let d = &defaults()["keys"];
    let get = |k: &str| raw.get(k).unwrap_or(&d[k]).as_str().unwrap_or("").to_string();
    let key = |k: &str| {
        let v = get(k).trim().to_ascii_uppercase();
        if key_code(&v).is_some() { v } else if v.is_empty() { String::new() } else { d[k].as_str().unwrap_or("").to_string() }
    };
    let pad = |k: &str| {
        let v = get(k);
        match pad_combo(&v) {
            Some([a, b]) => format!("{a}+{b}"),
            None if v.trim().is_empty() => String::new(),
            None => d[k].as_str().unwrap_or("").to_string(),
        }
    };
    let (edit, mut hide) = (key("edit"), key("hide"));
    if !hide.is_empty() && hide == edit {
        hide.clear();
    }
    json!({ "edit": edit, "hide": hide, "padHide": pad("padHide") })
}

/// L'icone lue : sa place comme les panneaux, une taille raisonnable.
fn clean_icone(raw: &Value) -> Value {
    let d = &defaults()["icone"];
    let get = |k: &str| raw.get(k).unwrap_or(&d[k]);
    let place = |k: &str| whole(get(k)).filter(|n| n.abs() < 100_000).map(|n| json!(n)).unwrap_or(Value::Null);
    let size = |k: &str| whole(get(k)).filter(|n| (1..20_000).contains(n)).map(|n| json!(n)).unwrap_or(Value::Null);
    json!({
        "on": bool_like(get("on")).unwrap_or(true), "x": place("x"), "y": place("y"), "rw": size("rw"), "rh": size("rh"),
        "size": whole(get("size")).filter(|n| (20..=160).contains(n)).unwrap_or(40),
    })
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
    pub disp: String,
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
    pub look: Option<Map<String, Value>>,
}

/// Le lecteur media. Le son du jeu n'est jamais touche : seul le volume du lecteur se regle.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Media {
    pub on: bool,
    /// "yt" (YouTube), "tw" (Twitch), "pc" (fichiers du PC) ou "sp" (telecommande de Spotify).
    pub src: String,
    /// Lien, nom de chaine ou dossier (selon la source).
    pub url: String,
    pub auto: bool,
    pub vol: u32,
    pub mini: bool,
    /// Largeur du lecteur (pixels de la page).
    pub pw: u32,
    pub x: Option<i32>,
    pub y: Option<i32>,
    pub rw: Option<u32>,
    pub rh: Option<u32>,
    pub look: Option<Map<String, Value>>,
    /// Se deplie vers le haut (le bas reste fixe) plutot que vers le bas.
    pub up: bool,
    /// Une place par contexte : "pad/map", "pad/town", "mouse/map", "mouse/town" (les menus du jeu prennent celle de la map).
    /// `x`, `y`, `rw`, `rh` ci-dessus sont la place du contexte affiche.
    pub places: BTreeMap<String, MediaPlace>,
}

/// La place du lecteur dans un contexte : position, taille de la fenetre retenue, et largeur du lecteur.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MediaPlace {
    pub x: i32,
    pub y: i32,
    pub rw: u32,
    pub rh: u32,
    pub pw: u32,
}

/// Les contextes qui ont chacun leur place de lecteur.
pub const MEDIA_PLACES: [&str; 4] = ["pad/map", "pad/town", "mouse/map", "mouse/town"];

/// Le contexte du lecteur pour cette commande et cet endroit : un menu du jeu compte comme la map.
pub fn media_key(input: &str, place: &str) -> String {
    let input = if input == "pad" { "pad" } else { "mouse" };
    format!("{input}/{}", if place == "town" { "town" } else { "map" })
}

/// Le lecteur va a la place du contexte `to` (celle d'avant est gardee pour `from`). Sans place retenue : il ne bouge pas.
pub fn media_follow(m: &mut Media, from: &str, to: &str) {
    if from == to {
        return;
    }
    if let (Some(x), Some(y), Some(rw), Some(rh)) = (m.x, m.y, m.rw, m.rh) {
        m.places.insert(from.to_string(), MediaPlace { x, y, rw, rh, pw: m.pw });
    }
    if let Some(p) = m.places.get(to) {
        (m.x, m.y, m.rw, m.rh, m.pw) = (Some(p.x), Some(p.y), Some(p.rw), Some(p.rh), p.pw);
    }
}

fn defaults() -> Value {
    json!({
        "mode": "line", "theme": "exile",
        "secs": {"zone": true, "miss": true, "build": true, "skills": true, "pts": true, "asc": true, "adv": true, "lore": true, "time": false},
        "order": SECTIONS,
        "fs": 15, "alpha": 100, "calpha": 100, "balpha": 100, "bg": "muraille", "frame": "tresse", "artPierre": "grise", "artOr": "discret", "artHaut": "grosse", "artBas": "petite", "artCotes": "avec", "artPointes": "deux", "artTaille": "normale", "texo": 100, "police": "fontin",
        "icons": false, "details": true, "gamecolors": false,
        "fx": true, "particles": true, "ambient": true, "trans": true, "pulse": true, "intensity": 60,
        "ev": {"zone": "hl", "level": "flash", "palier": "hl", "death": "flash", "under": "hl", "perm": "hl", "advice": "hl", "lore": "hl"},
        "evs": {"zone": "none", "level": "none", "palier": "none", "death": "none", "under": "none", "perm": "none", "advice": "none", "lore": "none"},
        "hold": 12, "dens": "normal", "peek": 6, "toast": true, "lang": "us",
        "anchor": "left", "vanchor": "top", "pop": "up",
        "lock": false, "ontop": true, "autohide": true,
        "pdir": "down", "disp": "h", "rows": 1, "scroll": false, "plain": "", "gameonly": true,
        "w": {}, "pw": 420, "ph": 0, "lw": 0,
        "logPath": null, "journalPath": null, "autoCheckUpdates": true, "buildSource": "none",
        "x": null, "y": null, "rw": null, "rh": null,
        "haide": true, "hgame": "compact", "hctl": "normal", "hmode": "line", "hsym": "auto", "hfs": 15, "hx": null, "hy": null, "hrw": null, "hrh": null, "gx": null, "gy": null, "grw": null, "grh": null, "pickstart": true,
        "mx": null, "my": null, "tuto": false, "langAsked": false, "advanced": false,
        "accent": "", "cTitle": "", "cLevel": "", "cPlay": "", "cTime": "", "cMore": "", "voice": true, "vvol": {"f": 80, "h": 80}, "vlang": "auto", "vstory": true, "vtown": true, "vbonus": true, "vadvice": true, "vbuild": true,
        "vg": {"vstory": "h", "vtown": "h", "vbonus": "f", "vadvice": "f", "vbuild": "f"}, "vrate": {"f": 1, "h": 1}, "svol": 70,
        "voff": ["ahead"], "vahead": 1, "vrep": {"vstory": "never", "vtown": "never", "vbonus": "never", "vadvice": "never", "vbuild": "never"},
        "panels": [], "hl": HIGHLIGHT, "voile": true, "perInput": true, "input": "new", "place": "map", "confs": {},
        "look": null, "hlook": null, "elook": null, "media": {"on": false, "src": "yt", "url": "https://www.youtube.com/watch?v=hYvK824FQK8&list=PLQZuxG28VdTo", "auto": false, "vol": 60, "mini": true, "pw": 380, "x": null, "y": null, "rw": null, "rh": null, "look": null, "up": false, "places": {}},
        "keys": {"edit": "F2", "hide": "F3", "padHide": "L3+R3"},
        "icone": {"on": true, "x": null, "y": null, "rw": null, "rh": null, "size": 40}
    })
}

impl Default for Settings {
    fn default() -> Self {
        let mut s: Settings = serde_json::from_value(defaults()).expect("les reglages par defaut sont valides");
        // Le mode edition a toujours ses propres reglages d'apparence.
        s.elook = Some(edition_look(&s));
        s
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
        "bg" => &["none", "ombre-g", "ombre-d", "ombre-h", "ombre-b", "pierre", "ardoise", "obsidienne", "muraille", "cuir", "parchemin", "fer", "fer-rouille", "bois-noirci", "damas", "damas-cramoisi", "brocart"],
        "frame" => &["none", "gothique", "volute", "rinceaux", "tresse", "enluminure", "fer-forge", "artistique"],
        // Le cadre artistique : matiere, or, fleurs du haut et du bas, ornements et pointes des cotes, taille.
        "artPierre" => &["grise", "sombre"],
        "artOr" => &["discret", "sans", "complet"],
        "artHaut" | "artBas" => &["grosse", "petite", "rien"],
        "artCotes" => &["avec", "sans"],
        "artPointes" => &["deux", "gauche", "droite", "aucune"],
        "artTaille" => &["normale", "petite", "grande"],
        "police" => &["fontin", "avant", "spectral"],
        "lang" => &["us", "es", "fr"],
        "anchor" => &["left", "center", "right"],
        "vanchor" => &["top", "center", "bottom"],
        "pop" => &["up", "down"],
        "pdir" => &["down", "up"],
        "disp" => &["h", "v"],
        "dens" => &["compact", "normal", "full"],
        "buildSource" => &["default", "imported", "none"],
        "input" => &["", "pad", "mouse", "new"],
        // Un menu du jeu ouvert a sa configuration : relu, le fichier reste dans le menu.
        "place" => &["town", "map", "menu"],
        _ => return None,
    })
}

fn bounds(key: &str) -> Option<(u64, u64)> {
    Some(match key {
        "fs" | "hfs" => (10, 34),
        "alpha" | "calpha" | "balpha" => (0, 100),
        "texo" | "intensity" => (0, 100),
        "hold" => (0, 120),
        "peek" => (0, 30),
        "svol" => (0, 100),
        "rows" => (1, 4),
        "vahead" => (1, 8),
        "pw" => (90, 4000),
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

/// Une apparence propre lue : chaque reglage d'apparence avec ses bornes ; illisible ou absente : aucune (le panneau suit les autres).
fn clean_look(raw: &Value) -> Value {
    let Some(given) = raw.as_object() else { return Value::Null };
    let defaults = defaults();
    Value::Object(LOOK_KEYS.iter().map(|k| (k.to_string(), merge_field(k, &defaults[k], given.get(*k).unwrap_or(&defaults[k])))).collect())
}

/// Le lecteur lu : source connue, texte borne, volume de 0 a 100, place comme les panneaux.
fn clean_media(raw: &Value) -> Value {
    let d = &defaults()["media"];
    let get = |k: &str| raw.get(k).unwrap_or(&d[k]);
    let flag = |k: &str| json!(bool_like(get(k)).unwrap_or(false));
    let src = get("src").as_str().filter(|s| MEDIA_SOURCES.contains(s)).unwrap_or("yt");
    let url: String = get("url").as_str().unwrap_or("").trim().chars().take(500).collect();
    let within = |k: &str, lo: i64, hi: i64, def: i64| json!(whole(get(k)).filter(|n| (lo..=hi).contains(n)).unwrap_or(def));
    let place = |k: &str| whole(get(k)).filter(|n| n.abs() < 100_000).map(|n| json!(n)).unwrap_or(Value::Null);
    let size = |k: &str| whole(get(k)).filter(|n| (1..20_000).contains(n)).map(|n| json!(n)).unwrap_or(Value::Null);
    json!({
        "on": flag("on"), "src": src, "url": url, "auto": false, "vol": within("vol", 0, 100, 60), "mini": flag("mini"), "pw": within("pw", 200, 1600, 380),
        "x": place("x"), "y": place("y"), "rw": size("rw"), "rh": size("rh"), "look": clean_look(get("look")),
        "up": flag("up"), "places": clean_media_places(get("places")),
    })
}

/// Les places du lecteur lues : contextes connus seulement, nombres bornes ; une place incomplete est oubliee.
fn clean_media_places(raw: &Value) -> Value {
    let mut out = Map::new();
    for k in MEDIA_PLACES {
        let Some(p) = raw.get(k) else { continue };
        let n = |f: &str, lo: i64, hi: i64| whole(p.get(f).unwrap_or(&Value::Null)).filter(|n| (lo..hi).contains(n));
        if let (Some(x), Some(y), Some(rw), Some(rh), Some(pw)) = (n("x", -100_000, 100_000), n("y", -100_000, 100_000), n("rw", 1, 20_000), n("rh", 1, 20_000), n("pw", 200, 1601)) {
            out.insert(k.into(), json!({ "x": x, "y": y, "rw": rw, "rh": rh, "pw": pw }));
        }
    }
    Value::Object(out)
}

fn merge_field(key: &str, default: &Value, raw: &Value) -> Value {
    match (key, default) {
        ("look" | "hlook" | "elook", _) => clean_look(raw),
        ("media", _) => clean_media(raw),
        ("keys", _) => clean_keys(raw),
        ("icone", _) => clean_icone(raw),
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
            // Aucune section : le joueur a retire le panneau (zero panneau a cet endroit), rien ne se rallume.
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
        // Une liste abimee reprend la valeur de base (zone trop facile coupee).
        ("voff", def) => match raw.as_array() {
            Some(a) => json!(VOICES.iter().filter(|v| a.contains(&json!(v))).collect::<Vec<_>>()),
            None => def.clone(),
        },
        ("vg", Value::Object(def)) => {
            let mut out = def.clone();
            for (k, v) in raw.as_object().into_iter().flatten() {
                if def.contains_key(k) && matches!(v.as_str(), Some("f" | "h")) {
                    out.insert(k.clone(), v.clone());
                }
            }
            Value::Object(out)
        }
        // Un volume par voix ; l'ancien volume unique (un nombre) vaut pour les deux. Illisible : la valeur de base ; hors bornes : ramene.
        ("vvol", _) => {
            let one = |g: &str| {
                let v = if raw.is_number() { raw } else { raw.get(g).unwrap_or(&Value::Null) };
                whole(v).map_or_else(|| default[g].clone(), |n| json!(n.clamp(0, 100)))
            };
            json!({ "f": one("f"), "h": one("h") })
        }
        // Crans de 0,02 entre 0,90 et 1,10 ; hors bornes ou illisible : 1.
        ("vrate", _) => {
            let one = |g: &str| {
                let v = raw.get(g).and_then(Value::as_f64).filter(|v| (0.9 - 1e-9..=1.1 + 1e-9).contains(v)).unwrap_or(1.0);
                json!((((v - 0.9) / 0.02).round() * 2.0 + 90.0).round() / 100.0)
            };
            json!({ "f": one("f"), "h": one("h") })
        }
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
        ("hl", _) if raw.as_str() == Some("none") => json!("none"),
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
    merge_panel_as(raw, false)
}

/// `main` : le panneau principal d'une configuration, qui peut rester vide (zero panneau a cet endroit).
fn merge_panel_as(raw: &Value, main: bool) -> Option<Value> {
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
                if !main && !secs.values().any(|v| v == &json!(true)) {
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
    let main = merge_panel_as(&Value::Object(main), true)?;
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

/// L'apparence de base du mode edition : celle de tous, en Wraeclast, fond Obsidienne, cadre artistique.
pub fn edition_look(s: &Settings) -> Map<String, Value> {
    let all = serde_json::to_value(s).unwrap_or(Value::Null);
    let mut look: Map<String, Value> = LOOK_KEYS.iter().map(|k| (k.to_string(), all.get(*k).cloned().unwrap_or(Value::Null))).collect();
    for (k, v) in [("theme", "wraeclast"), ("bg", "obsidienne"), ("frame", "artistique")] {
        look.insert(k.into(), json!(v));
    }
    clean_look(&Value::Object(look)).as_object().cloned().unwrap_or_default()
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
/// Les reglages communs envoyes par le mode edition (apparence, sons, voix, options, lecteur), chacun avec ses bornes.
/// Jamais les dispositions ni les places, ni ce que l'application tient elle-meme (journal, build, fenetre des reglages) ; une cle inconnue est ignoree.
pub fn with_general(s: &Settings, given: &Map<String, Value>) -> Settings {
    const KEPT: [&str; 12] = ["confs", "panels", "place", "input", "perInput", "hl", "hsym", "logPath", "journalPath", "buildSource", "mx", "my"];
    let defaults = defaults();
    let Ok(Value::Object(mut all)) = serde_json::to_value(s) else { return s.clone() };
    for (k, v) in given {
        let k = k.as_str();
        if PANEL_KEYS.contains(&k) || HELP_KEYS.contains(&k) || KEPT.contains(&k) {
            continue;
        }
        if let Some(d) = defaults.get(k) {
            all.insert(k.to_string(), merge_field(k, d, v));
        }
    }
    serde_json::from_value(Value::Object(all)).unwrap_or_else(|_| s.clone())
}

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
    // Le mode edition a toujours ses propres reglages d'apparence : absents, sa base (Wraeclast, Obsidienne, cadre artistique).
    if s.elook.is_none() {
        s.elook = Some(edition_look(&s));
    }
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

/// Le fichier du joueur ; enregistre avant les menus, il recoit leurs configurations (voir `disposition::add_menus`).
pub fn load(path: &Path) -> Settings {
    std::fs::read_to_string(path)
        .map(|t| {
            let mut s = parse(&t);
            disposition::add_menus(&mut s);
            s
        })
        .unwrap_or_default()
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

    #[test]
    fn the_player_never_starts_on_its_own() {
        let m = clean_media(&json!({"auto": true}));
        assert_eq!(m["auto"], json!(false));
    }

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
        assert_eq!((d.hl.as_str(), d.haide, d.voff.len(), d.vahead, d.vrep["vadvice"].as_str(), d.vrep["vstory"].as_str(), d.vrep.len()), ("#22d3ee", true, 1, 1, "never", "never", 5));
        assert_eq!(d.voff, ["ahead"], "zone trop facile : coupee de base");
        let s = merge_with_defaults(json!({"hl": "#FF9D2E", "haide": false, "voff": ["ahead", "pirate", "back", "ahead", 3], "vahead": 8, "vrep": {"vstory": "always", "vtown": "peut-etre", "x": "some"}}));
        assert_eq!((s.hl.as_str(), s.haide, s.voff.join(",").as_str(), s.vahead), ("#ff9d2e", false, "back,ahead", 8));
        assert_eq!((s.vrep["vstory"].as_str(), s.vrep["vtown"].as_str(), s.vrep.len()), ("always", "never", 5));
        let s = merge_with_defaults(json!({"hl": "", "haide": "oui", "voff": "ahead", "vahead": 9, "vrep": []}));
        assert_eq!((&s.hl, s.haide, &s.voff, s.vahead, &s.vrep), (&d.hl, true, &d.voff, 1, &d.vrep));
        assert!(d.voile);
        let s = merge_with_defaults(json!({"hl": "none", "voile": false}));
        assert_eq!((s.hl.as_str(), s.voile), ("none", false));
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
    fn a_saved_configuration_keeps_its_main_panel_empty() {
        // Edition : le joueur a retire tous les panneaux d'un endroit ; l'enregistrement ne doit rien rallumer.
        let off: serde_json::Map<String, Value> = SECTIONS.iter().map(|k| (k.to_string(), json!(false))).collect();
        let c = merge_conf(&json!({ "main": { "secs": off }, "panels": [] })).expect("lisible");
        assert!(c.main.secs.values().all(|on| !on), "{:?}", c.main.secs);
        let extra = merge_conf(&json!({ "main": { "secs": {"zone": true} }, "panels": [{"id": 2, "secs": {}}] })).expect("lisible");
        assert!(extra.panels[0].secs.values().any(|on| *on), "un panneau en plus garde au moins une section");
    }

    #[test]
    fn a_main_panel_showing_nothing_stays_empty() {
        // Zero panneau a cet endroit : le joueur a retire le principal, rien ne doit se rallumer.
        let off: serde_json::Map<String, Value> = SECTIONS.iter().map(|k| (k.to_string(), json!(false))).collect();
        let s = merge_with_defaults(json!({ "secs": off }));
        assert!(s.secs.values().all(|on| !on));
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
        assert_eq!((s.c_title.as_str(), s.evs["death"].as_str(), s.vvol.h, s.mx, s.tuto, s.hsym.as_str(), s.per_input), ("#ba974f", "bip", 33, Some(5), true, "ps", true));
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
        assert_eq!((s.vvol.f, s.vvol.h, s.svol, s.accent.as_str(), s.vlang.as_str()), (80, 80, 70, "", "auto"));
        assert_eq!(merge_with_defaults(json!({"vlang":"us"})).vlang, "us");
        assert_eq!(merge_with_defaults(json!({"vlang":"klingon"})).vlang, "auto");
    }

    /// La voix de chaque type (femme ou homme) et la vitesse de chaque voix, nettoyees ; l'ancien choix unique se convertit.
    #[test]
    fn a_voice_per_type_and_a_speed_per_voice() {
        let base = |s: &Settings| s.vg.iter().map(|(k, v)| format!("{k}={v}")).collect::<Vec<_>>().join(" ");
        let s = Settings::default();
        assert_eq!(base(&s), "vadvice=f vbonus=f vbuild=f vstory=h vtown=h");
        assert_eq!((s.vrate.f, s.vrate.h), (1.0, 1.0));
        let s = merge_with_defaults(json!({"vg": {"vstory": "f", "vtown": "x", "pirate": "h"}, "vrate": {"f": 0.94, "h": 7}}));
        assert_eq!(base(&s), "vadvice=f vbonus=f vbuild=f vstory=f vtown=h");
        assert_eq!((s.vrate.f, s.vrate.h), (0.94, 1.0), "hors bornes : la valeur de base");
        // Crans de 0,02 entre 0,90 et 1,10.
        assert_eq!(merge_with_defaults(json!({"vrate": {"f": 0.931, "h": 1.1}})).vrate.f, 0.94);
        assert_eq!(merge_with_defaults(json!({"vrate": {"f": 0.9, "h": 1.1}})).vrate.h, 1.1);
        assert_eq!(merge_with_defaults(json!({"vrate": "vite"})).vrate.h, 1.0);
        // L'ancien choix unique, quel qu'il soit : les reglages de base (homme pour le recit et la ville, femme pour le reste).
        assert_eq!(base(&merge_with_defaults(json!({"vgenre": "h"}))), "vadvice=f vbonus=f vbuild=f vstory=h vtown=h");
        assert_eq!(base(&merge_with_defaults(json!({"vgenre": "f"}))), "vadvice=f vbonus=f vbuild=f vstory=h vtown=h");
        // Deja converti : le nouveau reglage l'emporte.
        assert_eq!(base(&merge_with_defaults(json!({"vgenre": "h", "vg": {"vstory": "f"}}))), "vadvice=f vbonus=f vbuild=f vstory=f vtown=h");
        let saved = serde_json::to_value(merge_with_defaults(json!({"vgenre": "h"}))).unwrap();
        assert!(saved.get("vgenre").is_none(), "l'ancienne cle n'est plus ecrite");
        assert_eq!(saved["vrate"], json!({"f": 1.0, "h": 1.0}));
    }

    /// Un volume par voix (la conteuse `f`, le conteur `h`), de 0 a 100 ; l'ancien volume unique devient celui des deux.
    #[test]
    fn a_volume_per_voice() {
        let s = Settings::default();
        assert_eq!((s.vvol.f, s.vvol.h), (80, 80));
        let s = merge_with_defaults(json!({"vvol": 33}));
        assert_eq!((s.vvol.f, s.vvol.h), (33, 33), "l'ancien reglage vaut pour les deux voix");
        let s = merge_with_defaults(json!({"vvol": {"f": 70, "h": 140}}));
        assert_eq!((s.vvol.f, s.vvol.h), (70, 100), "hors bornes : ramene");
        let s = merge_with_defaults(json!({"vvol": {"f": "fort"}}));
        assert_eq!((s.vvol.f, s.vvol.h), (80, 80), "illisible : la valeur de base");
        assert_eq!(serde_json::to_value(merge_with_defaults(json!({"vvol": 50}))).unwrap()["vvol"], json!({"f": 50, "h": 50}));
        let given = json!({"vvol": {"f": 12, "h": 90}});
        let s = with_general(&Settings::default(), given.as_object().unwrap());
        assert_eq!((s.vvol.f, s.vvol.h), (12, 90));
    }

    /// Le mode edition a son apparence : de base Wraeclast, fond Obsidienne, cadre artistique. Un joueur qui avait choisi autre chose la garde.
    #[test]
    fn the_edition_has_its_own_look() {
        let base = |s: &Settings| s.elook.as_ref().map(|l| (l["theme"].clone(), l["bg"].clone(), l["frame"].clone(), l.len()));
        let want = Some((json!("wraeclast"), json!("obsidienne"), json!("artistique"), LOOK_KEYS.len()));
        // Reglages d'avant, restes sur l'apparence de base : le mode edition prend sa nouvelle base.
        let old = json!({"lang": "fr", "theme": "exile", "bg": "ardoise", "frame": "artistique", "cTitle": "#ba974f"});
        let s = merge_with_defaults(old);
        assert_eq!(base(&s), want);
        assert_eq!(s.elook.as_ref().unwrap()["cTitle"], json!("#ba974f"), "le reste vient de l'apparence de tous");
        // Le mode edition a toujours ses propres reglages (plus de « Comme les autres ») : absents, il prend sa base, le reste venant de tous.
        let s = merge_with_defaults(json!({"lang": "fr", "theme": "givre", "bg": "ardoise", "frame": "artistique", "police": "spectral"}));
        assert_eq!(base(&s), want);
        assert_eq!(s.elook.as_ref().unwrap()["police"], json!("spectral"));
        assert_eq!(base(&merge_with_defaults(json!({"theme": "exile", "bg": "ardoise", "frame": "artistique", "elook": null}))), want);
        assert_eq!(base(&merge_with_defaults(json!({}))), want);
        // Les siens, deja la : rien ne change ; les valeurs folles sont nettoyees.
        let s = merge_with_defaults(json!({"elook": {"theme": "vaal", "bg": "pirate"}}));
        assert_eq!(base(&s).unwrap().0, json!("vaal"));
        assert_eq!(s.elook.as_ref().unwrap()["bg"], json!("muraille"));
        // Une installation neuve : la base de la configuration de depart.
        let n = crate::disposition::start_settings(&Settings::default(), true, crate::geometry::Rect { x: 0, y: 0, w: 2560, h: 1440 }, 1.0);
        assert_eq!(base(&n), want);
    }

    /// Un menu du jeu ouvert a sa propre configuration : relu, le fichier reste a cet endroit (sinon celle des menus devient celle des maps).
    #[test]
    fn a_file_saved_in_a_menu_stays_in_the_menu() {
        let mut s = crate::disposition::start_settings(&Settings::default(), true, crate::geometry::Rect { x: 0, y: 0, w: 2560, h: 1440 }, 1.0);
        let map = crate::disposition::conf_of(&s);
        assert!(crate::disposition::follow(&mut s, true, Some("menu")));
        let menu = crate::disposition::conf_of(&s);
        let again = parse(&serde_json::to_string(&s).unwrap());
        assert_eq!((again.input.as_str(), again.place.as_str()), ("pad", "menu"));
        assert_eq!(crate::disposition::conf_of(&again), menu);
        assert_eq!(again.confs["pad/map"], map, "la map garde la sienne");
        assert_eq!(again, s);
    }

    #[test]
    fn merge_keeps_event_sounds_and_menu_position() {
        let s = merge_with_defaults(json!({"evs":{"death":"carillon","pirate":"bip","zone":"sirene"},"mx":-40,"my":900,"tuto":true,"advanced":1,"accent":"#AABBCC","vvol":30}));
        assert_eq!((s.evs["death"].as_str(), s.evs["zone"].as_str()), ("carillon", "none"));
        assert!(!s.evs.contains_key("pirate"));
        assert_eq!((s.mx, s.my, s.tuto, s.advanced), (Some(-40), Some(900), true, true));
        assert_eq!((s.accent.as_str(), s.vvol.f, s.vvol.h), ("#aabbcc", 30, 30));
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
    fn trois_transparences_et_icones_eteintes() {
        let d = merge_with_defaults(json!({}));
        assert_eq!((d.alpha, d.calpha, d.balpha, d.icons), (100, 100, 100, false));
        // tout transparent : plus de fond, plus de cadre, plus de bordure
        let s = merge_with_defaults(json!({"alpha": 0, "calpha": 0, "balpha": 0}));
        assert_eq!((s.alpha, s.calpha, s.balpha), (0, 0, 0));
        let s = merge_with_defaults(json!({"calpha": 400, "balpha": "x"}));
        assert_eq!((s.calpha, s.balpha), (100, 100));
    }

    #[test]
    fn new_options_have_safe_defaults_and_reject_garbage() {
        let d = Settings::default();
        assert_eq!((d.pdir.as_str(), d.rows, d.scroll, d.plain.as_str(), d.gameonly), ("down", 1, false, "", true));
        let s = merge_with_defaults(json!({"pdir":"up","rows":3,"scroll":true,"plain":"#1A2b3C","gameonly":false}));
        assert_eq!((s.pdir.as_str(), s.rows, s.scroll, s.plain.as_str(), s.gameonly), ("up", 3, true, "#1a2b3c", false));
        let s = merge_with_defaults(json!({"pdir":"diagonale","rows":9,"plain":"red; background:url(x)"}));
        assert_eq!((s.pdir.as_str(), s.rows, s.plain.as_str()), ("down", 1, ""));
        // La disposition : horizontale de base, verticale au choix, rien d'autre ; chaque panneau a la sienne.
        assert_eq!(d.disp, "h");
        assert_eq!(merge_with_defaults(json!({"disp": "v"})).disp, "v");
        assert_eq!(merge_with_defaults(json!({"disp": "oblique"})).disp, "h");
        let s = merge_with_defaults(json!({"panels": [{"id": 2, "disp": "v", "secs": {"zone": true}}]}));
        assert_eq!(s.panels[0].disp, "v");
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
        assert_eq!(Settings::default().police, "fontin");
        assert_eq!(merge_with_defaults(json!({"police": "avant"})).police, "avant");
        assert_eq!(merge_with_defaults(json!({"police": "comic"})).police, "fontin");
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

    #[test]
    fn a_panel_with_its_own_look_keeps_a_bounded_copy_of_the_whole_appearance() {
        let s = merge_with_defaults(json!({
            "look": { "theme": "vaal", "alpha": 900, "accent": "rouge", "fx": false, "inconnu": 3 },
            "panels": [{ "id": 2, "secs": { "zone": true }, "look": { "theme": "givre", "bg": "damas" } }, { "id": 3, "secs": { "miss": true }, "look": "abime" }],
            "hlook": { "frame": "artistique" },
        }));
        let main = s.look.as_ref().expect("apparence propre");
        assert_eq!(main.len(), LOOK_KEYS.len(), "copie complete");
        assert_eq!((main["theme"].as_str(), main["alpha"].as_u64(), main["accent"].as_str(), main["fx"].as_bool()), (Some("vaal"), Some(100), Some(""), Some(false)));
        assert!(!main.contains_key("inconnu"));
        assert_eq!(s.panels[0].look.as_ref().unwrap()["bg"], "damas");
        assert_eq!(s.panels[1].look, None, "illisible : le panneau suit les autres");
        assert_eq!(s.hlook.as_ref().unwrap()["frame"], "artistique");
        assert_eq!(Settings::default().look, None);
        // La configuration garde l'apparence propre de son panneau principal.
        let c = disposition::conf_of(&s);
        assert_eq!(c.main.look, s.look);
    }

    #[test]
    fn the_media_player_is_bounded_and_never_touches_the_game_sound() {
        let m = merge_with_defaults(json!({ "media": { "on": true, "src": "inconnue", "url": "x".repeat(900), "vol": 250, "pw": 5, "x": -40, "rw": 0, "look": { "theme": "sobre" } } })).media;
        assert!(m.on);
        assert_eq!((m.src.as_str(), m.url.len(), m.vol, m.pw), ("yt", 500, 60, 380));
        assert_eq!((m.x, m.rw), (Some(-40), None));
        assert_eq!(m.look.unwrap()["theme"], "sobre");
        let d = Settings::default().media;
        assert!(!d.on && d.src == "yt" && d.vol == 60);
        assert!(d.mini && d.url == MEDIA_PLAYLIST && !d.up && d.places.is_empty(), "replie, la playlist chargee");
        let m = merge_with_defaults(json!({ "media": { "up": true, "places": { "pad/town": { "x": 5, "y": 6, "rw": 300, "rh": 90, "pw": 320 }, "pad/menu": { "x": 1, "y": 1, "rw": 1, "rh": 1, "pw": 300 }, "mouse/map": { "x": 5 } } } })).media;
        assert!(m.up);
        assert_eq!(m.places.keys().collect::<Vec<_>>(), ["pad/town"], "contexte inconnu ou place incomplete : oublies");
        // Aucun reglage du son du jeu : seul le volume du lecteur existe.
        let all = serde_json::to_value(Settings::default()).unwrap();
        assert!(all["media"].as_object().unwrap().keys().all(|k| !k.contains("game") && !k.contains("jeu") && !k.contains("duck")));
    }

    #[test]
    fn older_settings_load_without_error_and_forgotten_keys_are_ignored() {
        // Reglages d'avant le menu dans le mode edition : details, hold, advanced, anchor... sont toujours lus, rien ne casse.
        let s = merge_with_defaults(json!({ "details": false, "hold": 30, "advanced": true, "anchor": "right", "essai": { "x": 1 }, "fs": 22 }));
        assert_eq!((s.details, s.hold, s.anchor.as_str(), s.fs), (false, 30, "right", 22));
        assert!(!serde_json::to_value(&s).unwrap().as_object().unwrap().contains_key("essai"));
    }

    #[test]
    fn the_edition_menu_saves_common_settings_with_their_bounds_but_never_the_layout() {
        let mut before = Settings::default();
        before.log_path = Some("journal".into());
        let given = json!({ "theme": "givre", "svol": 900, "voice": false, "media": { "on": true, "src": "tw", "url": "chaine" }, "x": 5, "panels": [], "logPath": "ailleurs", "inconnu": 1 });
        let s = with_general(&before, given.as_object().unwrap());
        assert_eq!((s.theme.as_str(), s.svol, s.voice), ("givre", 70, false));
        assert_eq!((s.media.on, s.media.src.as_str()), (true, "tw"));
        assert_eq!((s.x, s.log_path.as_deref()), (None, Some("journal")), "ni place ni journal");
    }

    #[test]
    fn shortcuts_are_known_keys_or_two_pad_buttons_and_never_twice_the_same() {
        let d = Settings::default().keys;
        assert_eq!((d.edit.as_str(), d.hide.as_str(), d.pad_hide.as_str()), ("F2", "F3", "L3+R3"), "a la manette, L3 + R3 seul : plus de Start + Select");
        let k = merge_with_defaults(json!({ "keys": { "edit": "f9", "hide": "F9", "padEdit": "back+start", "padHide": "A" } })).keys;
        assert_eq!((k.edit.as_str(), k.hide.as_str()), ("F9", ""), "doublon : le second s'eteint");
        assert_eq!(k.pad_hide, "L3+R3", "un seul bouton : refuse");
        let all = serde_json::to_value(&k).unwrap();
        assert!(all.get("padEdit").is_none(), "l'ancien Start + Select est oublie");
        let k = merge_with_defaults(json!({ "keys": { "edit": "", "hide": "Ctrl+Z", "padHide": "LB+RB" } })).keys;
        assert_eq!((k.edit.as_str(), k.hide.as_str(), k.pad_hide.as_str()), ("", "F3", "LB+RB"));
        assert_eq!((key_code("F2"), key_code("f3"), key_code("Z"), key_code("7"), key_code("Home"), key_code("Ctrl")), (Some(0x71), Some(0x72), Some(0x5A), Some(0x37), Some(0x24), None));
    }

    #[test]
    fn no_build_is_loaded_by_default() {
        assert_eq!(Settings::default().build_source, "none");
        assert_eq!(merge_with_defaults(json!({ "buildSource": "default" })).build_source, "default", "un choix deja fait reste");
    }

    #[test]
    fn the_companion_icon_is_shown_by_default_with_a_sane_size() {
        let i = Settings::default().icone;
        assert!(i.on && i.size == 40 && i.x.is_none());
        let i = merge_with_defaults(json!({ "icone": { "on": false, "size": 999, "x": 12, "y": 4 } })).icone;
        assert_eq!((i.on, i.size, i.x, i.y), (false, 40, Some(12), Some(4)));
    }
}

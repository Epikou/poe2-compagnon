// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Ce qui appartient a chaque personnage : son build, et (s'il le veut) ses propres reglages.

use crate::settings::{self, Settings};
use compagnon_core::data::{load_build, Build};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

/// Choix du joueur pour un personnage.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct CharPrefs {
    /// "auto" : son build importe, sinon celui de sa classe ; "default" : celui de sa classe ; "none" : aucun.
    pub build: String,
    /// Ce personnage a ses propres reglages (sinon : les reglages communs).
    pub own_settings: bool,
}

impl Default for CharPrefs {
    fn default() -> Self {
        CharPrefs { build: "auto".into(), own_settings: false }
    }
}

pub type Prefs = BTreeMap<String, CharPrefs>;

pub fn load_prefs(path: &Path) -> Prefs {
    std::fs::read_to_string(path).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()
}

pub fn save_prefs(path: &Path, prefs: &Prefs) -> std::io::Result<()> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)?;
    }
    let tmp = path.with_extension("tmp");
    std::fs::write(&tmp, serde_json::to_vec_pretty(prefs).map_err(std::io::Error::other)?)?;
    std::fs::rename(&tmp, path)
}

/// Nom de fichier sur pour un nom de personnage (lettres et chiffres gardes, le reste code).
pub fn file_key(name: &str) -> String {
    name.chars().map(|c| if c.is_ascii_alphanumeric() { c.to_string() } else { format!("_{:x}", c as u32) }).collect()
}

/// Dossiers et fichiers des personnages, a cote des reglages.
pub struct Store {
    pub dir: PathBuf,
}

impl Store {
    pub fn prefs(&self) -> PathBuf {
        self.dir.join("personnages.json")
    }
    pub fn build_of(&self, name: &str) -> PathBuf {
        self.dir.join("builds").join(format!("{}.json", file_key(name)))
    }
    pub fn settings_of(&self, name: &str) -> PathBuf {
        self.dir.join("profils").join(format!("{}.json", file_key(name)))
    }
}

/// Le build par defaut d'une classe : le premier fichier de `data/builds` qui la revendique (sans casse).
pub fn class_build(data: &Path, class: &str) -> Option<Build> {
    let class = class.trim().to_lowercase();
    if class.is_empty() {
        return None;
    }
    let mut files: Vec<PathBuf> = std::fs::read_dir(data.join("builds")).ok()?.flatten().map(|e| e.path()).filter(|p| p.extension().is_some_and(|x| x == "json") && !p.to_string_lossy().contains("provisoire")).collect();
    files.sort();
    files.iter().filter_map(|f| load_build(f).ok()).find(|b| b.classes.iter().any(|k| k.to_lowercase() == class))
}

/// Nom court de la classe (celui du fichier de build et de l'icone), quelle que soit la langue du jeu.
pub fn class_key(data: &Path, class: &str) -> Option<String> {
    let class = class.trim().to_lowercase();
    if class.is_empty() {
        return None;
    }
    let mut files: Vec<PathBuf> = std::fs::read_dir(data.join("builds")).ok()?.flatten().map(|e| e.path()).filter(|p| p.extension().is_some_and(|x| x == "json") && !p.to_string_lossy().contains("provisoire")).collect();
    files.sort();
    files.iter().find(|f| load_build(f).is_ok_and(|b| b.classes.iter().any(|k| k.to_lowercase() == class))).and_then(|f| Some(f.file_stem()?.to_str()?.split('-').next()?.to_string()))
}

/// D'ou vient le build affiche.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum BuildKind {
    /// Importe par le joueur pour ce personnage.
    Own,
    /// Importe avant l'arrivee des builds par personnage : commun a tous.
    Shared,
    /// Build par defaut de la classe.
    Class,
    None,
}

/// Le build d'un personnage, selon son choix. `legacy` : l'ancien build commun, s'il existe encore.
pub fn resolve_build(store: &Store, data: &Path, legacy: &Path, name: &str, class: &str, prefs: &CharPrefs) -> (Option<Build>, BuildKind) {
    let of_class = || class_build(data, class).map_or((None, BuildKind::None), |b| (Some(b), BuildKind::Class));
    match prefs.build.as_str() {
        "none" => (None, BuildKind::None),
        "default" => of_class(),
        _ => {
            if !name.is_empty() {
                if let Ok(b) = load_build(&store.build_of(name)) {
                    return (Some(b), BuildKind::Own);
                }
            }
            match load_build(legacy) {
                Ok(b) => (Some(b), BuildKind::Shared),
                Err(_) => of_class(),
            }
        }
    }
}

/// Reglages qui restent ceux de l'application, quel que soit le personnage.
pub fn keep_app_wide(target: &mut Settings, from: &Settings) {
    target.lang = from.lang.clone();
    target.vlang = from.vlang.clone();
    target.tuto = from.tuto;
    target.lang_asked = from.lang_asked;
    target.advanced = from.advanced;
    target.log_path = from.log_path.clone();
    target.journal_path = from.journal_path.clone();
    target.auto_check_updates = from.auto_check_updates;
    target.per_input = from.per_input;
    target.mx = from.mx;
    target.my = from.my;
}

/// Les reglages a utiliser pour ce personnage : les siens s'il en a, sinon les communs.
/// Rend aussi le nom du personnage dont les reglages propres sont actifs.
pub fn settings_for(store: &Store, common: &Path, name: &str, prefs: &CharPrefs, current: &Settings) -> (Settings, Option<String>) {
    let own = !name.is_empty() && prefs.own_settings && store.settings_of(name).is_file();
    let mut s = settings::load(if own { store.settings_of(name) } else { common.to_path_buf() }.as_path());
    keep_app_wide(&mut s, current);
    (s, own.then(|| name.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("compagnon-perso-{tag}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(d.join("builds")).unwrap();
        d
    }

    fn write_build(path: &Path, name: &str, classes: &[&str]) {
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        std::fs::write(path, serde_json::json!({"name": name, "classes": classes, "steps": []}).to_string()).unwrap();
    }

    #[test]
    fn file_keys_are_safe_and_distinct() {
        assert_eq!(file_key("Alpha42"), "Alpha42");
        assert_ne!(file_key("A_b"), file_key("A b"));
        assert!(file_key("../é/x").chars().all(|c| c.is_ascii_alphanumeric() || c == '_'));
    }

    #[test]
    fn a_character_gets_its_own_build_then_the_shared_one_then_its_class() {
        let dir = tmp("build");
        let data = dir.join("data");
        write_build(&data.join("builds/mercenary.json"), "Classe", &["Mercenary", "Mercenaire"]);
        let store = Store { dir: dir.join("app") };
        let legacy = dir.join("app/build.json");
        let auto = CharPrefs::default();
        let (b, k) = resolve_build(&store, &data, &legacy, "Alpha", "mercenaire", &auto);
        assert_eq!((b.map(|b| b.name), k), (Some("Classe".into()), BuildKind::Class));
        write_build(&legacy, "Commun", &[]);
        assert_eq!(resolve_build(&store, &data, &legacy, "Alpha", "Mercenaire", &auto).1, BuildKind::Shared);
        write_build(&store.build_of("Alpha"), "A moi", &[]);
        let (b, k) = resolve_build(&store, &data, &legacy, "Alpha", "Mercenaire", &auto);
        assert_eq!((b.map(|b| b.name), k), (Some("A moi".into()), BuildKind::Own));
        assert_eq!(resolve_build(&store, &data, &legacy, "Beta", "Mercenaire", &auto).1, BuildKind::Shared);
        let class_only = CharPrefs { build: "default".into(), ..auto.clone() };
        assert_eq!(resolve_build(&store, &data, &legacy, "Alpha", "Mercenaire", &class_only).1, BuildKind::Class);
        assert_eq!(resolve_build(&store, &data, &legacy, "Alpha", "Sorcière", &class_only).1, BuildKind::None);
        let none = CharPrefs { build: "none".into(), ..auto };
        assert_eq!(resolve_build(&store, &data, &legacy, "Alpha", "Mercenaire", &none).1, BuildKind::None);
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn own_settings_apply_only_when_asked_and_app_wide_ones_follow() {
        let dir = tmp("profil");
        let store = Store { dir: dir.clone() };
        let common = dir.join("settings.json");
        let mut shared = Settings::default();
        shared.theme = "givre".into();
        settings::save(&common, &shared).unwrap();
        let mut mine = Settings::default();
        mine.theme = "vaal".into();
        mine.lang = "es".into();
        settings::save(&store.settings_of("Alpha"), &mine).unwrap();
        let mut current = Settings::default();
        current.lang = "fr".into();
        current.tuto = true;
        let own = CharPrefs { own_settings: true, ..CharPrefs::default() };
        let (s, who) = settings_for(&store, &common, "Alpha", &own, &current);
        assert_eq!((s.theme.as_str(), s.lang.as_str(), s.tuto, who.as_deref()), ("vaal", "fr", true, Some("Alpha")));
        let (s, who) = settings_for(&store, &common, "Alpha", &CharPrefs::default(), &current);
        assert_eq!((s.theme.as_str(), who), ("givre", None));
        // Reglages propres demandes mais fichier absent : on retombe sur les communs.
        assert_eq!(settings_for(&store, &common, "Beta", &own, &current).1, None);
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn an_older_profile_is_converted_when_it_is_read_and_keeps_its_places() {
        let dir = tmp("ancien");
        let store = Store { dir: dir.clone() };
        let common = dir.join("settings.json");
        std::fs::write(&common, r#"{"theme":"givre","x":1,"input":"mouse"}"#).unwrap();
        let file = store.settings_of("Alpha");
        std::fs::create_dir_all(file.parent().unwrap()).unwrap();
        std::fs::write(&file, r#"{"theme":"vaal","x":7,"y":8,"input":"pad","secs":{"skills":true,"zone":true},"gx":4,"when":{"zone":"both"},"alt":{"main":{"x":70,"y":80,"secs":{"miss":true}},"panels":[]}}"#).unwrap();
        let own = CharPrefs { own_settings: true, ..CharPrefs::default() };
        let (s, _) = settings_for(&store, &common, "Alpha", &own, &Settings::default());
        assert_eq!((s.theme.as_str(), s.x, s.place.as_str(), s.secs["skills"]), ("vaal", Some(7), "map", false));
        assert_eq!((s.confs["pad/town"].main.x, s.confs["pad/town"].main.secs["skills"], s.confs["pad/town"].help.gx), (Some(7), true, Some(4)));
        assert_eq!((s.confs["mouse/map"].main.x, s.confs["mouse/town"].main.y), (Some(70), Some(80)));
        settings::save(&file, &s).unwrap();
        assert_eq!(settings_for(&store, &common, "Alpha", &own, &Settings::default()).0, s, "converti une seule fois");
        // Les communs sont convertis de leur cote.
        let (s, _) = settings_for(&store, &common, "Beta", &own, &Settings::default());
        assert_eq!((s.x, s.confs["mouse/town"].main.x), (Some(1), Some(1)));
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn prefs_survive_a_round_trip_and_a_broken_file() {
        let dir = tmp("prefs");
        let path = dir.join("personnages.json");
        let mut p = Prefs::new();
        p.insert("Alpha".into(), CharPrefs { build: "none".into(), own_settings: true });
        save_prefs(&path, &p).unwrap();
        assert_eq!(load_prefs(&path), p);
        std::fs::write(&path, "{ pas du json").unwrap();
        assert!(load_prefs(&path).is_empty());
        let _ = std::fs::remove_dir_all(dir);
    }
}

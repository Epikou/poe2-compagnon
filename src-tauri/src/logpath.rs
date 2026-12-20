// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Ou se trouve le journal du jeu. Lecture seule, rien n'est modifie.

use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

const IN_LIBRARY: &str = "steamapps/common/Path of Exile 2/logs/Client.txt";

/// Emplacements possibles du journal : bibliotheques Steam d'abord, puis installation autonome.
pub fn candidates(steam_library_dirs: &[PathBuf]) -> Vec<PathBuf> {
    let mut out: Vec<PathBuf> = steam_library_dirs.iter().map(|d| d.join(IN_LIBRARY)).collect();
    for root in ["C:/Program Files (x86)", "C:/Program Files"] {
        out.push(PathBuf::from(root).join("Grinding Gear Games/Path of Exile 2/logs/Client.txt"));
    }
    out
}

/// Lit les lignes `"path"  "X:\\Dossier"` du fichier `libraryfolders.vdf` de Steam.
pub fn parse_library_folders(vdf: &str) -> Vec<PathBuf> {
    vdf.lines()
        .filter_map(|line| {
            let mut parts = line.trim().split('"');
            let (_, key, _, value) = (parts.next()?, parts.next()?, parts.next()?, parts.next()?);
            (key == "path" && !value.is_empty()).then(|| PathBuf::from(value.replace("\\\\", "\\")))
        })
        .collect()
}

/// Dossier de Steam d'apres le registre (lecture seule).
#[cfg(windows)]
fn steam_dir() -> Option<PathBuf> {
    use winreg::enums::HKEY_CURRENT_USER;
    let key = winreg::RegKey::predef(HKEY_CURRENT_USER).open_subkey("Software\\Valve\\Steam").ok()?;
    key.get_value::<String, _>("SteamPath").ok().map(PathBuf::from)
}

#[cfg(not(windows))]
fn steam_dir() -> Option<PathBuf> {
    None
}

fn steam_libraries() -> Vec<PathBuf> {
    let Some(steam) = steam_dir() else { return Vec::new() };
    let mut libs = std::fs::read_to_string(steam.join("steamapps/libraryfolders.vdf")).map(|t| parse_library_folders(&t)).unwrap_or_default();
    if !libs.contains(&steam) {
        libs.insert(0, steam);
    }
    libs
}

/// Premier journal trouve sur cette machine.
pub fn detect() -> Option<PathBuf> {
    candidates(&steam_libraries()).into_iter().find(|p| p.is_file())
}

/// Le journal designe par ce chemin : le fichier lui-meme, son dossier (logs) ou celui du jeu. `None` : il n'y est pas.
pub fn complete(text: &str) -> Option<PathBuf> {
    let text = text.trim().trim_matches('"').trim();
    if text.is_empty() {
        return None;
    }
    let path = Path::new(text);
    [path.to_path_buf(), path.join("Client.txt"), path.join("logs").join("Client.txt")].into_iter().find(|p| p.is_file())
}

/// Le journal a suivre : celui qui est enregistre s'il est toujours la, sinon celui que `detect` trouve.
pub fn choose(saved: Option<&str>, detect: impl FnOnce() -> Option<PathBuf>) -> Option<PathBuf> {
    saved.and_then(complete).or_else(detect)
}

/// Temps entre deux recherches tant que le journal manque.
const EVERY: Duration = Duration::from_secs(5);

/// Ce qu'il faut faire a ce tour.
#[derive(Debug, Default, PartialEq, Eq)]
pub struct Todo {
    /// Chercher le journal de nouveau.
    pub search: bool,
    /// Ouvrir la fenetre « journal introuvable ».
    pub open: bool,
    /// Il manquait, il est la : le dire.
    pub found: bool,
}

/// Le journal manque : quand le chercher, et quand le dire au joueur (une seule fois, au lancement).
pub struct Hunt {
    missing: bool,
    to_open: bool,
    last: Instant,
}

impl Hunt {
    /// `missing` : la recherche du lancement n'a rien donne.
    pub fn new(missing: bool, now: Instant) -> Hunt {
        Hunt { missing, to_open: missing, last: now }
    }

    /// `ready` : la page de la fenetre est chargee, et rien d'autre n'occupe l'ecran.
    pub fn next(&mut self, missing: bool, ready: bool, now: Instant) -> Todo {
        let found = self.missing && !missing;
        self.missing = missing;
        if !missing {
            self.to_open = false;
            return Todo { found, ..Todo::default() };
        }
        let search = now.duration_since(self.last) >= EVERY;
        if search {
            self.last = now;
        }
        let open = self.to_open && ready;
        if open {
            self.to_open = false;
        }
        Todo { search, open, found }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Un faux dossier du jeu, avec son journal.
    fn game(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("compagnon-journal-{}-{name}", std::process::id()));
        std::fs::create_dir_all(dir.join("logs")).unwrap();
        std::fs::write(dir.join("logs/Client.txt"), "").unwrap();
        dir
    }

    #[test]
    fn the_file_its_folder_or_the_game_folder_all_lead_to_the_log() {
        let dir = game("complete");
        let log = dir.join("logs").join("Client.txt");
        for given in [log.clone(), dir.join("logs"), dir.clone()] {
            let text = given.to_string_lossy().into_owned();
            assert_eq!(complete(&text), Some(log.clone()), "{text}");
            assert_eq!(complete(&format!("  \"{text}\" ")), Some(log.clone()), "copie avec des guillemets");
        }
        for bad in ["", "  ", "\"\"", "n'importe quoi"] {
            assert_eq!(complete(bad), None, "{bad}");
        }
        assert_eq!(complete(&dir.join("autre").to_string_lossy()), None);
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn a_saved_path_that_is_gone_gives_way_to_the_search() {
        let dir = game("choose");
        let log = dir.join("logs").join("Client.txt");
        let other = PathBuf::from("X:/autre/Client.txt");
        assert_eq!(choose(log.to_str(), || panic!("rien a chercher")), Some(log.clone()));
        assert_eq!(choose(Some("X:/disparu/Client.txt"), || Some(other.clone())), Some(other.clone()));
        assert_eq!(choose(None, || Some(other.clone())), Some(other));
        assert_eq!(choose(Some("X:/disparu/Client.txt"), || None), None);
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn a_missing_log_opens_the_window_once_and_is_searched_every_five_seconds() {
        let t = Instant::now();
        let at = |s| t + Duration::from_secs(s);
        let mut h = Hunt::new(true, t);
        assert_eq!(h.next(true, false, at(0)), Todo::default(), "page pas encore chargee");
        assert_eq!(h.next(true, true, at(1)), Todo { open: true, ..Todo::default() }, "tout de suite, sans attendre une recherche");
        assert_eq!(h.next(true, true, at(2)), Todo::default(), "une seule fois");
        assert_eq!(h.next(true, true, at(5)), Todo { search: true, ..Todo::default() });
        assert_eq!(h.next(true, true, at(6)), Todo::default());
        assert_eq!(h.next(true, true, at(10)), Todo { search: true, ..Todo::default() });
        assert_eq!(h.next(false, true, at(11)), Todo { found: true, ..Todo::default() });
        assert_eq!(h.next(false, true, at(30)), Todo::default(), "il est la : plus rien a chercher");
    }

    #[test]
    fn a_log_lost_while_playing_is_searched_without_any_window() {
        let t = Instant::now();
        let mut h = Hunt::new(false, t);
        assert_eq!(h.next(false, true, t), Todo::default());
        assert_eq!(h.next(true, true, t + Duration::from_secs(9)), Todo { search: true, ..Todo::default() });
    }

    #[test]
    fn a_log_found_before_the_page_is_loaded_opens_nothing() {
        let t = Instant::now();
        let mut h = Hunt::new(true, t);
        h.next(true, false, t);
        assert!(h.next(false, true, t).found);
        assert!(!h.next(true, true, t).open);
    }

    #[test]
    fn candidates_lists_steam_libraries_then_standalone() {
        let c = candidates(&[PathBuf::from("X:/Lib1"), PathBuf::from("Y:/Lib2")]);
        assert_eq!(c[0], PathBuf::from("X:/Lib1/steamapps/common/Path of Exile 2/logs/Client.txt"));
        assert_eq!(c[1], PathBuf::from("Y:/Lib2/steamapps/common/Path of Exile 2/logs/Client.txt"));
        assert!(c.len() > 2);
        assert!(c.last().unwrap().ends_with("Grinding Gear Games/Path of Exile 2/logs/Client.txt"));
    }

    #[test]
    fn library_folders_are_read_from_vdf_text() {
        let vdf = "\"libraryfolders\"\n{\n\t\"0\"\n\t{\n\t\t\"path\"\t\t\"C:\\\\Program Files (x86)\\\\Steam\"\n\t\t\"label\"\t\t\"\"\n\t}\n\t\"1\"\n\t{\n\t\t\"path\"\t\t\"X:\\\\SteamLibrary\"\n\t}\n}\n";
        assert_eq!(parse_library_folders(vdf), vec![PathBuf::from("C:\\Program Files (x86)\\Steam"), PathBuf::from("X:\\SteamLibrary")]);
        assert!(parse_library_folders("n'importe quoi \" \"path\"").is_empty());
    }
}

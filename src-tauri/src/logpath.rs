// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Ou se trouve le journal du jeu. Lecture seule, rien n'est modifie.

use std::path::PathBuf;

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

#[cfg(test)]
mod tests {
    use super::*;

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

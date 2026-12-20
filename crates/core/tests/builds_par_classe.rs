// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Builds par defaut livres dans `data/builds/` : un par classe jouable, resume d'un guide public.

use compagnon_core::data::load_build;
use std::collections::HashMap;
use std::path::{Path, PathBuf};

/// Les classes jouables de la version 1.0, telles que le journal anglais les ecrit.
const CLASSES: [&str; 10] = ["Warrior", "Ranger", "Huntress", "Sorceress", "Mercenary", "Monk", "Druid", "Witch", "Shadow", "Duelist"];

fn dir() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../../data/builds")
}

/// Les builds par classe : tout `*.json` sauf l'index et les plans provisoires faits main.
fn files() -> Vec<PathBuf> {
    let mut files: Vec<PathBuf> = std::fs::read_dir(dir())
        .unwrap()
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.extension().is_some_and(|x| x == "json"))
        .filter(|p| {
            let name = p.file_name().unwrap().to_string_lossy().to_string();
            name != "index.json" && !name.ends_with("-provisoire.json")
        })
        .collect();
    files.sort();
    files
}

fn raw(path: &Path) -> serde_json::Value {
    serde_json::from_str(std::fs::read_to_string(path).unwrap().trim_start_matches('\u{feff}')).unwrap()
}

#[test]
fn chaque_classe_a_son_build() {
    let files = files();
    assert_eq!(files.len(), CLASSES.len(), "un fichier par classe : {files:?}");
    for class in CLASSES {
        assert!(dir().join(format!("{}.json", class.to_lowercase())).is_file(), "{class} : fichier absent");
    }
}

#[test]
fn chaque_build_se_charge_et_est_complet() {
    for path in files() {
        let f = path.file_name().unwrap().to_string_lossy().to_string();
        let build = load_build(&path).unwrap_or_else(|e| panic!("{f} : {e}"));
        assert!(!build.name.trim().is_empty(), "{f} : nom");
        assert!(build.source.starts_with("https://"), "{f} : source en https");
        let json = raw(&path);
        assert!(json["author"].as_str().is_some_and(|a| !a.trim().is_empty()), "{f} : auteur");

        assert!(!build.classes.is_empty(), "{f} : classes");
        assert!(build.classes.iter().all(|c| !c.trim().is_empty()), "{f} : classe vide");
        let bases: Vec<&&str> = CLASSES.iter().filter(|c| build.classes.iter().any(|k| k == **c)).collect();
        assert_eq!(bases.len(), 1, "{f} : exactement une classe de base, {bases:?}");
        assert_eq!(f, format!("{}.json", bases[0].to_lowercase()), "{f} : nom du fichier");

        // Huit paliers vises ; trois guides n'en donnent que cinq a sept sur la campagne, et rien n'est invente pour combler.
        assert!(build.steps.len() >= 5, "{f} : {} paliers", build.steps.len());
        // Tries dans le fichier lui-meme, pas seulement apres chargement.
        let levels: Vec<u64> = json["steps"].as_array().unwrap().iter().map(|s| s["level"].as_u64().unwrap()).collect();
        assert!(levels.windows(2).all(|w| w[0] < w[1]), "{f} : paliers tries, sans doublon : {levels:?}");
        assert!(levels[0] >= 1 && *levels.last().unwrap() <= 70, "{f} : niveaux de campagne");
        for step in &build.steps {
            assert!(step.skill.get("us").is_some_and(|t| !t.trim().is_empty()), "{f} niv. {} : competence", step.level);
            for lang in ["us", "fr"] {
                assert!(step.detail.get(lang).is_some_and(|t| !t.trim().is_empty()), "{f} niv. {} : detail {lang}", step.level);
            }
        }
        for p in &build.passives {
            assert!(!p.name.trim().is_empty(), "{f} : point passif sans nom");
        }
    }
}

/// L'appli choisit le build en cherchant la classe du journal (dans la langue du jeu) dans `classes` :
/// aucun nom, de classe ou d'ascendance, ne doit etre revendique par deux fichiers.
#[test]
fn aucune_classe_revendiquee_deux_fois() {
    let mut owner: HashMap<String, String> = HashMap::new();
    for path in files() {
        let f = path.file_name().unwrap().to_string_lossy().to_string();
        let build = load_build(&path).unwrap();
        let mut own = std::collections::HashSet::new();
        for class in &build.classes {
            let key = class.to_lowercase();
            if !own.insert(key.clone()) {
                continue;
            }
            if let Some(other) = owner.insert(key, f.clone()) {
                panic!("« {class} » revendiquee par {other} et {f}");
            }
        }
        // Au minimum l'anglais, le francais et l'espagnol : la classe de base et au moins deux ascendances chacune.
        assert!(build.classes.len() >= 9, "{f} : {} noms de classe seulement", build.classes.len());
    }
    for (class, fr) in [("Warrior", "Guerrier"), ("Ranger", "Rôdeuse"), ("Huntress", "Chasseresse"), ("Sorceress", "Magicienne"), ("Mercenary", "Mercenaire"), ("Monk", "Moine"), ("Druid", "Druide"), ("Witch", "Sorcière"), ("Shadow", "Ombre"), ("Duelist", "Duelliste")] {
        let file = format!("{}.json", class.to_lowercase());
        assert_eq!(owner.get(&class.to_lowercase()), Some(&file), "{class}");
        assert_eq!(owner.get(&fr.to_lowercase()), Some(&file), "{fr}");
    }
}

#[test]
fn l_index_renvoie_chaque_classe_a_son_fichier() {
    let index = raw(&dir().join("index.json"));
    let index = index.as_object().unwrap();
    assert_eq!(index.len(), CLASSES.len());
    for class in CLASSES {
        let file = index.get(class).and_then(|v| v.as_str()).unwrap_or_else(|| panic!("{class} absent de index.json"));
        let build = load_build(&dir().join(file)).unwrap_or_else(|e| panic!("{file} : {e}"));
        assert!(build.classes.iter().any(|c| c == class), "{file} n'est pas un build de {class}");
    }
}

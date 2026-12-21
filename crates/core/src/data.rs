// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Donnees embarquees : zones, astuces, recit, build. Simples fichiers JSON.

use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap};
use std::fmt;
use std::path::Path;

/// Un texte par langue d'affichage : cles "us", "es", "fr". Une langue peut manquer.
pub type L10n = BTreeMap<String, String>;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Zone {
    pub id: String,
    pub act: u32,
    pub order: u32,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub level: Option<u32>,
    #[serde(default)]
    pub town: bool,
    #[serde(default)]
    pub names: L10n,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum TipKind {
    /// Bonus definitif pour le personnage.
    Perm,
    /// Objet a ramasser, rencontre a ne pas manquer.
    Pick,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tip {
    pub kind: TipKind,
    pub text: L10n,
    #[serde(default)]
    pub reward: L10n,
    #[serde(default)]
    pub detail: L10n,
    /// Cle du bonus permanent (`zone:rang`), pour le cocher ; remplie a l'affichage.
    #[serde(default, skip_deserializing, skip_serializing_if = "String::is_empty")]
    pub key: String,
    /// Ce que le build choisit parmi les recompenses proposees ; rempli a l'affichage.
    #[serde(default, skip_deserializing, skip_serializing_if = "Vec::is_empty")]
    pub pick: Vec<L10n>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Chapter {
    pub title: L10n,
    pub short: L10n,
    pub long: L10n,
    /// Zone qui porte ce recit ; rempli a l'affichage (sert a retrouver sa lecture a voix haute).
    #[serde(default, skip_deserializing)]
    pub zone: String,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ZoneContent {
    #[serde(default)]
    pub tips: Vec<Tip>,
    #[serde(default)]
    pub chapter: Option<Chapter>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BuildStep {
    pub level: u32,
    pub skill: L10n,
    #[serde(default)]
    pub detail: L10n,
}

/// Une competence du build et ses gemmes de soutien (noms anglais, ceux du jeu).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SkillGroup {
    /// Niveau ou la competence devient accessible ; 0 : elle vient de l'ascendance.
    pub level: u32,
    pub name: String,
    #[serde(default)]
    pub supports: Vec<String>,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Build {
    pub name: String,
    #[serde(default)]
    pub source: String,
    #[serde(default)]
    pub steps: Vec<BuildStep>,
    /// Points passifs, dans l'ordre ou les prendre (un par niveau a partir du niveau 2).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub passives: Vec<crate::passives::PassivePoint>,
    /// Classes (et ascendances) pour lesquelles ce build est fait, dans les langues du jeu. Vide : toutes.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub classes: Vec<String>,
    /// Points d'ascendance, dans l'ordre ou les prendre.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub ascendancy: Vec<crate::passives::PassivePoint>,
    /// Competences et leurs soutiens.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub skills: Vec<SkillGroup>,
    /// Recompenses de quete choisies par le build, par zone.
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub quests: BTreeMap<String, Vec<L10n>>,
    /// Page d'ou vient le build (poe.ninja), pour la rouvrir.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub url: String,
    /// Personnage poe.ninja dont vient le build (« DJZark ») ; vide pour un code colle.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub author: String,
    /// Nom complet de sa ligue (« Conquerors of Wraeclast »).
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub league: String,
    /// Niveau du personnage du build ; 0 s'il n'est pas connu.
    #[serde(default, skip_serializing_if = "is_zero")]
    pub level: u32,
}

fn is_zero(n: &u32) -> bool {
    *n == 0
}

impl Build {
    /// Adresse de la page du build : celle du lien colle, sinon le guide d'origine.
    pub fn page(&self) -> Option<&str> {
        let known = |u: &&str| (u.starts_with("https://poe.ninja/") || u.starts_with("https://mobalytics.gg/")) && u.bytes().all(|b| b.is_ascii_alphanumeric() || b":/-_.~%".contains(&b));
        [self.url.as_str(), self.source.as_str()].into_iter().find(known)
    }
}

#[derive(Debug)]
pub enum DataError {
    Io(String),
    Format(String),
}

impl fmt::Display for DataError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            DataError::Io(m) => write!(f, "lecture impossible : {m}"),
            DataError::Format(m) => write!(f, "fichier de donnees invalide : {m}"),
        }
    }
}

#[derive(Deserialize)]
struct ZonesFile {
    zones: Vec<Zone>,
}

#[derive(Deserialize)]
struct ActFile {
    #[serde(default)]
    zones: HashMap<String, ZoneContent>,
}

fn read_json<T: for<'de> Deserialize<'de>>(path: &Path) -> Result<T, DataError> {
    let text = std::fs::read_to_string(path).map_err(|e| DataError::Io(format!("{} : {e}", path.display())))?;
    serde_json::from_str(text.trim_start_matches('\u{feff}')).map_err(|e| DataError::Format(format!("{} : {e}", path.display())))
}

#[derive(Debug, Clone, Default)]
pub struct GameData {
    /// Dans l'ordre de la campagne.
    zones: Vec<Zone>,
    index: HashMap<String, usize>,
    content: HashMap<String, ZoneContent>,
}

impl GameData {
    /// Lit `zones.json` (obligatoire) et `acts/*.json` (un acte illisible est ignore : les autres restent utilisables).
    pub fn load(dir: &Path) -> Result<GameData, DataError> {
        let mut zones = read_json::<ZonesFile>(&dir.join("zones.json"))?.zones;
        for z in &mut zones {
            z.id = z.id.to_lowercase();
        }
        zones.sort_by_key(|z| z.order);
        let index = zones.iter().enumerate().map(|(i, z)| (z.id.clone(), i)).collect();
        let mut content = HashMap::new();
        if let Ok(entries) = std::fs::read_dir(dir.join("acts")) {
            let mut files: Vec<_> = entries.flatten().map(|e| e.path()).filter(|p| p.extension().is_some_and(|x| x == "json")).collect();
            files.sort();
            for f in files {
                if let Ok(act) = read_json::<ActFile>(&f) {
                    content.extend(act.zones.into_iter().map(|(k, v)| (k.to_lowercase(), v)));
                }
            }
        }
        Ok(GameData { zones, index, content })
    }

    pub fn zone(&self, id: &str) -> Option<&Zone> {
        self.index.get(&id.to_lowercase()).map(|i| &self.zones[*i])
    }

    pub fn content(&self, id: &str) -> Option<&ZoneContent> {
        self.content.get(&id.to_lowercase())
    }

    /// Les zones de la campagne jusqu'a `id` inclus, villes exclues. Vide si la zone est inconnue.
    /// Identifiant de la toute premiere zone du jeu.
    pub fn first_zone_id(&self) -> Option<&str> {
        self.zones.first().map(|z| z.id.as_str())
    }

    /// Toutes les recompenses permanentes de la campagne, dans l'ordre : (cle, astuce).
    pub fn perm_tips(&self) -> Vec<(String, &Tip)> {
        let zones = self.zones.iter().filter_map(|z| Some((z, self.content.get(&z.id)?)));
        zones.flat_map(|(z, c)| c.tips.iter().enumerate().filter(|(_, t)| t.kind == TipKind::Perm).map(move |(i, t)| (format!("{}:{i}", z.id), t))).collect()
    }

    pub fn zones_before(&self, id: &str) -> Vec<&Zone> {
        match self.index.get(&id.to_lowercase()) {
            Some(i) => self.zones[..=*i].iter().filter(|z| !z.town).collect(),
            None => Vec::new(),
        }
    }
}

pub fn load_build(path: &Path) -> Result<Build, DataError> {
    let mut build: Build = read_json(path)?;
    build.steps.sort_by_key(|s| s.level);
    Ok(build)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn sample(dir: &std::path::Path) {
        fs::create_dir_all(dir.join("acts")).unwrap();
        fs::write(
            dir.join("zones.json"),
            r#"{"zones":[
              {"id":"g1_1","act":1,"order":1,"town":false,"level":1,"names":{"us":"The Riverbank"}},
              {"id":"g1_town","act":1,"order":2,"town":true,"names":{"us":"Clearfell Encampment"}},
              {"id":"g1_2","act":1,"order":3,"town":false,"level":2,"names":{"us":"Clearfell","fr":"La Clairière"}},
              {"id":"g1_3","act":1,"order":4,"town":false,"level":3,"names":{"us":"Mud Burrow"}},
              {"id":"g1_4","act":1,"order":5,"town":false,"level":4,"names":{"us":"Grelwood"}}]}"#,
        )
        .unwrap();
        fs::write(
            dir.join("acts/act1.json"),
            r#"{"act":1,"zones":{"g1_4":{
              "tips":[{"kind":"perm","text":{"us":"Lone altar"},"reward":{"us":"+1 passive"},"detail":{"us":"West"},"unverified":true}],
              "chapter":{"title":{"us":"T"},"short":{"us":"S"},"long":{"us":"L"}}}}}"#,
        )
        .unwrap();
    }

    #[test]
    fn loads_zones_and_finds_by_lowercase_id() {
        let d = tempfile::tempdir().unwrap();
        sample(d.path());
        let data = GameData::load(d.path()).unwrap();
        let z = data.zone("g1_2").unwrap();
        assert_eq!((z.level, z.act, z.town), (Some(2), 1, false));
        assert_eq!(z.names.get("fr").map(String::as_str), Some("La Clairière"));
        assert!(data.zone("G1_2").is_some(), "la recherche ignore la casse");
        assert_eq!(data.zone("g1_town").unwrap().level, None);
    }

    #[test]
    fn zones_before_excludes_towns_and_keeps_order() {
        let d = tempfile::tempdir().unwrap();
        sample(d.path());
        let data = GameData::load(d.path()).unwrap();
        let ids: Vec<&str> = data.zones_before("g1_4").iter().map(|z| z.id.as_str()).collect();
        assert_eq!(ids, ["g1_1", "g1_2", "g1_3", "g1_4"]);
        assert!(data.zones_before("zz9").is_empty());
    }

    #[test]
    fn content_carries_tips_and_chapter() {
        let d = tempfile::tempdir().unwrap();
        sample(d.path());
        let data = GameData::load(d.path()).unwrap();
        let c = data.content("g1_4").unwrap();
        assert_eq!(c.tips.len(), 1);
        assert_eq!(c.tips[0].kind, TipKind::Perm);
        assert_eq!(c.chapter.as_ref().unwrap().short["us"], "S");
    }

    #[test]
    fn unknown_zone_is_none() {
        let d = tempfile::tempdir().unwrap();
        sample(d.path());
        let data = GameData::load(d.path()).unwrap();
        assert!(data.zone("zz9").is_none());
        assert!(data.content("zz9").is_none());
        assert!(data.content("g1_2").is_none(), "zone connue sans contenu");
    }

    #[test]
    fn broken_json_is_an_error_not_a_panic() {
        let d = tempfile::tempdir().unwrap();
        sample(d.path());
        fs::write(d.path().join("zones.json"), "{ pas du json").unwrap();
        assert!(GameData::load(d.path()).is_err());
        let empty = tempfile::tempdir().unwrap();
        assert!(GameData::load(empty.path()).is_err(), "zones.json absent");
    }

    #[test]
    fn a_broken_act_file_does_not_hide_the_zones() {
        let d = tempfile::tempdir().unwrap();
        sample(d.path());
        fs::write(d.path().join("acts/act2.json"), "casse").unwrap();
        let data = GameData::load(d.path()).unwrap();
        assert!(data.zone("g1_2").is_some());
        assert!(data.content("g1_4").is_some());
    }

    #[test]
    fn build_loads_and_sorts_steps() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("b.json");
        fs::write(&p, r#"{"name":"B","source":"main","steps":[{"level":6,"skill":{"us":"b"},"detail":{}},{"level":4,"skill":{"us":"a"},"detail":{}}]}"#).unwrap();
        let b = load_build(&p).unwrap();
        assert_eq!(b.steps.iter().map(|s| s.level).collect::<Vec<_>>(), [4, 6]);
        assert!(load_build(&d.path().join("absent.json")).is_err());
    }

    #[test]
    fn shipped_data_loads() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../data");
        let data = GameData::load(&dir).unwrap();
        assert_eq!(data.zone("g1_2").unwrap().level, Some(2));
        assert_eq!(data.zone("g1_3").unwrap().level, Some(3));
        assert_eq!(data.zone("g1_4").unwrap().level, Some(4));
        assert!(load_build(&dir.join("builds/monk-provisoire.json")).is_ok());
    }

    /// Les quatre actes livres : chaque fichier se lit, chaque zone existe dans le bon acte,
    /// chaque recit a un titre, une phrase et un texte en francais et en anglais, et aucun identifiant n'est en double.
    #[test]
    fn shipped_acts_1_to_4_have_chapters_in_both_voices_and_no_duplicate_id() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../data");
        let data = GameData::load(&dir).unwrap();
        let mut seen = std::collections::HashSet::new();
        // Nombre de zones avec recit par acte (les Portes d'Halani portent le meme recit sous deux identifiants).
        for (act, expected) in [(1u32, 15usize), (2, 17), (3, 17), (4, 17)] {
            let path = dir.join(format!("acts/act{act}.json"));
            let raw = fs::read_to_string(&path).unwrap();
            let file: ActFile = read_json(&path).unwrap_or_else(|e| panic!("acte {act} : {e}"));
            let mut chapters = 0;
            for (id, content) in &file.zones {
                assert_eq!(raw.matches(&format!("\"{id}\":")).count(), 1, "{id} en double dans l'acte {act}");
                assert!(seen.insert(id.to_lowercase()), "{id} present dans deux actes");
                let zone = data.zone(id).unwrap_or_else(|| panic!("{id} absent de zones.json"));
                assert_eq!(zone.act, act, "{id}");
                assert!(!zone.town, "{id} : pas de recit en ville");
                assert!(zone.names.get("fr").is_some_and(|n| !n.trim().is_empty()), "{id} : nom francais manquant");
                let Some(ch) = &content.chapter else { continue };
                chapters += 1;
                for (what, text) in [("titre", &ch.title), ("phrase", &ch.short), ("texte", &ch.long)] {
                    for lang in ["fr", "us"] {
                        assert!(text.get(lang).is_some_and(|t| !t.trim().is_empty()), "{id} : {what} manquant ({lang})");
                    }
                }
                for lang in ["fr", "us"] {
                    assert!(ch.short[lang].split_whitespace().filter(|w| w.chars().any(char::is_alphanumeric)).count() <= 15, "{id} : phrase courte trop longue ({lang})");
                }
                assert_eq!(data.content(id).and_then(|c| c.chapter.as_ref()), Some(ch), "{id} : recit charge");
            }
            assert_eq!(chapters, expected, "acte {act}");
        }
    }

    /// L'ordre de `zones.json` est celui du recit : la carriere de Mawdun avant les Portes, les Portes avant le Passage.
    #[test]
    fn shipped_zones_follow_the_story_order() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../data");
        let data = GameData::load(&dir).unwrap();
        let order = |id: &str| data.zone(id).unwrap().order;
        for pair in [["g2_1", "g2_10_1"], ["g2_10_2", "g2_3a"], ["g2_3a", "g2_2"], ["g2_2", "g2_3"], ["g3_1", "g3_3"], ["g3_6_2", "g3_2_2"], ["g4_7", "g4_13"], ["g4_13", "g4_8b"], ["g4_11_2", "g5_1"]] {
            assert!(order(pair[0]) < order(pair[1]), "{pair:?}");
        }
    }
}

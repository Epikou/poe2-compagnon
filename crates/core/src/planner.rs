// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Le fichier `*.build` du planificateur de build du jeu (format officiel, « Version 1, experimental »).
//! Le jeu surligne lui-meme dans son arbre les points prevus : l'appli ne fait plus que lui donner le build.

use crate::data::Build;
use serde_json::{json, Value};

/// Le contenu du fichier pour ce build, ou `None` s'il n'a aucun point connu du jeu.
pub fn planner_file(build: &Build) -> Option<Value> {
    // Dans l'ordre ou les prendre ; le numero s'affiche au survol dans l'arbre du jeu.
    let passives: Vec<Value> = build
        .passives
        .iter()
        .chain(&build.ascendancy)
        .filter(|p| !p.id.is_empty())
        .enumerate()
        .map(|(i, p)| json!({ "id": p.id, "additional_text": format!("Compagnon : {}", i + 1) }))
        .collect();
    if passives.is_empty() {
        return None;
    }
    // « [Deadeye] [CoW League] DJZark » : l'ascendance (ou la classe), la ligue et de qui est le build.
    let short = build.name.rsplit(" · ").next().unwrap_or(&build.name);
    let mut name = format!("[{short}]");
    if !build.league.is_empty() {
        name.push_str(&format!(" [{} League]", league_initials(&build.league)));
    }
    if !build.author.is_empty() {
        name.push_str(&format!(" {}", build.author));
    }
    let author = if build.author.is_empty() { "Compagnon POE2".to_string() } else { build.author.clone() };
    let mut out = json!({ "name": name, "author": author, "passives": passives });
    if !build.author.is_empty() {
        let mut lines = Vec::new();
        if !build.league.is_empty() {
            lines.push(format!("{} League", build.league));
        }
        lines.push(build.author.clone());
        lines.push(if build.level > 0 { format!("Level {} {}", build.level, build.name) } else { build.name.clone() });
        out["description"] = json!(lines.join("\n"));
    }
    if !build.url.is_empty() {
        out["link"] = json!(build.url);
    }
    if let Some(a) = ascendancy_name(build) {
        out["ascendancy"] = json!(a);
    }
    Some(out)
}

/// Les initiales d'une ligue : « Conquerors of Wraeclast » donne « CoW » (les petits mots restent en minuscule).
pub fn league_initials(league: &str) -> String {
    league.split_whitespace().filter_map(|w| w.chars().next()).collect()
}

/// L'ascendance au format du jeu (« Ranger1 »), lue sur le nom interne d'un de ses points (« AscendancyRanger1Small3 »).
pub fn ascendancy_name(build: &Build) -> Option<String> {
    let rest = build.ascendancy.iter().find_map(|p| p.id.strip_prefix("Ascendancy"))?;
    let letters = rest.find(|c: char| !c.is_ascii_alphabetic())?;
    let digits = rest[letters..].find(|c: char| !c.is_ascii_digit()).map_or(rest.len(), |d| letters + d);
    (letters > 0 && digits > letters).then(|| rest[..digits].to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::passives::PassivePoint;

    fn point(id: &str) -> PassivePoint {
        PassivePoint { id: id.into(), name: "x".into(), ..Default::default() }
    }

    fn build() -> Build {
        Build {
            name: "Ranger Deadeye".into(),
            passives: vec![point("projectiles15"), point(""), point("dexterity12")],
            ascendancy: vec![point("AscendancyRanger1Small3"), point("AscendancyRanger1Notable1")],
            url: "https://poe.ninja/poe2/builds/x".into(),
            ..Default::default()
        }
    }

    #[test]
    fn the_game_gets_every_known_point_in_order_and_the_page_of_the_build() {
        let f = planner_file(&build()).expect("un fichier");
        assert_eq!(f["name"], "[Ranger Deadeye]");
        assert_eq!(f["link"], "https://poe.ninja/poe2/builds/x");
        assert_eq!(f["ascendancy"], "Ranger1");
        let ids: Vec<&str> = f["passives"].as_array().unwrap().iter().map(|p| p["id"].as_str().unwrap()).collect();
        assert_eq!(ids, ["projectiles15", "dexterity12", "AscendancyRanger1Small3", "AscendancyRanger1Notable1"]);
        assert_eq!(f["passives"][1]["additional_text"], "Compagnon : 2");
    }

    #[test]
    fn a_poe_ninja_character_is_named_after_its_player_with_league_and_level() {
        let b = Build { name: "Ranger · Deadeye".into(), author: "DJZark".into(), league: "Conquerors of Wraeclast".into(), level: 99, ..build() };
        let f = planner_file(&b).unwrap();
        assert_eq!(f["name"], "[Deadeye] [CoW League] DJZark");
        assert_eq!(league_initials("Rise of the Abyssal"), "RotA");
        assert_eq!(league_initials("Standard"), "S");
        assert_eq!(f["author"], "DJZark");
        assert_eq!(f["description"], "Conquerors of Wraeclast League\nDJZark\nLevel 99 Ranger · Deadeye");
        // Un code de build seul : ni joueur, ni ligue, ni niveau.
        let f = planner_file(&Build { name: "Monk".into(), ..build() }).unwrap();
        assert_eq!((f["name"].as_str(), f["author"].as_str(), f.get("description")), (Some("[Monk]"), Some("Compagnon POE2"), None));
    }

    #[test]
    fn a_build_without_game_names_gives_no_file() {
        let old = Build { passives: vec![point(""), point("")], ..build() };
        let old = Build { ascendancy: vec![], ..old };
        assert!(planner_file(&old).is_none());
        assert_eq!(ascendancy_name(&Build::default()), None);
        assert_eq!(ascendancy_name(&Build { ascendancy: vec![point("AscendancyWarrior2Small1__")], ..Default::default() }).as_deref(), Some("Warrior2"));
    }

    #[test]
    fn no_link_no_link_field() {
        let f = planner_file(&Build { url: String::new(), ..build() }).unwrap();
        assert!(f.get("link").is_none());
    }
}

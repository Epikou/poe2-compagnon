// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Import d'un build colle par l'utilisateur : un code « Path of Building » (texte compresse).
//! Rien n'est telecharge ici : l'application va chercher le code d'un lien poe.ninja (voir `poe_ninja`), les autres liens sont refuses.

use crate::data::{Build, BuildStep, L10n, SkillGroup};
use crate::passives::Tree;
use base64::engine::{general_purpose::GeneralPurpose, DecodePaddingMode, GeneralPurposeConfig};
use base64::{alphabet, Engine};
use serde::Deserialize;
use std::collections::{BTreeMap, HashMap};
use std::io::Read;

/// Taille maximale du texte colle et du contenu decompresse.
const MAX_INPUT: usize = 400_000;
const MAX_XML: u64 = 8_000_000;
/// Niveau du personnage a partir duquel une gemme de niveau donne est utilisable (indice = niveau de gemme).
/// Valeurs approchees, a confirmer en jeu.
const CHAR_LEVELS: [u32; 21] = [1, 1, 3, 6, 10, 14, 18, 22, 26, 31, 36, 41, 46, 52, 58, 64, 66, 72, 78, 84, 90];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ImportError {
    /// Un lien a ete colle : le compagnon ne telecharge rien.
    Link,
    /// Ce n'est pas un code de build lisible.
    Unreadable,
    /// Code lisible, mais aucune competence connue dedans.
    Empty,
}

impl ImportError {
    /// Code court transmis a l'interface.
    pub fn code(self) -> &'static str {
        match self {
            ImportError::Link => "link",
            ImportError::Unreadable => "unreadable",
            ImportError::Empty => "empty",
        }
    }
}

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Gem {
    gem_level: u32,
    #[serde(default)]
    spirit: bool,
}

/// Niveau de gemme de chaque competence, par nom anglais en minuscules.
#[derive(Debug, Clone, Default, Deserialize)]
pub struct GemTable {
    gems: HashMap<String, Gem>,
}

impl GemTable {
    pub fn from_json(text: &str) -> Result<GemTable, String> {
        serde_json::from_str(text.trim_start_matches('\u{feff}')).map_err(|e| e.to_string())
    }

    pub fn load(path: &std::path::Path) -> GemTable {
        std::fs::read_to_string(path).ok().and_then(|t| GemTable::from_json(&t).ok()).unwrap_or_default()
    }
}

pub fn char_level(gem_level: u32) -> u32 {
    CHAR_LEVELS[(gem_level as usize).min(CHAR_LEVELS.len() - 1)]
}

fn decode(text: &str) -> Option<String> {
    let compact: String = text.chars().filter(|c| !c.is_whitespace()).map(|c| match c {
        '-' => '+',
        '_' => '/',
        c => c,
    }).collect();
    let engine = GeneralPurpose::new(&alphabet::STANDARD, GeneralPurposeConfig::new().with_decode_padding_mode(DecodePaddingMode::Indifferent));
    let bytes = engine.decode(compact.as_bytes()).ok()?;
    let mut xml = Vec::new();
    flate2::read::ZlibDecoder::new(&bytes[..]).take(MAX_XML + 1).read_to_end(&mut xml).ok()?;
    if xml.len() as u64 > MAX_XML {
        return None;
    }
    let xml = String::from_utf8_lossy(&xml).into_owned();
    xml.contains("<PathOfBuilding").then_some(xml)
}

/// Valeur de l'attribut `name` dans le texte d'une balise.
fn attr<'a>(tag: &'a str, name: &str) -> Option<&'a str> {
    let mut rest = tag;
    while let Some(i) = rest.find(name) {
        let after = &rest[i + name.len()..];
        let boundary = i == 0 || rest[..i].ends_with(|c: char| c.is_whitespace());
        if let (true, Some(value)) = (boundary, after.strip_prefix('=')) {
            let quote = value.chars().next().filter(|c| *c == '"' || *c == '\'')?;
            let value = &value[1..];
            return value.find(quote).map(|end| &value[..end]);
        }
        rest = after;
    }
    None
}

/// Le texte de chaque balise ouvrante `<name ...>`.
fn tags<'a>(xml: &'a str, name: &'a str) -> impl Iterator<Item = &'a str> + 'a {
    let open = format!("<{name}");
    let len = open.len();
    let starts: Vec<usize> = xml.match_indices(open.as_str()).map(|(i, _)| i).collect();
    starts.into_iter().filter_map(move |i| {
        let rest = &xml[i + len..];
        rest.starts_with(|c: char| c.is_whitespace() || c == '/' || c == '>').then(|| &rest[..rest.find('>').unwrap_or(rest.len())])
    })
}

fn detail(gem: Gem) -> L10n {
    let n = gem.gem_level;
    let texts = if gem.spirit {
        [("us", format!("spirit gem · needs a level {n} uncut spirit gem")), ("es", format!("gema de espíritu · requiere una gema de espíritu sin tallar de nivel {n}")), ("fr", format!("gemme d'esprit · demande une gemme d'esprit brute de niveau {n}"))]
    } else {
        [("us", format!("needs a level {n} uncut skill gem")), ("es", format!("requiere una gema de habilidad sin tallar de nivel {n}")), ("fr", format!("demande une gemme de compétence brute de niveau {n}"))]
    };
    texts.into_iter().map(|(k, v)| (k.to_string(), v)).collect()
}

/// Transforme un code colle en plan : les competences du build, dans l'ordre ou elles deviennent accessibles.
/// Les arbres passifs du code, du premier a prendre au dernier : l'arbre actif, precede des arbres plus petits
/// qu'il contient (les etapes d'un guide de progression). Les autres arbres sont des variantes : ignores.
fn tree_stages(xml: &str) -> Vec<Vec<u32>> {
    let specs: Vec<Vec<u32>> = tags(xml, "Spec").map(|tag| attr(tag, "nodes").unwrap_or("").split(',').filter_map(|n| n.trim().parse().ok()).collect()).collect();
    let active = tags(xml, "Tree").next().and_then(|t| attr(t, "activeSpec")).and_then(|n| n.parse::<usize>().ok()).unwrap_or(specs.len());
    let Some(target) = specs.get(active.saturating_sub(1)).or(specs.last()).cloned() else { return Vec::new() };
    let inside: std::collections::HashSet<u32> = target.iter().copied().collect();
    let mut stages: Vec<Vec<u32>> = specs.into_iter().filter(|s| !s.is_empty() && s.len() < target.len() && s.iter().filter(|n| inside.contains(n)).count() * 10 >= s.len() * 9).collect();
    stages.sort_by_key(|s| s.len());
    stages.push(target);
    stages
}

/// Pour chaque point « +5 a un attribut au choix », l'attribut que le build a retenu.
fn attr_choices(xml: &str) -> std::collections::HashMap<u32, &'static str> {
    let mut out = std::collections::HashMap::new();
    for tag in tags(xml, "AttributeOverride") {
        for (key, name) in [("strNodes", "Strength"), ("dexNodes", "Dexterity"), ("intNodes", "Intelligence")] {
            for id in attr(tag, key).unwrap_or("").split(',').filter_map(|n| n.trim().parse().ok()) {
                out.insert(id, name);
            }
        }
    }
    out
}

/// Un lien de personnage poe.ninja : sa page, propre, et de quoi demander son code.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NinjaLink {
    pub page: String,
    /// Nom court de la ligue dans l'adresse (`conquerorsofwraeclast`) ; vide si elle n'est pas necessaire.
    pub league: String,
    account: String,
    name: String,
    id: String,
}

impl NinjaLink {
    /// Le nom du personnage, en clair : il dit de qui est le build.
    pub fn player(&self) -> String {
        let bytes = self.name.as_bytes();
        let mut out = Vec::with_capacity(bytes.len());
        let mut i = 0;
        while i < bytes.len() {
            let hex = (bytes[i] == b'%').then(|| self.name.get(i + 1..i + 3)).flatten().and_then(|h| u8::from_str_radix(h, 16).ok());
            match hex {
                Some(b) => { out.push(b); i += 3; }
                None => { out.push(bytes[i]); i += 1; }
            }
        }
        String::from_utf8_lossy(&out).into_owned()
    }

    /// Adresse du code du build. `league` : nom complet de la ligue (inutile pour un lien `/pob/`).
    pub fn code_url(&self, league: &str) -> String {
        if !self.id.is_empty() {
            return format!("https://poe.ninja/poe2/pob/raw/{}", self.id);
        }
        let slug: Vec<String> = league.to_lowercase().split(|c: char| !c.is_ascii_alphanumeric()).filter(|w| !w.is_empty()).map(str::to_string).collect();
        format!("https://poe.ninja/poe2/pob/raw/overview/code?account={}&name={}&overview={}", self.account, self.name, slug.join("-"))
    }
}

/// Reconnait l'adresse d'un personnage (ou d'un build partage) sur poe.ninja. Tout autre lien : `None`.
pub fn poe_ninja(text: &str) -> Option<NinjaLink> {
    let text = text.trim();
    let rest = text.strip_prefix("https://").or_else(|| text.strip_prefix("http://")).unwrap_or(text);
    let rest = rest.strip_prefix("www.").unwrap_or(rest).strip_prefix("poe.ninja/")?;
    let path = rest.split(['?', '#']).next()?;
    // Une adresse ne contient que des caracteres d'adresse : rien d'autre ne sera jamais demande ni ouvert.
    let safe = |s: &str| !s.is_empty() && s.len() < 120 && !s.contains("..") && s.bytes().all(|b| b.is_ascii_alphanumeric() || b"-_.~%".contains(&b) || b >= 0x80);
    let mut parts: Vec<&str> = path.split('/').filter(|p| !p.is_empty()).collect();
    if parts.first().is_some_and(|p| *p != "poe2") {
        parts.remove(0); // langue du site
    }
    let encode = |s: &str| s.bytes().map(|b| if b < 0x80 { (b as char).to_string() } else { format!("%{b:02X}") }).collect::<String>();
    match parts[..] {
        ["poe2", "builds", league, "character", account, name] if [league, account, name].into_iter().all(safe) => {
            let (league, account, name) = (encode(league), encode(account), encode(name));
            Some(NinjaLink { page: format!("https://poe.ninja/poe2/builds/{league}/character/{account}/{name}"), league, account, name, id: String::new() })
        }
        ["poe2", "pob", id] if safe(id) => Some(NinjaLink { page: format!("https://poe.ninja/poe2/pob/{}", encode(id)), league: String::new(), account: String::new(), name: String::new(), id: encode(id) }),
        _ => None,
    }
}

/// Texte d'un attribut : les entites du format sont remises en clair.
fn plain(s: &str) -> String {
    s.replace("&#10;", "\n").replace("&#9;", " ").replace("&quot;", "\"").replace("&apos;", "'").replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&")
}

/// Recompenses de quete a choix : le lieu tel que Path of Building le nomme, et la zone ou le compagnon l'annonce.
const QUESTS: [(&str, &str); 8] = [
    ("Valley of the Titans", "g2_6"), ("Venom Crypts", "g3_4"), ("Tribal Medicine", "g4_3_1"), ("Whakapanu", "g4_3_1"),
    ("Tawhoa", "g4_4_2"), ("Tasalio", "g4_4_2"), ("Ngamahu", "g4_4_2"), ("Abandoned Prison", "g4_5_1"),
];

/// Recompenses connues : debut du texte anglais, espagnol, francais.
const REWARDS: [(&str, &str, &str); 15] = [
    ("30% increased Charm Charges", "+30 % de cargas de amuleto", "+30 % de charges de charme"),
    ("30% increased Charm Effect", "+30 % de duración de amuletos", "+30 % de durée des charmes"),
    ("25% increased Stun", "+25 % de umbral de aturdimiento", "+25 % de seuil d'étourdissement"),
    ("30% increased Elemental Ailment", "+30 % de umbral de dolencias elementales", "+30 % de seuil d'altération élémentaire"),
    ("25% increased Mana Reg", "+25 % de regeneración de maná", "+25 % de régénération de mana"),
    ("30% increased Global Armour", "+30 % de armadura, evasión y escudo de energía", "+30 % d'armure, d'évasion et de bouclier d'énergie"),
    ("+15% of Armour", "+15 % de la armadura contra daño elemental", "+15 % de l'armure contre les dégâts élémentaires"),
    ("+5 to Dexterity", "+5 de destreza", "+5 en dextérité"),
    ("+5 to Intelligence", "+5 de inteligencia", "+5 en intelligence"),
    ("+5 to Strength", "+5 de fuerza", "+5 en force"),
    ("+5% to Lightning", "+5 % de resistencia al rayo", "+5 % de résistance à la foudre"),
    ("+5% to Cold", "+5 % de resistencia al frío", "+5 % de résistance au froid"),
    ("+5% to Fire", "+5 % de resistencia al fuego", "+5 % de résistance au feu"),
    ("30% increased Life Rec", "+30 % de recuperación de vida de los frascos", "+30 % de récupération de vie des flacons"),
    ("30% increased Mana Rec", "+30 % de recuperación de maná de los frascos", "+30 % de récupération de mana des flacons"),
];

/// Les choix de recompenses inscrits dans le code. Un choix absent reste inconnu : rien n'est invente.
fn quest_picks(xml: &str) -> BTreeMap<String, Vec<L10n>> {
    let mut out: BTreeMap<String, Vec<L10n>> = BTreeMap::new();
    for tag in tags(xml, "Input") {
        let (Some(name), Some(value)) = (attr(tag, "name"), attr(tag, "string")) else { continue };
        let (name, value) = (plain(name), plain(value));
        let Some((_, zone)) = QUESTS.iter().find(|(place, _)| name.starts_with("quest") && name.contains(place)) else { continue };
        let first = value.lines().next().unwrap_or("").trim();
        if first.is_empty() || first == "None" || first == "Nothing" {
            continue;
        }
        let mut text: L10n = [("us".to_string(), first.to_string())].into_iter().collect();
        if let Some((_, es, fr)) = REWARDS.iter().find(|(us, ..)| first.starts_with(us)) {
            text.insert("es".into(), (*es).into());
            text.insert("fr".into(), (*fr).into());
        }
        out.entry((*zone).to_string()).or_default().push(text);
    }
    out
}

/// Les competences du build et leurs soutiens, dans l'ordre ou elles deviennent accessibles.
fn skill_groups(xml: &str, gems: &GemTable) -> Vec<SkillGroup> {
    let mut out: Vec<SkillGroup> = Vec::new();
    // Chaque groupe va d'une balise <Skill ...> a la suivante.
    let starts: Vec<usize> = xml.match_indices("<Skill ").map(|(i, _)| i).collect();
    for (n, &at) in starts.iter().enumerate() {
        let block = &xml[at..starts.get(n + 1).copied().unwrap_or(xml.len())];
        let block = &block[..block.find("</Skill>").unwrap_or(block.len())];
        let head = &block[..block.find('>').unwrap_or(block.len())];
        if attr(head, "enabled") == Some("false") {
            continue;
        }
        let granted = attr(head, "source").is_some_and(|s| s.starts_with("Tree"));
        let (mut mains, mut supports): (Vec<SkillGroup>, Vec<String>) = (Vec::new(), Vec::new());
        for tag in tags(block, "Gem") {
            let Some(name) = attr(tag, "nameSpec").map(|s| plain(s.trim())).filter(|s| !s.is_empty()) else { continue };
            let known = gems.gems.get(&name.to_lowercase());
            let support = attr(tag, "gemId").map_or(known.is_none(), |id| id.contains("Support"));
            if support {
                if !supports.contains(&name) {
                    supports.push(name);
                }
            } else if let Some(gem) = known {
                mains.push(SkillGroup { level: char_level(gem.gem_level).max(1), name, supports: Vec::new() });
            } else if granted {
                mains.push(SkillGroup { level: 0, name, supports: Vec::new() });
            }
        }
        for mut g in mains {
            if !out.iter().any(|x| x.name == g.name) {
                g.supports = supports.clone();
                out.push(g);
            }
        }
    }
    out.sort_by_key(|g| if g.level == 0 { u32::MAX } else { g.level });
    out
}

pub fn import(text: &str, gems: &GemTable, tree: &Tree) -> Result<Build, ImportError> {
    let text = text.trim();
    let lower = text.get(..8).unwrap_or(text).to_ascii_lowercase();
    if lower.starts_with("http://") || lower.starts_with("https:/") || lower.starts_with("www.") {
        return Err(ImportError::Link);
    }
    if text.is_empty() || text.len() > MAX_INPUT {
        return Err(ImportError::Unreadable);
    }
    let xml = decode(text).ok_or(ImportError::Unreadable)?;

    let build_tag = tags(&xml, "Build").next().unwrap_or("");
    let class = attr(build_tag, "className").filter(|s| !s.is_empty()).unwrap_or("Build");
    let name = match attr(build_tag, "ascendClassName").filter(|s| !s.is_empty() && *s != "None") {
        Some(asc) => format!("{class} · {asc}"),
        None => class.to_string(),
    };

    let mut steps: Vec<BuildStep> = Vec::new();
    for tag in tags(&xml, "Gem") {
        let Some(spec) = attr(tag, "nameSpec") else { continue };
        let Some(gem) = gems.gems.get(&spec.trim().to_lowercase()).copied() else { continue };
        let level = char_level(gem.gem_level);
        // Les competences de depart forment le palier du niveau 1.
        let level = level.max(1);
        if steps.iter().any(|s| s.skill.get("us").is_some_and(|n| n.eq_ignore_ascii_case(spec.trim()))) {
            continue;
        }
        steps.push(BuildStep { level, skill: [("us".to_string(), spec.trim().to_string())].into_iter().collect(), detail: detail(gem) });
    }
    let stages = tree_stages(&xml);
    let passives = tree.order_with(class, &stages, &attr_choices(&xml));
    let ascendancy = match (attr(build_tag, "ascendClassName"), stages.last()) {
        (Some(asc), Some(nodes)) => tree.order_ascendancy(&plain(asc), nodes),
        _ => Vec::new(),
    };
    if steps.is_empty() && passives.is_empty() {
        return Err(ImportError::Empty);
    }
    steps.sort_by_key(|s| s.level);
    // Plusieurs competences accessibles au meme niveau : un seul palier qui les nomme toutes.
    let mut merged: Vec<BuildStep> = Vec::new();
    for step in steps {
        match merged.last_mut() {
            Some(last) if last.level == step.level => {
                if let (Some(names), Some(name)) = (last.skill.get_mut("us"), step.skill.get("us")) {
                    names.push_str(" + ");
                    names.push_str(name);
                }
            }
            _ => merged.push(step),
        }
    }
    let steps = merged;
    Ok(Build { name: name.chars().take(60).collect(), source: "Path of Building".to_string(), steps, passives, ascendancy, skills: skill_groups(&xml, gems), quests: quest_picks(&xml), level: attr(build_tag, "level").and_then(|l| l.trim().parse().ok()).unwrap_or(0), ..Build::default() })
}

#[cfg(test)]
mod tests {
    use super::*;
    use base64::Engine;
    use std::io::Write;

    fn encode(xml: &str) -> String {
        let mut z = flate2::write::ZlibEncoder::new(Vec::new(), flate2::Compression::default());
        z.write_all(xml.as_bytes()).unwrap();
        base64::engine::general_purpose::URL_SAFE.encode(z.finish().unwrap())
    }

    fn gems() -> GemTable {
        GemTable::from_json(r#"{"gems":{"ice strike":{"gemLevel":5,"spirit":false},"tempest bell":{"gemLevel":3,"spirit":false},"glacial cascade":{"gemLevel":1,"spirit":false},"herald of ice":{"gemLevel":4,"spirit":true}}}"#).unwrap()
    }

    const XML: &str = r#"<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
 <Build level="90" className="Monk" ascendClassName="Invoker" mainSocketGroup="1"/>
 <Skills><SkillSet id="1">
  <Skill enabled="true"><Gem nameSpec="Ice Strike" level="20"/><Gem nameSpec="Some Support" level="1"/></Skill>
  <Skill enabled="true"><Gem nameSpec="Tempest Bell" level="20"/></Skill>
  <Skill enabled="true"><Gem nameSpec="Herald of Ice" level="20"/></Skill>
  <Skill enabled="true"><Gem nameSpec="Glacial Cascade" level="20"/><Gem nameSpec="Ice Strike" level="20"/></Skill>
 </SkillSet></Skills>
</PathOfBuilding2>"#;

    #[test]
    fn imports_a_code_into_ordered_steps() {
        let b = import(&encode(XML), &gems(), &tree()).unwrap();
        assert_eq!(b.name, "Monk · Invoker");
        assert_eq!(b.source, "Path of Building");
        assert_eq!(b.level, 90, "le niveau du personnage, pour le planificateur du jeu");
        let got: Vec<(u32, &str)> = b.steps.iter().map(|s| (s.level, s.skill["us"].as_str())).collect();
        // Niveau 1 : palier de depart ; inconnus ignores, doublons retires, tri par niveau.
        assert_eq!(got, [(1, "Glacial Cascade"), (6, "Tempest Bell"), (10, "Herald of Ice"), (14, "Ice Strike")]);
        assert!(b.steps[1].detail["fr"].contains('3'));
    }

    #[test]
    fn a_poe_ninja_character_link_is_recognised_and_nothing_else() {
        let l = poe_ninja(" https://poe.ninja/fr/poe2/builds/conquerorsofwraeclast/character/Testeur-0000/Alpha_Beta?x=1#i=0 ").unwrap();
        assert_eq!(l.player(), "Alpha_Beta", "le nom du personnage, pour dire de qui est le build");
        assert_eq!(poe_ninja("poe.ninja/poe2/builds/l/character/a/Caf%C3%A9").unwrap().player(), "Café");
        assert_eq!(poe_ninja("poe.ninja/poe2/builds/l/character/a/Café").unwrap().player(), "Café");
        assert_eq!((l.page.as_str(), l.league.as_str()), ("https://poe.ninja/poe2/builds/conquerorsofwraeclast/character/Testeur-0000/Alpha_Beta", "conquerorsofwraeclast"));
        assert_eq!(l.code_url("Conquerors of Wraeclast"), "https://poe.ninja/poe2/pob/raw/overview/code?account=Testeur-0000&name=Alpha_Beta&overview=conquerors-of-wraeclast");
        assert_eq!(poe_ninja("poe.ninja/poe2/pob/1a2b").unwrap().code_url(""), "https://poe.ninja/poe2/pob/raw/1a2b");
        for bad in ["https://poe.ninja/poe2/builds", "https://exemple.test/poe.ninja/poe2/pob/1", "https://poe.ninja.exemple.test/poe2/pob/1", "https://poe.ninja/poe2/builds/a/character/b&x/c", "eJwrSS0uAQ"] {
            assert_eq!(poe_ninja(bad), None, "{bad}");
        }
    }

    #[test]
    fn skills_come_with_their_supports_and_quests_with_their_choice() {
        let xml = r#"<PathOfBuilding2><Build className="Monk"/><Skills><SkillSet id="1">
          <Skill enabled="true"><Gem gemId="SkillGemIceStrike" nameSpec="Ice Strike"/><Gem gemId="SupportGemA" nameSpec="Meat Shield II"/><Gem gemId="SupportGemB" nameSpec="Loyalty"/></Skill>
          <Skill enabled="true" source="Tree:5"><Gem gemId="SkillGemAscendancyX" nameSpec="Into the Breach"/></Skill>
          <Skill enabled="false"><Gem gemId="SkillGemBell" nameSpec="Tempest Bell"/></Skill></SkillSet></Skills>
          <Config><Input name="questAct 2Valley of the TitansMedallion" string="30% increased Charm Charges Gained&#10;&#9;+1 Charm Slot"/><Input name="questAct 3Venom CryptsVenom Draught" string="None"/></Config></PathOfBuilding2>"#;
        let b = import(&encode(xml), &gems(), &tree()).unwrap();
        assert_eq!(b.skills, [SkillGroup { level: 14, name: "Ice Strike".into(), supports: vec!["Meat Shield II".into(), "Loyalty".into()] }, SkillGroup { level: 0, name: "Into the Breach".into(), supports: vec![] }]);
        assert_eq!(b.quests.len(), 1);
        assert_eq!((b.quests["g2_6"][0]["us"].as_str(), b.quests["g2_6"][0]["fr"].as_str()), ("30% increased Charm Charges Gained", "+30 % de charges de charme"));
    }

    #[test]
    fn accepts_standard_base64_and_surrounding_whitespace() {
        let code = encode(XML).replace('-', "+").replace('_', "/");
        assert!(import(&format!("  \n{code}\r\n "), &gems(), &tree()).is_ok());
        let unpadded = encode(XML).trim_end_matches('=').to_string();
        assert!(import(&unpadded, &gems(), &tree()).is_ok());
    }

    #[test]
    fn a_link_is_refused_without_any_download() {
        assert_eq!(import("https://pobb.in/abc123", &gems(), &tree()), Err(ImportError::Link));
        assert_eq!(import("  HTTP://exemple.test/x ", &gems(), &tree()), Err(ImportError::Link));
    }

    #[test]
    fn garbage_is_unreadable_not_a_panic() {
        for text in ["", "bonjour !", "AAAA", "eJwrSS0uAQAEXQHB", &"A".repeat(5000)] {
            assert_eq!(import(text, &gems(), &tree()), Err(ImportError::Unreadable), "{text:.20}");
        }
    }

    #[test]
    fn a_build_without_known_skills_is_empty() {
        let xml = r#"<PathOfBuilding2><Build className="Monk"/><Skills><Skill><Gem nameSpec="Unknown Thing"/></Skill></Skills></PathOfBuilding2>"#;
        assert_eq!(import(&encode(xml), &gems(), &tree()), Err(ImportError::Empty));
    }

    #[test]
    fn a_huge_decompressed_payload_is_refused() {
        let bomb = format!("<PathOfBuilding2>{}</PathOfBuilding2>", " ".repeat(20_000_000));
        assert_eq!(import(&encode(&bomb), &gems(), &tree()), Err(ImportError::Unreadable));
    }

    #[test]
    fn xml_entities_and_quotes_in_names_are_handled() {
        let xml = r#"<PathOfBuilding2><Build className="Monk" ascendClassName="None"/><Skills><Skill><Gem nameSpec='Tempest Bell'/></Skill></Skills></PathOfBuilding2>"#;
        let b = import(&encode(xml), &gems(), &tree()).unwrap();
        assert_eq!(b.name, "Monk");
        assert_eq!(b.steps.len(), 1);
    }

    #[test]
    fn skills_available_at_the_same_level_share_one_step() {
        let gems = GemTable::from_json(r#"{"gems":{"tempest bell":{"gemLevel":3,"spirit":false},"staggering palm":{"gemLevel":3,"spirit":false},"ice strike":{"gemLevel":5,"spirit":false}}}"#).unwrap();
        let xml = r#"<PathOfBuilding2><Build className="Monk"/><Skills><Skill><Gem nameSpec="Tempest Bell"/><Gem nameSpec="Ice Strike"/><Gem nameSpec="Staggering Palm"/></Skill></Skills></PathOfBuilding2>"#;
        let b = import(&encode(xml), &gems, &tree()).unwrap();
        let got: Vec<(u32, &str)> = b.steps.iter().map(|s| (s.level, s.skill["us"].as_str())).collect();
        assert_eq!(got, [(6, "Tempest Bell + Staggering Palm"), (14, "Ice Strike")]);
    }

    fn tree() -> Tree {
        Tree::from_json(r#"{"starts":{"Monk":1},"nodes":{"1":{"n":"MONK","k":"s","c":[2,4]},"2":{"n":"Petit A","k":"s","c":[3]},"3":{"n":"Gros A","k":"n","c":[]},"4":{"n":"Petit B","k":"s","c":[5]},"5":{"n":"Gros B","k":"n","c":[]}}}"#).unwrap()
    }

    fn passive_names(b: &Build) -> Vec<&str> {
        b.passives.iter().map(|p| p.name.as_str()).collect()
    }

    #[test]
    fn passive_points_of_the_active_tree_are_ordered() {
        let xml = r#"<PathOfBuilding2><Build className="Monk"/><Tree activeSpec="1"><Spec title="Fin" nodes="5,4,3,2,1"><URL>x</URL></Spec></Tree></PathOfBuilding2>"#;
        let b = import(&encode(xml), &gems(), &tree()).unwrap();
        assert_eq!(passive_names(&b), ["Petit A", "Gros A", "Petit B", "Gros B"]);
        assert!(b.steps.is_empty(), "un build sans competence connue reste valable s'il a des points");
    }

    #[test]
    fn smaller_trees_of_a_leveling_guide_set_the_order() {
        // Le guide prend d'abord la branche B (premier arbre), puis tout (arbre actif).
        let xml = r#"<PathOfBuilding2><Build className="Monk"/><Tree activeSpec="2"><Spec title="Niveau 3" nodes="4,5"/><Spec title="Fin" nodes="1,2,3,4,5"/><Spec title="Autre voie" nodes="2,3"/></Tree></PathOfBuilding2>"#;
        let b = import(&encode(xml), &gems(), &tree()).unwrap();
        assert_eq!(passive_names(&b), ["Petit B", "Gros B", "Petit A", "Gros A"]);
    }

    #[test]
    fn without_a_tree_file_only_skills_are_imported() {
        let b = import(&encode(XML), &gems(), &Tree::default()).unwrap();
        assert!(b.passives.is_empty() && !b.steps.is_empty());
    }

    #[test]
    fn character_level_for_gem_level() {
        assert_eq!((char_level(1), char_level(3), char_level(5), char_level(13)), (1, 6, 14, 52));
        assert_eq!(char_level(0), 1);
        assert_eq!(char_level(99), 90);
    }
}

#[cfg(test)]
mod attribute_tests {
    #[test]
    fn the_attribute_chosen_for_each_point_is_read_from_the_code() {
        let xml = r#"<Spec nodes="1,2"><Overrides><AttributeOverride strNodes="10,11" dexNodes="12" intNodes=""/></Overrides></Spec>"#;
        let got = super::attr_choices(xml);
        assert_eq!((got.get(&10), got.get(&12), got.len()), (Some(&"Strength"), Some(&"Dexterity"), 3));
    }
}

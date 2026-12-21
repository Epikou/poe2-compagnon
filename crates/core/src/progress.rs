// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Progression par personnage, conservee entre deux lancements.

use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use std::io;
use std::path::Path;

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct CharacterProgress {
    pub class: String,
    pub level: Option<u32>,
    /// Zones deja visitees (identifiants).
    pub visited: BTreeSet<String>,
    /// Points passifs du build que le joueur dit avoir deja places.
    pub passives_taken: u32,
    /// Points de l'arbre que le jeu dit pris (noms internes), ou que le joueur a coches a la main.
    #[serde(skip_serializing_if = "BTreeSet::is_empty")]
    pub tree: BTreeSet<String>,
    /// Niveau du dernier palier du build que le joueur dit avoir deja pris.
    pub step_done: u32,
    /// Points d'ascendance du build deja pris, et ceux que la derniere epreuve vient peut-etre de donner.
    pub ascend_taken: u32,
    pub ascend_due: u32,
    /// Recompenses de quete deja obtenues, de la plus ancienne a la plus recente (cles `zone:rang`).
    pub quests_done: Vec<String>,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Progress {
    /// Cle : nom du personnage ; "" tant qu'aucun personnage n'est identifie.
    pub characters: BTreeMap<String, CharacterProgress>,
    pub last_character: Option<String>,
}

impl Progress {
    /// Fichier absent ou abime : progression vide, jamais d'erreur.
    pub fn load(path: &Path) -> Progress {
        std::fs::read_to_string(path).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()
    }

    /// Ecrit a cote puis renomme, pour ne jamais laisser un fichier a moitie ecrit.
    pub fn save(&self, path: &Path) -> io::Result<()> {
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir)?;
        }
        let tmp = path.with_extension("tmp");
        std::fs::write(&tmp, serde_json::to_vec_pretty(self).map_err(io::Error::other)?)?;
        std::fs::rename(&tmp, path)
    }

    pub fn character(&self, name: &str) -> Option<&CharacterProgress> {
        self.characters.get(name)
    }

    pub fn character_mut(&mut self, name: &str) -> &mut CharacterProgress {
        self.characters.entry(name.to_string()).or_default()
    }
}

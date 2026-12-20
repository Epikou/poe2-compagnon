// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Le conseil : une seule regle a la fois, tiree de la session du joueur.

use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum AdviceCode {
    /// Plusieurs morts dans la zone en cours.
    Survive,
    /// Deux niveaux ou plus sous la zone.
    Behind2,
    /// Un niveau sous la zone.
    Behind1,
    /// Au-dessus du niveau de la zone.
    Ahead,
}

/// `n` : le nombre de morts pour `Survive`, l'ecart de niveaux sinon.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Advice {
    pub code: AdviceCode,
    pub n: u32,
}

/// Ordre de priorite : survie, gros retard, petit retard, avance. Sinon rien.
pub fn advice(level: Option<u32>, zone_level: Option<u32>, deaths_in_zone: u32) -> Option<Advice> {
    if deaths_in_zone >= 2 {
        return Some(Advice { code: AdviceCode::Survive, n: deaths_in_zone });
    }
    let (level, zone) = (level?, zone_level?);
    let code = match zone as i64 - level as i64 {
        d if d >= 2 => AdviceCode::Behind2,
        1 => AdviceCode::Behind1,
        d if d <= -1 => AdviceCode::Ahead,
        _ => return None,
    };
    Some(Advice { code, n: zone.abs_diff(level) })
}

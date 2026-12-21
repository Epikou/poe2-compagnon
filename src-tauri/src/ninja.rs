// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Va chercher le code d'un build public sur poe.ninja, a partir du lien que le joueur a colle.
//! Seul ce site est interroge, seulement quand le joueur importe un lien, et sans rien envoyer sur lui.

use compagnon_core::build_import::NinjaLink;

const LEAGUES: &str = "https://poe.ninja/poe2/api/data/index-state";
const MAX_BODY: usize = 2_000_000;

/// Nom complet de la ligue dont l'adresse porte le nom court.
fn league_name(index: &serde_json::Value, short: &str) -> Option<String> {
    let lists = ["buildLeagues", "oldBuildLeagues", "economyLeagues", "oldEconomyLeagues"];
    lists.iter().filter_map(|k| index.get(k)?.as_array()).flatten().find(|l| l["url"].as_str() == Some(short))?["name"].as_str().map(str::to_string)
}

async fn get(client: &reqwest::Client, url: &str) -> Result<String, String> {
    let answer = client.get(url).send().await.map_err(|_| "network")?;
    if answer.status().as_u16() == 404 {
        return Err("notfound".into());
    }
    if !answer.status().is_success() || answer.content_length().is_some_and(|n| n > MAX_BODY as u64) {
        return Err("network".into());
    }
    let text = answer.text().await.map_err(|_| "network")?;
    if text.len() > MAX_BODY { Err("network".into()) } else { Ok(text) }
}

/// Le code Path of Building de ce personnage, tel qu'il est aujourd'hui, et le nom complet de sa ligue (vide s'il n'y en a pas).
pub async fn fetch(link: &NinjaLink) -> Result<(String, String), String> {
    #[allow(deprecated)] // le meme moteur que le module de mise a jour
    let _ = rustls::crypto::ring::default_provider().install_default();
    let client = reqwest::Client::builder()
        .user_agent("Compagnon-POE2")
        .timeout(std::time::Duration::from_secs(20))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|_| "network")?;
    let mut league = String::new();
    if !link.league.is_empty() {
        let index = serde_json::from_str(&get(&client, LEAGUES).await?).unwrap_or_default();
        league = league_name(&index, &link.league).unwrap_or_else(|| link.league.clone());
    }
    let code = get(&client, &link.code_url(&league)).await?;
    Ok((code, league))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_short_league_name_gives_the_full_one() {
        let index = serde_json::json!({"buildLeagues": [{"name": "Rise of Testers", "url": "riseoftesters"}], "oldBuildLeagues": []});
        assert_eq!(league_name(&index, "riseoftesters").as_deref(), Some("Rise of Testers"));
        assert_eq!(league_name(&index, "autre"), None);
    }

    /// Essai en ligne, lance a la main : `POE_NINJA_LIEN=... cargo test -- --ignored`.
    #[test]
    #[ignore]
    fn a_real_link_gives_a_code() {
        let link = compagnon_core::build_import::poe_ninja(&std::env::var("POE_NINJA_LIEN").unwrap()).unwrap();
        let (code, _league) = tauri::async_runtime::block_on(fetch(&link)).unwrap();
        let data = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../data");
        let b = compagnon_core::build_import::import(&code, &compagnon_core::build_import::GemTable::load(&data.join("gems.json")), &compagnon_core::passives::Tree::load(&data.join("tree.json"))).unwrap();
        println!("{} paliers, {} passifs, ascendance {:?}, quetes {:?}", b.steps.len(), b.passives.len(), b.ascendancy.iter().map(|p| &p.name).collect::<Vec<_>>(), b.quests);
        println!("{:#?}", b.skills);
        assert!(!b.ascendancy.is_empty() && !b.skills.is_empty());
    }
}

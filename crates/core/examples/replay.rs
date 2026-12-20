// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Rejoue un journal du jeu et affiche ce que le compagnon en deduit.
//! Usage : cargo run -p compagnon-core --example replay -- <Client.txt> [dossier data]

use compagnon_core::data::{load_build, GameData};
use compagnon_core::progress::Progress;
use compagnon_core::state::GameState;
use compagnon_core::tail::{LogTail, TailItem};
use std::path::PathBuf;

fn main() {
    let mut args = std::env::args().skip(1);
    let Some(log) = args.next().map(PathBuf::from) else {
        eprintln!("usage : replay <Client.txt> [dossier data]");
        std::process::exit(2);
    };
    let data_dir = args.next().map(PathBuf::from).unwrap_or_else(|| PathBuf::from("data"));
    let data = match GameData::load(&data_dir) {
        Ok(d) => d,
        Err(e) => {
            eprintln!("{e}");
            std::process::exit(1);
        }
    };
    let build = load_build(&data_dir.join("builds/monk-provisoire.json")).ok();
    let mut state = GameState::new(data, build, Progress::default());
    let events = LogTail::history(&log, u64::MAX);
    println!("{} evenements lus", events.len());
    for (i, e) in events.into_iter().enumerate() {
        let alerts = state.apply(TailItem::Event(e), i as u64);
        if !alerts.is_empty() {
            let s = state.snapshot(i as u64);
            println!(
                "{:?} | zone {:?} niv {:?} | perso niv {:?} | {:?} | conseil {:?} | astuces {} | chapitres {}",
                alerts,
                s.zone.as_ref().map(|z| z.id.clone()),
                s.zone.as_ref().and_then(|z| z.level),
                s.character.as_ref().and_then(|c| c.level),
                s.status,
                s.advice.map(|a| (a.code, a.n)),
                s.tips.len(),
                s.chapters.len()
            );
        }
    }
}

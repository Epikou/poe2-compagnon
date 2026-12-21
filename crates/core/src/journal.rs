// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Journal de partie : une ligne JSON par evenement marquant (zone, niveau, mort, lancement).

use crate::logline::LogEvent;
use serde_json::json;
use std::io::Write;
use std::path::PathBuf;

pub struct SessionJournal {
    path: PathBuf,
}

impl SessionJournal {
    pub fn new(path: PathBuf) -> Self {
        SessionJournal { path }
    }

    /// Ajoute une ligne. Un journal impossible a ecrire ne doit jamais gener le reste : l'erreur est ignoree.
    pub fn record(&self, ts: &str, event: &LogEvent, zone_id: Option<&str>, level: Option<u32>) {
        let (kind, character) = match event {
            LogEvent::GameStart => ("start", None),
            LogEvent::Zone { .. } => ("zone", None),
            LogEvent::LevelUp { name, .. } => ("level", Some(name.as_str())),
            LogEvent::Death { name } => ("death", Some(name.as_str())),
            LogEvent::SceneName(_) | LogEvent::Panel | LogEvent::Passive { .. } | LogEvent::Whois { .. } | LogEvent::UnknownCharacterLine | LogEvent::Login | LogEvent::Loaded | LogEvent::Disconnected | LogEvent::Shop | LogEvent::VirtualKeyboard => return,
        };
        let line = json!({ "ts": ts, "type": kind, "zone": zone_id, "level": level, "character": character });
        if let Some(dir) = self.path.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(&self.path) {
            let _ = writeln!(f, "{line}");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn lines(p: &std::path::Path) -> Vec<serde_json::Value> {
        fs::read_to_string(p).unwrap().lines().map(|l| serde_json::from_str(l).unwrap()).collect()
    }

    #[test]
    fn writes_one_json_line_per_event() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("sessions.jsonl");
        let j = SessionJournal::new(p.clone());
        j.record("t1", &LogEvent::GameStart, None, None);
        j.record("t2", &LogEvent::Zone { level: 2, id: "g1_2".into() }, Some("g1_2"), Some(3));
        j.record("t3", &LogEvent::LevelUp { name: "Testeur".into(), class: "Moine".into(), level: 4 }, Some("g1_2"), Some(4));
        j.record("t4", &LogEvent::Death { name: "Testeur".into() }, Some("g1_2"), Some(4));
        let l = lines(&p);
        assert_eq!(l.len(), 4);
        assert_eq!(l[0]["type"], "start");
        assert_eq!((l[1]["type"].as_str(), l[1]["zone"].as_str(), l[1]["level"].as_u64()), (Some("zone"), Some("g1_2"), Some(3)));
        assert_eq!((l[2]["type"].as_str(), l[2]["character"].as_str(), l[2]["level"].as_u64()), (Some("level"), Some("Testeur"), Some(4)));
        assert_eq!((l[3]["type"].as_str(), l[3]["ts"].as_str()), (Some("death"), Some("t4")));
    }

    #[test]
    fn scene_and_whois_are_not_recorded() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("s.jsonl");
        let j = SessionJournal::new(p.clone());
        j.record("t", &LogEvent::SceneName("X".into()), None, None);
        j.record("t", &LogEvent::Whois { name: "Testeur".into(), class: "Moine".into(), level: 3 }, None, None);
        assert!(!p.exists());
    }

    #[test]
    fn unwritable_path_does_not_panic() {
        let d = tempfile::tempdir().unwrap();
        let blocker = d.path().join("fichier");
        fs::write(&blocker, "x").unwrap();
        // Le « dossier » parent est un fichier : impossible d'ecrire dedans.
        SessionJournal::new(blocker.join("s.jsonl")).record("t", &LogEvent::GameStart, None, None);
    }

    #[test]
    fn appends_to_existing_file_and_creates_missing_folder() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("sous").join("s.jsonl");
        SessionJournal::new(p.clone()).record("t1", &LogEvent::GameStart, None, None);
        SessionJournal::new(p.clone()).record("t2", &LogEvent::GameStart, None, None);
        assert_eq!(lines(&p).len(), 2);
    }
}

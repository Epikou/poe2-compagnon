// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
use compagnon_core::tail::{LogTail, TailItem};
use compagnon_core::LogEvent;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::Path;

const P: &str = "2026/12/18 05:00:00 123456 abc [INFO Client 1234] ";

fn append(path: &Path, text: &str) {
    let mut f = OpenOptions::new().create(true).append(true).open(path).unwrap();
    f.write_all(text.as_bytes()).unwrap();
}
fn death() -> String {
    format!("{P}: Testeur vient de mourir.\n")
}
fn level(n: u32) -> String {
    format!("{P}: Testeur (Moine) a atteint le niveau {n}.\n")
}
fn ev_death() -> TailItem {
    TailItem::Event(LogEvent::Death { name: "Testeur".into() })
}
fn ev_level(n: u32) -> TailItem {
    TailItem::Event(LogEvent::LevelUp { name: "Testeur".into(), class: "Moine".into(), level: n })
}

#[test]
fn starts_at_end_and_emits_appended_lines_in_order() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("Client.txt");
    append(&path, &level(2));
    let mut tail = LogTail::new(path.clone());
    assert_eq!(tail.poll(), vec![]);
    append(&path, &format!("{}{}", death(), level(3)));
    assert_eq!(tail.poll(), vec![ev_death(), ev_level(3)]);
    assert_eq!(tail.poll(), vec![]);
}

#[test]
fn partial_line_waits_for_newline() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("Client.txt");
    append(&path, "");
    let mut tail = LogTail::new(path.clone());
    let line = death();
    let (a, b) = line.split_at(30);
    append(&path, a);
    assert_eq!(tail.poll(), vec![]);
    append(&path, b);
    assert_eq!(tail.poll(), vec![ev_death()]);
}

#[test]
fn missing_file_reports_missing_once_then_found() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("Client.txt");
    let mut tail = LogTail::new(path.clone());
    assert_eq!(tail.poll(), vec![TailItem::Missing]);
    assert_eq!(tail.poll(), vec![]);
    append(&path, &level(2));
    // Le fichier vient d'apparaitre : c'est une nouvelle session, on le lit depuis le debut.
    assert_eq!(tail.poll(), vec![TailItem::Found, ev_level(2)]);
    append(&path, &death());
    assert_eq!(tail.poll(), vec![ev_death()]);
}

#[test]
fn deleted_file_reports_missing_and_recovers() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("Client.txt");
    append(&path, &level(2));
    let mut tail = LogTail::new(path.clone());
    assert_eq!(tail.poll(), vec![]);
    fs::remove_file(&path).unwrap();
    assert_eq!(tail.poll(), vec![TailItem::Missing]);
    append(&path, &death());
    assert_eq!(tail.poll(), vec![TailItem::Found, ev_death()]);
}

#[test]
fn truncated_file_restarts_from_zero() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("Client.txt");
    append(&path, &format!("{}{}{}", level(2), level(3), level(4)));
    let mut tail = LogTail::new(path.clone());
    assert_eq!(tail.poll(), vec![]);
    fs::write(&path, death()).unwrap();
    assert_eq!(tail.poll(), vec![ev_death()]);
}

#[test]
fn invalid_utf8_is_skipped() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("Client.txt");
    append(&path, "");
    let mut tail = LogTail::new(path.clone());
    let mut f = OpenOptions::new().append(true).open(&path).unwrap();
    f.write_all(b"2026/12/18 05:00:00 1 a [INFO Client 1] \xff\xfe\xfd casse\n").unwrap();
    f.write_all(death().as_bytes()).unwrap();
    assert_eq!(tail.poll(), vec![ev_death()]);
}

#[test]
fn very_long_line_without_newline_is_dropped_not_buffered_forever() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("Client.txt");
    append(&path, "");
    let mut tail = LogTail::new(path.clone());
    append(&path, &"x".repeat(300_000));
    assert_eq!(tail.poll(), vec![]);
    append(&path, &format!("\n{}", death()));
    assert_eq!(tail.poll(), vec![ev_death()]);
}

#[test]
fn history_returns_last_events() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("Client.txt");
    append(&path, &format!("{}bruit\n{}{}", level(2), death(), level(3)));
    assert_eq!(
        LogTail::history(&path, 2_000_000),
        vec![
            LogEvent::LevelUp { name: "Testeur".into(), class: "Moine".into(), level: 2 },
            LogEvent::Death { name: "Testeur".into() },
            LogEvent::LevelUp { name: "Testeur".into(), class: "Moine".into(), level: 3 },
        ]
    );
    // Fenetre plus petite que le fichier : la premiere ligne, coupee, est ignoree.
    let all = fs::metadata(&path).unwrap().len();
    assert_eq!(LogTail::history(&path, all - 10).len(), 2);
    assert_eq!(LogTail::history(&dir.path().join("absent.txt"), 1000), vec![]);
}

#[test]
fn a_file_that_comes_back_unchanged_is_not_replayed() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("Client.txt");
    append(&path, &format!("{}{}{}", level(2), death(), level(3)));
    let mut tail = LogTail::new(path.clone());
    assert_eq!(tail.poll(), vec![]);
    // Le fichier devient illisible un instant (antivirus, sauvegarde), puis revient tel quel.
    let aside = dir.path().join("ailleurs.txt");
    fs::rename(&path, &aside).unwrap();
    assert_eq!(tail.poll(), vec![TailItem::Missing]);
    fs::rename(&aside, &path).unwrap();
    append(&path, &level(4));
    assert_eq!(tail.poll(), vec![TailItem::Found, ev_level(4)], "l'ancien contenu ne doit pas etre rejoue");
}

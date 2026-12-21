// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
use compagnon_core::advice::advice;
use compagnon_core::data::{load_build, GameData};
use compagnon_core::progress::Progress;
use compagnon_core::state::{Advice, AdviceCode, Alert, GameState, LevelStatus, LogStatus};
use compagnon_core::tail::TailItem;
use compagnon_core::LogEvent;
use std::fs;
use std::path::Path;

fn write_data(dir: &Path) {
    fs::create_dir_all(dir.join("acts")).unwrap();
    fs::write(
        dir.join("zones.json"),
        r#"{"zones":[
          {"id":"g1_1","act":1,"order":1,"level":1,"names":{"us":"The Riverbank"}},
          {"id":"g1_town","act":1,"order":2,"town":true,"names":{"us":"Camp"}},
          {"id":"g1_2","act":1,"order":3,"level":2,"names":{"us":"Clearfell","es":"El Claro","fr":"La Clairière"}},
          {"id":"g1_3","act":1,"order":4,"level":3,"names":{"us":"Mud Burrow"}},
          {"id":"g1_4","act":1,"order":5,"level":4,"names":{"us":"Grelwood"}},
          {"id":"g1_6","act":1,"order":6,"level":6,"names":{"us":"Grim Tangle"}}]}"#,
    )
    .unwrap();
    let ch = |n: &str| format!(r#""chapter":{{"title":{{"us":"T{n}"}},"short":{{"us":"S{n}"}},"long":{{"us":"L{n}"}}}}"#);
    fs::write(
        dir.join("acts/act1.json"),
        format!(
            r#"{{"zones":{{"g1_1":{{{}}},"g1_2":{{{}}},"g1_3":{{{}}},
              "g1_4":{{"tips":[{{"kind":"perm","text":{{"us":"Altar"}},"reward":{{"us":"+1"}},"detail":{{}}}}],{}}},
              "g1_6":{{"tips":[{{"kind":"pick","text":{{"us":"Stones"}},"reward":{{}},"detail":{{}}}}]}}}}}}"#,
            ch("1"), ch("2"), ch("3"), ch("4")
        ),
    )
    .unwrap();
    fs::write(
        dir.join("build.json"),
        r#"{"name":"B","source":"main","steps":[{"level":4,"skill":{"us":"Wave"},"detail":{}},{"level":6,"skill":{"us":"Bell"},"detail":{}}]}"#,
    )
    .unwrap();
}

fn state(with_build: bool) -> GameState {
    let d = tempfile::tempdir().unwrap();
    write_data(d.path());
    let data = GameData::load(d.path()).unwrap();
    let build = with_build.then(|| load_build(&d.path().join("build.json")).unwrap());
    GameState::new(data, build, Progress::default())
}

fn ev(e: LogEvent) -> TailItem {
    TailItem::Event(e)
}
fn level(name: &str, n: u32) -> TailItem {
    ev(LogEvent::LevelUp { name: name.into(), class: "Moine".into(), level: n })
}
fn zone(id: &str, lvl: u32) -> TailItem {
    ev(LogEvent::Zone { level: lvl, id: id.into() })
}
fn death(name: &str) -> TailItem {
    ev(LogEvent::Death { name: name.into() })
}

#[test]
fn advice_table() {
    let a = |code, n| Some(Advice { code, n });
    assert_eq!(advice(Some(3), Some(2), 0), a(AdviceCode::Ahead, 1));
    assert_eq!(advice(Some(3), Some(3), 0), None);
    assert_eq!(advice(Some(3), Some(4), 0), a(AdviceCode::Behind1, 1));
    assert_eq!(advice(Some(3), Some(6), 0), a(AdviceCode::Behind2, 3));
    assert_eq!(advice(Some(3), Some(2), 2), a(AdviceCode::Survive, 2));
    assert_eq!(advice(Some(3), Some(2), 1), a(AdviceCode::Ahead, 1));
    assert_eq!(advice(None, Some(4), 0), None);
    assert_eq!(advice(Some(3), None, 0), None);
    assert_eq!(advice(None, Some(4), 2), a(AdviceCode::Survive, 2));
}

#[test]
fn zone_event_updates_snapshot_and_alerts() {
    let mut s = state(true);
    s.apply(level("Testeur", 3), 0);
    let alerts = s.apply(zone("g1_2", 2), 10);
    let snap = s.snapshot(10);
    assert_eq!(snap.status, LevelStatus::Above);
    assert_eq!(snap.zone.as_ref().unwrap().id, "g1_2");
    assert_eq!(snap.zone.as_ref().unwrap().act, Some(1));
    assert!(snap.zone.as_ref().unwrap().known);
    assert!(alerts.contains(&Alert::Zone) && alerts.contains(&Alert::Lore), "{alerts:?}");
    assert!(!alerts.contains(&Alert::Under));
    assert_eq!(snap.character.as_ref().unwrap().level, Some(3));
}

#[test]
fn entering_harder_zone_raises_under_perm_and_advice() {
    let mut s = state(true);
    s.apply(level("Testeur", 3), 0);
    let alerts = s.apply(zone("g1_4", 4), 1);
    let snap = s.snapshot(1);
    assert_eq!(snap.status, LevelStatus::Below);
    for a in [Alert::Under, Alert::Perm, Alert::Advice] {
        assert!(alerts.contains(&a), "{a:?} manquant dans {alerts:?}");
    }
    assert_eq!(snap.advice, Some(Advice { code: AdviceCode::Behind1, n: 1 }));
    assert_eq!(snap.tips.len(), 1);
}

#[test]
fn perm_alert_only_on_first_visit() {
    let mut s = state(true);
    s.apply(level("Testeur", 4), 0);
    assert!(s.apply(zone("g1_4", 4), 1).contains(&Alert::Perm));
    s.apply(zone("g1_2", 2), 2);
    assert!(!s.apply(zone("g1_4", 4), 3).contains(&Alert::Perm));
}

#[test]
fn pick_tips_never_raise_the_perm_alert() {
    let mut s = state(true);
    s.apply(level("Testeur", 6), 0);
    assert!(!s.apply(zone("g1_6", 6), 1).contains(&Alert::Perm));
}

#[test]
fn two_deaths_give_survive_then_reset_on_zone_change() {
    let mut s = state(true);
    s.apply(level("Testeur", 2), 0);
    s.apply(zone("g1_2", 2), 1);
    let a1 = s.apply(death("Testeur"), 2);
    assert!(a1.contains(&Alert::Death) && !a1.contains(&Alert::Advice));
    assert_eq!(s.snapshot(2).advice, None);
    let a2 = s.apply(death("Testeur"), 3);
    assert!(a2.contains(&Alert::Advice));
    assert_eq!(s.snapshot(3).advice, Some(Advice { code: AdviceCode::Survive, n: 2 }));
    assert_eq!(s.snapshot(3).session_deaths, 2);
    s.apply(zone("g1_1", 1), 4);
    assert_eq!(s.snapshot(4).advice, Some(Advice { code: AdviceCode::Ahead, n: 1 }));
    assert_eq!(s.snapshot(4).session_deaths, 2);
}

#[test]
fn level_up_reaching_a_step_marks_it_reached() {
    let mut s = state(true);
    s.apply(level("Testeur", 3), 0);
    assert_eq!(s.snapshot(0).build_step, None, "palier de niveau 4 : pas encore accessible");
    let a = s.apply(level("Testeur", 4), 1);
    assert!(a.contains(&Alert::Level) && a.contains(&Alert::Palier), "{a:?}");
    let step = s.snapshot(1).build_step.unwrap();
    assert_eq!((step.level, step.reached), (4, true));
    let a = s.apply(level("Testeur", 5), 2);
    assert!(a.contains(&Alert::Level) && !a.contains(&Alert::Palier));
    // Le palier 4 reste affiche tant que le joueur ne l'a pas coche ; le 6 n'est pas encore accessible.
    assert_eq!(s.snapshot(2).build_step.map(|b| b.level), Some(4));
    assert!(s.step_build(1));
    assert_eq!(s.snapshot(2).build_step, None);
    s.apply(level("Testeur", 6), 3);
    assert_eq!(s.snapshot(3).build_step.map(|b| b.level), Some(6));
    assert!(s.step_build(1));
    s.apply(level("Testeur", 7), 4);
    assert_eq!(s.snapshot(4).build_step, None, "plus aucun palier a venir");
    assert_eq!(s.snapshot(4).build_name.as_deref(), Some("B"));
}

#[test]
fn unknown_level_at_startup() {
    let mut s = state(true);
    s.apply(zone("g1_2", 2), 0);
    let snap = s.snapshot(0);
    assert!(snap.character.as_ref().and_then(|c| c.level).is_none());
    assert_eq!(snap.status, LevelStatus::Unknown);
    assert_eq!(snap.advice, None);
    assert_eq!(snap.build_step.map(|b| b.level), Some(4), "niveau inconnu : on montre le premier palier");
    // Seule la zone visitee raconte quelque chose (avant : toutes les zones jusqu'a celle-ci).
    assert_eq!(snap.chapters.len(), 1);
    assert_eq!(snap.zone.unwrap().level, Some(2));
}

#[test]
fn unknown_zone_falls_back_to_scene_name() {
    let mut s = state(true);
    s.apply(level("Testeur", 40), 0);
    s.apply(zone("zz9", 40), 1);
    s.apply(ev(LogEvent::SceneName("Lieu inconnu".into())), 1);
    let snap = s.snapshot(1);
    let z = snap.zone.unwrap();
    assert!(!z.known);
    assert_eq!(z.level, Some(40));
    assert_eq!(z.act, None);
    assert!(z.names.values().any(|v| v == "Lieu inconnu"));
    assert!(snap.tips.is_empty());
    assert_eq!(snap.status, LevelStatus::Equal);
    assert_eq!(snap.log_status, LogStatus::Ok);
}

#[test]
fn story_is_per_character() {
    let mut s = state(false);
    s.apply(level("Alpha", 4), 0);
    // Le recit ne compte que les zones visitees : Alpha en visite deux, pour le distinguer de Beta.
    s.apply(zone("g1_2", 2), 1);
    s.apply(zone("g1_4", 4), 1);
    assert_eq!(s.snapshot(1).chapters.len(), 2);
    s.apply(level("Beta", 2), 2);
    s.apply(level("Beta", 3), 2);
    s.apply(zone("g1_1", 1), 3);
    assert_eq!(s.snapshot(3).chapters.len(), 1);
    s.apply(death("Alpha"), 4);
    assert_eq!(s.snapshot(4).chapters.len(), 2, "retour au premier personnage");
}

#[test]
fn story_never_goes_backwards_and_lore_alert_only_when_it_grows() {
    let mut s = state(false);
    s.apply(level("Testeur", 4), 0);
    // Le recit suit les zones visitees : g1_2 doit l'avoir ete pour que le retour n'apporte rien de neuf.
    assert!(s.apply(zone("g1_2", 2), 0).contains(&Alert::Lore));
    assert!(s.apply(zone("g1_4", 4), 1).contains(&Alert::Lore));
    let a = s.apply(zone("g1_2", 2), 2);
    assert!(!a.contains(&Alert::Lore));
    let snap = s.snapshot(2);
    assert_eq!(snap.chapters.len(), 2);
    assert_eq!(snap.chapters.last().unwrap().short["us"], "S4");
}

#[test]
fn towns_do_not_reset_the_view_of_tips_but_have_no_status() {
    let mut s = state(false);
    s.apply(level("Testeur", 3), 0);
    s.apply(zone("g1_town", 15), 1);
    let snap = s.snapshot(1);
    assert_eq!(snap.status, LevelStatus::Unknown);
    assert_eq!(snap.advice, None);
    assert_eq!(snap.zone.unwrap().level, None);
}

#[test]
fn no_build_means_no_step() {
    let mut s = state(false);
    s.apply(level("Testeur", 4), 0);
    let snap = s.snapshot(0);
    assert_eq!((snap.build_step, snap.build_name), (None, None));
    let d = tempfile::tempdir().unwrap();
    write_data(d.path());
    s.set_build(Some(load_build(&d.path().join("build.json")).unwrap()));
    assert_eq!(s.snapshot(0).build_step.unwrap().level, 4);
}

#[test]
fn missing_then_found_sets_log_status() {
    let mut s = state(false);
    assert_eq!(s.snapshot(0).log_status, LogStatus::Ok);
    s.apply(TailItem::Missing, 0);
    assert_eq!(s.snapshot(0).log_status, LogStatus::Missing);
    s.apply(TailItem::Found, 1);
    assert_eq!(s.snapshot(1).log_status, LogStatus::Ok);
}

#[test]
fn unsupported_game_language_is_flagged() {
    let mut s = state(false);
    s.apply(zone("g1_2", 2), 0);
    assert_eq!(s.snapshot(0).log_status, LogStatus::Ok);
    s.apply(ev(LogEvent::UnknownCharacterLine), 1);
    assert_eq!(s.snapshot(1).log_status, LogStatus::UnsupportedLanguage);
    // Une ligne comprise prouve que la langue est geree.
    s.apply(level("Testeur", 3), 2);
    assert_eq!(s.snapshot(2).log_status, LogStatus::Ok);
}

#[test]
fn story_survives_the_first_identification_of_the_character() {
    let mut s = state(true);
    s.apply(zone("g1_2", 2), 0);
    s.apply(zone("g1_4", 4), 1);
    // Deux zones visitees, deux recits (g1_1 et g1_3 n'ont pas ete vues).
    assert_eq!(s.snapshot(1).chapters.len(), 2);
    s.apply(level("Testeur", 3), 2);
    let snap = s.snapshot(2);
    assert_eq!(snap.chapters.len(), 2, "le recit ne doit pas disparaitre");
    assert_eq!(snap.character.unwrap().name, "Testeur");
    // La zone deja visitee sans nom reste visitee : pas de nouvelle alerte « bonus definitif ».
    s.apply(zone("g1_2", 2), 3);
    assert!(!s.apply(zone("g1_4", 4), 4).contains(&Alert::Perm));
}

#[test]
fn lines_about_other_players_do_not_hijack_the_character() {
    let mut s = state(true);
    s.apply(level("Testeur", 3), 0);
    s.apply(zone("g1_2", 2), 1);
    let a = s.apply(death("Ami"), 2);
    assert!(a.is_empty(), "{a:?}");
    assert_eq!(s.snapshot(2).session_deaths, 0);
    let a = s.apply(level("Ami", 40), 3);
    assert!(a.is_empty(), "{a:?}");
    s.apply(ev(LogEvent::Whois { name: "Ami".into(), class: "Witch".into(), level: 40 }), 4);
    let c = s.snapshot(4).character.unwrap();
    assert_eq!((c.name.as_str(), c.level), ("Testeur", Some(3)));
}

#[test]
fn a_new_own_character_is_adopted_after_two_level_ups_in_a_row() {
    let mut s = state(true);
    s.apply(level("Testeur", 3), 0);
    s.apply(level("Nouveau", 2), 1);
    assert_eq!(s.snapshot(1).character.unwrap().name, "Testeur");
    let a = s.apply(level("Nouveau", 3), 2);
    assert!(a.contains(&Alert::Level));
    let c = s.snapshot(2).character.unwrap();
    assert_eq!((c.name.as_str(), c.level), ("Nouveau", Some(3)));
    // Un personnage deja connu est repris tout de suite.
    s.apply(level("Testeur", 4), 3);
    assert_eq!(s.snapshot(3).character.unwrap().name, "Testeur");
}

#[test]
fn session_resets_on_game_start() {
    let mut s = state(false);
    s.apply(level("Testeur", 2), 100);
    s.apply(death("Testeur"), 110);
    assert_eq!(s.snapshot(160).session_seconds, 60);
    s.apply(ev(LogEvent::GameStart), 200);
    let snap = s.snapshot(230);
    assert_eq!((snap.session_seconds, snap.session_deaths), (30, 0));
}

#[test]
fn seed_from_history_restores_character_and_zone_without_alerts() {
    let mut s = state(true);
    s.seed_from_history(vec![
        LogEvent::LevelUp { name: "Testeur".into(), class: "Moine".into(), level: 2 },
        LogEvent::Zone { level: 2, id: "g1_2".into() },
        LogEvent::Death { name: "Testeur".into() },
        LogEvent::LevelUp { name: "Testeur".into(), class: "Moine".into(), level: 3 },
        LogEvent::Zone { level: 4, id: "g1_4".into() },
        LogEvent::SceneName("Grelbois".into()),
    ]);
    let snap = s.snapshot(0);
    assert_eq!(snap.character.as_ref().unwrap().name, "Testeur");
    assert_eq!(snap.character.as_ref().unwrap().level, Some(3));
    assert_eq!(snap.zone.as_ref().unwrap().id, "g1_4");
    assert_eq!(snap.session_deaths, 0, "les morts passees ne sont pas recomptees");
    // Le passe du journal ne marque pas de zones visitees : seul le recit de la zone en cours est connu.
    assert_eq!(snap.chapters.len(), 1);
    // La zone restauree compte comme deja visitee : pas de nouvelle alerte « bonus definitif ».
    assert!(!s.apply(zone("g1_4", 4), 1).contains(&Alert::Perm));
}

#[test]
fn progress_round_trips_and_survives_a_broken_file() {
    let d = tempfile::tempdir().unwrap();
    let path = d.path().join("progress.json");
    let mut s = state(false);
    s.apply(level("Testeur", 4), 0);
    s.apply(zone("g1_4", 4), 1);
    s.progress().save(&path).unwrap();
    let loaded = Progress::load(&path);
    assert_eq!(&loaded, s.progress());
    fs::write(&path, "{ casse").unwrap();
    assert_eq!(Progress::load(&path), Progress::default());
    assert_eq!(Progress::load(&d.path().join("absent.json")), Progress::default());
}

#[test]
fn snapshot_serializes_in_camel_case() {
    let mut s = state(true);
    s.apply(level("Testeur", 3), 0);
    s.apply(zone("g1_4", 4), 1);
    let v = serde_json::to_value(s.snapshot(1)).unwrap();
    assert_eq!(v["status"], "below");
    assert_eq!(v["logStatus"], "ok");
    assert!(v["buildStep"].is_null(), "palier pas encore accessible");
    assert_eq!(v["advice"]["code"], "behind1");
    assert_eq!(v["tips"][0]["kind"], "perm");
    assert!(v["sessionSeconds"].is_number() && v["sessionDeaths"].is_number());
    assert_eq!(serde_json::to_value(vec![Alert::Zone, Alert::Palier]).unwrap(), serde_json::json!(["zone", "palier"]));
}

#[test]
fn a_new_character_on_the_first_zone_after_login_replaces_the_old_one() {
    let mut s = state(true);
    s.apply(level("Testeur", 3), 0);
    s.apply(zone("g1_2", 2), 1);
    s.apply(ev(LogEvent::Login), 2);
    s.apply(zone("g1_1", 1), 3);
    let c = s.snapshot(3).character.unwrap();
    assert_eq!((c.name.as_str(), c.level), ("", Some(1)), "nouveau personnage, pas encore nomme");
    assert!(s.snapshot(3).build_step.is_none());
    // Sa premiere montee de niveau lui donne son nom.
    s.apply(level("Nouveau", 2), 4);
    let c = s.snapshot(4).character.unwrap();
    assert_eq!((c.name.as_str(), c.level), ("Nouveau", Some(2)));
    assert_eq!(s.progress().character("Testeur").unwrap().level, Some(3), "l'ancien personnage garde sa progression");
}

#[test]
fn the_first_zone_without_a_login_does_not_reset_the_character() {
    let mut s = state(true);
    s.apply(level("Testeur", 3), 0);
    s.apply(zone("g1_1", 1), 1);
    assert_eq!(s.snapshot(1).character.unwrap().name, "Testeur");
}

#[test]
fn the_first_level_up_after_a_login_adopts_an_unknown_name() {
    let mut s = state(true);
    s.apply(level("Testeur", 3), 0);
    s.apply(ev(LogEvent::Login), 1);
    s.apply(zone("g1_4", 4), 2);
    s.apply(level("Nouveau", 9), 3);
    let c = s.snapshot(3).character.unwrap();
    assert_eq!((c.name.as_str(), c.level), ("Nouveau", Some(9)));
    // Une fois le personnage confirme, les autres joueurs sont de nouveau ignores.
    s.apply(level("Ami", 40), 4);
    assert_eq!(s.snapshot(4).character.unwrap().name, "Nouveau");
}

#[test]
fn history_ending_on_a_new_character_starts_fresh() {
    let mut s = state(true);
    s.seed_from_history(vec![
        LogEvent::LevelUp { name: "Testeur".into(), class: "Moine".into(), level: 3 },
        LogEvent::Zone { level: 2, id: "g1_2".into() },
        LogEvent::GameStart,
        LogEvent::Login,
        LogEvent::Zone { level: 1, id: "g1_1".into() },
    ]);
    let c = s.snapshot(0).character.unwrap();
    assert_eq!((c.name.as_str(), c.level), ("", Some(1)));
}

fn with_passives(s: &mut GameState, n: usize) {
    use compagnon_core::passives::{PassivePoint, PointKind};
    let passives = (1..=n).map(|i| PassivePoint { name: format!("Point {i}"), kind: PointKind::Small, stat: format!("effet {i}"), ..Default::default() }).collect();
    s.set_build(Some(compagnon_core::data::Build { name: "Essai".into(), passives, ..Default::default() }));
}

#[test]
fn the_next_passive_point_follows_what_the_player_says_is_taken() {
    let mut s = state(false);
    with_passives(&mut s, 8);
    assert_eq!(s.snapshot(0).passive.map(|p| p.due), Some(1), "niveau inconnu : le prochain point");
    s.apply(level("Testeur", 3), 0);
    // Niveau 3 : deux points gagnes, aucun declare place.
    let p = s.snapshot(0).passive.unwrap();
    assert_eq!((p.number, p.total, p.due, p.name.as_str(), p.stat.as_str()), (1, 8, 2, "Point 1", "effet 1"));
    assert_eq!(p.next.iter().map(|n| n.name.as_str()).collect::<Vec<_>>(), ["Point 2", "Point 3", "Point 4", "Point 5"]);
    assert!(s.step_passive(1));
    let p = s.snapshot(0).passive.unwrap();
    assert_eq!((p.number, p.due, p.name.as_str()), (2, 1, "Point 2"));
    s.step_passive(1);
    // Tout est place : le suivant est annonce, sans rien a faire pour l'instant.
    let p = s.snapshot(0).passive.unwrap();
    assert_eq!((p.number, p.due, p.name.as_str()), (3, 0, "Point 3"));
    // Un point de quete : le joueur peut avancer au-dela de son niveau.
    s.step_passive(1);
    assert_eq!(s.snapshot(0).passive.unwrap().number, 4);
    s.apply(level("Testeur", 4), 1);
    assert_eq!(s.snapshot(1).passive.unwrap().due, 0, "3 points de niveau, 3 deja places");
    // Retour en arriere, sans passer sous zero.
    s.step_passive(-10);
    let p = s.snapshot(1).passive.unwrap();
    assert_eq!((p.number, p.due), (1, 3));
    assert_eq!(s.progress().character("Testeur").unwrap().passives_taken, 0);
}

#[test]
fn passive_points_end_with_the_build_and_need_one() {
    let mut s = state(false);
    with_passives(&mut s, 2);
    s.apply(level("Testeur", 9), 0);
    s.step_passive(5);
    assert!(s.snapshot(0).passive.is_none(), "le build n'a plus de point a donner");
    assert_eq!(s.progress().character("Testeur").unwrap().passives_taken, 2);
    let mut s = state(true);
    s.apply(level("Testeur", 2), 0);
    assert!(s.snapshot(0).passive.is_none(), "build sans points passifs");
    assert!(!s.step_passive(1));
}

#[test]
fn a_build_made_for_another_class_is_not_shown() {
    let mut s = state(false);
    let mut build = load_build_for_test();
    build.classes = vec!["Monk".into(), "Moine".into()];
    s.set_build(Some(build));
    s.apply(level("Testeur", 4), 0);
    assert!(s.snapshot(0).build_step.is_some(), "Moine : le build s'applique");
    s.apply(ev(LogEvent::Login), 1);
    s.apply(ev(LogEvent::LevelUp { name: "Autre".into(), class: "Mercenaire".into(), level: 2 }), 2);
    let snap = s.snapshot(2);
    assert!(snap.build_step.is_none() && snap.build_name.is_none(), "Mercenaire : pas le build du moine");
}

fn load_build_for_test() -> compagnon_core::data::Build {
    let d = tempfile::tempdir().unwrap();
    write_data(d.path());
    load_build(&d.path().join("build.json")).unwrap()
}

#[test]
fn a_character_recreated_under_the_same_name_starts_over() {
    let mut s = state(false);
    s.apply(level("Testeur", 3), 0);
    s.apply(zone("g1_2", 2), 1);
    s.apply(zone("g1_4", 4), 2);
    assert_eq!(s.snapshot(2).chapters.len(), 2, "deux zones visitees");
    // Supprime puis recree avec une autre classe : meme nom, mais tout repart de zero.
    s.apply(ev(LogEvent::Login), 3);
    s.apply(zone("g1_1", 1), 4);
    s.apply(ev(LogEvent::LevelUp { name: "Testeur".into(), class: "Mercenaire".into(), level: 2 }), 5);
    let snap = s.snapshot(5);
    let c = snap.character.unwrap();
    assert_eq!((c.name.as_str(), c.class.as_str(), c.level), ("Testeur", "Mercenaire", Some(2)));
    assert_eq!(snap.chapters.len(), 1, "le recit de l'ancien personnage ne doit pas revenir");
    assert!(s.apply(zone("g1_4", 4), 6).contains(&Alert::Perm), "zone a redecouvrir");
}

#[test]
fn a_whois_at_a_lower_level_does_not_erase_progress() {
    let mut s = state(false);
    s.apply(level("Testeur", 5), 0);
    s.apply(zone("g1_4", 4), 1);
    s.apply(level("Testeur", 6), 2);
    assert_eq!(s.snapshot(2).chapters.len(), 1, "une zone visitee");
}

fn shorts(s: &GameState) -> Vec<String> {
    s.snapshot(0).chapters.iter().map(|c| c.short["us"].clone()).collect()
}

#[test]
fn a_skipped_zone_has_no_chapter() {
    let mut s = state(false);
    s.apply(level("Testeur", 4), 0);
    s.apply(zone("g1_1", 1), 1);
    s.apply(zone("g1_2", 2), 2);
    // La Taniere boueuse (g1_3) est facultative : le joueur passe directement au Grelbois.
    s.apply(zone("g1_4", 4), 3);
    assert_eq!(shorts(&s), ["S1", "S2", "S4"], "le recit d'une zone jamais visitee ne doit pas apparaitre");
}

#[test]
fn a_zone_visited_later_out_of_order_gets_its_chapter_in_campaign_order() {
    let mut s = state(false);
    s.apply(level("Testeur", 4), 0);
    s.apply(zone("g1_4", 4), 1);
    assert_eq!(shorts(&s), ["S4"]);
    let alerts = s.apply(zone("g1_2", 2), 2);
    assert!(alerts.contains(&Alert::Lore), "un nouveau recit, meme plus ancien dans la campagne, est signale");
    assert_eq!(shorts(&s), ["S2", "S4"]);
    s.apply(zone("g1_3", 3), 3);
    assert_eq!(shorts(&s), ["S2", "S3", "S4"]);
    assert!(!s.apply(zone("g1_2", 2), 4).contains(&Alert::Lore), "zone deja visitee : rien de nouveau");
}

#[test]
fn the_current_chapter_is_the_one_of_the_zone_just_entered() {
    let mut s = state(false);
    s.apply(level("Testeur", 4), 0);
    s.apply(zone("g1_4", 4), 1);
    s.apply(zone("g1_2", 2), 2);
    let snap = s.snapshot(3);
    assert_eq!(snap.chapters.len(), 2);
    assert_eq!(snap.current_chapter, Some(0), "le recit de g1_2, pas le dernier de la campagne");
    s.apply(zone("g1_4", 4), 4);
    assert_eq!(s.snapshot(5).current_chapter, Some(1));
}

#[test]
fn a_first_visit_is_signalled_once_and_the_snapshot_names_the_story_zone() {
    let mut s = state(false);
    s.apply(level("Testeur", 4), 0);
    assert!(s.apply(zone("g1_2", 2), 1).contains(&Alert::First), "premiere entree dans la zone");
    assert_eq!(s.snapshot(2).story_zone.as_deref(), Some("g1_2"));
    s.apply(zone("g1_3", 3), 3);
    assert!(!s.apply(zone("g1_2", 2), 4).contains(&Alert::First), "deja visitee");
    assert_eq!(s.snapshot(5).story_zone.as_deref(), Some("g1_2"));
}

#[test]
fn the_snapshot_counts_deaths_in_the_zone_and_places_the_build_step() {
    let mut s = state(true);
    s.apply(level("Testeur", 4), 0);
    s.apply(zone("g1_2", 2), 1);
    s.apply(death("Testeur"), 2);
    s.apply(death("Testeur"), 3);
    let snap = s.snapshot(4);
    assert_eq!(snap.zone_deaths, 2);
    let step = snap.build_step.expect("un palier a venir");
    assert!(step.index >= 1 && step.index <= step.count, "{} / {}", step.index, step.count);
    s.apply(zone("g1_3", 3), 5);
    assert_eq!(s.snapshot(6).zone_deaths, 0);
}

#[test]
fn the_player_can_say_which_character_is_played() {
    let mut s = state(false);
    s.apply(level("Alpha", 12), 0);
    s.apply(level("Alpha", 13), 1);
    s.choose_character("Beta");
    assert_eq!(s.snapshot(2).character.map(|c| c.name), Some("Beta".to_string()));
    assert_eq!(s.progress().last_character.as_deref(), Some("Beta"));
    // Un personnage connu retrouve son niveau.
    s.choose_character("Alpha");
    assert_eq!(s.snapshot(3).character.and_then(|c| c.level), Some(13));
    // « Autre / nouveau » : personne n'est suivi, la premiere montee de niveau nommera le personnage.
    s.choose_character("");
    s.apply(level("Gamma", 2), 4);
    assert_eq!(s.snapshot(5).character.map(|c| c.name), Some("Gamma".to_string()));
    assert_eq!(s.known_characters().iter().map(|c| c.0.as_str()).collect::<Vec<_>>(), vec!["Alpha", "Beta", "Gamma"]);
}

#[test]
fn a_forgotten_character_leaves_the_list() {
    let mut s = state(false);
    s.apply(level("Alpha", 12), 0);
    s.choose_character("Beta");
    s.forget_character("Alpha");
    assert_eq!(s.known_characters().len(), 1);
    s.forget_character("Beta");
    assert!(s.known_characters().is_empty());
    assert_eq!(s.snapshot(1).character.map(|c| c.name).filter(|n| !n.is_empty()), None);
}

#[test]
fn each_chapter_names_its_zone() {
    let mut s = state(false);
    s.apply(level("Testeur", 4), 0);
    s.apply(zone("g1_2", 2), 1);
    let snap = s.snapshot(2);
    assert_eq!(snap.chapters.last().map(|c| c.zone.as_str()), Some("g1_2"));
}

#[test]
fn the_player_can_tick_a_step_off_and_come_back() {
    let mut s = state(true);
    s.apply(level("Testeur", 6), 0);
    let first = s.snapshot(1).build_step.expect("un palier");
    assert!(!first.undo);
    assert!(s.step_build(1));
    let second = s.snapshot(2).build_step.expect("le palier suivant");
    assert!(second.level > first.level && second.undo);
    assert!(s.step_build(-1));
    assert_eq!(s.snapshot(3).build_step.map(|b| b.level), Some(first.level));
}

fn up(name: &str, n: u32) -> LogEvent {
    LogEvent::LevelUp { name: name.into(), class: "Moine".into(), level: n }
}

#[test]
fn reading_the_old_log_again_keeps_everything_that_was_ticked() {
    let mut s = state(true);
    with_passives(&mut s, 8);
    s.apply(level("Testeur", 3), 0);
    s.apply(level("Testeur", 4), 0);
    s.apply(zone("g1_4", 4), 1);
    s.step_passive(1);
    assert!(s.quest_done("g1_4:0"));
    // Au lancement suivant, le journal repasse par d'anciens niveaux.
    s.seed_from_history(vec![up("Testeur", 2), up("Testeur", 3), up("Testeur", 4)]);
    let c = s.progress().character("Testeur").unwrap();
    assert_eq!((c.level, c.passives_taken, c.quests_done.len()), (Some(4), 1, 1));
    assert!(c.visited.iter().any(|z| z == "g1_4"));
}

#[test]
fn a_quest_reward_is_ticked_hidden_and_can_come_back() {
    let mut s = state(true);
    s.apply(level("Testeur", 4), 0);
    s.apply(zone("g1_4", 4), 1);
    assert_eq!(s.snapshot(1).tips[0].key, "g1_4:0");
    assert!(s.quest_done("g1_4:0"));
    assert!(!s.quest_done("g1_4:0"), "deja cochee");
    assert!(!s.quest_done("nulle_part:0"), "inconnue");
    let snap = s.snapshot(2);
    assert!(snap.tips.is_empty());
    assert_eq!((snap.checks.quests.done, snap.checks.quests.total), (1, 1));
    assert!(s.step_quest(-1));
    assert_eq!(s.snapshot(3).tips.len(), 1);
    assert!(s.step_quest(1));
    assert!(!s.step_quest(1), "plus rien a cocher");
}

#[test]
fn ascendancy_points_are_offered_after_a_trial_until_the_next_fight() {
    use compagnon_core::passives::{PassivePoint, PointKind};
    let mut s = state(false);
    let ascendancy = (1..=4).map(|i| PassivePoint { name: format!("Asc {i}"), kind: PointKind::Small, ..Default::default() }).collect();
    s.set_build(Some(compagnon_core::data::Build { name: "Essai".into(), ascendancy, ..Default::default() }));
    s.apply(level("Testeur", 20), 0);
    let offered = |s: &GameState| s.snapshot(0).ascend.map(|a| (a.number, a.offered));
    assert_eq!(offered(&s), Some((1, false)));
    s.apply(zone("g2_13", 22), 1);
    s.apply(zone("g1_town", 0), 2);
    assert_eq!(offered(&s), Some((1, true)), "sortie de l'epreuve");
    let due = |s: &GameState| s.snapshot(0).ascend.map(|a| a.due);
    assert_eq!(due(&s), Some(2));
    assert_eq!(serde_json::to_value(s.snapshot(0)).unwrap()["ascend"]["due"], 2);
    s.step_ascend(1);
    assert_eq!(offered(&s), Some((2, true)), "deux points par epreuve");
    assert_eq!(due(&s), Some(1));
    s.step_ascend(1);
    assert_eq!(due(&s), Some(0));
    assert_eq!(offered(&s), Some((3, false)));
    // Sans reponse, la proposition s'en va au combat suivant sans rien cocher.
    s.apply(zone("g2_13", 22), 3);
    s.apply(zone("g1_town", 0), 4);
    s.apply(zone("g1_4", 4), 5);
    assert_eq!(offered(&s), Some((3, false)));
    s.apply(zone("g2_13", 22), 6);
    s.apply(zone("g1_town", 0), 7);
    assert!(s.dismiss_ascend());
    assert_eq!(offered(&s), Some((3, false)), "pas reussi");
    assert!(s.step_ascend(-1));
    assert_eq!(s.snapshot(8).checks.ascend.done, 1);
}

#[test]
fn skills_are_listed_everywhere_and_town_is_told() {
    use compagnon_core::data::SkillGroup;
    let mut s = state(false);
    let sk = |level, name: &str| SkillGroup { level, name: name.into(), supports: vec!["Loyalty".into()] };
    s.set_build(Some(compagnon_core::data::Build { name: "Essai".into(), skills: vec![sk(1, "A"), sk(30, "B"), sk(0, "C")], ..Default::default() }));
    s.apply(level("Testeur", 5), 0);
    s.apply(zone("g1_town", 0), 1);
    assert!(s.snapshot(1).town);
    assert_eq!(s.snapshot(1).skills.iter().map(|x| x.name.clone()).collect::<Vec<_>>(), ["A"]);
    s.apply(zone("g1_4", 4), 2);
    assert_eq!(s.snapshot(2).skills.len(), 1);
    assert!(!s.snapshot(2).town);
}

fn with_tree_build(s: &mut GameState, n: usize) {
    use compagnon_core::passives::{PassivePoint, PointKind};
    let passives = (1..=n).map(|i| PassivePoint { id: format!("p{i}"), name: format!("Point {i}"), kind: PointKind::Small, stat: String::new() }).collect();
    s.set_build(Some(compagnon_core::data::Build { name: "Essai".into(), passives, ..Default::default() }));
}
fn alloc(id: &str, taken: bool) -> TailItem {
    ev(LogEvent::Passive { id: id.into(), taken })
}
fn shown(s: &GameState) -> Option<(u32, u32, String)> {
    s.snapshot(0).passive.map(|p| (p.number, p.due, p.name))
}

#[test]
fn the_passive_panel_is_wanted_only_while_the_tree_is_open() {
    let mut s = state(false);
    s.apply(zone("g1_2", 2), 0);
    assert!(!s.snapshot(0).tree_open);
    s.apply(ev(LogEvent::Panel), 1);
    assert!(s.snapshot(1).tree_open, "ecran plein ouvert");
    s.apply(ev(LogEvent::SceneName("La Clairière".into())), 2);
    assert!(!s.snapshot(2).tree_open, "retour au monde");
    s.apply(ev(LogEvent::Panel), 3);
    s.apply(zone("g1_3", 3), 4);
    assert!(!s.snapshot(4).tree_open, "une nouvelle zone ferme tout");
    s.apply(alloc("p1", true), 5);
    assert!(s.snapshot(5).tree_open, "un point pose : l'arbre est ouvert");
    s.apply(ev(LogEvent::Login), 6);
    assert!(!s.snapshot(6).tree_open);
}

#[test]
fn points_placed_in_game_tick_themselves_and_a_refund_brings_them_back() {
    let mut s = state(false);
    with_tree_build(&mut s, 6);
    s.apply(level("Testeur", 4), 0);
    assert_eq!(shown(&s), Some((1, 3, "Point 1".into())));
    s.apply(alloc("p1", true), 1);
    s.apply(alloc("p2", true), 2);
    assert_eq!(shown(&s), Some((3, 1, "Point 3".into())));
    assert_eq!(s.snapshot(2).checks.passives.done, 2);
    // Un point hors du build ne fait pas avancer.
    s.apply(alloc("ailleurs", true), 3);
    assert_eq!(shown(&s).map(|p| p.0), Some(3));
    // Rendu : il redevient le point a prendre.
    s.apply(alloc("p1", false), 4);
    assert_eq!(shown(&s), Some((1, 2, "Point 1".into())));
    let next: Vec<String> = s.snapshot(4).passive.unwrap().next.into_iter().map(|p| p.name).collect();
    assert_eq!(next, ["Point 3", "Point 4", "Point 5", "Point 6"], "le point deja pris n'est plus annonce");
}

#[test]
fn points_taken_before_the_app_are_ticked_by_hand_and_undone() {
    let mut s = state(false);
    with_tree_build(&mut s, 4);
    s.apply(level("Testeur", 5), 0);
    s.apply(alloc("p2", true), 1);
    assert!(s.step_passive(1), "le point 1 coche a la main");
    assert_eq!(shown(&s).map(|p| p.0), Some(3));
    assert!(s.step_passive(-1), "le dernier point du build pris est defait");
    assert_eq!(shown(&s).map(|p| p.0), Some(2));
    s.step_passive(10);
    assert_eq!(s.snapshot(0).passive, None, "tout le build est pris");
    assert!(!s.step_passive(1));
}

#[test]
fn the_old_log_brings_placed_points_and_a_later_refund_wins() {
    let mut s = state(false);
    with_tree_build(&mut s, 4);
    s.apply(level("Testeur", 4), 0);
    s.step_passive(1);
    s.seed_from_history(vec![
        up("Testeur", 2),
        LogEvent::Passive { id: "p2".into(), taken: true },
        up("Testeur", 3),
        LogEvent::Passive { id: "p3".into(), taken: true },
        LogEvent::Passive { id: "p2".into(), taken: false },
        up("Testeur", 4),
    ]);
    assert_eq!(s.snapshot(0).checks.passives.done, 2, "p1 coche a la main, p3 pose ; p2 rendu");
    assert_eq!(shown(&s).map(|p| p.2), Some("Point 2".into()));
    assert!(!s.snapshot(0).tree_open, "l'ancien journal n'ouvre rien");
}

#[test]
fn points_placed_before_the_character_is_named_follow_it() {
    let mut s = state(false);
    with_tree_build(&mut s, 4);
    s.apply(alloc("p1", true), 0);
    s.apply(level("Testeur", 3), 1);
    assert_eq!(shown(&s).map(|p| p.0), Some(2));
}

#[test]
fn opening_the_tree_is_announced_once() {
    let mut s = state(false);
    s.apply(zone("g1_2", 2), 0);
    assert!(s.apply(ev(LogEvent::Panel), 1).contains(&Alert::Tree));
    assert!(!s.apply(alloc("p1", true), 2).contains(&Alert::Tree), "deja ouvert");
    s.apply(ev(LogEvent::SceneName("La Clairière".into())), 3);
    assert!(s.apply(alloc("p2", true), 4).contains(&Alert::Tree), "un point pose rouvre");
}

#[test]
fn the_shop_blocks_until_a_real_zone_and_each_on_screen_keyboard_is_counted() {
    let mut s = state(false);
    s.apply(zone("g1_2", 2), 1);
    assert!(!s.snapshot(9).shop);
    s.apply(ev(LogEvent::Shop), 2);
    assert!(s.snapshot(9).shop);
    s.apply(ev(LogEvent::SceneName("Campement".into())), 3);
    assert!(!s.snapshot(9).shop, "retour dans une vraie zone");
    s.apply(ev(LogEvent::Panel), 4);
    assert!(s.snapshot(9).shop, "(unknown) : un ecran que le journal ne nomme pas");
    s.apply(zone("g1_3", 3), 5);
    assert!(!s.snapshot(9).shop);
    let n = s.snapshot(9).virtual_keyboards;
    s.apply(ev(LogEvent::VirtualKeyboard), 6);
    assert_eq!(s.snapshot(9).virtual_keyboards, n + 1);
    let json = serde_json::to_value(s.snapshot(9)).unwrap();
    assert!(json.get("shop").is_none() && json.get("virtualKeyboards").is_none(), "rien de cela ne part vers les pages");
}

// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Le joueur est-il en jeu ? On le deduit du journal, pour demander quel personnage il joue a son arrivee, et seulement la.

use crate::logline::LogEvent;

/// Sans ligne de fin de chargement, on considere le joueur arrive apres ce delai (secondes).
const LOADING_MAX: u64 = 20;

#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub enum Presence {
    /// Jeu ferme, ecran titre ou ecran des personnages.
    #[default]
    Out,
    /// Un personnage vient d'etre lance : premiere zone en cours de chargement, depuis cet instant.
    Loading(u64),
    In,
}

impl Presence {
    /// Rend vrai quand le joueur vient d'arriver en jeu (pas a chaque changement de zone).
    pub fn feed(&mut self, event: &LogEvent, now: u64) -> bool {
        match event {
            // Le retour a l'ecran des personnages repasse par le serveur de comptes.
            LogEvent::GameStart | LogEvent::Login | LogEvent::Disconnected => *self = Presence::Out,
            LogEvent::Zone { .. } if *self == Presence::Out => *self = Presence::Loading(now),
            LogEvent::Loaded if matches!(self, Presence::Loading(_)) => {
                *self = Presence::In;
                return true;
            }
            _ => {}
        }
        false
    }

    /// Filet de securite : le chargement dure trop longtemps, sa fin a du nous echapper.
    pub fn overdue(&mut self, now: u64) -> bool {
        let late = matches!(*self, Presence::Loading(since) if now.saturating_sub(since) >= LOADING_MAX);
        if late {
            *self = Presence::In;
        }
        late
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn zone() -> LogEvent {
        LogEvent::Zone { level: 15, id: "g1_town".into() }
    }

    #[test]
    fn asks_once_the_first_zone_is_loaded_then_never_for_a_zone_change() {
        let mut p = Presence::default();
        assert!(!p.feed(&LogEvent::GameStart, 0) && !p.feed(&LogEvent::Login, 1) && !p.feed(&zone(), 2));
        assert!(p.feed(&LogEvent::Loaded, 5));
        assert!(!p.feed(&zone(), 60) && !p.feed(&LogEvent::Loaded, 62));
    }

    #[test]
    fn asks_again_after_the_character_screen_or_a_disconnection() {
        for out in [LogEvent::Login, LogEvent::Disconnected, LogEvent::GameStart] {
            let mut p = Presence::In;
            assert!(!p.feed(&out, 1));
            assert_eq!(p, Presence::Out);
            assert!(!p.feed(&zone(), 2));
            assert!(p.feed(&LogEvent::Loaded, 3));
        }
    }

    #[test]
    fn a_missing_end_of_loading_does_not_block_the_question() {
        let mut p = Presence::default();
        assert!(!p.overdue(100), "hors jeu : rien a demander");
        p.feed(&zone(), 100);
        assert!(!p.overdue(119));
        assert!(p.overdue(120));
        assert!(!p.overdue(200), "une seule fois");
    }
}

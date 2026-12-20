// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Jeu en plein ecran : rien ne peut s'afficher par-dessus, et il se reduit des qu'une de nos fenetres s'ouvre.
//! On le dit au joueur ; tutoriel et choix du personnage attendent qu'il ait change de mode.

use std::time::Duration;

/// Temps laisse au jeu pour se reduire apres l'ouverture d'une de nos fenetres.
const SHRINK: Duration = Duration::from_secs(4);

/// Ce qu'on sait du mode d'affichage du jeu.
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
enum Full {
    #[default]
    No,
    /// Windows signale un plein ecran exclusif : il dira aussi quand c'est fini.
    Told,
    /// Le jeu s'est reduit a l'ouverture de notre fenetre : seul le joueur peut dire que c'est regle.
    Guessed,
}

#[derive(Debug, Default, PartialEq, Eq)]
pub struct Screen {
    full: Full,
    warned: bool,
}

/// Ce qui vient d'etre observe.
#[derive(Default, Clone, Copy)]
pub struct Seen {
    /// Le jeu est au premier plan.
    pub front: bool,
    /// Windows signale un plein ecran exclusif.
    pub exclusive: bool,
    /// Le jeu s'est reduit juste apres l'ouverture d'une de nos fenetres.
    pub reduced: bool,
    /// Le tutoriel ou la question attend de s'ouvrir.
    pub due: bool,
    /// Le joueur a clique « C'est fait ».
    pub retry: bool,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Act {
    Nothing,
    /// Ouvrir le tutoriel ou la question.
    Ask,
    /// Montrer le message.
    Warn,
    /// Fermer ce qui vient de s'ouvrir, et montrer le message a la place.
    Replace,
    /// Le mode a change : fermer le message.
    Clear,
}

/// Le jeu s'est-il reduit a cause de notre fenetre, ouverte depuis `since` ?
pub fn shrunk(since: Option<Duration>, minimized: bool) -> bool {
    // Windows met alors n'importe quelle fenetre devant : on ne regarde que le jeu.
    minimized && since.is_some_and(|t| t < SHRINK)
}

impl Screen {
    pub fn next(&mut self, s: Seen) -> Act {
        if s.retry {
            *self = Screen::default();
        }
        if s.front && s.exclusive {
            self.full = Full::Told;
        } else if s.front && self.full == Full::Told {
            *self = Screen::default();
            return Act::Clear;
        }
        if s.reduced && self.full == Full::No {
            *self = Screen { full: Full::Guessed, warned: true };
            return Act::Replace;
        }
        match self.full {
            Full::No if s.front && s.due => Act::Ask,
            Full::Told | Full::Guessed if s.front && s.due && !self.warned => {
                self.warned = true;
                Act::Warn
            }
            _ => Act::Nothing,
        }
    }

    /// Retour a l'ecran des personnages : a la prochaine arrivee, on regarde de nouveau.
    pub fn reset(&mut self) {
        *self = Screen::default();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DUE: Seen = Seen { front: true, exclusive: false, reduced: false, due: true, retry: false };

    #[test]
    fn a_windowed_game_opens_the_tutorial_straight_away() {
        let mut s = Screen::default();
        assert_eq!(s.next(Seen { front: false, ..DUE }), Act::Nothing, "le joueur est ailleurs");
        assert_eq!(s.next(DUE), Act::Ask);
        assert_eq!(s.next(Seen { due: false, ..DUE }), Act::Nothing);
    }

    #[test]
    fn exclusive_fullscreen_warns_once_then_the_tutorial_follows_the_change_of_mode() {
        let mut s = Screen::default();
        let full = Seen { exclusive: true, ..DUE };
        assert_eq!(s.next(full), Act::Warn);
        assert_eq!(s.next(Seen { front: false, ..DUE }), Act::Nothing, "jeu reduit : rien n'est regle");
        assert_eq!(s.next(full), Act::Nothing, "revenu en jeu : on ne le reduit pas une deuxieme fois");
        assert_eq!(s.next(DUE), Act::Clear);
        assert_eq!(s.next(DUE), Act::Ask);
    }

    #[test]
    fn a_game_that_shrinks_gets_the_message_instead_and_waits_for_the_player() {
        let mut s = Screen::default();
        assert_eq!(s.next(DUE), Act::Ask);
        assert_eq!(s.next(Seen { front: false, reduced: true, due: false, ..DUE }), Act::Replace);
        assert_eq!(s.next(DUE), Act::Nothing, "le temps qu'il aille dans les options");
        assert_eq!(s.next(Seen { retry: true, front: false, ..DUE }), Act::Nothing);
        assert_eq!(s.next(DUE), Act::Ask);
    }

    #[test]
    fn a_game_reduced_right_after_our_window_is_in_fullscreen_whatever_windows_puts_in_front() {
        let s = Duration::from_secs;
        assert!(shrunk(Some(s(1)), true));
        assert!(!shrunk(Some(s(1)), false), "fenetre ouverte, jeu toujours la");
        assert!(!shrunk(Some(s(9)), true), "reduit bien plus tard : c'est le joueur");
        assert!(!shrunk(None, true), "rien ne s'est ouvert");
    }

    #[test]
    fn saying_done_too_early_warns_again() {
        let mut s = Screen::default();
        let full = Seen { exclusive: true, ..DUE };
        assert_eq!(s.next(full), Act::Warn);
        assert_eq!(s.next(Seen { retry: true, ..full }), Act::Warn);
        s.reset();
        assert_eq!(s.next(full), Act::Warn, "nouvelle arrivee");
    }
}

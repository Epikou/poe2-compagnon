// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Coeur du compagnon : lecture du journal du jeu et etat de partie. Aucune dependance a l interface.

pub mod advice;
pub mod build_import;
pub mod data;
pub mod journal;
pub mod logline;
pub mod passives;
pub mod planner;
pub mod presence;
pub mod progress;
pub mod state;
pub mod tail;
pub use logline::{parse_line, LogEvent};

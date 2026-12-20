// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Suivi du journal du jeu : on lit ce qui s'ajoute a la fin du fichier, par sondage.
//! Le jeu ecrit dans ce fichier pendant qu'on le lit ; on ne l'ouvre qu'en lecture.

use crate::logline::{parse_line, LogEvent};
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};

/// Au-dela, une ligne sans fin est abandonnee plutot que gardee en memoire.
const MAX_LINE_BYTES: usize = 64 * 1024;
/// Quantite lue au plus par sondage.
const MAX_READ_BYTES: u64 = 8 * 1024 * 1024;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TailItem {
    Event(LogEvent),
    /// Le fichier n'existe pas (ou plus).
    Missing,
    /// Le fichier est (re)devenu lisible apres une absence.
    Found,
}

pub struct LogTail {
    path: PathBuf,
    /// Position de lecture ; `None` tant que le fichier n'a jamais ete vu.
    pos: Option<u64>,
    /// Le fichier est actuellement illisible (deja signale).
    missing: bool,
    /// Debut d'une ligne dont la fin n'est pas encore ecrite.
    pending: Vec<u8>,
    /// On jette tout jusqu'au prochain saut de ligne (ligne trop longue).
    skipping: bool,
}

fn open(path: &Path) -> Option<File> {
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        // Lecture partagee : ne gene ni l'ecriture ni la suppression par le jeu.
        std::fs::OpenOptions::new().read(true).share_mode(0x1 | 0x2 | 0x4).open(path).ok()
    }
    #[cfg(not(windows))]
    {
        File::open(path).ok()
    }
}

impl LogTail {
    /// Commence a la fin du fichier : le passe se lit avec [`LogTail::history`].
    pub fn new(path: PathBuf) -> Self {
        let pos = open(&path).and_then(|f| f.metadata().ok()).map(|m| m.len());
        LogTail { path, pos, missing: false, pending: Vec::new(), skipping: false }
    }

    pub fn path(&self) -> &Path {
        &self.path
    }

    /// A appeler regulierement. Ne panique jamais, quel que soit l'etat du fichier.
    pub fn poll(&mut self) -> Vec<TailItem> {
        let mut out = Vec::new();
        let Some(mut file) = open(&self.path) else {
            // On garde la position : si le fichier revient tel quel, rien n'est rejoue.
            self.pending.clear();
            self.skipping = false;
            if !self.missing {
                self.missing = true;
                out.push(TailItem::Missing);
            }
            return out;
        };
        // Taille illisible : on reessaiera au prochain sondage, sans rien conclure.
        let Ok(len) = file.metadata().map(|m| m.len()) else { return out };
        if self.missing {
            out.push(TailItem::Found);
        }
        self.missing = false;
        // Fichier jamais vu : nouvelle session, on le lit depuis le debut.
        let mut pos = self.pos.unwrap_or(0);
        if len < pos {
            // Fichier vide ou recree : on repart du debut.
            pos = 0;
            self.pending.clear();
            self.skipping = false;
        }
        if len > pos && file.seek(SeekFrom::Start(pos)).is_ok() {
            let mut buf = Vec::new();
            let want = (len - pos).min(MAX_READ_BYTES);
            if file.take(want).read_to_end(&mut buf).is_ok() {
                pos += buf.len() as u64;
                self.feed(&buf, &mut out);
            }
        }
        self.pos = Some(pos);
        out
    }

    fn feed(&mut self, buf: &[u8], out: &mut Vec<TailItem>) {
        for chunk in buf.split_inclusive(|b| *b == b'\n') {
            let complete = chunk.last() == Some(&b'\n');
            if self.skipping {
                if complete {
                    self.skipping = false;
                }
                continue;
            }
            self.pending.extend_from_slice(chunk);
            if complete {
                if let Some(ev) = parse_line(&String::from_utf8_lossy(&self.pending)) {
                    out.push(TailItem::Event(ev));
                }
                self.pending.clear();
            } else if self.pending.len() > MAX_LINE_BYTES {
                self.pending.clear();
                self.skipping = true;
            }
        }
    }

    /// Relit les `max_bytes` derniers octets du fichier existant, pour retrouver l'etat au demarrage.
    pub fn history(path: &Path, max_bytes: u64) -> Vec<LogEvent> {
        let Some(mut file) = open(path) else { return Vec::new() };
        let len = file.metadata().map(|m| m.len()).unwrap_or(0);
        let start = len.saturating_sub(max_bytes);
        if file.seek(SeekFrom::Start(start)).is_err() {
            return Vec::new();
        }
        let mut buf = Vec::new();
        if file.take(max_bytes).read_to_end(&mut buf).is_err() {
            return Vec::new();
        }
        let text = String::from_utf8_lossy(&buf);
        let mut lines = text.lines();
        if start > 0 {
            lines.next(); // premiere ligne coupee
        }
        lines.filter_map(parse_line).collect()
    }
}

// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Le lecteur media : sa fenetre (qui recoit les clics, contrairement aux panneaux), les fichiers du PC qu'il lit, la telecommande de Spotify.
//! Rien n'est envoye au jeu, rien n'est lu de sa memoire ni de ses fichiers ; le son du jeu n'est jamais touche (aucun melangeur).

use serde::Serialize;
use std::collections::BTreeSet;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};

pub const LABEL: &str = "media";

/// Ce que le lecteur sait jouer depuis le PC.
const EXTENSIONS: [&str; 12] = ["mp3", "ogg", "opus", "wav", "flac", "m4a", "aac", "webm", "mp4", "m4v", "mkv", "mov"];
/// Au-dela, un dossier n'est lu qu'en partie.
const MAX_FILES: usize = 2000;

/// Dossiers que le joueur a donnes au lecteur : seuls leurs fichiers sont servis.
static FOLDERS: Mutex<BTreeSet<PathBuf>> = Mutex::new(BTreeSet::new());

fn playable(p: &Path) -> bool {
    p.extension().and_then(|e| e.to_str()).is_some_and(|e| EXTENSIONS.contains(&e.to_ascii_lowercase().as_str()))
}

/// Les fichiers lisibles d'un dossier (sans ses sous-dossiers), dans l'ordre des noms. Le dossier est retenu pour etre servi.
fn files_in(dir: &Path) -> Result<Vec<String>, String> {
    let dir = dir.canonicalize().map_err(|_| "dossier introuvable".to_string())?;
    let mut out: Vec<PathBuf> = std::fs::read_dir(&dir).map_err(|e| e.to_string())?.filter_map(Result::ok).map(|e| e.path()).filter(|p| p.is_file() && playable(p)).collect();
    out.sort();
    out.truncate(MAX_FILES);
    FOLDERS.lock().unwrap_or_else(|p| p.into_inner()).insert(dir);
    Ok(out.into_iter().map(|p| p.to_string_lossy().into_owned()).collect())
}

#[tauri::command]
pub fn media_files(dir: String) -> Result<Vec<String>, String> {
    files_in(Path::new(dir.trim().trim_matches('"')))
}

/// Un fichier peut-il etre servi ? Seulement un fichier lisible d'un dossier donne par le joueur.
fn allowed(p: &Path) -> Option<PathBuf> {
    let p = p.canonicalize().ok()?;
    let parent = p.parent()?;
    (playable(&p) && FOLDERS.lock().unwrap_or_else(|x| x.into_inner()).contains(parent)).then_some(p)
}

/// `bytes=debut-fin` : la partie demandee, bornee au fichier. `None` : tout le fichier.
fn range(header: Option<&str>, len: u64) -> Option<(u64, u64)> {
    let spec = header?.strip_prefix("bytes=")?;
    let (a, b) = spec.split_once('-')?;
    if len == 0 {
        return None;
    }
    let (start, end) = match (a.trim().parse::<u64>().ok(), b.trim().parse::<u64>().ok()) {
        (Some(s), Some(e)) => (s, e.min(len - 1)),
        (Some(s), None) => (s, len - 1),
        (None, Some(n)) => (len.saturating_sub(n), len - 1),
        (None, None) => return None,
    };
    (start <= end && start < len).then_some((start, end))
}

fn mime(p: &Path) -> &'static str {
    match p.extension().and_then(|e| e.to_str()).map(str::to_ascii_lowercase).as_deref() {
        Some("mp3") => "audio/mpeg",
        Some("ogg" | "opus") => "audio/ogg",
        Some("wav") => "audio/wav",
        Some("flac") => "audio/flac",
        Some("m4a" | "aac") => "audio/mp4",
        Some("webm") => "video/webm",
        Some("mkv") => "video/x-matroska",
        Some("mov") => "video/quicktime",
        _ => "video/mp4",
    }
}

/// Le protocole « media » : http(s)://media.localhost/<chemin encode>. Par morceaux, pour avancer dans un long fichier.
pub fn serve(request: &tauri::http::Request<Vec<u8>>) -> tauri::http::Response<Vec<u8>> {
    use std::io::{Read, Seek, SeekFrom};
    let refuse = |code: u16| tauri::http::Response::builder().status(code).body(Vec::new()).unwrap_or_default();
    let raw = request.uri().path().trim_start_matches('/');
    let Ok(decoded) = percent_decode(raw) else { return refuse(400) };
    let Some(path) = allowed(Path::new(&decoded)) else { return refuse(403) };
    let Ok(mut f) = std::fs::File::open(&path) else { return refuse(404) };
    let len = f.metadata().map(|m| m.len()).unwrap_or(0);
    let asked = range(request.headers().get("range").and_then(|v| v.to_str().ok()), len);
    // Un morceau a la fois : assez pour lire sans attendre, sans tout charger.
    const CHUNK: u64 = 4 * 1024 * 1024;
    let (start, end) = asked.map_or((0, len.saturating_sub(1).min(CHUNK - 1)), |(s, e)| (s, e.min(s + CHUNK - 1)));
    let mut buf = vec![0; usize::try_from(end + 1 - start).unwrap_or(0)];
    if f.seek(SeekFrom::Start(start)).is_err() || f.read_exact(&mut buf).is_err() {
        return refuse(500);
    }
    tauri::http::Response::builder()
        .status(if asked.is_some() || end + 1 < len { 206 } else { 200 })
        .header("Content-Type", mime(&path))
        .header("Accept-Ranges", "bytes")
        .header("Content-Range", format!("bytes {start}-{end}/{len}"))
        .header("Access-Control-Allow-Origin", "*")
        .body(buf)
        .unwrap_or_default()
}

fn percent_decode(s: &str) -> Result<String, ()> {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' {
            let h = std::str::from_utf8(b.get(i + 1..i + 3).ok_or(())?).map_err(|_| ())?;
            out.push(u8::from_str_radix(h, 16).map_err(|_| ())?);
            i += 3;
        } else {
            out.push(b[i]);
            i += 1;
        }
    }
    String::from_utf8(out).map_err(|_| ())
}

// ---------- la telecommande de Spotify : ce que Windows montre du lecteur en cours ----------
#[derive(Serialize, Default, Debug, PartialEq)]
pub struct Lecture {
    pub app: String,
    pub titre: String,
    pub artiste: String,
    pub joue: bool,
}

#[cfg(windows)]
fn com() {
    use windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED};
    // Deja fait sur ce fil : sans gravite.
    let _ = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };
}

/// La session Spotify vue par Windows, s'il y en a une.
#[cfg(windows)]
fn spotify() -> Result<Option<windows::Media::Control::GlobalSystemMediaTransportControlsSession>, String> {
    use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager as Gestion;
    com();
    let e = |x: windows::core::Error| x.message().to_string();
    let g = Gestion::RequestAsync().map_err(e)?.join().map_err(e)?;
    Ok(g.GetSessions().map_err(e)?.into_iter().find(|s| s.SourceAppUserModelId().map(|h| h.to_string().to_lowercase().contains("spotify")).unwrap_or(false)))
}

#[cfg(windows)]
fn now_playing() -> Result<Option<Lecture>, String> {
    let Some(s) = spotify()? else { return Ok(None) };
    let app = s.SourceAppUserModelId().map(|h| h.to_string()).unwrap_or_default();
    let (titre, artiste) = s.TryGetMediaPropertiesAsync().and_then(|o| o.join()).map_or((String::new(), String::new()), |p| (p.Title().map(|h| h.to_string()).unwrap_or_default(), p.Artist().map(|h| h.to_string()).unwrap_or_default()));
    // 4 : en lecture (GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing)
    let joue = s.GetPlaybackInfo().and_then(|i| i.PlaybackStatus()).is_ok_and(|st| st.0 == 4);
    Ok(Some(Lecture { app, titre, artiste, joue }))
}

#[cfg(windows)]
fn command(action: &str) -> Result<bool, String> {
    let e = |x: windows::core::Error| x.message().to_string();
    let Some(s) = spotify()? else { return Ok(false) };
    let op = match action {
        "toggle" => s.TryTogglePlayPauseAsync(),
        "next" => s.TrySkipNextAsync(),
        "prev" => s.TrySkipPreviousAsync(),
        _ => return Err("action inconnue".into()),
    };
    op.map_err(e)?.join().map_err(e)
}

#[cfg(not(windows))]
fn now_playing() -> Result<Option<Lecture>, String> {
    Ok(None)
}
#[cfg(not(windows))]
fn command(_: &str) -> Result<bool, String> {
    Ok(false)
}

#[tauri::command]
pub async fn media_spotify() -> Result<Option<Lecture>, String> {
    tauri::async_runtime::spawn_blocking(now_playing).await.map_err(|x| x.to_string())?
}
#[tauri::command]
pub async fn media_remote(action: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || command(&action)).await.map_err(|x| x.to_string())?
}

/// Le champ de source du lecteur : la fenetre prend le clavier le temps de taper un lien, puis le rend au jeu.
/// Rien n'est envoye au jeu : on remet seulement sa fenetre devant.
#[tauri::command]
pub fn media_keyboard(app: AppHandle, on: bool) {
    let Some(w) = app.get_webview_window(LABEL) else { return };
    let _ = w.set_focusable(on);
    if on {
        let _ = w.set_focus();
    } else {
        crate::native::focus_game();
    }
}

/// La fenetre du lecteur : creee quand le joueur en a un, fermee sinon. Twitch exige une page en https : elle seule y passe.
pub fn sync(app: &AppHandle, on: bool, ontop: bool) -> Option<WebviewWindow> {
    let have = app.get_webview_window(LABEL);
    if !on {
        if let Some(w) = have {
            let _ = w.destroy();
        }
        return None;
    }
    if have.is_some() {
        return have;
    }
    let built = tauri::WebviewWindowBuilder::new(app, LABEL, tauri::WebviewUrl::App("media.html".into()))
        .title(crate::native::app_name())
        .use_https_scheme(true)
        .inner_size(380.0, 260.0)
        .decorations(false)
        .transparent(true)
        .always_on_top(ontop)
        .skip_taskbar(true)
        .resizable(false)
        .shadow(false)
        .focused(false)
        .focusable(false)
        .visible(false)
        .drag_and_drop(false)
        .additional_browser_args(crate::commands::BROWSER_ARGS)
        .build()
        .ok()?;
    crate::commands::hide_from_switcher(&built);
    Some(built)
}

/// Le jeu vient-il de se fermer ? Seul ce passage met le lecteur en pause ; rien ne le relance jamais.
fn game_closed(was: bool, now: bool) -> bool {
    was && !now
}

/// Surveille le jeu (par le nom de son programme, toutes les 2 secondes) : a sa fermeture, le lecteur se met en pause.
pub fn watch_game(app: AppHandle) {
    std::thread::spawn(move || {
        let mut was = crate::native::game_running();
        loop {
            std::thread::sleep(std::time::Duration::from_secs(2));
            let now = crate::native::game_running();
            if game_closed(was, now) {
                if app.get_webview_window(LABEL).is_some() {
                    let _ = app.emit_to(LABEL, "media-pause", ());
                }
            }
            was = now;
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_player_pauses_only_when_the_game_closes() {
        assert!(game_closed(true, false));
        assert!(!game_closed(false, false) && !game_closed(false, true) && !game_closed(true, true));
    }

    #[test]
    fn only_playable_files_of_a_given_folder_are_served() {
        let dir = std::env::temp_dir().join(format!("compagnon-media-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        for f in ["b.mp3", "a.MP4", "notes.txt"] {
            std::fs::write(dir.join(f), b"x").unwrap();
        }
        let other = std::env::temp_dir().join(format!("compagnon-autre-{}.mp3", std::process::id()));
        std::fs::write(&other, b"x").unwrap();
        assert!(allowed(&dir.join("b.mp3")).is_none(), "dossier pas encore donne");
        let names: Vec<String> = files_in(&dir).unwrap().iter().map(|p| Path::new(p).file_name().unwrap().to_string_lossy().into_owned()).collect();
        assert_eq!(names, ["a.MP4", "b.mp3"]);
        assert!(allowed(&dir.join("b.mp3")).is_some());
        assert!(allowed(&dir.join("notes.txt")).is_none(), "pas un media");
        assert!(allowed(&other).is_none(), "hors des dossiers donnes");
        assert!(allowed(&dir.join("..").join(other.file_name().unwrap())).is_none(), "pas de remontee");
        let _ = std::fs::remove_dir_all(&dir);
        let _ = std::fs::remove_file(&other);
    }

    #[test]
    fn a_range_stays_inside_the_file() {
        assert_eq!(range(Some("bytes=0-"), 100), Some((0, 99)));
        assert_eq!(range(Some("bytes=10-20"), 100), Some((10, 20)));
        assert_eq!(range(Some("bytes=90-500"), 100), Some((90, 99)));
        assert_eq!(range(Some("bytes=-10"), 100), Some((90, 99)));
        assert_eq!(range(Some("bytes=200-"), 100), None);
        assert_eq!(range(None, 100), None);
        assert_eq!(range(Some("octets=1-2"), 100), None);
    }

    #[test]
    fn paths_are_decoded_exactly() {
        assert_eq!(percent_decode("C%3A%5CMusique%5Cun%20titre.mp3").unwrap(), "C:\\Musique\\un titre.mp3");
        assert_eq!(percent_decode("%C3%A9t%C3%A9.ogg").unwrap(), "été.ogg");
        assert!(percent_decode("%Z1").is_err());
    }
}

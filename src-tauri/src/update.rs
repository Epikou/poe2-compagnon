// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Mises a jour depuis GitHub : verification et installation par le module officiel de Tauri.
//! Chaque paquet est signe ; la cle publique est dans `tauri.conf.json`, la cle privee n'est jamais dans le depot.

use crate::commands::Shared;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_updater::{Error, Update, UpdaterExt};

/// Mise a jour trouvee, en attente d'installation.
#[derive(Default)]
pub struct Pending(pub Mutex<Option<Update>>);

/// Code court transmis a l'interface pour une erreur de verification.
pub fn error_code(e: &Error) -> &'static str {
    match e {
        // Aucun fichier de version publie a l'adresse prevue.
        Error::ReleaseNotFound => "no_release",
        _ => "check_failed",
    }
}

async fn find(app: &AppHandle) -> Result<Option<String>, String> {
    // La version dev ne doit jamais se remplacer par la version publiee.
    if crate::native::dev() {
        return Ok(None);
    }
    let updater = app.updater().map_err(|e| error_code(&e).to_string())?;
    let update = updater.check().await.map_err(|e| error_code(&e).to_string())?;
    let version = update.as_ref().map(|u| u.version.clone());
    if let Some(pending) = app.try_state::<Pending>() {
        *pending.0.lock().unwrap_or_else(|p| p.into_inner()) = update;
    }
    if version.is_some() {
        let _ = app.emit("update-available", &version);
    }
    Ok(version)
}

/// Cherche une version plus recente. `None` : deja a jour.
#[tauri::command]
pub async fn check_update(app: AppHandle) -> Result<Option<String>, String> {
    find(&app).await
}

/// Telecharge, verifie la signature et installe la version trouvee, puis relance.
#[tauri::command]
pub async fn install_update(app: AppHandle, pending: State<'_, Pending>) -> Result<(), String> {
    let update = pending.0.lock().unwrap_or_else(|p| p.into_inner()).take();
    let Some(update) = update else { return Err("nothing_pending".into()) };
    update.download_and_install(|_, _| {}, || {}).await.map_err(|_| "install_failed".to_string())?;
    app.restart()
}

/// Verification silencieuse : peu apres le lancement, puis une fois par jour, si le reglage est actif.
pub fn watch(app: AppHandle) {
    if crate::native::dev() {
        return;
    }
    tauri::async_runtime::spawn(async move {
        let mut wait = Duration::from_secs(30);
        loop {
            tokio_sleep(wait).await;
            wait = Duration::from_secs(24 * 3600);
            let enabled = app.try_state::<Shared>().map(|s| s.lock().unwrap_or_else(|p| p.into_inner()).settings.auto_check_updates).unwrap_or(false);
            if enabled {
                let _ = find(&app).await;
            }
        }
    });
}

async fn tokio_sleep(d: Duration) {
    // Attente sur un fil bloquant : evite une dependance directe a l'horloge du moteur asynchrone.
    let _ = tauri::async_runtime::spawn_blocking(move || std::thread::sleep(d)).await;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_missing_release_is_told_apart_from_a_failure() {
        assert_eq!(error_code(&Error::ReleaseNotFound), "no_release");
        assert_eq!(error_code(&Error::EmptyEndpoints), "check_failed");
    }
}

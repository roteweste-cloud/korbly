use futures_util::StreamExt;
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::fs::{self, File};
use std::io::Write;
use std::path::PathBuf;
use std::process::Command;
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FetchManifestResponse {
    pub source: String,
    pub body: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopUpdateProgressEvent {
    pub percent: u32,
    pub downloaded_bytes: u64,
    pub total_bytes: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadUpdateResult {
    pub status: String,
    pub file_path: String,
}

fn build_http_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .user_agent(format!("Korbly-Desktop/{}", env!("CARGO_PKG_VERSION")))
        .timeout(std::time::Duration::from_secs(300))
        .build()
        .map_err(|e| format!("HTTP-Client konnte nicht erstellt werden: {e}"))
}

#[tauri::command]
pub async fn fetch_update_manifest(
    url: String,
    fallback_api_url: Option<String>,
) -> Result<FetchManifestResponse, String> {
    let client = build_http_client()?;

    if let Ok(resp) = client
        .get(&url)
        .header("Accept", "application/json")
        .send()
        .await
    {
        if resp.status().is_success() {
            if let Ok(body) = resp.text().await {
                if !body.trim().is_empty() {
                    return Ok(FetchManifestResponse {
                        source: "manifest".to_string(),
                        body,
                    });
                }
            }
        }
    }

    if let Some(api_url) = fallback_api_url.filter(|u| !u.trim().is_empty()) {
        let resp = client
            .get(&api_url)
            .header("Accept", "application/vnd.github+json")
            .send()
            .await
            .map_err(|e| format!("GitHub-API nicht erreichbar: {e}"))?;

        if !resp.status().is_success() {
            return Err(format!("GitHub-API HTTP {}", resp.status()));
        }
        let body = resp
            .text()
            .await
            .map_err(|e| format!("Antwort konnte nicht gelesen werden: {e}"))?;
        return Ok(FetchManifestResponse {
            source: "github_api".to_string(),
            body,
        });
    }

    Err("Update-Manifest konnte nicht geladen werden.".to_string())
}

#[tauri::command]
pub async fn download_and_launch_windows_update(
    app: AppHandle,
    url: String,
    sha256: Option<String>,
    file_name: String,
    is_portable: bool,
) -> Result<DownloadUpdateResult, String> {
    let client = build_http_client()?;
    let resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Download fehlgeschlagen: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Download-Fehler HTTP {}", resp.status()));
    }

    let total_bytes = resp.content_length().unwrap_or(0);
    let safe_name: String = file_name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '.' || *c == '-' || *c == '_')
        .collect();
    let final_name = if safe_name.is_empty() {
        "Korbly-update.exe".to_string()
    } else {
        safe_name
    };

    let current_exe = std::env::current_exe()
        .map_err(|e| format!("Aktueller Programm-Pfad nicht ermittelbar: {e}"))?;

    let target_path: PathBuf = if is_portable {
        let parent = current_exe
            .parent()
            .ok_or_else(|| "Zielordner für Portable-Update nicht gefunden.".to_string())?;
        parent.join(format!("{final_name}.update"))
    } else {
        let updates_dir = std::env::temp_dir().join("Korbly-Updates");
        fs::create_dir_all(&updates_dir)
            .map_err(|e| format!("Temp-Ordner konnte nicht erstellt werden: {e}"))?;
        updates_dir.join(&final_name)
    };

    let mut file = File::create(&target_path)
        .map_err(|e| format!("Zieldatei konnte nicht erstellt werden: {e}"))?;

    let mut hasher = Sha256::new();
    let mut downloaded: u64 = 0;
    let mut last_percent: u32 = 0;
    let mut stream = resp.bytes_stream();

    while let Some(chunk_res) = stream.next().await {
        let chunk = chunk_res.map_err(|e| {
            let _ = fs::remove_file(&target_path);
            format!("Fehler beim Herunterladen: {e}")
        })?;
        file.write_all(&chunk).map_err(|e| {
            let _ = fs::remove_file(&target_path);
            format!("Schreibfehler: {e}")
        })?;
        hasher.update(&chunk);
        downloaded += chunk.len() as u64;

        let percent = if total_bytes > 0 {
            ((downloaded.saturating_mul(100)) / total_bytes).min(100) as u32
        } else {
            0
        };
        if percent != last_percent || downloaded == total_bytes {
            last_percent = percent;
            let _ = app.emit(
                "desktop-update-progress",
                DesktopUpdateProgressEvent {
                    percent,
                    downloaded_bytes: downloaded,
                    total_bytes,
                },
            );
        }
    }

    file.flush()
        .map_err(|e| format!("Datei konnte nicht abgeschlossen werden: {e}"))?;
    drop(file);

    let computed_sha = hex::encode(hasher.finalize());
    if let Some(expected) = sha256.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        if !computed_sha.eq_ignore_ascii_case(expected) {
            let _ = fs::remove_file(&target_path);
            return Err(format!(
                "SHA-256-Prüfsumme stimmt nicht überein (erwartet {expected}, erhalten {computed_sha})."
            ));
        }
    }

    let target_str = target_path.to_string_lossy().to_string();

    if is_portable {
        launch_portable_swap(&current_exe, &target_path)?;
        let app_clone = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(450));
            app_clone.exit(0);
        });
        return Ok(DownloadUpdateResult {
            status: "portable_restarting".to_string(),
            file_path: target_str,
        });
    }

    Command::new(&target_path)
        .spawn()
        .map_err(|e| format!("Installer konnte nicht gestartet werden: {e}"))?;

    let app_clone = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(500));
        app_clone.exit(0);
    });

    Ok(DownloadUpdateResult {
        status: "installer_launched".to_string(),
        file_path: target_str,
    })
}

fn launch_portable_swap(current_exe: &PathBuf, downloaded_exe: &PathBuf) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;

        let script = format!(
            "ping 127.0.0.1 -n 3 > nul & move /Y \"{}\" \"{}\" > nul & start \"\" \"{}\"",
            downloaded_exe.display(),
            current_exe.display(),
            current_exe.display()
        );
        Command::new("cmd")
            .args(["/C", &script])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Portable-Update-Starter fehlgeschlagen: {e}"))?;
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (current_exe, downloaded_exe);
        Err("Portable-Swap wird nur unter Windows unterstützt.".to_string())
    }
}

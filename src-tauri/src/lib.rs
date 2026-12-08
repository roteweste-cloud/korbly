mod updater;
mod window_state;

use serde::Serialize;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{Emitter, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_deep_link::DeepLinkExt;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopInfo {
    pub version: String,
    pub is_portable: bool,
    pub arch: String,
    pub data_dir: String,
}

struct AppRuntimeState {
    is_portable: bool,
    data_dir: PathBuf,
    pending_deep_links: Mutex<Vec<String>>,
}

fn detect_portable_mode() -> (bool, Option<PathBuf>) {
    let exe_path = match std::env::current_exe() {
        Ok(p) => p,
        Err(_) => return (false, None),
    };
    let exe_name = exe_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("")
        .to_lowercase();
    let exe_dir = match exe_path.parent() {
        Some(dir) => dir.to_path_buf(),
        None => return (false, None),
    };

    let has_portable_name = exe_name.contains("portable");
    let has_portable_dir = exe_dir.join("Korbly-Data").exists();
    let has_portable_marker = exe_dir.join("korbly.portable").exists();

    if has_portable_name || has_portable_dir || has_portable_marker {
        (true, Some(exe_dir.join("Korbly-Data")))
    } else {
        (false, None)
    }
}

#[tauri::command]
fn get_desktop_info(state: tauri::State<'_, AppRuntimeState>) -> DesktopInfo {
    DesktopInfo {
        version: env!("CARGO_PKG_VERSION").to_string(),
        is_portable: state.is_portable,
        arch: std::env::consts::ARCH.to_string(),
        data_dir: state.data_dir.to_string_lossy().to_string(),
    }
}

#[tauri::command]
fn get_pending_deep_links(state: tauri::State<'_, AppRuntimeState>) -> Vec<String> {
    let mut guard = state
        .pending_deep_links
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    std::mem::take(&mut *guard)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let (is_portable, portable_dir) = detect_portable_mode();

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            // Bestehendes Fenster fokussieren & Deep-Link-URLs weiterreichen
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
            for arg in argv.iter().skip(1) {
                if arg.starts_with("korbly://") {
                    let _ = app.emit("korbly-deep-link", arg.clone());
                }
            }
        }))
        .plugin(tauri_plugin_deep_link::init())
        .setup(move |app| {
            let data_dir = if let Some(p_dir) = portable_dir.clone() {
                let _ = std::fs::create_dir_all(&p_dir);
                p_dir
            } else {
                let dir = app
                    .path()
                    .app_local_data_dir()
                    .unwrap_or_else(|_| std::env::temp_dir().join("Korbly"));
                let _ = std::fs::create_dir_all(&dir);
                dir
            };

            let mut initial_links = Vec::new();
            for arg in std::env::args().skip(1) {
                if arg.starts_with("korbly://") {
                    initial_links.push(arg);
                }
            }
            if let Ok(Some(urls)) = app.deep_link().get_current() {
                for u in urls {
                    let s = u.to_string();
                    if s.starts_with("korbly://") && !initial_links.contains(&s) {
                        initial_links.push(s);
                    }
                }
            }

            app.manage(AppRuntimeState {
                is_portable,
                data_dir: data_dir.clone(),
                pending_deep_links: Mutex::new(initial_links),
            });

            // Warm-Start Deep-Links über Plugin weiterleiten
            let handle_for_links = app.handle().clone();
            app.deep_link().on_open_url(move |event| {
                if let Some(window) = handle_for_links.get_webview_window("main") {
                    let _ = window.unminimize();
                    let _ = window.show();
                    let _ = window.set_focus();
                }
                for url in event.urls() {
                    let _ = handle_for_links.emit("korbly-deep-link", url.to_string());
                }
            });

            let saved = window_state::load_window_state(&data_dir);
            let (init_w, init_h) = window_state::clamp_initial_size(&saved);

            let mut builder = WebviewWindowBuilder::new(
                app,
                "main",
                WebviewUrl::App("index.html".into()),
            )
            .title("Korbly — Einkaufsliste")
            .inner_size(init_w, init_h)
            .min_inner_size(400.0, 600.0)
            .resizable(true);

            if is_portable {
                let webview_dir = data_dir.join("webview2");
                let _ = std::fs::create_dir_all(&webview_dir);
                builder = builder.data_directory(webview_dir);
            }

            let window = builder.build()?;
            window_state::apply_saved_position(&window, &saved);

            let win_clone = window.clone();
            let data_dir_clone = data_dir.clone();
            window.on_window_event(move |event| match event {
                WindowEvent::CloseRequested { .. } | WindowEvent::Resized(_) | WindowEvent::Moved(_) => {
                    window_state::save_window_state(&win_clone, &data_dir_clone);
                }
                _ => {}
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_desktop_info,
            get_pending_deep_links,
            updater::fetch_update_manifest,
            updater::download_and_launch_windows_update
        ])
        .run(tauri::generate_context!())
        .expect("Fehler beim Starten von Korbly Desktop");
}

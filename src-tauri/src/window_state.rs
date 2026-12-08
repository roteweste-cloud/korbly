use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{PhysicalPosition, PhysicalSize, WebviewWindow};

const DEFAULT_WIDTH: f64 = 1120.0;
const DEFAULT_HEIGHT: f64 = 780.0;
const MIN_WIDTH: f64 = 400.0;
const MIN_HEIGHT: f64 = 600.0;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SavedWindowState {
    pub x: Option<i32>,
    pub y: Option<i32>,
    pub width: f64,
    pub height: f64,
    pub maximized: bool,
}

impl Default for SavedWindowState {
    fn default() -> Self {
        Self {
            x: None,
            y: None,
            width: DEFAULT_WIDTH,
            height: DEFAULT_HEIGHT,
            maximized: false,
        }
    }
}

pub fn state_file_path(data_dir: &Path) -> PathBuf {
    data_dir.join("window-state.json")
}

pub fn load_window_state(data_dir: &Path) -> SavedWindowState {
    let path = state_file_path(data_dir);
    let raw = match fs::read_to_string(&path) {
        Ok(content) => content,
        Err(_) => return SavedWindowState::default(),
    };

    let mut state: SavedWindowState = match serde_json::from_str(&raw) {
        Ok(parsed) => parsed,
        Err(_) => return SavedWindowState::default(),
    };

    if !state.width.is_finite() || state.width < MIN_WIDTH || state.width > 7680.0 {
        state.width = DEFAULT_WIDTH;
    }
    if !state.height.is_finite() || state.height < MIN_HEIGHT || state.height > 4320.0 {
        state.height = DEFAULT_HEIGHT;
    }

    // Schutz gegen ungültige Off-Screen-Koordinaten (z. B. nach Monitorwechsel)
    if let (Some(x), Some(y)) = (state.x, state.y) {
        if x < -3200 || x > 7680 || y < -1600 || y > 4320 {
            state.x = None;
            state.y = None;
        }
    }

    state
}

pub fn save_window_state(window: &WebviewWindow, data_dir: &Path) {
    let maximized = window.is_maximized().unwrap_or(false);
    let mut state = load_window_state(data_dir);
    state.maximized = maximized;

    if !maximized {
        if let Ok(size) = window.inner_size() {
            let scale = window.scale_factor().unwrap_or(1.0).max(0.5);
            let logical_w = (size.width as f64) / scale;
            let logical_h = (size.height as f64) / scale;
            if logical_w >= MIN_WIDTH && logical_h >= MIN_HEIGHT {
                state.width = logical_w.round();
                state.height = logical_h.round();
            }
        }
        if let Ok(pos) = window.outer_position() {
            if pos.x > -3200 && pos.y > -1600 {
                state.x = Some(pos.x);
                state.y = Some(pos.y);
            }
        }
    }

    if let Err(err) = fs::create_dir_all(data_dir) {
        eprintln!("Konnte Datenordner für window-state nicht anlegen: {err}");
        return;
    }
    if let Ok(json) = serde_json::to_string_pretty(&state) {
        let _ = fs::write(state_file_path(data_dir), json);
    }
}

pub fn apply_saved_position(window: &WebviewWindow, state: &SavedWindowState) {
    if let (Some(x), Some(y)) = (state.x, state.y) {
        let _ = window.set_position(PhysicalPosition::new(x, y));
    } else {
        let _ = window.center();
    }
    if state.maximized {
        let _ = window.maximize();
    }
}

pub fn clamp_initial_size(state: &SavedWindowState) -> (f64, f64) {
    (
        state.width.clamp(MIN_WIDTH, 3840.0),
        state.height.clamp(MIN_HEIGHT, 2160.0),
    )
}

#[allow(dead_code)]
pub fn _physical_size_unused(_size: PhysicalSize<u32>) {}

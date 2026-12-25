#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::PathBuf;
use std::process::{Child, Command};
use std::sync::Mutex;
use tauri::Manager;

struct BackendProcess(Mutex<Option<Child>>);

fn find_backend_entry() -> Option<(PathBuf, PathBuf)> {
    let mut candidates = Vec::new();
    if let Ok(cwd) = std::env::current_dir() {
        candidates.push(cwd.clone());
        if let Some(parent) = cwd.parent() {
            candidates.push(parent.to_path_buf());
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        let mut dir = exe.parent();
        for _ in 0..4 {
            if let Some(d) = dir {
                candidates.push(d.to_path_buf());
                dir = d.parent();
            }
        }
    }

    for root in candidates {
        let backend_dir = root.join("backend");
        let entry = backend_dir.join("dist").join("server.js");
        if entry.exists() {
            return Some((backend_dir, entry));
        }
    }
    None
}

fn main() {
    tauri::Builder::default()
        .manage(BackendProcess(Mutex::new(None)))
        .setup(|app| {
            // Boot local Node.js/Express backend sidecar automatically on app launch
            if let Some((backend_dir, entry)) = find_backend_entry() {
                let mut cmd = Command::new("node");
                cmd.arg(&entry).current_dir(&backend_dir);
                #[cfg(target_os = "windows")]
                {
                    use std::os::windows::process::CommandExt;
                    cmd.creation_flags(0x08000000);
                }
                if let Ok(child) = cmd.spawn() {
                    let state = app.state::<BackendProcess>();
                    *state.0.lock().unwrap() = Some(child);
                }
            } else {
                eprintln!("[ssrl] Warning: backend/dist/server.js not found; start backend manually.");
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                let state = window.state::<BackendProcess>();
                let maybe_child = state.0.lock().unwrap().take();
                if let Some(mut child) = maybe_child {
                    let _ = child.kill();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running SSRL Tauri application");
}

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::net::{SocketAddr, TcpStream};
use std::path::PathBuf;
use std::process::{Child, Command};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};
use tauri::Manager;

struct BackendProcess(Mutex<Option<Child>>);

fn is_port_open(port: u16) -> bool {
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    TcpStream::connect_timeout(&addr, Duration::from_millis(200)).is_ok()
}

fn wait_for_port(port: u16, timeout: Duration) -> bool {
    let deadline = Instant::now() + timeout;
    while Instant::now() < deadline {
        if is_port_open(port) {
            return true;
        }
        thread::sleep(Duration::from_millis(200));
    }
    is_port_open(port)
}

#[cfg(target_os = "windows")]
fn ensure_local_postgres_running() {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;

    if is_port_open(5432) {
        return;
    }

    // Best-effort silent start of the local PostgreSQL Windows service if stopped.
    // (Requires the service to allow start or the user to have permission; otherwise fails silently.)
    for service_name in ["postgresql-x64-16", "postgresql-x64-17", "postgresql-x64-15"] {
        let _ = Command::new("sc")
            .args(["start", service_name])
            .creation_flags(CREATE_NO_WINDOW)
            .output();
        if wait_for_port(5432, Duration::from_secs(4)) {
            return;
        }
    }
}

#[cfg(not(target_os = "windows"))]
fn ensure_local_postgres_running() {
    // On non-Windows dev environments PostgreSQL is managed by the OS service manager.
}

fn find_backend_entry(resource_dir: Option<PathBuf>) -> Option<(PathBuf, PathBuf)> {
    let mut candidates = Vec::new();

    if let Ok(explicit_root) = std::env::var("SSRL_ROOT") {
        let trimmed = explicit_root.trim();
        if !trimmed.is_empty() {
            candidates.push(PathBuf::from(trimmed));
        }
    }
    if let Some(res_dir) = resource_dir {
        candidates.push(res_dir);
    }
    if let Ok(cwd) = std::env::current_dir() {
        candidates.push(cwd.clone());
        if let Some(parent) = cwd.parent() {
            candidates.push(parent.to_path_buf());
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        let mut dir = exe.parent();
        for _ in 0..5 {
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
            // 1. Ensure local PostgreSQL is reachable on 127.0.0.1:5432
            ensure_local_postgres_running();

            // 2. Boot local Node.js/Express backend sidecar automatically if not already running
            if !is_port_open(3000) {
                let res_dir = app.path().resource_dir().ok();
                if let Some((backend_dir, entry)) = find_backend_entry(res_dir) {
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
                        let _ = wait_for_port(3000, Duration::from_secs(6));
                    }
                } else {
                    eprintln!(
                        "[ssrl] Warning: backend/dist/server.js not found; set SSRL_ROOT or start backend manually."
                    );
                }
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                let state = window.state::<BackendProcess>();
                let maybe_child = state.0.lock().unwrap().take();
                if let Some(mut child) = maybe_child {
                    let _ = child.kill();
                    let _ = child.wait();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running SSRL Tauri application");
}

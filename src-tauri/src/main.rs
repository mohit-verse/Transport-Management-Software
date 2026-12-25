#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs::OpenOptions;
use std::io::Write;
use std::net::{SocketAddr, TcpStream};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};
use tauri::Manager;

struct BackendProcess(Mutex<Option<Child>>);

fn log_sidecar(msg: &str) {
    let log_path = std::env::temp_dir().join("ssrl-sidecar.log");
    if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(log_path) {
        let _ = writeln!(file, "[ssrl] {}", msg);
    }
}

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
        log_sidecar("PostgreSQL already listening on 127.0.0.1:5432");
        return;
    }

    log_sidecar("PostgreSQL not listening on 5432; attempting sc start");
    for service_name in ["postgresql-x64-16", "postgresql-x64-17", "postgresql-x64-15"] {
        let res = Command::new("sc")
            .args(["start", service_name])
            .creation_flags(CREATE_NO_WINDOW)
            .output();
        match res {
            Ok(out) => log_sidecar(&format!("sc start {} exit={:?}", service_name, out.status.code())),
            Err(e) => log_sidecar(&format!("sc start {} err={}", service_name, e)),
        }
        if wait_for_port(5432, Duration::from_secs(4)) {
            log_sidecar("PostgreSQL is now listening on 5432");
            return;
        }
    }
    log_sidecar("PostgreSQL still not reachable on 5432");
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

fn resolve_node_executable() -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        let standard = PathBuf::from(r"C:\Program Files\nodejs\node.exe");
        if standard.exists() {
            return standard;
        }
    }
    PathBuf::from("node")
}

fn main() {
    tauri::Builder::default()
        .manage(BackendProcess(Mutex::new(None)))
        .setup(|app| {
            log_sidecar("Desktop app launching");
            // 1. Ensure local PostgreSQL is reachable on 127.0.0.1:5432
            ensure_local_postgres_running();

            // 2. Boot local Node.js/Express backend sidecar automatically if not already running
            if is_port_open(3000) {
                log_sidecar("Backend already listening on 127.0.0.1:3000");
            } else {
                let res_dir = app.path().resource_dir().ok();
                if let Some((backend_dir, entry)) = find_backend_entry(res_dir) {
                    let node_bin = resolve_node_executable();
                    log_sidecar(&format!(
                        "Spawning {} {} (cwd={})",
                        node_bin.display(),
                        entry.display(),
                        backend_dir.display()
                    ));
                    let log_path = std::env::temp_dir().join("ssrl-sidecar.log");
                    let stdout_file = OpenOptions::new().create(true).append(true).open(&log_path).ok();
                    let stderr_file = OpenOptions::new().create(true).append(true).open(&log_path).ok();

                    let mut cmd = Command::new(&node_bin);
                    cmd.arg(&entry).current_dir(&backend_dir);
                    if let Some(f) = stdout_file {
                        cmd.stdout(Stdio::from(f));
                    }
                    if let Some(f) = stderr_file {
                        cmd.stderr(Stdio::from(f));
                    }
                    #[cfg(target_os = "windows")]
                    {
                        use std::os::windows::process::CommandExt;
                        cmd.creation_flags(0x08000000);
                    }
                    match cmd.spawn() {
                        Ok(child) => {
                            let state = app.state::<BackendProcess>();
                            *state.0.lock().unwrap() = Some(child);
                            if wait_for_port(3000, Duration::from_secs(10)) {
                                log_sidecar("Backend ready on 127.0.0.1:3000");
                            } else {
                                log_sidecar("Backend spawned but port 3000 did not open within 10s");
                            }
                        }
                        Err(e) => {
                            log_sidecar(&format!("Failed to spawn node backend: {}", e));
                        }
                    }
                } else {
                    log_sidecar(
                        "ERROR: backend/dist/server.js not found; set SSRL_ROOT or use a shortcut to src-tauri/target/release/ssrl-transport.exe",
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

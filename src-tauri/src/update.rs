//! App updates from 1.1 on: the newest GitHub release's latest.json names the installer and its signature;
//! the installer is downloaded and its Ed25519 signature checked against the public key built into the app
//! (tauri-plugin-updater) before anything runs. A checksum published next to the file is not enough: whoever
//! could replace the file could replace the checksum. Installs on "Restart now", or quietly when you close.
use serde::Serialize;
use std::sync::Mutex;
use std::time::Instant;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

#[derive(Serialize, Clone, Default, Debug)]
pub struct UpdPublic {
    /// "", checking, current, downloading, ready, installing, error, dev
    pub state: String,
    pub version: String,
    pub progress: f64,
    pub error: String,
    pub current: String,
}

#[derive(Default)]
pub struct Upd {
    s: Mutex<UpdPublic>,
    ready: Mutex<Option<(Update, Vec<u8>)>>,
}

fn set(app: &AppHandle, f: impl FnOnce(&mut UpdPublic)) -> UpdPublic {
    let u = app.state::<Upd>();
    let mut s = u.s.lock().unwrap();
    f(&mut s);
    s.current = app.package_info().version.to_string();
    let out = s.clone();
    drop(s);
    let _ = app.emit_to("main", "update", out.clone());
    out
}
pub fn state(app: &AppHandle) -> UpdPublic {
    let mut s = app.state::<Upd>().s.lock().unwrap().clone();
    s.current = app.package_info().version.to_string();
    s
}
/// The public key the app checks updates against (tauri.conf.json → plugins.updater.pubkey).
fn pubkey(app: &AppHandle) -> String {
    app.config().plugins.0.get("updater").and_then(|u| u.get("pubkey")).and_then(|k| k.as_str()).unwrap_or("").trim().to_string()
}

pub async fn check(app: AppHandle) -> UpdPublic {
    let busy = matches!(state(&app).state.as_str(), "checking" | "downloading" | "ready" | "installing");
    if busy {
        return state(&app);
    }
    if cfg!(debug_assertions) {
        return set(&app, |s| s.state = "dev".into());
    }
    if pubkey(&app).is_empty() {
        return set(&app, |s| {
            s.state = "error".into();
            s.error = "this copy was built without the update signing key, so it cannot update itself".into();
        });
    }
    set(&app, |s| {
        s.state = "checking".into();
        s.error.clear();
    });
    let found = match app.updater() {
        Ok(u) => u.check().await,
        Err(e) => Err(e),
    };
    let up = match found {
        Ok(Some(up)) => up,
        Ok(None) => return set(&app, |s| s.state = "current".into()),
        Err(e) => {
            return set(&app, |s| {
                s.state = "error".into();
                s.error = short(&e.to_string());
            })
        }
    };
    let v = up.version.clone();
    set(&app, |s| {
        s.state = "downloading".into();
        s.version = v.clone();
        s.progress = 0.0;
    });
    let (mut got, mut last) = (0usize, Instant::now());
    let a2 = app.clone();
    let r = up
        .download(
            |n, total| {
                got += n;
                if let Some(t) = total.filter(|t| *t > 0) {
                    if last.elapsed().as_millis() > 400 {
                        last = Instant::now();
                        let p = (got as f64 / t as f64).min(1.0);
                        set(&a2, |s| s.progress = p);
                    }
                }
            },
            || {},
        )
        .await;
    match r {
        Ok(bytes) => {
            *app.state::<Upd>().ready.lock().unwrap() = Some((up, bytes));
            set(&app, |s| {
                s.state = "ready".into();
                s.progress = 1.0;
            })
        }
        Err(e) => set(&app, |s| {
            s.state = "error".into();
            s.error = short(&e.to_string());
        }),
    }
}

/// Runs the downloaded (and verified) installer. On Windows the app closes here.
pub fn install(app: &AppHandle, relaunch: bool) -> bool {
    let Some((up, bytes)) = app.state::<Upd>().ready.lock().unwrap().take() else { return false };
    set(app, |s| s.state = "installing".into());
    match up.restart_after_install(relaunch).install(bytes) {
        Ok(()) => true,
        Err(e) => {
            set(app, |s| {
                s.state = "error".into();
                s.error = short(&e.to_string());
            });
            false
        }
    }
}
pub fn is_ready(app: &AppHandle) -> bool {
    app.state::<Upd>().ready.lock().unwrap().is_some()
}

fn short(e: &str) -> String {
    let e = e.to_lowercase();
    if e.contains("signature") {
        "the download's signature did not match, so it was thrown away".into()
    } else if e.contains("404") || e.contains("not found") {
        "no update information found for the newest release".into()
    } else {
        e.chars().take(200).collect()
    }
}

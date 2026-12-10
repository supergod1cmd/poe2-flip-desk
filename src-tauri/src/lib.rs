//! PoE2 Flip Desk: the desktop side. Everything that touches the PC or the internet lives here;
//! the page (ui/) only draws and calls the commands listed in build.rs.
//! Nothing here sends input to the game: the screen reader only looks.

mod db;
mod icons;
mod import;
mod net;
mod paths;
mod reader;
mod update;

use paths::Paths;
use rusqlite::Connection;
use serde::Serialize;
use std::sync::{Arc, Mutex};
use tauri::ipc::Response;
use tauri::webview::NewWindowResponse;
use tauri::{AppHandle, Emitter, Manager, State, Url, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

/// Hotkeys the app offers (the same list as core/src/state.ts).
const HOTKEYS: &[&str] = &[
    "Alt+Shift+F9",
    "Ctrl+Shift+F9",
    "Alt+Shift+F10",
    "Alt+Shift+S",
    "Alt+Shift+D",
    "Ctrl+Shift+S",
];
const MAX_STATE: usize = 32 * 1024 * 1024;

struct Desk {
    paths: Paths,
    db: Mutex<Connection>,
    http: reqwest::Client,
    reader: reader::Reader,
    imported: import::Imported,
}
type D<'a> = State<'a, Arc<Desk>>;
type R<T> = Result<T, String>;

/// Runs slow work (disk, screen, OCR) off the window's thread.
async fn work<T: Send + 'static>(
    d: &Arc<Desk>,
    f: impl FnOnce(&Desk) -> R<T> + Send + 'static,
) -> R<T> {
    let d = d.clone();
    tauri::async_runtime::spawn_blocking(move || f(&d))
        .await
        .map_err(|e| e.to_string())?
}
fn e<E: std::fmt::Display>(x: E) -> String {
    x.to_string()
}

// ---- the app ----
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Invite {
    url: &'static str,
    key: &'static str,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AppInfo {
    version: String,
    data_dir: String,
    platform: &'static str,
    user: String,
    /// Your group's sharing details, only in private builds made with them (never in public ones).
    invite: Option<Invite>,
    imported: import::Imported,
}
#[tauri::command]
fn app_info(app: AppHandle, d: D<'_>) -> AppInfo {
    let invite = match (
        option_env!("PFD_SUPABASE_URL"),
        option_env!("PFD_SUPABASE_KEY"),
    ) {
        (Some(url), Some(key)) if !url.is_empty() && net::supabase_key(key).is_ok() => {
            Some(Invite { url, key })
        }
        _ => None,
    };
    let user = std::env::var(if cfg!(windows) { "USERNAME" } else { "USER" }).unwrap_or_default();
    AppInfo {
        version: app.package_info().version.to_string(),
        data_dir: d.paths.data.display().to_string(),
        platform: std::env::consts::OS,
        user: user.chars().take(40).collect(),
        invite,
        imported: d.imported.clone(),
    }
}

// ---- your desk and the saved downloads ----
#[tauri::command]
async fn state_load(d: D<'_>) -> R<Option<String>> {
    work(&d, |d| {
        db::kv_get(&d.db.lock().unwrap(), "state").map_err(e)
    })
    .await
}
#[tauri::command]
async fn state_save(d: D<'_>, json: String) -> R<()> {
    if json.len() > MAX_STATE {
        return Err("the desk is too large to save".into());
    }
    work(&d, move |d| {
        let v: serde_json::Value = serde_json::from_str(&json).map_err(|_| "not a desk")?;
        if !v.get("items").map(|i| i.is_array()).unwrap_or(false) {
            return Err("not a desk".into());
        }
        db::state_save(&mut d.db.lock().unwrap(), &json).map_err(e)
    })
    .await
}
fn cache_key(k: &str) -> R<()> {
    if db::KV_KEYS.contains(&k) && k != "state" {
        Ok(())
    } else {
        Err("unknown cache".into())
    }
}
#[tauri::command]
async fn cache_get(d: D<'_>, key: String) -> R<Option<String>> {
    cache_key(&key)?;
    work(&d, move |d| {
        db::kv_get(&d.db.lock().unwrap(), &key).map_err(e)
    })
    .await
}
#[tauri::command]
async fn cache_put(d: D<'_>, key: String, json: String) -> R<()> {
    cache_key(&key)?;
    if json.len() > db::MAX_JSON {
        return Err("too large".into());
    }
    work(&d, move |d| {
        serde_json::from_str::<serde_json::Value>(&json).map_err(|_| "not JSON")?;
        db::kv_put(&d.db.lock().unwrap(), &key, &json).map_err(e)
    })
    .await
}
#[tauri::command]
async fn readings_add(d: D<'_>, list: Vec<db::Reading>) -> R<usize> {
    if list.len() > 5000 {
        return Err("too many".into());
    }
    work(&d, move |d| {
        db::readings_add(&mut d.db.lock().unwrap(), &list)
    })
    .await
}
#[tauri::command]
async fn readings_list(d: D<'_>, want: String, have: String, limit: u32) -> R<Vec<db::Reading>> {
    work(&d, move |d| {
        db::readings_list(&d.db.lock().unwrap(), &want, &have, limit).map_err(e)
    })
    .await
}

// ---- the internet (addresses are built in net.rs) ----
#[tauri::command]
async fn fetch(d: D<'_>, source: net::Source, contact: Option<String>) -> R<String> {
    let url = net::url_of(&source)?;
    let who = match source {
        net::Source::ScoutLeagues
        | net::Source::ScoutCategories { .. }
        | net::Source::ScoutList { .. }
        | net::Source::ScoutHistory { .. } => net::contact(contact.as_deref().unwrap_or("")),
        _ => String::new(),
    };
    net::get_text(&d.http, &url, &who).await
}
#[tauri::command]
async fn supabase(
    d: D<'_>,
    url: String,
    key: String,
    method: String,
    path: String,
    body: Option<String>,
) -> R<net::SbAnswer> {
    net::supabase(&d.http, &url, &key, &method, &path, body).await
}

// ---- the screen reader ----
#[tauri::command]
async fn reader_hello(d: D<'_>) -> R<reader::Hello> {
    work(&d, |d| Ok(d.reader.hello())).await
}
#[tauri::command]
async fn scan_capture(d: D<'_>) -> R<reader::Capture> {
    work(&d, |d| d.reader.capture()).await
}
/// Areas arrive as [x, y, w, h] numbers and are rounded as 1.0.x's PowerShell did ([int]: half to even).
fn area(c: [f64; 4]) -> R<[i32; 4]> {
    if c.iter().any(|v| !v.is_finite() || v.abs() > 1e6) {
        return Err("bad area".into());
    }
    Ok(c.map(|v| v.round_ties_even() as i32))
}
#[tauri::command]
async fn scan_ocr(
    d: D<'_>,
    n: u32,
    crop: Option<[f64; 4]>,
    scale: f64,
    pre: Option<String>,
) -> R<reader::OcrOut> {
    let crop = crop.map(area).transpose()?;
    work(&d, move |d| d.reader.ocr(n, crop, scale, pre.as_deref())).await
}
#[tauri::command]
async fn scan_pixels(d: D<'_>, n: u32, crop: [f64; 4]) -> R<Response> {
    let crop = area(crop)?;
    work(&d, move |d| d.reader.pixels(n, crop).map(Response::new)).await
}
#[tauri::command]
async fn scan_png(d: D<'_>, n: u32) -> R<Response> {
    work(&d, move |d| d.reader.png(n).map(Response::new)).await
}
#[tauri::command]
async fn scan_notes_save(d: D<'_>, n: u32, json: String) -> R<()> {
    work(&d, move |d| d.reader.save_notes(n, &json)).await
}
#[tauri::command]
async fn scan_notes(d: D<'_>, n: u32) -> R<String> {
    work(&d, move |d| d.reader.notes(n)).await
}

// ---- updates and closing ----
#[tauri::command]
async fn update_check(app: AppHandle) -> update::UpdPublic {
    update::check(app).await
}
#[tauri::command]
fn update_state(app: AppHandle) -> update::UpdPublic {
    update::state(&app)
}
#[tauri::command]
fn update_install(app: AppHandle) -> bool {
    update::install(&app, true)
}
/// The page has saved the desk: close (installing a waiting update quietly, as 1.0.x did).
#[tauri::command]
fn app_quit(app: AppHandle) {
    if update::is_ready(&app) {
        update::install(&app, false);
    }
    app.exit(0);
}

// ---- hotkey, links, folders ----
#[tauri::command]
fn hotkey_set(app: AppHandle, key: String) -> R<()> {
    if !HOTKEYS.contains(&key.as_str()) {
        return Err("not one of the offered hotkeys".into());
    }
    let gs = app.global_shortcut();
    gs.unregister_all().map_err(e)?;
    gs.register(key.as_str())
        .map_err(|_| format!("{key} is taken by another program"))
}
/// Opens a web page in your browser: https only, no user names or passwords in the address.
fn link_ok(u: &str) -> Option<Url> {
    let u = Url::parse(u).ok()?;
    (u.scheme() == "https"
        && u.username().is_empty()
        && u.password().is_none()
        && u.host_str().is_some()
        && u.as_str().len() < 2000)
        .then_some(u)
}
#[tauri::command]
fn open_link(url: String) -> R<()> {
    let u = link_ok(&url).ok_or("only https web pages can be opened")?;
    tauri_plugin_opener::open_url(u.as_str(), None::<&str>).map_err(e)
}
#[tauri::command]
fn open_captures(d: D<'_>) -> R<()> {
    tauri_plugin_opener::open_path(&d.paths.captures, None::<&str>).map_err(e)
}

/// The window shows the app's own page and nothing else.
fn own_page(u: &Url) -> bool {
    let local = match u.scheme() {
        "tauri" => u.host_str() == Some("localhost"),
        "http" | "https" => u.host_str() == Some("tauri.localhost"),
        _ => false,
    };
    let dev = cfg!(debug_assertions)
        && u.scheme() == "http"
        && u.host_str() == Some("localhost")
        && u.port() == Some(5173);
    local || dev
}

fn open_desk(app: &AppHandle) -> Result<Arc<Desk>, Box<dyn std::error::Error>> {
    let paths = Paths::new(paths::home_dir(), app.path().app_cache_dir()?);
    paths.ensure()?;
    let mut conn = db::open(&paths.db)?;
    let imported = import::run(&mut conn, &paths);
    let http = net::client(&app.package_info().version.to_string());
    Ok(Arc::new(Desk {
        reader: reader::Reader::new(paths.clone()),
        db: Mutex::new(conn),
        http,
        imported,
        paths,
    }))
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, sc, ev| {
                    if ev.state == ShortcutState::Pressed {
                        let _ = app.emit_to("main", "hotkey", sc.to_string());
                    }
                })
                .build(),
        )
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(update::Upd::default())
        .on_window_event(|w, ev| {
            // closing: let the page save first (it answers with app_quit); close anyway after 3 s
            if let tauri::WindowEvent::CloseRequested { api, .. } = ev {
                api.prevent_close();
                let app = w.app_handle().clone();
                let _ = app.emit_to("main", "closing", ());
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(3));
                    app.exit(0);
                });
            }
        })
        .register_asynchronous_uri_scheme_protocol("pfd-icon", |ctx, req, responder| {
            let Some(icons) = ctx
                .app_handle()
                .try_state::<Arc<icons::Icons>>()
                .map(|s| s.inner().clone())
            else {
                responder.respond(
                    tauri::http::Response::builder()
                        .status(503)
                        .body(Vec::new())
                        .unwrap(),
                );
                return;
            };
            tauri::async_runtime::spawn(async move { responder.respond(icons.respond(req).await) });
        })
        .setup(|app| {
            let h = app.handle().clone();
            let desk = open_desk(&h)?;
            app.manage(icons::Icons::new(
                desk.paths.cache.join("icons"),
                desk.http.clone(),
            ));
            std::fs::create_dir_all(desk.paths.cache.join("icons"))?;
            app.manage(desk);
            let cfg = app
                .config()
                .app
                .windows
                .iter()
                .find(|w| w.label == "main")
                .ok_or("no main window")?
                .clone();
            WebviewWindowBuilder::from_config(&h, &cfg)?
                .on_navigation(own_page)
                .on_new_window(|_, _| NewWindowResponse::Deny)
                .on_download(|_, _| false)
                .build()?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app_info,
            state_load,
            state_save,
            cache_get,
            cache_put,
            readings_add,
            readings_list,
            fetch,
            supabase,
            reader_hello,
            scan_capture,
            scan_ocr,
            scan_pixels,
            scan_png,
            scan_notes_save,
            scan_notes,
            hotkey_set,
            open_link,
            open_captures,
            update_check,
            update_state,
            update_install,
            app_quit
        ])
        .run(tauri::generate_context!())
        .expect("error while running PoE2 Flip Desk");
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn window_and_links() {
        assert!(own_page(
            &Url::parse("tauri://localhost/index.html").unwrap()
        ));
        assert!(own_page(&Url::parse("http://tauri.localhost/").unwrap()));
        assert!(!own_page(&Url::parse("https://evil.example/").unwrap()));
        assert!(!own_page(
            &Url::parse("http://tauri.localhost.evil.example/").unwrap()
        ));
        assert!(!own_page(&Url::parse("file:///C:/x.html").unwrap()));
        assert!(link_ok("https://poe.ninja/poe2/economy").is_some());
        assert!(link_ok("http://poe.ninja/").is_none());
        assert!(link_ok("javascript:alert(1)").is_none());
        assert!(link_ok("https://user:pw@evil.example/").is_none());
        assert!(link_ok("file:///C:/Windows/System32/calc.exe").is_none());
    }
}

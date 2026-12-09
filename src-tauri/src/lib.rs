//! PoE2 Flip Desk: the desktop side. Everything that touches the PC or the internet lives here;
//! the page (ui/) only draws and calls the commands listed in build.rs.
//! Nothing here sends input to the game: the screen reader only looks.

use serde::Serialize;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AppInfo {
    version: String,
    data_dir: String,
}

#[tauri::command]
fn app_info(app: tauri::AppHandle) -> AppInfo {
    AppInfo { version: app.package_info().version.to_string(), data_dir: String::new() }
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![app_info])
        .run(tauri::generate_context!())
        .expect("error while running PoE2 Flip Desk");
}

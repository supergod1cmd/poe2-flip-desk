// Lists every command the page may call. Tauri turns each into a permission ("allow-<name>"),
// and src-tauri/capabilities/main.json grants exactly these to the app window, nothing else.
const COMMANDS: &[&str] = &[
    "app_info",
    "state_load",
    "state_save",
    "cache_get",
    "cache_put",
    "readings_add",
    "readings_list",
    "fetch",
    "supabase",
    "reader_hello",
    "scan_capture",
    "scan_ocr",
    "scan_pixels",
    "scan_png",
    "scan_notes_save",
    "scan_notes",
    "hotkey_set",
    "open_link",
    "open_captures",
    "update_check",
    "update_state",
    "update_install",
    "app_quit",
];

fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(COMMANDS)),
    )
    .expect("failed to run tauri-build");
}

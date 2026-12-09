// Lists every command the page may call. Tauri turns each into a permission ("allow-<name>"),
// and src-tauri/capabilities/main.json grants exactly these to the app window, nothing else.
const COMMANDS: &[&str] = &["app_info"];

fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(COMMANDS)),
    )
    .expect("failed to run tauri-build");
}

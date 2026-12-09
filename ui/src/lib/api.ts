// The page's only way to reach the desktop: named, typed commands answered by src-tauri.
// Every command is listed in src-tauri/build.rs and allowed in src-tauri/capabilities/main.json.
import { invoke } from '@tauri-apps/api/core';

export type AppInfo = { version: string; dataDir: string };
export const appInfo = () => invoke<AppInfo>('app_info');

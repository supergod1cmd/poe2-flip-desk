// The page's only way to reach the desktop: named, typed commands answered by src-tauri.
// Every command is listed in src-tauri/build.rs and allowed in src-tauri/capabilities/main.json.
// The page never names a file, a program or a web address: it names what it wants.
import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { OcrLine, Pixels, Rect } from '@pfd/core';

// ---- the app ----
export interface Imported {
  state: boolean;
  readings: number;
  trends: boolean;
  gg: boolean;
  removed: number;
}
export interface AppInfo {
  version: string;
  dataDir: string;
  platform: string;
  user: string;
  /** your group's sharing details, only in private builds */
  invite: { url: string; key: string } | null;
  /** what was brought over from 1.0.x on first start */
  imported: Imported;
}
export const appInfo = () => invoke<AppInfo>('app_info');

// ---- your desk and saved downloads ----
export const stateLoad = async (): Promise<unknown | null> => {
  const s = await invoke<string | null>('state_load');
  return s == null ? null : JSON.parse(s);
};
export const stateSave = (st: unknown) => invoke<void>('state_save', { json: JSON.stringify(st) });
export type CacheKey = 'trends' | 'gg' | 'ggids';
export const cacheGet = async <T>(key: CacheKey): Promise<T | null> => {
  const s = await invoke<string | null>('cache_get', { key });
  return s == null ? null : (JSON.parse(s) as T);
};
export const cachePut = (key: CacheKey, v: unknown) => invoke<void>('cache_put', { key, json: JSON.stringify(v) });

export interface Reading {
  t: number;
  want: string;
  have: string;
  by?: string;
  src: 'me' | 'friend';
  league?: string;
  rec: unknown;
}
export const readingsAdd = (list: Reading[]) => invoke<number>('readings_add', { list });
export const readingsList = (want = '', have = '', limit = 200) => invoke<Reading[]>('readings_list', { want, have, limit });

// ---- the internet: what to fetch, never where ----
export type NinjaType =
  | 'Currency'
  | 'Fragments'
  | 'Abyss'
  | 'UncutGems'
  | 'LineageSupportGems'
  | 'Essences'
  | 'SoulCores'
  | 'Idols'
  | 'Runes'
  | 'Ritual'
  | 'Expedition'
  | 'Delirium'
  | 'Breach'
  | 'Verisium';
export type Source =
  | { kind: 'ninjaLeagues' }
  | { kind: 'ninjaOverview'; league: string; type: NinjaType }
  | { kind: 'scoutLeagues' }
  | { kind: 'scoutCategories'; league: string }
  | { kind: 'scoutList'; league: string; uniques: boolean; category: string; page: number }
  | { kind: 'scoutHistory'; league: string; item: string }
  | { kind: 'gggHour'; hour: number }
  | { kind: 'repoeBaseItems' };
export const fetchText = (source: Source, contact = '') => invoke<string>('fetch', { source, contact });
export const fetchJson = async <T = any>(source: Source, contact = ''): Promise<T> => JSON.parse(await fetchText(source, contact));

/** Your group's Supabase project (readings table only). code 0 = could not connect. */
export const supabase = (url: string, key: string, method: 'GET' | 'POST', path: string, body?: unknown) =>
  invoke<{ code: number; text: string }>('supabase', { url, key, method, path, body: body === undefined ? null : JSON.stringify(body) });

// ---- the screen reader (looks only) ----
export interface ReaderHello {
  ocr: boolean;
  lang: string;
  langs: string;
  err: string;
  max: number;
}
export interface Capture {
  n: number;
  w: number;
  h: number;
  x: number;
  y: number;
  mode: 'game' | 'screen';
  file: string;
}
export const readerHello = () => invoke<ReaderHello>('reader_hello');
export const scanCapture = () => invoke<Capture>('scan_capture');
export const scanOcr = (n: number, o: { crop?: Rect | number[]; scale: number; pre?: string }) =>
  invoke<{ lines: OcrLine[]; scale: number }>('scan_ocr', { n, crop: o.crop ?? null, scale: o.scale, pre: o.pre ?? null });
export const scanPixels = async (n: number, crop: Rect): Promise<Pixels> => {
  const b = new Uint8Array(await invoke<ArrayBuffer>('scan_pixels', { n, crop }));
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  return { w: v.getUint32(0, true), h: v.getUint32(4, true), data: b.subarray(8) };
};
/** The capture as a picture the page can show (a blob: address). */
export const scanPicture = async (n: number): Promise<string> =>
  URL.createObjectURL(new Blob([new Uint8Array(await invoke<ArrayBuffer>('scan_png', { n }))], { type: 'image/png' }));
export const scanNotesSave = (n: number, notes: unknown) => invoke<void>('scan_notes_save', { n, json: JSON.stringify(notes) });
export const scanNotes = async (n: number): Promise<unknown> => JSON.parse(await invoke<string>('scan_notes', { n }));

// ---- hotkey, links, folders ----
export const hotkeySet = (key: string) => invoke<void>('hotkey_set', { key });
export const onHotkey = (f: (key: string) => void): Promise<UnlistenFn> => listen<string>('hotkey', e => f(e.payload));
export const openLink = (url: string) => invoke<void>('open_link', { url });
export const openCaptures = () => invoke<void>('open_captures');

/** Item pictures come through the app's own picture cache. */
export const iconSrc = (path: string) =>
  (navigator.userAgent.includes('Windows') ? 'http://pfd-icon.localhost' : 'pfd-icon://localhost') + path;

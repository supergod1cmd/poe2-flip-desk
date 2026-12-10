// Item pictures: addresses on GGG's image server (web.poecdn.com/gen/image/...). The desktop side fetches
// and caches them (the pfd-icon: scheme); no artwork is kept in the app. Ported from 1.0.x 06-icons.js.
import list from './data/icon-urls.json' with { type: 'json' };
import type { Item } from './model.ts';

/** item id -> picture path, built from poe2scout and poe.ninja (tools/update-icons.mjs refreshes it). */
export const ICON_URLS: { icons: Record<string, string> } = { icons: (list as { icons: Record<string, string> }).icons };
export const ICON_PATH_RE = /^\/gen\/image\/[A-Za-z0-9_\-./=]+\.(png|webp)$/;

/** A picture address (full URL on web.poecdn.com, or a path) as a checked path, or '' when not allowed. */
export function iconPathOf(u: unknown): string {
  if (!u) return '';
  let p = String(u).trim();
  if (/^https?:\/\//i.test(p)) {
    try {
      const url = new URL(p);
      if (url.hostname !== 'web.poecdn.com') return '';
      p = url.pathname;
    } catch (e) {
      return '';
    }
  }
  p = '/' + p.replace(/^\/+/, '');
  return ICON_PATH_RE.test(p) && !p.includes('..') ? p : '';
}
/** The picture path for an item: the built-in list by id, else the address learned at runtime. */
export const iconAddr = (it: Pick<Item, 'id'> & { img?: string } | null | undefined): string => {
  if (!it) return '';
  const p = (it.id && ICON_URLS.icons[it.id]) || it.img || '';
  return ICON_PATH_RE.test(p) ? p : '';
};
/** Your own picture (stored with the item) when it is a safe data: image. */
export const ownPicture = (s: unknown): string =>
  typeof s === 'string' && /^data:image\/(png|webp|jpeg|gif);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '';
/** The letter shown when there is no picture. */
export const iconLetter = (name: string | undefined): string => ((name || '?').replace(/^(Greater|Perfect|Lesser|Refined) /, '')[0] || '?');

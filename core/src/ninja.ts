// poe.ninja: hourly reference prices from Currency Exchange trades, the list of every currency on the
// exchange, and the Exalted / Chaos / Divine rates. Ported from 1.0.x 20-poe-ninja.js and
// 25-catalogue-sync.js. The requests are made by the desktop side; this file reads the answers.
import { GOLD, blankItem } from './catalogue.ts';
import type { Desk } from './desk.ts';
import { ICON_URLS, iconPathOf } from './icons.ts';
import { cleanName, slug, tidy } from './util.ts';

export const NINJA_TYPES = ['Currency', 'Fragments', 'Abyss', 'UncutGems', 'LineageSupportGems', 'Essences', 'SoulCores', 'Idols', 'Runes', 'Ritual', 'Expedition', 'Delirium', 'Breach', 'Verisium'];
export const NINJA_GROUP: Record<string, string> = {
  Currency: 'Orbs',
  Fragments: 'Fragments',
  Abyss: 'Abyss',
  UncutGems: 'Uncut gems',
  LineageSupportGems: 'Lineage gems',
  Essences: 'Essences',
  SoulCores: 'Soul cores',
  Idols: 'Idols',
  Runes: 'Runes',
  Ritual: 'Ritual',
  Expedition: 'Expedition',
  Delirium: 'Delirium',
  Breach: 'Breach',
  Verisium: 'Verisium'
};
export const NINJA_UA = 'PoE2FlipDesk/1.1 (personal desktop tool)';
export const ninjaLeaguesUrl = 'https://poe.ninja/poe2/api/economy/leagues';
export const ninjaOverviewUrl = (lg: string, ty: string): string =>
  `https://poe.ninja/poe2/api/economy/exchange/current/overview?league=${encodeURIComponent(lg)}&type=${ty}`;

export interface CatEntryIn {
  name: string;
  img: string;
  ty: string;
}
/** One overview answer: adds every listed currency to `cat` and (unless catOnly) its price to st.ref.
 *  Returns how many prices it read and the Divine-based rates when present. */
export function readOverview(d: Desk, j: any, ty: string, cat: CatEntryIn[], catOnly: boolean, now: number): { n: number; rates: Record<string, number> | null } {
  const st = d.st;
  const core = (j && j.core) || {},
    R0 = core.rates || {},
    exPer = core.primary === 'exalted' ? 1 : +R0.exalted;
  const rates = core.primary === 'divine' && R0.exalted > 0 && R0.chaos > 0 ? R0 : null;
  const names = Object.fromEntries([...((j && j.items) || []), ...(core.items || [])].map((x: any) => [x.id, x.name]));
  for (const x of (j && j.items) || []) if (x && x.name) cat.push({ name: x.name, img: x.image || '', ty });
  for (const x of core.items || []) if (x && x.name) cat.push({ name: x.name, img: x.image || '', ty: 'Currency' });
  let n = 0;
  if (!catOnly) {
    st.ref = st.ref || {};
    for (const l of (j && j.lines) || []) {
      const nm = names[l.id];
      if (!nm || !(l.primaryValue > 0) || !(exPer > 0)) continue;
      const name = cleanName(nm);
      st.ref[slug(name)] = { ex: l.primaryValue * exPer, t: now, n: name };
      n++;
    }
  }
  return { n, rates };
}
/** poe.ninja's rates replace yours only where yours are missing, from poe.ninja, or more than 2 hours old. */
export function ratesFromNinja(d: Desk, R0: Record<string, number>, now: number): void {
  const r = d.st.rates;
  const ts = (r.ts = r.ts || {}) as Record<string, number>,
    src = (r.src = r.src || {}) as Record<string, string>;
  const stale = (k: string) => !ts[k] || src[k] === 'ninja' || now - ts[k] > 2 * 3600e3;
  const set = (k: 'c' | 'divC' | 'divEx', v: number) => {
    if (v > 0 && stale(k)) {
      r[k] = tidy(v);
      ts[k] = now;
      src[k] = 'ninja';
    }
  };
  set('c', R0.exalted / R0.chaos);
  set('divC', R0.chaos);
  set('divEx', R0.exalted);
}
export const catGroup = (ty: string, name: string): string => (/^Omen of /i.test(name) ? 'Omens' : NINJA_GROUP[ty] || 'Other');
/** Every currency on the exchange: new ones are added (with their picture address). Returns how many. */
export function catSync(d: Desk, cat: CatEntryIn[]): number {
  let added = 0;
  const seen = new Set<string>();
  for (const c of cat) {
    const name = cleanName(c && c.name);
    const id = slug(name);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const img = iconPathOf(c.img);
    const it = d.item(id);
    if (!it) {
      d.st.items.push(blankItem({ id, name, img, group: catGroup(c.ty, name), g: GOLD[name] !== undefined ? String(GOLD[name]) : '' }));
      added++;
      continue;
    }
    if (img && !ICON_URLS.icons[id]) it.img = img;
    if (it.group === 'Custom') it.group = catGroup(c.ty, name);
  }
  return added;
}
/** When to refresh: hourly prices when turned on (every 58 min), the currency list daily. */
export function ninjaDue(d: Desk, now = Date.now()): 'prices' | 'catalogue' | null {
  const st = d.st;
  const m = st.refMeta || {};
  if (!st.ninja || !st.ninja.use) return !m.catT || now - m.catT > 20 * 3600e3 ? 'catalogue' : null;
  return !m.t || now - m.t > 58 * 60e3 || !m.catT ? 'prices' : null;
}

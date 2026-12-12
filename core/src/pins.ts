// Pinned favourites: an arbitrage market, a flip (a currency on the Flips tab) or a recipe. A pinned one stays at the
// top of its tab (shown even when it doesn't pay) and is listed on Overview with how it stands now.
import { BASE, Desk } from './desk.ts';
import { mmRows, type GGData } from './marketMaking.ts';
import type { Item, Recipe } from './model.ts';
import { recCalc } from './recipes.ts';
import { bestRoutes, type Route } from './routes.ts';
import { readAt } from './check.ts';
import type { Named } from './flip.ts';

export type PinKind = 'arb' | 'flip' | 'recipe';
/** st.pins keys: "A:<item>|<currency>", "F:<item>", "R:<recipe>" → when it was pinned */
export const pinKey = {
  arb: (xId: string, qId: string) => 'A:' + xId + '|' + qId,
  flip: (itemId: string) => 'F:' + itemId,
  recipe: (recipeId: string) => 'R:' + recipeId
};
export const isPinned = (d: Desk | { st: Desk['st'] }, k: string) => !!(d.st.pins && d.st.pins[k]);
/** Pins one, or unpins it. */
export function togglePin(d: Desk, k: string, now = Date.now()): boolean {
  d.st.pins = d.st.pins || {};
  if (d.st.pins[k]) delete d.st.pins[k];
  else d.st.pins[k] = now;
  return !!d.st.pins[k];
}
/** The same list with the pinned ones first (in the order you pinned them), the rest in their order. */
export function pinnedFirst<T>(d: Desk, list: T[], keyOf: (x: T) => string): T[] {
  const P = (d.st.pins || {}) as Record<string, number>;
  const on = list.filter(x => P[keyOf(x)]).sort((a, b) => P[keyOf(a)] - P[keyOf(b)]);
  return on.length ? [...on, ...list.filter(x => !P[keyOf(x)])] : list;
}

export interface PinRow {
  key: string;
  kind: PinKind;
  name: string;
  /** the picture(s): the item, or the item and the currency of an arbitrage market */
  a?: Named;
  b?: Named;
  /** what you get back for what you put in (1.05 = +5%), at your saved prices; null when it can't be worked out */
  g: number | null;
  profitEx: number;
  /** when its oldest price was read (0 = never or typed long ago) */
  t: number;
  /** why there is no number */
  note: string;
  /** where it opens */
  sub: 'arbitrage' | 'flips' | 'recipes';
  open: string;
  route?: Route | null;
}
/** Everything pinned, with how it stands at your saved prices (of any age: the row says how old). */
export function pinRows(d: Desk, gg: GGData): PinRow[] {
  const P = (d.st.pins || {}) as Record<string, number>;
  const keys = Object.keys(P).sort((a, b) => P[a] - P[b]);
  if (!keys.length) return [];
  const mm = keys.some(k => k.startsWith('A:')) ? mmRows(d, gg) : [];
  const out: PinRow[] = [];
  for (const key of keys) {
    const [kk, id] = [key.slice(0, 1), key.slice(2)];
    if (kk === 'A') {
      const [x, q] = id.split('|');
      const X = d.item(x),
        Q = d.item(q);
      if (!X || !Q) continue;
      const r = mm.find(r => r.X.id === x && r.Q.id === q);
      const ok = r && !r.need && !r.crossed && !r.tight && isFinite(r.margin as number);
      out.push({
        key,
        kind: 'arb',
        name: X.name + ' in ' + Q.name.replace(/ Orb$/, ''),
        a: X,
        b: Q,
        g: ok ? 1 + (r.margin as number) : null,
        profitEx: ok ? (r.profitEx as number) : NaN,
        t: r ? r.t : 0,
        note: !r
          ? 'not read yet: read it holding Alt'
          : r.need
            ? 'needs ' + r.need
            : r.crossed
              ? 'the two lists overlap'
              : r.tight
                ? 'gap too small'
                : '',
        sub: 'arbitrage',
        open: 'M' + x + q
      });
    } else if (kk === 'F') {
      const it = d.item(id);
      if (!it) continue;
      const p = bestRoutes(d, it).pick;
      out.push({
        key,
        kind: 'flip',
        name: it.name,
        a: it,
        g: p ? (p.m as number) : null,
        profitEx: p ? (p.pex as number) : NaN,
        // the older of the two markets it goes through
        t: p
          ? Math.min(readAt(it, p.A), readAt(it, p.B))
          : Math.max(readAt(it, 'ex'), readAt(it, 'c'), readAt(it, 'div')),
        note: p ? '' : 'needs prices in two of Exalted, Chaos and Divine',
        sub: 'flips',
        open: 'L' + id,
        route: p
      });
    } else if (kk === 'R') {
      const rc = d.st.recipes.find((r: Recipe) => r.id === id);
      if (!rc) continue;
      let c: ReturnType<typeof recCalc> | null = null;
      try {
        c = recCalc(d, rc);
      } catch (e) {}
      const ok = c && !c.miss.length && isFinite(c.M.mix);
      const ids = [...new Set([...rc.inputs, ...rc.outputs].map(x => x.id))].filter(i => !BASE[i]);
      const ts = ids.map(i => {
        const it = d.item(i) as Item | undefined;
        return it ? Math.max(readAt(it, 'ex'), readAt(it, 'c'), readAt(it, 'div')) : 0;
      });
      const first = d.item(rc.outputs[0] && rc.outputs[0].id) || d.item(rc.inputs[0] && rc.inputs[0].id);
      out.push({
        key,
        kind: 'recipe',
        name: rc.name,
        a: first,
        g: ok ? c!.M.mix : null,
        profitEx: ok ? c!.P.mix : NaN,
        t: ts.length ? Math.min(...ts) : 0,
        note: ok ? '' : 'needs prices: ' + (c ? c.miss.slice(0, 3).join(', ') : ''),
        sub: 'recipes',
        open: 'r' + id
      });
    }
  }
  return out;
}

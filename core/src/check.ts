// Currency Desk → Overview. One rule: GGG suggests, your hotkey confirms.
//
// - "To check": flips (a chain like Chaos → Omen → Exalted → Chaos) and recipes that pay on outside prices:
//   GGG's public hourly record of the Currency Exchange first, poe.ninja where GGG has no price (recipes only).
//   Each idea lists the markets to read; once all of them were read in the last hour, the exact profit is worked
//   out from your readings alone.
// - "Best now": the best arbitrage gaps, flips and recipes from your readings of the last hour.
// Arbitrage (the gap inside one market) only ever comes from your readings, so it has nothing to check.
import { BASE, BASES, BID, BNAME, Desk } from './desk.ts';
import { GOLD, blankItem } from './catalogue.ts';
import { mmRows, type GGData, type GGRow, type MMRow } from './marketMaking.ts';
import type { Item, Market, Recipe } from './model.ts';
import { recCalc, type RecCalc } from './recipes.ts';
import { liveRecRows, routesOf, type Route } from './routes.ts';
import { normName, slug } from './util.ts';
import type { Named } from './flip.ts';

/** Readings younger than this count as "read". */
export const FRESH_MS = 3600e3;
/** Estimated margins above this (50%) are listed last and marked: usually a few odd trades, not a market. */
export const WIDE = 0.5;
/** A recipe or flip "pays" above this. */
export const PAYS = 1.0005;
const BASE_NAME: Record<string, Market> = { 'Exalted Orb': 'ex', 'Chaos Orb': 'c', 'Divine Orb': 'div' };
const MKTS: Market[] = ['ex', 'c', 'div'];
const fresh = (t: number | undefined, now: number) => !!t && now - t < FRESH_MS;
/** As the Flips table picks: "now" when it pays (it fills at once), else the better of "now" and "orders". */
function pickOf(R: Route[]): Route | null {
  const now = R.find(r => r.kind === 'now') || null,
    ord = R.find(r => r.kind === 'orders') || null;
  return now && (now.m as number) > 1
    ? now
    : ord && (!now || (ord.m as number) > (now.m as number))
      ? ord
      : now;
}

// ---------------------------------------------------------------- your readings

/** When you last read (or typed) either list of one item's market. */
export function readAt(it: Item | undefined, m: Market): number {
  const ts = (it && it.ts) || {};
  return Math.max(ts[m + 'b'] || 0, ts[m + 's'] || 0);
}
/** When you last read the rate between two base currencies (a poe.ninja rate is not a reading). */
export function rateReadAt(d: Desk, a: Market, b: Market): number {
  const cv = d.st.conv || {};
  const t1 = Math.max(
    (cv[a + '>' + b] && cv[a + '>' + b].t) || 0,
    (cv[b + '>' + a] && cv[b + '>' + a].t) || 0
  );
  const r = d.st.rates,
    ts = (r.ts || {}) as Record<string, number>,
    src = (r.src || {}) as Record<string, string>;
  const at = (k: string) => (src[k] === 'ninja' ? 0 : ts[k] || 0);
  const pair = [a, b].sort().join('|');
  const t2 =
    pair === 'c|ex'
      ? at('c')
      : pair === 'c|div'
        ? at('divC')
        : Math.max(at('divEx'), Math.min(at('divC'), at('c')));
  return Math.max(t1, t2);
}

/** The desk as your readings of the last hour see it: older prices, poe.ninja rates and reference prices are
 *  left out. Your trade size stays as it is. */
export function freshDesk(d: Desk, now = Date.now()): Desk {
  const st = d.st;
  const blank = (): [string, string, string] => ['', '', ''];
  const items = st.items.map(it => {
    if (BASE[it.id] || !it.r) return it;
    const ts = it.ts || {};
    const r = {} as Item['r'];
    for (const m of MKTS) {
      const x = it.r[m];
      if (!x) continue;
      r[m] = { b: fresh(ts[m + 'b'], now) ? x.b : blank(), s: fresh(ts[m + 's'], now) ? x.s : blank() };
    }
    const dd = it.d
      ? Object.fromEntries(Object.entries(it.d).filter(([, v]) => v && fresh(v.t, now)))
      : undefined;
    return { ...it, r, d: dd } as Item;
  });
  const r0 = st.rates,
    ts = (r0.ts || {}) as Record<string, number>,
    src = (r0.src || {}) as Record<string, string>;
  const keep = (k: string) => fresh(ts[k], now) && src[k] !== 'ninja';
  const rates = {
    ...r0,
    c: keep('c') ? r0.c : '',
    cBuy: keep('cBuy') ? r0.cBuy : '',
    divC: keep('divC') ? r0.divC : '',
    divEx: keep('divEx') ? r0.divEx : ''
  };
  const conv = Object.fromEntries(
    Object.entries((st.conv || {}) as Record<string, { t?: number }>).filter(([, v]) => v && fresh(v.t, now))
  );
  const book = Object.fromEntries(
    Object.entries((st.book || {}) as Record<string, { t?: number }>).filter(([, v]) => v && fresh(v.t, now))
  );
  const fd = new Desk({ ...st, items, rates, conv, book, ref: {}, ninja: { ...st.ninja, use: false } });
  fd.bankEx = () => d.bankEx();
  return fd;
}

// ---------------------------------------------------------------- GGG's hourly record

/** An item as the lists show it: the desk's own item when it has one, else the GGG name. */
export interface CkItem {
  gid: string;
  id: string;
  name: string;
  it?: Item;
  base?: Market;
}
/** One exchange pair over a few hours (A < B by id). */
interface Agg {
  A: string;
  B: string;
  vA: number;
  vB: number;
  /** hours with trades: [hour, vA, vB] */
  hrs: [number, number, number][];
}

/** The newest `n` hours that have data. */
function lastHours(gg: GGData, n: number): number[] {
  return Object.keys(gg.hours)
    .map(Number)
    .filter(h => (gg.hours[h] || []).length)
    .sort((a, b) => b - a)
    .slice(0, n);
}
function aggregate(gg: GGData, hours: number[]): Map<string, Agg> {
  const out = new Map<string, Agg>();
  for (const h of hours)
    for (const r of gg.hours[h] as GGRow[]) {
      const flip = r[0] > r[1];
      const A = flip ? r[1] : r[0],
        B = flip ? r[0] : r[1];
      const vA = flip ? r[3] : r[2],
        vB = flip ? r[2] : r[3];
      const k = A + '|' + B;
      const g = out.get(k) || { A, B, vA: 0, vB: 0, hrs: [] };
      g.vA += vA;
      g.vB += vB;
      if (vA > 0 && vB > 0) g.hrs.push([h, vA, vB]);
      out.set(k, g);
    }
  return out;
}
/** Turns GGG ids into list items, matching the desk's items by name once per list. */
function itemsOf(d: Desk, gg: GGData) {
  const byName = new Map<string, Item>();
  for (const i of d.st.items) byName.set(normName(i.name), i);
  const memo = new Map<string, CkItem | null>();
  return (gid: string): CkItem | null => {
    let c = memo.get(gid);
    if (c !== undefined) return c;
    const name = gg.ids && gg.ids[gid];
    if (!name) c = null;
    else {
      const base = BASE_NAME[name];
      const it = base ? d.item(BID[base]) : byName.get(normName(name));
      c = { gid, id: it ? it.id : slug(name), name: it ? it.name : name, it, base };
    }
    memo.set(gid, c);
    return c;
  };
}
/** Each currency's value in Exalted: the base currencies from your rates, everything else from its busiest
 *  market against Exalted, Chaos or Divine. */
function marketValues(d: Desk, gg: GGData, agg: Map<string, Agg>): Map<string, number> {
  const baseOf = new Map<string, Market>();
  for (const [gid, name] of Object.entries(gg.ids || {}))
    if (BASE_NAME[name]) baseOf.set(gid, BASE_NAME[name]);
  const val = new Map<string, number>(),
    best = new Map<string, number>();
  for (const [gid, m] of baseOf) val.set(gid, d.exPer(m, 'sell'));
  for (const g of agg.values()) {
    const ma = baseOf.get(g.A),
      mb = baseOf.get(g.B);
    if (!!ma === !!mb || !(g.vA > 0 && g.vB > 0)) continue;
    const [x, vx, vq, m] = ma ? [g.B, g.vB, g.vA, ma] : [g.A, g.vA, g.vB, mb as Market];
    const exQ = d.exPer(m, 'sell');
    if (!(exQ > 0)) continue;
    const traded = vq * exQ;
    if (traded > (best.get(x) || 0)) {
      best.set(x, traded);
      val.set(x, (vq / vx) * exQ);
    }
  }
  return val;
}
/** Smallest hourly trading (in Exalted) for a market to be worth listing: your trade size, and at least one Divine. */
const minTraded = (d: Desk) => Math.max(d.bankEx() || 0, d.divEx() || 0);

/** The desk priced from GGG's average prices of the last hours, and poe.ninja where GGG has no price (when
 *  poe.ninja is turned on). Your readings are not used: this is the estimate a reading then confirms. */
export function ggDesk(d: Desk, gg: GGData, o: { hours?: number } = {}): Desk {
  const st = d.st;
  const agg = aggregate(gg, lastHours(gg, o.hours ?? 3));
  const ck = itemsOf(d, gg);
  const px = new Map<string, Partial<Record<Market, number>>>();
  const rate: Record<string, number> = {};
  for (const g of agg.values()) {
    if (!(g.vA > 0 && g.vB > 0)) continue;
    const a = ck(g.A),
      b = ck(g.B);
    if (!a || !b) continue;
    // price of a in b's units = vB / vA
    if (a.base && b.base) rate[a.base + '>' + b.base] = g.vB / g.vA;
    else if (b.base && a.it) (px.get(a.it.id) || px.set(a.it.id, {}).get(a.it.id)!)[b.base] = g.vB / g.vA;
    else if (a.base && b.it) (px.get(b.it.id) || px.set(b.it.id, {}).get(b.it.id)!)[a.base] = g.vA / g.vB;
  }
  const items = st.items.map(it => {
    if (BASE[it.id] || !it.r) return it;
    const p = px.get(it.id) || {};
    const r = {} as Item['r'];
    for (const m of MKTS) {
      const v = p[m];
      if (m === 'div' && !(v && v > 0) && !it.r.div) continue;
      r[m] =
        v && v > 0
          ? { b: ['1', String(v), ''], s: [String(v), '1', ''] }
          : { b: ['', '', ''], s: ['', '', ''] };
    }
    return { ...it, r, ts: {}, src: {}, d: undefined } as Item;
  });
  const per = (x: Market, q: Market) =>
    rate[x + '>' + q] || (rate[q + '>' + x] ? 1 / rate[q + '>' + x] : NaN);
  const cEx = per('c', 'ex'),
    dEx = per('div', 'ex'),
    dC = per('div', 'c');
  const S = (v: number, old: string) => (v > 0 ? String(v) : old);
  const rates = {
    ...st.rates,
    c: S(cEx, st.rates.c),
    cBuy: S(cEx, st.rates.cBuy),
    linked: cEx > 0 || st.rates.linked,
    divEx: S(dEx, st.rates.divEx),
    divC: S(dC, st.rates.divC)
  };
  const gd = new Desk({ ...st, items, rates, conv: {}, book: {} });
  gd.bankEx = () => d.bankEx();
  return gd;
}

// ---------------------------------------------------------------- flips: base → item → other base → back

export interface FlipLeg {
  from: CkItem;
  to: CkItem;
  /** how many `to` you get for 1 `from` (the average price over the hours) */
  rate: number;
  /** `to` traded per hour in this market */
  perH: number;
  /** Exalted traded per hour in this market, at market values */
  tradedEx: number;
  /** units of `from` given and `to` received */
  give: number;
  get: number;
  /** more than an hour of this market's trading */
  thin: boolean;
}
export interface FlipIdea {
  key: string;
  /** [start, item, other base, start] */
  path: CkItem[];
  S: Market;
  T: Market;
  legs: FlipLeg[];
  /** the product of the three rates, − 1 */
  margin: number;
  /** the start currency: k in, q out (whole units) */
  k: number;
  q: number;
  /** k in Exalted */
  cost: number;
  profitEx: number;
  /** the slowest of the three markets, Exalted traded per hour */
  minTradedEx: number;
  /** hours in which it paid, of the hours all three markets traded */
  paid: number;
  seen: number;
  /** a margin this big usually comes from a few odd trades in one market */
  wide: boolean;
  /** the start costs more than your trade size (the smallest start that pays after rounding) */
  overBudget: boolean;
}
export interface FlipOpts {
  min?: number;
  hours?: number;
  /** hours for the hour-by-hour check */
  check?: number;
}

/** Flips that pay on GGG's average prices: buy an item with Exalted, Chaos or Divine, sell it for another of
 *  them, and change back. Every market must trade at least your trade size (and one Divine) an hour, and the
 *  flip must also have paid in most of the last 6 hours. */
export function flipIdeas(d: Desk, gg: GGData, o: FlipOpts = {}): FlipIdea[] {
  const min = o.min ?? 0.01;
  if (!gg.ids) return [];
  const hours = lastHours(gg, o.hours ?? 3);
  if (!hours.length) return [];
  const nH = hours.length;
  const agg = aggregate(gg, hours);
  const aggH = aggregate(gg, lastHours(gg, o.check ?? 6));
  const val = marketValues(d, gg, agg);
  const floor = minTraded(d);
  type Edge = { to: string; rate: number; perH: number; tradedEx: number; hr: Map<number, number> };
  const out = new Map<string, Edge[]>();
  const add = (a: string, e: Edge) => (out.get(a) || out.set(a, []).get(a)!).push(e);
  for (const g of agg.values()) {
    if (!(g.vA > 0 && g.vB > 0)) continue;
    const ta = (g.vA / nH) * (val.get(g.A) as number),
      tb = (g.vB / nH) * (val.get(g.B) as number);
    const tradedEx = ta > 0 && tb > 0 ? Math.min(ta, tb) : ta > 0 ? ta : tb;
    if (!(tradedEx >= floor)) continue;
    const hb = new Map<number, number>(),
      ha = new Map<number, number>();
    for (const [h, vA, vB] of aggH.get(g.A + '|' + g.B)?.hrs || []) {
      hb.set(h, vB / vA);
      ha.set(h, vA / vB);
    }
    add(g.A, { to: g.B, rate: g.vB / g.vA, perH: g.vB / nH, tradedEx, hr: hb });
    add(g.B, { to: g.A, rate: g.vA / g.vB, perH: g.vA / nH, tradedEx, hr: ha });
  }
  const item = itemsOf(d, gg);
  const edge = (a: string, b: string) => (out.get(a) || []).find(e => e.to === b);
  const bases = [...out.keys()].filter(g => item(g)?.base);
  const ideas: FlipIdea[] = [];
  const budget = d.bankEx();
  for (const s of bases) {
    const S = item(s)!;
    const exS = d.exPer(S.base as Market, 'sell');
    if (!(exS > 0)) continue;
    for (const e1 of out.get(s) || []) {
      const X = item(e1.to);
      if (!X || X.base) continue;
      for (const e2 of out.get(e1.to) || []) {
        const T = item(e2.to);
        if (!T || !T.base || e2.to === s) continue;
        const e3 = edge(e2.to, s);
        if (!e3) continue;
        const path = [S, X, T, S];
        const legs: FlipLeg[] = [e1, e2, e3].map((e, i) => ({
          from: path[i],
          to: path[i + 1],
          rate: e.rate,
          perH: e.perH,
          tradedEx: e.tradedEx,
          give: 0,
          get: 0,
          thin: false
        }));
        const margin = legs.reduce((p, l) => p * l.rate, 1) - 1;
        if (!(margin >= min)) continue;
        // hour by hour
        let seen = 0,
          paid = 0;
        for (const [h, r1] of e1.hr) {
          const r2 = e2.hr.get(h),
            r3 = e3.hr.get(h);
          if (!(r2 && r3)) continue;
          seen++;
          if (r1 * r2 * r3 - 1 >= min) paid++;
        }
        if (seen < 3 || paid < Math.ceil((seen * 2) / 3)) continue;
        // whole units: your trade size, or the smallest start that still pays after rounding (up to 20×)
        const run = (k: number) => legs.reduce((amt, l) => Math.floor(amt * l.rate + 1e-9), k);
        const k0 = Math.max(1, Math.floor(budget / exS));
        let k = 0;
        for (let t = k0; t <= k0 * 20 && t <= k0 + 5000; t++)
          if (run(t) - t >= Math.max(1, Math.floor(t * margin * 0.5))) {
            k = t;
            break;
          }
        if (!k) continue;
        let amt = k;
        for (const l of legs) {
          l.give = amt;
          l.get = Math.floor(amt * l.rate + 1e-9);
          l.thin = l.perH > 0 && l.get > l.perH;
          amt = l.get;
        }
        ideas.push({
          key: [S.base, X.id, T.base].join('>'),
          path,
          S: S.base as Market,
          T: T.base as Market,
          legs,
          margin,
          k,
          q: amt,
          cost: k * exS,
          profitEx: (amt - k) * exS,
          minTradedEx: Math.min(...legs.map(l => l.tradedEx)),
          paid,
          seen,
          wide: margin > WIDE,
          overBudget: budget > 0 && k * exS > budget * 1.05
        });
      }
    }
  }
  // best first: ordinary margins, within your trade size, no step bigger than an hour of trading; then by margin
  const thin = (x: FlipIdea) => x.legs.some(l => l.thin);
  return ideas.sort(
    (a, b) => +a.wide - +b.wide || +a.overBudget - +b.overBudget || +thin(a) - +thin(b) || b.margin - a.margin
  );
}

// ---------------------------------------------------------------- the checklist

/** One market to read for an idea. */
export interface CheckMark {
  /** the item and the currency it is priced in (both base currencies for a rate) */
  a: Named;
  b: Named;
  rate: boolean;
  /** read in the last hour */
  ok: boolean;
  /** when it was last read (0 = never) */
  t: number;
}
const markOf = (d: Desk, fd: Desk, it: Item | undefined, name: string, m: Market): CheckMark => ({
  a: it || { id: slug(name), name },
  b: d.item(BID[m]) || { id: BID[m], name: BNAME[m] + ' Orb' },
  rate: false,
  ok: !!it && !!(fd.pair(it, m, 'b') || fd.pair(it, m, 's')),
  t: readAt(it, m)
});
const rateMark = (d: Desk, fd: Desk, a: Market, b: Market): CheckMark => ({
  a: d.item(BID[a]) || { id: BID[a], name: BNAME[a] + ' Orb' },
  b: d.item(BID[b]) || { id: BID[b], name: BNAME[b] + ' Orb' },
  rate: true,
  ok: fd.conv(a, b) > 0,
  t: rateReadAt(d, a, b)
});

export interface FlipCheck {
  key: string;
  idea: FlipIdea;
  /** the item is on your desk (the reader only knows items on the Data tab) */
  onDesk: boolean;
  marks: CheckMark[];
  /** every market read in the last hour */
  done: boolean;
  /** the same flip worked out from your readings ("now" when it pays, else the better of "now" and "orders") */
  exact: Route | null;
}
/** The flips to check: the best estimated flip of each item, with the markets to read and, once all are read,
 *  the exact result from your readings. */
export function flipChecks(d: Desk, gg: GGData, o: FlipOpts & { now?: number; fd?: Desk } = {}): FlipCheck[] {
  const fd = o.fd || freshDesk(d, o.now);
  const seen = new Set<string>();
  const out: FlipCheck[] = [];
  for (const idea of flipIdeas(d, gg, o)) {
    const X = idea.path[1];
    if (seen.has(X.id)) continue;
    seen.add(X.id);
    const it = X.it;
    const marks = [
      markOf(d, fd, it, X.name, idea.S),
      markOf(d, fd, it, X.name, idea.T),
      rateMark(d, fd, idea.T, idea.S)
    ];
    const done = !!it && marks.every(m => m.ok);
    let exact: Route | null = null;
    if (done && it) exact = pickOf(routesOf(fd, it).filter(r => r.A === idea.S && r.B === idea.T));
    out.push({ key: idea.key, idea, onDesk: !!it, marks, done, exact });
  }
  return out;
}

export interface RecipeCheck {
  rc: Recipe;
  /** on GGG's prices, poe.ninja where GGG has none */
  est: RecCalc;
  /** how many of its prices came from each */
  src: { gg: number; ninja: number };
  marks: CheckMark[];
  done: boolean;
  /** from your readings of the last hour */
  exact: RecCalc | null;
}
/** The recipes to check: the ones that pay on the estimate, with the items to read and, once all are read,
 *  the exact result from your readings. */
export function recipeChecks(
  d: Desk,
  gg: GGData,
  o: { now?: number; fd?: Desk; gd?: Desk } = {}
): RecipeCheck[] {
  const fd = o.fd || freshDesk(d, o.now),
    gd = o.gd || ggDesk(d, gg);
  const out: RecipeCheck[] = [];
  const calc = (dd: Desk, rc: Recipe) => {
    try {
      const c = recCalc(dd, rc);
      return c.miss.length || !isFinite(c.M.mix) ? null : c;
    } catch (e) {
      return null;
    }
  };
  for (const rc of d.st.recipes) {
    const est = calc(gd, rc);
    if (!est || !(est.M.mix > PAYS)) continue;
    const ids = [...new Set([...rc.inputs, ...rc.outputs].map(x => x.id))].filter(id => !BASE[id]);
    const src = { gg: 0, ninja: 0 };
    const marks: CheckMark[] = [];
    const need = new Set<Market>();
    for (const id of ids) {
      const it = d.item(id),
        g = gd.item(id),
        f = fd.item(id);
      if (!it || !g) continue;
      if (MKTS.some(m => gd.pair(g, m, 'b'))) src.gg++;
      else src.ninja++;
      const readIn = MKTS.filter(m => !!f && !!(fd.pair(f, m, 'b') || fd.pair(f, m, 's')));
      // a price read only in Chaos or Divine needs that rate to become Exalted
      if (readIn.length && !readIn.includes('ex')) need.add(readIn[0]);
      // shown against whichever base currency you read it in last
      const m = MKTS.map(m => [m, readAt(it, m)] as [Market, number]).sort((a, b) => b[1] - a[1])[0][0];
      marks.push({
        a: it,
        b: d.item(BID[m]) || { id: BID[m], name: BNAME[m] },
        rate: false,
        ok: readIn.length > 0,
        t: Math.max(...MKTS.map(m => readAt(it, m)))
      });
    }
    for (const m of need) if (m !== 'ex') marks.push(rateMark(d, fd, m, 'ex'));
    const exact = marks.every(m => m.ok) ? calc(fd, rc) : null;
    out.push({ rc, est, src, marks, done: !!exact, exact });
  }
  return out.sort((a, b) => b.est.M.mix - a.est.M.mix);
}

// ---------------------------------------------------------------- best now

export interface BestNow {
  arb: MMRow[];
  flips: { it: Item; r: Route }[];
  recipes: { rc: Recipe; c: RecCalc }[];
}
/** The best few of each kind from your readings of the last hour. */
export function bestNow(d: Desk, gg: GGData, o: { now?: number; fd?: Desk; n?: number } = {}): BestNow {
  const now = o.now ?? Date.now(),
    n = o.n ?? 3;
  const fd = o.fd || freshDesk(d, now);
  const arb = mmRows(d, gg)
    .filter(
      r => fresh(r.t, now) && !r.need && !r.tight && !r.crossed && !r.overBudget && (r.margin as number) > 0
    )
    .slice(0, n);
  const flips: { it: Item; r: Route }[] = [];
  for (const it of fd.st.items) {
    if (BASE[it.id] || it.example) continue;
    if (!BASES.some(([m]) => fd.pair(it, m, 'b') || fd.pair(it, m, 's'))) continue;
    // a flip buys with one currency and sells for another; inside one market it is arbitrage
    const p = pickOf(routesOf(fd, it).filter(r => r.A !== r.B));
    if (p && (p.m as number) > PAYS) flips.push({ it, r: p });
  }
  flips.sort((a, b) => (b.r.m as number) - (a.r.m as number));
  const recipes = liveRecRows(fd)
    .filter(x => x.c.M.mix > PAYS)
    .sort((a, b) => b.c.M.mix - a.c.M.mix)
    .slice(0, n)
    .map(x => ({ rc: x.rc, c: x.c }));
  return { arb, flips: flips.slice(0, n), recipes };
}

/** Puts an item from GGG's list on your desk, so the reader knows it. Returns the item. */
export function addToDesk(d: Desk, c: { id: string; name: string }): Item {
  const have = d.item(c.id) || d.st.items.find(i => normName(i.name) === normName(c.name));
  if (have) return have;
  const it = blankItem({
    id: c.id,
    name: c.name,
    group: /^Omen of /i.test(c.name) ? 'Omens' : 'Other',
    g: GOLD[c.name] !== undefined ? String(GOLD[c.name]) : ''
  });
  d.st.items.push(it);
  return it;
}

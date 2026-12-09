// Market making (Live → Market making): place your own buy and sell orders inside the gap, sized in
// whole units, checked against GGG's public hourly Currency Exchange summary. Ported from 1.0.x
// 24-market-making.js. The hourly data is fetched by the desktop side and passed in as `GGData`.
import { BASE, perK, type Desk } from './desk.ts';
import type { Named } from './flip.ts';
import type { Item, Market } from './model.ts';
import { normName } from './util.ts';

/** One hour, one league, only pairs that involve Exalted, Chaos or Divine:
 *  [idA, idB, volA, volB, lowA, lowB, highA, highB] */
export type GGRow = [string, string, number, number, number, number, number, number];
export interface GGData {
  /** hour (unix seconds) -> rows */
  hours: Record<string, GGRow[]>;
  /** GGG item id -> name (from RePoE's base_items) */
  ids: Record<string, string> | null;
  league: string;
  t: number;
  /** name -> id, built on first use */
  rev?: Record<string, string> | null;
}
export const ggEmpty = (): GGData => ({ hours: {}, ids: null, league: '', t: 0, rev: null });
export const GGU = 'https://web.poecdn.com/api/currency-exchange/poe2/';

export const ggShort = (s: unknown): string => String(s).split('/').pop() as string;
/** Your league if GGG lists it, else the busiest temporary league. */
export function ggLeague(j: any, want?: string): string {
  const cnt: Record<string, number> = {};
  for (const m of j.markets || []) cnt[m.league] = (cnt[m.league] || 0) + 1;
  if (want && cnt[want]) return want;
  return (
    Object.entries(cnt)
      .filter(([l]) => !/^(Standard|Hardcore)$|^HC |Hardcore|SSF/i.test(l))
      .sort((a, b) => b[1] - a[1])
      .map(x => x[0])[0] || ''
  );
}
export function ggParseHour(j: any, league: string, ids: Record<string, string> | null): GGRow[] {
  const base = new Set(['CurrencyAddModToRare', 'CurrencyRerollRare', 'CurrencyModValues']);
  for (const [k, v] of Object.entries(ids || {})) if (['Exalted Orb', 'Chaos Orb', 'Divine Orb'].includes(v)) base.add(k);
  const out: GGRow[] = [];
  for (const m of j.markets || []) {
    if (m.league !== league) continue;
    const pr = (m.market_pair || String(m.market_id || '').split('|')).map(ggShort);
    if (pr.length !== 2) continue;
    const [A, B] = pr;
    if (!base.has(A) && !base.has(B)) continue;
    const g = (o: any, k: string) => {
      if (!o) return 0;
      for (const [kk, v] of Object.entries(o)) if (ggShort(kk) === k) return +(v as number) || 0;
      return 0;
    };
    out.push([A, B, g(m.volume_traded, A), g(m.volume_traded, B), g(m.lowest_ratio, A), g(m.lowest_ratio, B), g(m.highest_ratio, A), g(m.highest_ratio, B)]);
  }
  return out;
}
/** RePoE's base_items: GGG id (last path part) -> name. */
export function ggIdsFromRepoe(j: Record<string, any>): Record<string, string> {
  const ids: Record<string, string> = {};
  for (const [k, v] of Object.entries(j)) if (v && v.name) ids[k.split('/').pop() as string] = v.name;
  return ids;
}
export function ggId(gg: GGData, name: string): string | null {
  if (!gg.ids) return null;
  if (!gg.rev) {
    gg.rev = {};
    const seen = new Set<string>();
    for (const rows of Object.values(gg.hours))
      for (const r of rows) {
        seen.add(r[0]);
        seen.add(r[1]);
      }
    for (const id of seen) {
      const n = gg.ids[id];
      if (n && !gg.rev[normName(n)]) gg.rev[normName(n)] = id;
    }
  }
  return gg.rev[normName(name)] || null;
}
export interface GGStats {
  vX: number;
  vQ: number;
  perH: number;
  avg: number;
  lo: number;
  hi: number;
  pts: [number, number][];
  nH: number;
}
/** Last 24 h for one pair, as price of X in Q: units of X traded, average, lowest, highest. */
export function ggStats(gg: GGData, xName: string, qName: string): GGStats | null {
  const sx = ggId(gg, xName),
    sq = ggId(gg, qName);
  const nH = Object.keys(gg.hours).length;
  if (!sx || !sq || !nH) return null;
  let vX = 0,
    vQ = 0,
    lo = Infinity,
    hi = 0;
  const pts: [number, number][] = [];
  for (const [h, rows] of Object.entries(gg.hours))
    for (const r of rows) {
      let f;
      if (r[0] === sx && r[1] === sq) f = 0;
      else if (r[0] === sq && r[1] === sx) f = 1;
      else continue;
      const vx = f ? r[3] : r[2],
        vq = f ? r[2] : r[3];
      const p = (x: number, q: number) => (x > 0 && q > 0 ? q / x : NaN);
      const p1 = f ? p(r[5], r[4]) : p(r[4], r[5]),
        p2 = f ? p(r[7], r[6]) : p(r[6], r[7]);
      vX += vx;
      vQ += vq;
      for (const x of [p1, p2])
        if (x > 0) {
          lo = Math.min(lo, x);
          hi = Math.max(hi, x);
        }
      if (vx > 0 && vq > 0) pts.push([+h, vq / vx]);
    }
  return { vX, vQ, perH: vX / nH, avg: vX > 0 ? vQ / vX : NaN, lo: isFinite(lo) ? lo : NaN, hi: hi || NaN, pts: pts.sort((a, b) => a[0] - b[0]), nH };
}
/** The last 24 hours for one pair, hour by hour: volume, low, high, average. */
export function ggHourly(gg: GGData, xName: string, qName: string) {
  const sx = ggId(gg, xName),
    sq = ggId(gg, qName);
  if (!sx || !sq) return [];
  const hs = Object.keys(gg.hours)
    .map(Number)
    .sort((a, b) => a - b)
    .slice(-24);
  return hs.map(h => {
    const o = { h, vx: 0, lo: NaN, hi: NaN, avg: NaN };
    for (const r of gg.hours[h] || []) {
      let f;
      if (r[0] === sx && r[1] === sq) f = 0;
      else if (r[0] === sq && r[1] === sx) f = 1;
      else continue;
      const vx = f ? r[3] : r[2],
        vq = f ? r[2] : r[3];
      const p = (x: number, q: number) => (x > 0 && q > 0 ? q / x : NaN);
      const a = f ? p(r[5], r[4]) : p(r[4], r[5]),
        b = f ? p(r[7], r[6]) : p(r[6], r[7]);
      o.vx += vx;
      const ps = [a, b].filter(x => x > 0);
      if (ps.length) {
        o.lo = Math.min(isNaN(o.lo) ? Infinity : o.lo, ...ps);
        o.hi = Math.max(isNaN(o.hi) ? 0 : o.hi, ...ps);
      }
      if (vx > 0 && vq > 0) o.avg = vq / vx;
    }
    return o;
  });
}

/** Value of 1 of something in Exalted. */
export const valEx = (d: Desk, it: Item): number =>
  BASE[it.id] ? d.exPer(BASE[it.id], 'sell') : d.bestSell(it).v > 0 ? d.bestSell(it).v : d.refEx(it);

/** A saved reading of one market (both lists as read from the exchange). */
export interface BookEntry {
  t: number;
  /** Available trades: [want, have, stock] */
  A?: number[][];
  /** Competing trades: [want, have, stock] */
  C?: number[][];
  mr?: [number, number] | null;
  by?: string;
  [k: string]: unknown;
}
/** Both lists of a saved reading, as price of X in Q with how many X. */
export function bookDepth(e: BookEntry, wantIsX: boolean) {
  const ok = (r: number[]) => r && r[0] > 0 && r[1] > 0;
  let asks: [number, number][] = [],
    bids: [number, number][] = [];
  if (wantIsX) {
    asks = (e.A || []).filter(ok).map(([a, b, s]) => [b / a, s > 0 ? s : Infinity]);
    bids = (e.C || []).filter(ok).map(([a, b, s]) => [b / a, s > 0 ? (s * a) / b : Infinity]);
  } else {
    bids = (e.A || []).filter(ok).map(([a, b, s]) => [a / b, s > 0 ? (s * b) / a : Infinity]);
    asks = (e.C || []).filter(ok).map(([a, b, s]) => [a / b, s > 0 ? s : Infinity]);
  }
  asks.sort((x, y) => x[0] - y[0]);
  bids.sort((x, y) => y[0] - x[0]);
  return { asks, bids };
}
/** One step inside the gap, in the game's own display (two decimals on the side that is not 1). */
export function stepIn(p: number, up: boolean): number {
  if (p >= 1) return Math.round((p + (up ? 0.01 : -0.01)) * 100) / 100;
  const inv = Math.round((1 / p + (up ? -0.01 : 0.01)) * 100) / 100;
  return inv > 0 ? 1 / inv : p;
}
export const stepK = (p: number, up: boolean, k: number): number => {
  for (let i = 0; i < k; i++) p = stepIn(p, up);
  return p;
};
export function gapSteps(bid: number, ask: number): number {
  let n = 0,
    p = bid;
  while (n < 400) {
    p = stepIn(p, true);
    if (!(p < ask - 1e-9)) break;
    n++;
  }
  return n;
}

export interface MMOrder {
  n: number;
  k: number;
  m: number;
}
export interface MMRow {
  X: Item;
  Q: Item;
  t: number;
  d: ReturnType<typeof bookDepth>;
  need?: string;
  crossed?: boolean;
  tight?: boolean;
  bid?: number;
  ask?: number;
  gap?: number;
  steps?: number;
  si?: number;
  exact?: boolean;
  lad?: MMOrder[];
  key?: string;
  manual?: boolean;
  li?: number;
  n?: number;
  k?: number;
  m?: number;
  buy?: number;
  sell?: number;
  margin?: number;
  profitEx?: number;
  gold?: number;
  overBudget?: boolean;
  cost?: number;
  one?: number;
  g?: GGStats | null;
  tFill?: number;
  perHour?: number;
  risky?: boolean | null;
  pg?: number;
}

/** Your two orders for one pair: one step (or st.mmSteps) inside the gap each side, in whole units whose
 *  ratio shows exactly the target price in the game; sized to your trade size, or by your +/- choice. */
export function mmCalc(d: Desk, gg: GGData, o: { X: Item; Q: Item; e: BookEntry; wantIsX: boolean }): MMRow {
  const st = d.st;
  const { X, Q, e } = o;
  const dd = bookDepth(e, o.wantIsX);
  const r: MMRow = { X, Q, t: e.t, d: dd };
  if (!dd.asks.length || !dd.bids.length) {
    r.need = !dd.asks.length && !dd.bids.length ? 'both lists' : !dd.asks.length ? 'the Available list' : 'the Competing list';
    return r;
  }
  const bid = dd.bids[0][0],
    ask = dd.asks[0][0];
  Object.assign(r, { bid, ask, gap: ask / bid - 1 });
  if (!(ask > bid)) {
    r.crossed = true;
    return r;
  }
  r.steps = gapSteps(bid, ask);
  r.si = Math.min(st.mmSteps || 1, Math.floor(r.steps / 2));
  if (r.si < 1) {
    r.tight = true;
    return r;
  }
  const buy = stepK(bid, true, r.si),
    sell = stepK(ask, false, r.si);
  if (!(buy < sell)) {
    r.tight = true;
    return r;
  }
  const vq = valEx(d, Q);
  const budgetQ = vq > 0 ? d.bankEx() / vq : NaN;
  const n0 = Math.max(1, Math.floor((budgetQ > 0 ? budgetQ : buy) / buy + 1e-9));
  const want = sell / buy - 1;
  const disp = (p: number) => (p >= 1 ? p : 1 / p);
  const hits = (tol: number) => {
    const c: MMOrder[] = [];
    for (let n = 1; n <= 500; n++) {
      const k = Math.ceil(n * buy - 1e-9),
        m = Math.floor(n * sell + 1e-9);
      if (m <= k || k / n >= ask || m / n <= bid) continue;
      if (Math.abs(disp(k / n) - disp(buy)) < tol && Math.abs(disp(m / n) - disp(sell)) < tol) c.push({ n, k, m });
    }
    return c;
  };
  const cap = Math.max(n0, 20);
  let c = hits(0.00501);
  r.exact = true;
  if (!c.some(x => x.n <= cap)) {
    const c2 = hits(0.01501).filter(x => x.n <= cap);
    if (c2.length || !c.length) {
      c = c2.length ? c2 : hits(0.01501);
      r.exact = false;
    }
  }
  if (!c.length) {
    let best: MMOrder | null = null;
    for (let n = 1; n <= 500; n++) {
      const k = Math.ceil(n * buy - 1e-9),
        m = Math.floor(n * sell + 1e-9);
      if (m <= k || k / n >= ask || m / n <= bid) continue;
      const loss = (k / n - buy) / buy + (sell - m / n) / sell;
      if (loss <= want * 0.25) {
        best = { n, k, m };
        break;
      }
    }
    if (best) c = [best];
  }
  let o2: MMOrder | undefined = c.filter(x => x.n <= n0).pop() || c[0];
  if (budgetQ > 0 && (!o2 || o2.k > budgetQ * 1.05)) {
    let best: MMOrder | null = null;
    for (let n = 1; n <= Math.min(n0, 500); n++) {
      const k = Math.ceil(n * buy - 1e-9),
        m = Math.floor(n * sell + 1e-9);
      if (m <= k || k > budgetQ * 1.05 || k / n >= ask || m / n <= bid) continue;
      const loss = (k / n - buy) / buy + (sell - m / n) / sell;
      if (loss > want * 0.5) continue;
      if (!best || m - k > best.m - best.k) best = { n, k, m };
    }
    if (best) {
      o2 = best;
      r.exact = false;
    }
  }
  {
    const ok = (n: number): MMOrder | null => {
      const k = Math.ceil(n * buy - 1e-9),
        m = Math.floor(n * sell + 1e-9);
      if (m <= k || k / n >= ask || m / n <= bid) return null;
      const loss = (k / n - buy) / buy + (sell - m / n) / sell;
      return loss > want * 0.5 ? null : { n, k, m };
    };
    // the +/- ladder: each step up makes at least 25% more profit than the one before
    const lad: MMOrder[] = [];
    for (let n = 1; n <= 500; n++) {
      const x = ok(n);
      if (x) {
        const L = lad[lad.length - 1],
          pa = L ? L.m - L.k : 0,
          p = x.m - x.k;
        if (!L || (p > pa && p >= pa * 1.25)) lad.push(x);
      }
    }
    r.lad = lad;
    r.key = X.id + '|' + Q.id;
    const want_n = st.mmN && st.mmN[r.key];
    if (want_n && lad.length) {
      let pick = lad[0];
      for (const x of lad) if (x.n <= want_n) pick = x;
      o2 = pick;
      r.manual = true;
      r.exact = false;
    }
    if (o2 && lad.length) {
      let i = -1;
      for (let j = 0; j < lad.length; j++) if (lad[j].n <= o2.n) i = j;
      r.li = i;
    }
  }
  if (!o2) {
    r.tight = true;
    return r;
  }
  Object.assign(r, {
    n: o2.n,
    k: o2.k,
    m: o2.m,
    buy,
    sell,
    margin: o2.m / o2.k - 1,
    profitEx: (o2.m - o2.k) * vq,
    gold: o2.n * d.goldOf(X) + o2.m * d.goldOf(Q),
    overBudget: !r.manual && budgetQ > 0 && o2.k > budgetQ * 1.05,
    cost: o2.k * vq,
    one: buy * vq
  });
  const g = ggStats(gg, X.name, Q.name);
  r.g = g;
  if (g && g.perH > 0) {
    r.tFill = o2.n / (g.perH / 2);
    r.perHour = (r.profitEx as number) / Math.max(r.tFill, 0.1);
  }
  r.risky = g && g.lo > 0 && g.hi > 0 && g.hi / g.lo - 1 > Math.max(r.gap as number, 0.0001) * 1.5;
  {
    const gx = d.goldK(X),
      gq = d.goldK(Q);
    r.gold = (r.n as number) * gx + (r.m as number) * gq;
    r.pg = perK(r.profitEx as number, r.gold);
  }
  return r;
}

/** Every market you have read, as X priced in Q (Q is the base currency, or the cheaper one), best first. */
export function mmRows(d: Desk, gg: GGData): MMRow[] {
  const st = d.st;
  const seen = new Map<string, { X: Item; Q: Item; e: BookEntry; wantIsX: boolean }>();
  for (const [key, e] of Object.entries((st.book || {}) as Record<string, BookEntry>)) {
    const [wa, ha] = key.split('>');
    const W = d.item(wa),
      H = d.item(ha);
    if (!W || !H || !e) continue;
    let X: Item, Q: Item;
    if (BASE[ha] && !BASE[wa]) {
      X = W;
      Q = H;
    } else if (BASE[wa] && !BASE[ha]) {
      X = H;
      Q = W;
    } else {
      const a = valEx(d, W),
        b = valEx(d, H);
      if (!(a > 0 && b > 0)) continue;
      if (a >= b) {
        X = W;
        Q = H;
      } else {
        X = H;
        Q = W;
      }
    }
    const mk = X.id + '|' + Q.id,
      prev = seen.get(mk);
    if (prev && prev.e.t >= e.t) continue;
    seen.set(mk, { X, Q, e, wantIsX: wa === X.id });
  }
  const rows = [...seen.values()].map(o => mmCalc(d, gg, o));
  const score = (r: MMRow) =>
    r.need || r.tight || r.crossed ? -2e6 : r.overBudget ? -1e6 + (r.margin as number) : (r.perHour as number) > 0 ? 1e6 + (r.perHour as number) : (r.margin as number);
  return rows.sort((a, b) => score(b) - score(a));
}

/** Hours as words: "< 1 min", "25 min", "3.5 h", "2 days". */
export const dur = (h: number): string =>
  !(h > 0) ? '—' : h < 1 / 60 ? '< 1 min' : h < 1 ? Math.round(h * 60) + ' min' : h < 48 ? (h < 10 ? h.toFixed(1) : Math.round(h)) + ' h' : Math.round(h / 24) + ' days';

/** Busy markets (by 24 h volume in Exalted) you have not read yet. `scanned` holds "idA|idB" keys (sorted). */
export function mmDiscover(d: Desk, gg: GGData, scanned: Set<string>): { n: string; q: string; ex: number; it: Named }[] {
  if (!gg.ids || !Object.keys(gg.hours).length) return [];
  const agg: Record<string, { A: string; B: string; vA: number; vB: number }> = {};
  const bid: Record<string, Market> = {};
  for (const [id, n] of Object.entries(gg.ids))
    if (['Exalted Orb', 'Chaos Orb', 'Divine Orb'].includes(n)) bid[id] = n === 'Exalted Orb' ? 'ex' : n === 'Chaos Orb' ? 'c' : 'div';
  for (const rows of Object.values(gg.hours))
    for (const r of rows) {
      const k = [r[0], r[1]].sort().join('|');
      const a = agg[k] || (agg[k] = { A: r[0], B: r[1], vA: 0, vB: 0 });
      if (r[0] === a.A) {
        a.vA += r[2];
        a.vB += r[3];
      } else {
        a.vA += r[3];
        a.vB += r[2];
      }
    }
  const out: { n: string; q: string; ex: number; it: Named }[] = [];
  for (const [k, a] of Object.entries(agg)) {
    if (scanned.has(k)) continue;
    let q: string, x: string, vq: number;
    if (bid[a.B] && !bid[a.A]) {
      q = a.B;
      x = a.A;
      vq = a.vB;
    } else if (bid[a.A] && !bid[a.B]) {
      q = a.A;
      x = a.B;
      vq = a.vA;
    } else continue;
    const ex = vq * d.exPer(bid[q], 'sell');
    const n = gg.ids[x];
    if (!n || !(ex > 0)) continue;
    const it = d.st.items.find(i => normName(i.name) === normName(n)) || { id: '', name: n };
    out.push({ n, q: gg.ids[q], ex, it });
  }
  out.sort((a, b) => b.ex - a.ex);
  return out.slice(0, 10);
}

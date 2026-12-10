// "To check": trade ideas worked out from GGG's public hourly Currency Exchange summary, which lists every
// exchange pair separately (the lowest and highest price traded each hour, and how much traded). poe.ninja and
// poe2scout give one averaged price per item, so they cannot show a difference between markets.
//
// - Arbitrage: the gap within one market (an item against Exalted, Chaos or Divine): buy with an order near the
//   low end, sell with an order near the high end.
// - Flip: a chain of 3 exchanges that comes back to the currency you started with, with more of it
//   (Exalted → X → Chaos → Exalted, Exalted → X → Y → Exalted, …).
//
// Your own readings come first: a market you read less than an hour ago uses your reading instead of the hourly
// data. These are trades that already happened, not live orders, so every idea is something to check in game.
import { BASE, BID, perK, type Desk } from './desk.ts';
import { stepK, type GGData, type GGRow, type MMRow } from './marketMaking.ts';
import type { Item, Market } from './model.ts';
import { normName, slug } from './util.ts';

export const FRESH_MS = 3600e3;
/** Gaps wider than this (50%) are listed last and marked: usually a few odd trades, not a market. */
export const WIDE = 0.5;
const BASE_NAME: Record<string, Market> = { 'Exalted Orb': 'ex', 'Chaos Orb': 'c', 'Divine Orb': 'div' };
/** Preference when a chain passes more than one base currency: it is shown starting from the first of these. */
const BASE_ORDER: Market[] = ['ex', 'c', 'div'];

/** An item as the lists show it: the desk's own item when it has one (picture, gold fee), else the GGG name. */
export interface CkItem {
  gid: string;
  id: string;
  name: string;
  it?: Item;
  base?: Market;
}
/** One exchange pair over a few hours, prices as B per A (A < B by id). */
interface Agg {
  A: string;
  B: string;
  vA: number;
  vB: number;
  /** hours with trades, newest first: [hour, vA, vB, lo, hi] (B per A) */
  hrs: [number, number, number, number, number][];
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
      // B per A from each of the two ratio records
      const p = (a: number, b: number) => (a > 0 && b > 0 ? b / a : NaN);
      const p1 = flip ? p(r[5], r[4]) : p(r[4], r[5]),
        p2 = flip ? p(r[7], r[6]) : p(r[6], r[7]);
      const ps = [p1, p2].filter(x => x > 0);
      const k = A + '|' + B;
      const g = out.get(k) || { A, B, vA: 0, vB: 0, hrs: [] };
      g.vA += vA;
      g.vB += vB;
      if (vA > 0 && vB > 0 && ps.length) g.hrs.push([h, vA, vB, Math.min(...ps), Math.max(...ps)]);
      out.set(k, g);
    }
  for (const g of out.values()) g.hrs.sort((a, b) => b[0] - a[0]);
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
const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length
    ? s.length % 2
      ? s[(s.length - 1) / 2]
      : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
    : NaN;
};

/** Each currency's value in Exalted: the base currencies from your rates, everything else from its busiest
 *  market against Exalted, Chaos or Divine (average price over the hours). */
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

// ---------------------------------------------------------------- arbitrage: the gap within one market
export interface ArbIdea {
  key: string;
  X: CkItem;
  Q: CkItem;
  /** 'reading' = from your reading of this market (under an hour old); 'gg' = GGG's hourly data */
  src: 'reading' | 'gg';
  /** your two orders, price of X in Q */
  buy: number;
  sell: number;
  /** what you keep in whole units: received ÷ paid − 1 */
  margin: number;
  /** the gap in a typical recent hour (highest ÷ lowest price traded), − 1 */
  typical: number;
  /** hours with trades that the typical gap is based on */
  nH: number;
  /** X traded per hour */
  perH: number;
  /** one round at your trade size */
  n: number;
  k: number;
  m: number;
  profitEx: number;
  gold: number;
  pg: number;
  /** hours for an order to fill if trading stays like this (about half the trades go your way) */
  tFill: number;
  perHour: number;
  /** the prices your orders are placed against: the usual gap around the latest average, within the latest hour's range */
  lo: number;
  hi: number;
  /** Exalted traded per hour in this market */
  tradedEx: number;
  /** what the buy order costs, in Exalted */
  cost: number;
  /** the buy order costs more than your trade size */
  overBudget: boolean;
  /** a gap this wide usually comes from a few odd trades */
  wide: boolean;
  /** the reading's row, when src = 'reading' */
  mm?: MMRow;
}

export interface ArbOpts {
  now?: number;
  /** your readings' market-making rows (mmRows) */
  mm?: MMRow[];
  /** smallest gap to list, e.g. 0.02 */
  min?: number;
  hours?: number;
}

export function arbIdeas(d: Desk, gg: GGData, o: ArbOpts = {}): ArbIdea[] {
  const now = o.now ?? Date.now(),
    min = o.min ?? 0.02,
    S = Math.max(1, d.st.mmSteps || 1);
  const out: ArbIdea[] = [];
  const done = new Set<string>();
  // your fresh readings first
  for (const r of o.mm || []) {
    if (!(now - r.t < FRESH_MS) || !BASE[r.Q.id] || BASE[r.X.id]) continue;
    const key = r.X.id + '|' + r.Q.id;
    done.add(key);
    if (r.need || r.crossed || r.tight || !((r.margin as number) >= min)) continue;
    out.push({
      key,
      X: { gid: '', id: r.X.id, name: r.X.name, it: r.X },
      Q: { gid: '', id: r.Q.id, name: r.Q.name, it: r.Q, base: BASE[r.Q.id] },
      src: 'reading',
      buy: r.buy as number,
      sell: r.sell as number,
      margin: r.margin as number,
      typical: r.g && r.g.lo > 0 && r.g.hi > 0 ? r.g.hi / r.g.lo - 1 : NaN,
      nH: r.g ? r.g.nH : 0,
      perH: r.g ? r.g.perH : NaN,
      n: r.n as number,
      k: r.k as number,
      m: r.m as number,
      profitEx: r.profitEx as number,
      gold: r.gold as number,
      pg: r.pg as number,
      tFill: r.tFill as number,
      perHour: r.perHour as number,
      lo: r.bid as number,
      hi: r.ask as number,
      tradedEx: r.g && r.g.perH > 0 ? r.g.perH * (r.one as number) : NaN,
      cost: r.cost as number,
      overBudget: !!r.overBudget,
      wide: (r.margin as number) > WIDE,
      mm: r
    });
  }
  if (!gg.ids) return sortArb(out);
  const hours = lastHours(gg, o.hours ?? 6);
  if (!hours.length) return sortArb(out);
  const nH = hours.length;
  const budget = d.bankEx(),
    floor = minTraded(d);
  const ckItem = itemsOf(d, gg);
  for (const g of aggregate(gg, hours).values()) {
    const a = ckItem(g.A),
      b = ckItem(g.B);
    if (!a || !b) continue;
    // one side your money (Exalted, Chaos or Divine), the other an item
    let X: CkItem, Q: CkItem, inv: boolean;
    if (b.base && !a.base) [X, Q, inv] = [a, b, false];
    else if (a.base && !b.base) [X, Q, inv] = [b, a, true];
    else continue;
    const key = X.id + '|' + Q.id;
    if (done.has(key)) continue;
    const exQ = d.exPer(Q.base as Market, 'sell');
    if (!(exQ > 0)) continue;
    const vX = inv ? g.vB : g.vA,
      vQ = inv ? g.vA : g.vB;
    const perH = vX / nH,
      tradedEx = (vQ / nH) * exQ;
    if (tradedEx < floor) continue;
    // price of X in Q for each hour with trades, newest first
    const hrs = g.hrs.map(([, vA, vB, lo, hi]) =>
      inv ? { avg: vA / vB, lo: 1 / hi, hi: 1 / lo } : { avg: vB / vA, lo, hi }
    );
    if (hrs.length < 3) continue;
    const typical = median(hrs.map(x => x.hi / x.lo)) - 1;
    // your orders: the usual gap around the latest hour's average price, never outside what traded in that hour
    const L = hrs[0],
      half = Math.sqrt(1 + typical);
    const lo = Math.max(L.lo, L.avg / half),
      hi = Math.min(L.hi, L.avg * half);
    const buy = stepK(lo, true, S),
      sell = stepK(hi, false, S);
    if (!(buy > 0 && sell > buy)) continue;
    const margin = sell / buy - 1;
    if (margin < min || typical < min) continue;
    // whole units: your trade size, or the smallest amount that still pays after rounding (up to 20×)
    const n0 = Math.max(1, Math.floor(budget / (buy * exQ)));
    let n = 0,
      k = 0,
      m = 0;
    for (let t = n0; t <= n0 * 20 && t <= n0 + 500; t++) {
      const kk = Math.ceil(t * buy - 1e-9),
        mm = Math.floor(t * sell + 1e-9);
      if (mm - kk >= Math.max(1, Math.floor(kk * margin * 0.5))) {
        [n, k, m] = [t, kk, mm];
        break;
      }
    }
    if (!n) continue;
    const profitEx = (m - k) * exQ;
    // what you keep in whole units
    const kept = m / k - 1;
    const gx = d.goldK(X.it),
      gq = d.goldK(Q.it);
    const gold = X.it && Q.it ? gx * n + gq * m : NaN;
    const tFill = perH > 0 ? n / (perH / 2) : NaN;
    out.push({
      key,
      X,
      Q,
      src: 'gg',
      buy,
      sell,
      margin: kept,
      typical,
      nH: hrs.length,
      perH,
      n,
      k,
      m,
      profitEx,
      gold,
      pg: perK(profitEx, gold),
      tFill,
      perHour: tFill > 0 ? profitEx / Math.max(tFill, 0.1) : NaN,
      lo,
      hi,
      tradedEx,
      cost: k * exQ,
      overBudget: budget > 0 && k * exQ > budget * 1.05,
      wide: margin > WIDE
    });
  }
  return sortArb(out);
}
/** Best first: within your trade size, then ordinary gaps before very wide ones, then profit per hour where the
 *  fill time is known, else the gap. */
function sortArb(a: ArbIdea[]): ArbIdea[] {
  const sc = (x: ArbIdea) =>
    (x.overBudget ? -4e9 : 0) +
    (x.wide ? -2e9 : 0) +
    (x.perHour > 0 ? 1e6 + Math.min(x.perHour, 1e9) : x.margin);
  return a.sort((x, y) => sc(y) - sc(x));
}

// ---------------------------------------------------------------- flip: a chain of 3 exchanges
export interface FlipLeg {
  from: CkItem;
  to: CkItem;
  /** how many `to` you get for 1 `from`: your reading, else the average price over the hours */
  rate: number;
  src: 'reading' | 'gg';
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
  path: CkItem[];
  legs: FlipLeg[];
  /** the product of the three rates, − 1 */
  margin: number;
  /** the start currency: k in, q out (whole units) */
  k: number;
  q: number;
  /** k in Exalted */
  cost: number;
  profitEx: number;
  gold: number;
  pg: number;
  /** the slowest of the three markets, Exalted traded per hour */
  minTradedEx: number;
  readings: number;
  /** hours in which it paid, of the hours all three markets traded */
  paid: number;
  seen: number;
  /** a margin this big usually comes from a few odd trades in one market */
  wide: boolean;
  /** the start costs more than your trade size (the smallest start that pays after rounding) */
  overBudget: boolean;
}
export interface FlipOpts {
  now?: number;
  min?: number;
  hours?: number;
  /** only chains starting from this currency */
  start?: Market | 'any';
  /** hours for the hour-by-hour check */
  check?: number;
}

/** Your reading of one exchange (give `a`, get `b`), if under an hour old: how many b for 1 a. */
function readRate(d: Desk, a: CkItem, b: CkItem, now: number): number {
  const fresh = (t: number | undefined) => !!t && now - t < FRESH_MS;
  if (a.base && b.base) {
    const c = d.st.conv && d.st.conv[a.base + '>' + b.base];
    if (c && c.v > 0 && fresh(c.t)) return c.v;
    const key = {
      'c|ex': 'c',
      'ex|c': 'c',
      'c|div': 'divC',
      'div|c': 'divC',
      'ex|div': 'divEx',
      'div|ex': 'divEx'
    }[a.base + '|' + b.base];
    const r = d.st.rates,
      src = (r.src || {}) as Record<string, string>,
      ts = (r.ts || {}) as Record<string, number>;
    if (key && src[key] && src[key] !== 'ninja' && fresh(ts[key])) {
      const v = d.conv(a.base, b.base);
      return v > 0 ? v : NaN;
    }
    return NaN;
  }
  if (a.base && b.it) {
    // buying b with a: I want b w : I have a h
    const p = d.pair(b.it, a.base, 'b');
    return p && fresh(b.it.ts && b.it.ts[a.base + 'b']) ? p.w / p.h : NaN;
  }
  if (b.base && a.it) {
    // selling a for b: I want b w : I have a h
    const p = d.pair(a.it, b.base, 's');
    return p && fresh(a.it.ts && a.it.ts[b.base + 's']) ? p.w / p.h : NaN;
  }
  return NaN;
}

/** Chains of 3 exchanges that end in the currency they start with: Exalted → X → Chaos → Exalted,
 *  Exalted → X → Y → Exalted, … Each market must trade at least your trade size (and one Divine) an hour. */
export function flipIdeas(d: Desk, gg: GGData, o: FlipOpts = {}): FlipIdea[] {
  const now = o.now ?? Date.now(),
    min = o.min ?? 0.01;
  if (!gg.ids) return [];
  const hours = lastHours(gg, o.hours ?? 3);
  if (!hours.length) return [];
  const nH = hours.length;
  const agg = aggregate(gg, hours);
  // the hour-by-hour check looks further back: a chain must pay in most hours, not in one odd hour
  const aggH = aggregate(gg, lastHours(gg, o.check ?? 6));
  const val = marketValues(d, gg, agg);
  const floor = minTraded(d);
  // directed exchanges (give a, get b) in markets that trade enough
  type Edge = { to: string; rate: number; perH: number; tradedEx: number; hr: Map<number, number> };
  const out = new Map<string, Edge[]>();
  const add = (a: string, e: Edge) => (out.get(a) || out.set(a, []).get(a)!).push(e);
  for (const g of agg.values()) {
    if (!(g.vA > 0 && g.vB > 0)) continue;
    const ta = (g.vA / nH) * (val.get(g.A) as number),
      tb = (g.vB / nH) * (val.get(g.B) as number);
    // both sides valued where known; the market is as busy as the side we can value says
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
  const rank = (c: CkItem) => (c.base ? BASE_ORDER.indexOf(c.base) : 9);
  const ideas: FlipIdea[] = [];
  const budget = d.bankEx();
  for (const s of bases) {
    const S = item(s)!;
    if (o.start && o.start !== 'any' && S.base !== o.start) continue;
    const exS = d.exPer(S.base as Market, 'sell');
    if (!(exS > 0)) continue;
    for (const e1 of out.get(s) || []) {
      const X = item(e1.to);
      if (!X || e1.to === s) continue;
      for (const e2 of out.get(e1.to) || []) {
        if (e2.to === s || e2.to === e1.to) continue;
        const T = item(e2.to);
        const e3 = edge(e2.to, s);
        if (!T || !e3) continue;
        // the same chain through another base currency is shown from the preferred one
        if (rank(X) < rank(S) || rank(T) < rank(S)) continue;
        const path = [S, X, T, S];
        const legs: FlipLeg[] = [e1, e2, e3].map((e, i) => {
          const a = path[i],
            b = path[i + 1];
          const rr = readRate(d, a, b, now);
          return {
            from: a,
            to: b,
            rate: rr > 0 ? rr : e.rate,
            src: rr > 0 ? 'reading' : 'gg',
            perH: e.perH,
            tradedEx: e.tradedEx,
            give: 0,
            get: 0,
            thin: false
          };
        });
        const margin = legs.reduce((p, l) => p * l.rate, 1) - 1;
        if (!(margin >= min)) continue;
        // hour by hour (GGG's averages; your readings stay as they are)
        let seen = 0,
          paid = 0;
        for (const [h, r1] of e1.hr) {
          const r2 = e2.hr.get(h),
            r3 = e3.hr.get(h);
          if (!(r2 && r3)) continue;
          const rs = [r1, r2, r3].map((r, i) => (legs[i].src === 'reading' ? legs[i].rate : r));
          seen++;
          if (rs[0] * rs[1] * rs[2] - 1 >= min) paid++;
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
        const q = amt;
        const profitEx = (q - k) * exS;
        const gold = legs.reduce((g, l) => g + (l.to.it ? d.goldK(l.to.it) * l.get : NaN), 0);
        ideas.push({
          key: [s, e1.to, e2.to].join('>'),
          path,
          legs,
          margin,
          k,
          q,
          cost: k * exS,
          profitEx,
          gold,
          pg: perK(profitEx, gold),
          minTradedEx: Math.min(...legs.map(l => l.tradedEx)),
          readings: legs.filter(l => l.src === 'reading').length,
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

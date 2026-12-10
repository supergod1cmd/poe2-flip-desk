// The Live screen's flips: the best way to flip each currency through Exalted, Chaos and Divine,
// right now (walking the listed prices) or with your own orders. Ported from 1.0.x 22-live-routes.js.
import { BASE, BASES, BID, BNAME, perK, type Desk, type Pair } from './desk.ts';
import type { Named } from './flip.ts';
import type { Item, Market } from './model.ts';
import { recCalc, recPG } from './recipes.ts';
import { fnum, ratioTxt } from './util.ts';

/** A price level: [price (currency per item), how many items]. */
export type Level = [number, number];

/** One currency in one market: ask = what 1 costs now (Available), bid = what 1 sells for now (Competing). */
export function sides(d: Desk, it: Item, m: Market) {
  const b = d.pair(it, m, 'b'),
    s = d.pair(it, m, 's');
  return {
    ask: b ? b.h / b.w : NaN,
    bid: s ? s.w / s.h : NaN,
    b,
    s,
    tb: (it.ts || {})[m + 'b'] || 0,
    ts: (it.ts || {})[m + 's'] || 0
  };
}
export type MarketSides = ReturnType<typeof sides>;

/** Every price level with how many items it holds; the saved best price wins if you edited it since. */
export function depthOf(d: Desk, it: Item, m: Market): { asks: Level[]; bids: Level[]; S: MarketSides } {
  const S = sides(d, it, m),
    dd = it.d && it.d[m];
  const inf = (q: number | undefined) => (q !== undefined && q > 0 ? q : Infinity);
  const same = (a: number, b: number) => Math.abs(a / b - 1) < 2e-3;
  let asks: Level[] = [],
    bids: Level[] = [];
  if (S.ask > 0)
    asks =
      dd && dd.t >= S.tb && dd.asks && dd.asks.length && same(dd.asks[0][0], S.ask)
        ? dd.asks.map(x => [x[0], inf(x[1])] as Level)
        : [[S.ask, inf((S.b as Pair).stock)]];
  if (S.bid > 0)
    bids =
      dd && dd.t >= S.ts && dd.bids && dd.bids.length && same(dd.bids[0][0], S.bid)
        ? dd.bids.map(x => [x[0], inf(x[1])] as Level)
        : [[S.bid, S.s && S.s.stock > 0 ? S.s.stock / S.bid : Infinity]];
  return { asks, bids, S };
}
/** The best price is thin when it holds less than 15% of the next one. */
export const thinL = (L: Level[]): boolean => L.length > 1 && isFinite(L[0][1]) && isFinite(L[1][1]) && L[0][1] < L[1][1] * 0.15;

export interface Chain {
  /** items */
  n: number;
  /** currency A paid */
  k: number;
  /** currency B received */
  m: number;
  /** via-currency after the first swap (0 when direct) */
  v: number;
  /** currency A at the end */
  q: number;
  /** q / k */
  g: number;
  ai?: number;
  bi?: number;
}
export interface Route {
  kind: 'now' | 'orders';
  A: Market;
  B: Market;
  cv: { v: number; via?: Market | null };
  buyL?: Level[];
  sellL?: Level[];
  pb?: number;
  ps?: number;
  aheadB?: number;
  aheadS?: number;
  thinB?: boolean;
  thinS?: boolean;
  nextB?: Level;
  nextS?: Level;
  mx: number;
  t: number;
  ch: Chain | null;
  m?: number;
  warn?: boolean;
  gold?: number;
  pex?: number;
  pg?: number;
}

function swapOf(d: Desk, r: Route, m: number): { q: number; v: number } {
  let c1 = r.cv.v,
    c2 = 0;
  if (r.cv.via) {
    c1 = d.conv(r.B, r.cv.via);
    c2 = d.conv(r.cv.via, r.A);
  }
  if (r.A === r.B) return { q: m, v: 0 };
  if (c2) {
    const v = Math.floor(m * c1 + 1e-9);
    return { v, q: Math.floor(v * c2 + 1e-9) };
  }
  return { v: 0, q: Math.floor(m * c1 + 1e-9) };
}

/** "Now": walk down the listed prices one item at a time — the stock decides how far each price goes.
 *  Keeps the size with the most profit (or the least loss) within your trade size. */
function nowRound(d: Desk, r: Route, asks: Level[], bids: Level[], budget: number): Chain | null {
  if (!asks.length || !bids.length) return null;
  let ai = 0,
    al = asks[0][1],
    bi = 0,
    bl = bids[0][1],
    cost = 0,
    proc = 0,
    best: Chain | null = null,
    bestG: Chain | null = null;
  for (let n = 1; n <= 3000; n++) {
    while (al <= 1e-9 && ai < asks.length - 1) {
      ai++;
      al = asks[ai][1];
    }
    while (bl <= 1e-9 && bi < bids.length - 1) {
      bi++;
      bl = bids[bi][1];
    }
    if (al <= 1e-9 || bl <= 1e-9) break;
    cost += asks[ai][0];
    proc += bids[bi][0];
    al -= 1;
    bl -= 1;
    const k = Math.ceil(cost - 1e-9);
    if (k > budget && best) break;
    const m = Math.floor(proc + 1e-9);
    if (k < 1 || m < 1) continue;
    const w = swapOf(d, r, m);
    if (w.q < 1) continue;
    const c: Chain = { n, k, m, v: w.v, q: w.q, g: w.q / k, ai, bi };
    if (!best || c.q - c.k > best.q - best.k) best = c;
    if (!bestG || c.g > bestG.g + 1e-12) bestG = c;
  }
  return best && best.q > best.k ? best : bestG;
}
/** "Orders": your own buy and sell orders at the best prices, as big as your trade size (whole items). */
function ordRound(d: Desk, r: Route, pb: number, ps: number, budget: number): Chain | null {
  let n = Math.max(1, Math.floor(budget / pb + 1e-9));
  for (let t = 0; t < 4000; t++, n++) {
    const k = Math.ceil(n * pb - 1e-9),
      m = Math.floor(n * ps + 1e-9);
    if (k < 1 || m < 1) continue;
    const w = swapOf(d, r, m);
    if (w.q < 1) continue;
    return { n, k, m, v: w.v, q: w.q, g: w.q / k };
  }
  return null;
}

/** A base currency as an item (or just its name when not in your list). */
export const BI = (d: Desk, k: Market): Named => d.item(BID[k]) || { id: BID[k], name: BNAME[k] };

function routeGold(d: Desk, r: Route, it: Item): void {
  const c = r.ch;
  if (!c) return;
  const gI = d.goldK(it),
    gA = d.goldK(BI(d, r.A) as Item),
    gB = d.goldK(BI(d, r.B) as Item),
    gV = r.cv.via ? d.goldK(BI(d, r.cv.via) as Item) : 0;
  let G = c.n * gI + c.m * gB;
  if (r.A !== r.B) {
    if (r.cv.via) G += c.v * gV;
    G += c.q * gA;
  }
  r.gold = G;
  r.pex = (c.q - c.k) * (r.A === 'ex' ? 1 : d.exPer(r.A, 'sell'));
  r.pg = perK(r.pex, G);
}

/** Every way to flip one currency, best first. */
export function routesOf(d: Desk, it: Item): Route[] {
  const D = {} as Record<Market, ReturnType<typeof depthOf>>;
  BASES.forEach(([m]) => (D[m] = depthOf(d, it, m)));
  const out: Route[] = [];
  for (const [A] of BASES)
    for (const [B] of BASES) {
      const cv = d.convBest(B, A);
      if (!(cv.v > 0)) continue;
      const a = D[A],
        b = D[B];
      const ct = A === B ? Infinity : d.convT(B, A) || 0;
      const budget = d.bankEx() * (A === 'ex' ? 1 : d.convBest('ex', A).v) || 1;
      if (a.asks.length && b.bids.length) {
        const r: Route = {
          kind: 'now',
          A,
          B,
          cv,
          buyL: a.asks,
          sellL: b.bids,
          mx: (b.bids[0][0] * cv.v) / a.asks[0][0],
          t: Math.min(a.S.tb, b.S.ts, ct),
          ch: null
        };
        r.ch = nowRound(d, r, a.asks, b.bids, budget);
        if (r.ch) {
          r.m = r.ch.g;
          r.warn = (r.ch.ai || 0) > 0 || (r.ch.bi || 0) > 0 || thinL(a.asks) || thinL(b.bids);
          out.push(r);
        }
      }
      if (a.bids.length && b.asks.length) {
        const pb = a.bids[0][0],
          ps = b.asks[0][0];
        const r: Route = {
          kind: 'orders',
          A,
          B,
          cv,
          pb,
          ps,
          aheadB: a.bids[0][1],
          aheadS: b.asks[0][1],
          thinB: thinL(a.bids),
          thinS: thinL(b.asks),
          nextB: a.bids[1],
          nextS: b.asks[1],
          mx: (ps * cv.v) / pb,
          t: Math.min(a.S.ts, b.S.tb, ct),
          ch: null
        };
        r.ch = ordRound(d, r, pb, ps, budget);
        if (r.ch) {
          r.m = r.ch.g;
          r.warn = r.thinB || r.thinS;
          out.push(r);
        }
      }
    }
  out.forEach(r => routeGold(d, r, it));
  return out.sort((x, y) => (y.m as number) - (x.m as number));
}
export interface BestRoutes {
  now: Route | null;
  ord: Route | null;
  pick: Route | null;
}
/** The best "right now" route, the best "with orders" route, and which one to show. */
export function bestRoutes(d: Desk, it: Item): BestRoutes {
  const R0 = routesOf(d, it);
  const now = R0.find(r => r.kind === 'now') || null,
    ord = R0.find(r => r.kind === 'orders') || null;
  const pick = now && (now.m as number) > 1 ? now : ord && (!now || (ord.m as number) > (now.m as number)) ? ord : now;
  return { now, ord, pick };
}
/** One line describing the route. */
export function routeLine(r: Route): string {
  const A = BNAME[r.A],
    B = BNAME[r.B];
  if (r.kind === 'now') return r.A === r.B ? `Buy and sell in ${A} at once` : `Buy with ${A} → sell for ${B} → back to ${A}`;
  return r.A === r.B ? `Orders in ${A}: buy low, sell high` : `Order to buy with ${A} → order to sell for ${B} → back to ${A}`;
}
export const rIn = (p: number): string => ratioTxt(1, p),
  rOut = (p: number): string => ratioTxt(p, 1);
/** How a "now" trade walks the listed prices. */
export function walkTxt(L: Level[], n: number, out: boolean): string {
  let need = n;
  const parts: string[] = [];
  for (const [p, q] of L) {
    if (need <= 0) break;
    const t = Math.min(need, q);
    parts.push(`${isFinite(q) && t < n ? fnum(t, 0) + ' at ' : ''}${out ? rOut(p) : rIn(p)}`);
    need -= t;
    if (!isFinite(q)) break;
  }
  return parts.join(', then ');
}

/** The Flips table (Currency Desk → Flips): every priced currency with its best routes (best first, by margin or by gold). */
export function liveRows(d: Desk): { it: Item; br: BestRoutes }[] {
  const st = d.st;
  const out: { it: Item; br: BestRoutes }[] = [];
  for (const it of st.items) {
    if (BASE[it.id] || it.example) continue;
    if (!BASES.some(([m]) => d.pair(it, m, 'b') || d.pair(it, m, 's'))) continue;
    const br = bestRoutes(d, it);
    if (st.onlyPos && !(br.pick && (br.pick.m as number) > 1)) continue;
    out.push({ it, br });
  }
  const key =
    st.liveSort === 'g'
      ? (x: { br: BestRoutes }) => (x.br.pick && isFinite(x.br.pick.pg as number) ? (x.br.pick.pg as number) : -1e9)
      : (x: { br: BestRoutes }) => (x.br.pick ? (x.br.pick.m as number) : 0);
  return out.sort((a, b) => key(b) - key(a));
}
/** Recipes with every price, for the Live screen (profitable ones are shown there). */
export function liveRecRows(d: Desk) {
  const out: { rc: (typeof d.st.recipes)[number]; c: ReturnType<typeof recCalc>; g: ReturnType<typeof recPG> }[] = [];
  for (const rc of d.st.recipes) {
    let c;
    try {
      c = recCalc(d, rc);
    } catch (e) {
      continue;
    }
    if (c.miss.length || !isFinite(c.M.mix)) continue;
    out.push({ rc, c, g: recPG(d, rc) });
  }
  const key = d.st.liveSort === 'g' ? (x: (typeof out)[number]) => (x.g ? x.g.pg : -1e9) : (x: (typeof out)[number]) => x.c.M.mix;
  return out.sort((a, b) => key(b) - key(a));
}

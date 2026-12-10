// The Reforge tab: 3-to-1 reforging pools (catalysts, essences, soul cores, wombgifts).
// Ported from 1.0.x 11-reforge.js, 12-reforge-confidence.js and the parts of 13-reforge-upgrades.js
// that are still shown (the ledger and the luck simulation). Numbers unchanged.
import { BID, type Desk } from './desk.ts';
import { curItem, sellPairOf } from './flip.ts';
import type { Item, Market, Pool } from './model.ts';
import { num } from './util.ts';
import type { Rand } from './gems.ts';

const BASE3: Market[] = ['ex', 'c', 'div'];
const isBase = (v: unknown): v is Market => v === 'ex' || v === 'c' || v === 'div';

export const currentPool = (d: Desk): Pool => d.st.pools.find(x => x.id === d.st.pool) || d.st.pools[0];

export interface PoolCalc {
  mem: { m: { id: string; w: number }; it: Item }[];
  /** chance of each result */
  P: number[];
  /** what each result sells for, in Exalted (after the haircut) */
  S: number[];
  /** what each costs to buy, in Exalted */
  A: number[];
  /** bench value: what one item put in is worth when cheap results go back in */
  Rv: number;
  ev1: number;
  /** which member you buy (index), -1 when none has a price */
  bi: number;
  a: number;
  keep: boolean[];
  q: number;
  k: number;
  N: number;
  F: number;
  reforges: number;
  rev: number;
  cost: number;
  profit: number;
  useT: boolean;
  n: number;
  unpriced: number;
}

export function poolCalc(d: Desk, p: Pool): PoolCalc {
  const st = d.st;
  const mem = p.members.map(m => ({ m, it: d.item(m.id)! })).filter(x => x.it);
  const tl = st.tally[p.id] || {};
  const n = mem.reduce((s, x) => s + (tl[x.it.id] || 0), 0);
  const useT = p.useTally && n > 0;
  const W = mem.map(x => (useT ? tl[x.it.id] || 0 : Math.max(0, num(x.m.w) || 0)));
  const Wt = W.reduce((a, b) => a + b, 0) || 1;
  const P = W.map(w => w / Wt);
  const hc = Math.min(95, Math.max(0, num(p.hair) || 0)) / 100;
  const S = mem.map(x => {
    const v = d.bestSell(x.it).v;
    return v > 0 ? v * (1 - hc) : 0;
  });
  const A = mem.map(x => d.bestBuy(x.it).v);
  const k = Math.max(2, num(p.inQty) || 3);
  let Rv = 0;
  for (let i = 0; i < 200; i++) {
    let s = 0;
    for (let j = 0; j < P.length; j++) s += P[j] * Math.max(S[j], Rv);
    const nr = s / k;
    if (Math.abs(nr - Rv) < 1e-12) {
      Rv = nr;
      break;
    }
    Rv = nr;
  }
  const ev1 = P.reduce((s, pp, j) => s + pp * S[j], 0);
  let bi = -1;
  if (p.buy && p.buy !== 'auto') bi = mem.findIndex(x => x.it.id === p.buy);
  if (bi < 0) {
    let lo = Infinity;
    A.forEach((a, j) => {
      if (a > 0 && a < lo) {
        lo = a;
        bi = j;
      }
    });
  }
  const keep = S.map(s => s >= Rv && s > 0);
  const q = P.reduce((s, pp, j) => s + (keep[j] ? 0 : pp), 0);
  const N = Math.max(0, Math.floor(num(p.batch) || 0));
  const F = N / (1 - q / k);
  const reforges = F / k;
  const a = bi >= 0 ? A[bi] : NaN;
  const rev = N * Rv;
  const cost = N * a;
  return { mem, P, S, A, Rv, ev1, bi, a, keep, q, k, N, F, reforges, rev, cost, profit: rev - cost, useT, n, unpriced: mem.filter((_x, j) => !(S[j] > 0)).length };
}

/** What one item costs to buy (or brings when sold) through each base market, in Exalted. */
export function mktEx(d: Desk, it: Item, side: 'buy' | 'sell'): { m: Market; e: number }[] {
  return BASE3.map(m => {
    const v = d.each(it, m, side);
    const e = v > 0 ? v * d.exPer(m, side) : NaN;
    return { m, e: e > 0 ? e : NaN };
  });
}
/** The cheapest market to buy in (or the best to sell in). */
export function bestMarket(d: Desk, it: Item, side: 'buy' | 'sell'): { m: Market; e: number } | null {
  const ok = mktEx(d, it, side).filter(x => x.e > 0);
  if (!ok.length) return null;
  return side === 'buy' ? ok.reduce((a, x) => (x.e < a.e ? x : a)) : ok.reduce((a, x) => (x.e > a.e ? x : a));
}

export const verdict = (m: number): ['pos' | 'warn' | 'neg', string] =>
  m >= 1.05 ? ['pos', 'Profitable'] : m >= 1 ? ['warn', 'Barely profitable'] : ['neg', 'Not profitable'];

/** The headline: what to buy, in which currency, and what a batch brings back. */
export function reforgeHero(d: Desk, c: PoolCalc) {
  if (!(c.bi >= 0 && c.a > 0)) return { ok: false as const, miss: c.mem.filter(x => !(d.bestBuy(x.it).v > 0)).length };
  const inIt = c.mem[c.bi].it;
  const m = c.Rv / c.a;
  const bb = d.bestBuy(inIt);
  const cur: Market = isBase(bb.via) ? bb.via : 'ex';
  const pc = bb.via === cur ? d.each(inIt, cur, 'buy') : c.a;
  const exPC = c.a / pc;
  const N = Math.max(1, Math.round(c.N) || c.k),
    cost = N * pc,
    back = (N * c.Rv) / exPC,
    reforges = Math.round(c.reforges);
  const keepers = c.mem
    .map((x, j) => ({ x, j }))
    .filter(o => c.keep[o.j] && o.j !== c.bi)
    .sort((a, b) => c.P[b.j] * c.S[b.j] - c.P[a.j] * c.S[a.j])
    .slice(0, 3);
  const bp = d.pair(inIt, cur, 'b');
  return { ok: true as const, inIt, m, verdict: verdict(m), bb, cur, pc, exPC, N, cost, back, reforges, keepers, bp, viaRef: bb.via === 'ref' };
}

/** The step-by-step path: buy in the cheapest currency, reforge, sell each result where it pays most,
 *  swap what came back into the buying currency. */
export function reforgePath(d: Desk, c: PoolCalc) {
  if (!(c.bi >= 0 && c.a > 0)) return null;
  const inIt = c.mem[c.bi].it,
    bb = d.bestBuy(inIt);
  const L = mktEx(d, inIt, 'buy');
  const cur = isBase(bb.via) ? bb.via : null;
  const bp = cur && d.pair(inIt, cur, 'b');
  const keep = c.mem
    .map((x, j) => ({ x, j }))
    .filter(o => c.keep[o.j] && o.j !== c.bi && c.S[o.j] > 0)
    .sort((a, b) => c.P[b.j] * c.S[b.j] - c.P[a.j] * c.S[a.j]);
  const outs = new Set<Market>();
  const sells = keep.map(({ x }) => {
    const sv = d.bestSell(x.it);
    const m = isBase(sv.via) ? sv.via : null;
    if (m) outs.add(m);
    return { it: x.it, m, sp: m ? sellPairOf(d, x.it, m) : null };
  });
  const back = [...outs].filter(m => m !== cur);
  return { inIt, cur, bp, markets: L, sells, back, k: c.k, N: c.N, reforges: c.reforges };
}

/** "Is it worth it?": each result's chance, price and share of one reforge; your tally against today's prices. */
export function ledger(d: Desk, p: Pool, c: PoolCalc) {
  const tl = d.st.tally[p.id] || {};
  const N = c.mem.reduce((a, x) => a + (tl[x.it.id] || 0), 0);
  const k = c.k;
  const inIt = c.bi >= 0 ? c.mem[c.bi].it : null;
  const rows = c.mem.map((x, j) => ({ x, j, p: c.P[j], s: c.S[j], e: c.P[j] * c.S[j] })).sort((a, b) => b.e - a.e);
  const ret = rows.reduce((a, r) => a + r.e, 0);
  let one: null | { cost: number; prof: number; m: number; n: number; rd: number } = null;
  if (inIt && c.a > 0) {
    const cost = k * c.a,
      de = d.divEx(),
      n = de / c.a;
    one = { cost, prof: ret - cost, m: ret / cost, n, rd: n / k };
  }
  let mine: null | { N: number; used: number; spent: number; worth: number; m: number; miss: number; rows: { it: Item; h: number; s: number }[] } = null;
  if (N) {
    let worth = 0,
      miss = 0;
    c.mem.forEach((x, j) => {
      const h = tl[x.it.id] || 0;
      if (h && !(c.S[j] > 0)) miss++;
      worth += h * c.S[j];
    });
    const used = N * k,
      spent = inIt && c.a > 0 ? used * c.a : NaN;
    mine = {
      N,
      used,
      spent,
      worth,
      m: worth / spent,
      miss,
      rows: c.mem
        .map((x, j) => ({ it: x.it, h: tl[x.it.id] || 0, s: c.S[j] }))
        .filter(r => r.h)
        .sort((a, b) => b.h * b.s - a.h * a.s)
    };
  }
  return { k, inIt, rows, ret, one, mine, N };
}

/** Short name of a pool member: "Flesh", "Ice", "Tacati". */
export const shortName = (n: string): string =>
  n
    .replace(/^Refined /, '')
    .replace(/ Catalyst$/, '')
    .replace(/^(Greater |Perfect )?Essence of /, '')
    .replace(/^Soul Core of /, '')
    .replace(/ Wombgift$/, '');
/** Tally-button label (1.0.x calcRef). */
export const tallyName = (n: string): string =>
  n
    .replace(/^(Refined |Greater |Perfect )/, '')
    .replace(/ Catalyst$| Wombgift$/, '')
    .replace(/^Essence of (the )?/, '')
    .replace(/^Soul Core of /, '');

/** A batch simulated many times: unlucky / typical / lucky profit, chance of a loss and a histogram. */
export function reforgeSim(c: PoolCalc, rand: Rand = Math.random) {
  if (!(c.bi >= 0 && c.a > 0 && c.N >= c.k)) return null;
  const n = c.P.length,
    cum: number[] = [];
  let acc = 0;
  c.P.forEach(x => {
    acc += x;
    cum.push(acc);
  });
  const rec = c.keep.map(k => !k);
  const runs = Math.max(200, Math.min(2000, Math.floor(3e6 / Math.max(1, c.N)))),
    res: number[] = [];
  for (let r = 0; r < runs; r++) {
    const cnt = new Array(n).fill(0);
    cnt[c.bi] = c.N;
    let first = true,
      loop = true,
      guard = 0;
    while (loop && guard++ < 200) {
      loop = false;
      for (let j = 0; j < n; j++) {
        if ((rec[j] || (first && j === c.bi)) && cnt[j] >= c.k) {
          const k = Math.floor(cnt[j] / c.k);
          cnt[j] -= k * c.k;
          for (let t = 0; t < k; t++) {
            const u = rand() * acc;
            let lo = 0;
            while (lo < n - 1 && cum[lo] < u) lo++;
            cnt[lo]++;
          }
          loop = true;
        }
      }
      first = false;
    }
    let rev = 0;
    for (let j = 0; j < n; j++) rev += cnt[j] * c.S[j];
    res.push(rev - c.cost);
  }
  res.sort((a, b) => a - b);
  const q = (f: number) => res[Math.min(runs - 1, Math.floor(f * runs))];
  const loss = res.filter(x => x < 0).length / runs;
  const lo = res[0],
    hi = res[runs - 1],
    bins = 30,
    H = new Array(bins).fill(0);
  res.forEach(v => {
    H[Math.min(bins - 1, Math.floor(((v - lo) / (hi - lo || 1)) * bins))]++;
  });
  return { runs, N: c.N, p5: q(0.05), p50: q(0.5), p95: q(0.95), loss, lo, hi, H, max: Math.max(...H) };
}

/** A small seeded random generator (mulberry32), so the confidence numbers don't jump between redraws. */
export const rng32 =
  (a: number): Rand =>
  () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

/** Buys one item at a time and plays the bench as the table says: results worth selling are sold, the
 *  rest go back in k at a time. After every purchase the batch is valued (cash from sales + what is still
 *  held, at its sell price − what was paid). Returns the chance of being in profit after each count. */
export function refRun(c: PoolCalc, R: number, Nmax: number): Float64Array {
  const n = c.P.length,
    cum: number[] = [];
  let acc = 0;
  for (const x of c.P) {
    acc += x;
    cum.push(acc);
  }
  const win = new Float64Array(Nmax + 1),
    rnd = rng32(0x5eed),
    k = c.k;
  for (let r = 0; r < R; r++) {
    const cnt = new Int32Array(n);
    let bought = 0,
      cash = 0,
      hold = 0;
    const stk: number[] = [];
    for (let m = 1; m <= Nmax; m++) {
      bought++;
      hold += c.S[c.bi];
      while (bought >= k) {
        bought -= k;
        hold -= k * c.S[c.bi];
        stk.push(-1);
        while (stk.length) {
          stk.pop();
          const u = rnd() * acc;
          let o = 0;
          while (o < n - 1 && cum[o] < u) o++;
          if (c.keep[o]) cash += c.S[o];
          else {
            cnt[o]++;
            hold += c.S[o];
            if (cnt[o] >= k) {
              cnt[o] -= k;
              hold -= k * c.S[o];
              stk.push(o);
            }
          }
        }
      }
      if (cash + hold - m * c.a > 0) win[m]++;
    }
  }
  for (let m = 0; m <= Nmax; m++) win[m] /= R;
  return win;
}

export interface RefConf {
  mu: number;
  neg?: boolean;
  n90?: number;
  n95?: number;
  Nmax?: number;
  w?: Float64Array;
  P?: (m: number) => number;
}
const RCONF: Record<string, RefConf> = {};
/** The smallest number to buy so the batch ends in profit 90% / 95% of the time (whole reforges). */
export function refConf(p: Pool, c: PoolCalc): RefConf | null {
  if (!(c.bi >= 0 && c.a > 0) || c.unpriced) return null;
  const key = [p.id, c.k, c.a.toFixed(6), c.bi, c.P.map(x => x.toFixed(5)).join(','), c.S.map(x => x.toFixed(5)).join(',')].join('|');
  if (RCONF[key]) return RCONF[key];
  const out: RefConf = { mu: c.Rv - c.a };
  if (!(out.mu > 0)) {
    out.neg = true;
    return (RCONF[key] = out);
  }
  const need = (w: Float64Array, q: number) => {
    let ok = -1;
    for (let m = w.length - 1; m >= 1; m--) {
      if (w[m] >= q) ok = m;
      else break;
    }
    return ok;
  };
  let Nmax = Math.max(60, c.k * 120),
    R = 2000,
    w = refRun(c, R, Nmax);
  for (let i = 0; i < 3 && need(w, 0.95) < 0; i++) {
    Nmax *= 4;
    R = Math.max(400, Math.floor(R / 2.2));
    w = refRun(c, R, Nmax);
  }
  const up = (m: number) => (m < 0 ? -1 : Math.ceil(m / c.k) * c.k);
  const NM = Nmax,
    W = w;
  Object.assign(out, { n90: up(need(w, 0.9)), n95: up(need(w, 0.95)), Nmax, w, P: (m: number) => W[Math.min(NM, Math.max(0, Math.round(m)))] });
  return (RCONF[key] = out);
}

/** Exchange gold for each item bought: receiving it, the bench, and receiving the currency when results are sold. */
export function refGold(d: Desk, p: Pool, c: PoolCalc): number {
  if (!(c.bi >= 0)) return NaN;
  const kq = c.k - c.q;
  if (!(kq > 0)) return NaN;
  let G = d.goldK(c.mem[c.bi].it) + (num(p.gold) || 0) / kq;
  c.mem.forEach((x, j) => {
    if (!c.keep[j] || !(c.P[j] > 0)) return;
    const via = d.bestSell(x.it).via;
    const cur: Market = isBase(via) ? via : 'ex';
    const per = cur === 'ex' ? 1 : d.exPer(cur, 'sell');
    G += (c.P[j] / kq) * (c.S[j] / (per || 1)) * d.goldK((d.item(BID[cur]) || curItem(d, cur)) as Item);
  });
  return G;
}

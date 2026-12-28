// Gem corrupting (the Gems tab). Ported from 1.0.x 14-gems.js.
// Vaal Orb on a skill gem: four 25% buckets — no change, level ±1, socket ±1, quality −3..+3
// (7 equal steps assumed). The Omen of Corruption is no longer in the game, so there is one set of odds.
// Amounts are typed and shown in Divine or Chaos (each gem picks one).
import type { Desk } from './desk.ts';
import type { Market } from './model.ts';
import { fnum, num, uid } from './util.ts';

export type Outcome = 'lvl' | 'sock' | 'q23' | 'q2122' | 'none' | 'brick';
/** [key, label, hint] */
export const GO: [Outcome, string, string][] = [
  ['lvl', '+1 level → level 21', 'sell as level 21'],
  ['sock', '+1 socket', 'e.g. 6 sockets on a 5-socket gem'],
  ['q23', 'Quality +3 → 23%', 'only a +3 roll reaches 23%'],
  ['q2122', 'Quality +1 / +2 → 21–22%', ''],
  ['none', 'Nothing useful', 'no change, or same / lower quality'],
  ['brick', 'Bricked', '−1 level or −1 socket']
];
export const GODDS: Record<Outcome, number> = { lvl: 0.125, sock: 0.125, q23: 0.25 / 7, q2122: 0.5 / 7, none: 0.25 + 1 / 7, brick: 0.25 };
/** The currencies a gem's amounts can be in. */
export const GEM_CUR: [GemCur, string][] = [
  ['div', 'Divine'],
  ['c', 'Chaos']
];
export type GemCur = 'div' | 'c';
/** The gem's currency: Divine or Chaos (gems set up in Exalted before are changed over by gemSetCur). */
export const gemCur = (pr: { cur?: string }): GemCur => (pr.cur === 'c' ? 'c' : 'div');
export type JewKey = 'none' | 'lesser' | 'greater' | 'perfect';
/** [label, item id, sockets] */
export const JEW: Record<JewKey, [string, string | null, number]> = {
  none: ['None — keep 2', null, 0],
  lesser: ['Lesser Jeweller — 3', 'lesser-jeweller-s-orb', 3],
  greater: ['Greater Jeweller — 4', 'greater-jeweller-s-orb', 4],
  perfect: ['Perfect Jeweller — 5', 'perfect-jeweller-s-orb', 5]
};
/** "Pays back" as a percentage. */
export const pb = (m: number): string => (isFinite(m) ? (m * 100).toFixed(0) + '%' : '—');

export interface GemProject {
  id: string;
  name: string;
  type: 'skill' | 'spirit';
  cur: Market;
  start: string;
  startLow: boolean;
  prisms: string;
  jew: JewKey;
  jewN: string;
  vals: Record<Outcome, string>;
  sell: Record<Outcome, boolean>;
  batch: string;
  tally: Partial<Record<Outcome, number>>;
  useTally: boolean;
  ccFrom: Outcome;
  cc2123: string;
  ccDestroy: string;
  ccWin: string;
}
export interface Gems {
  cur: string;
  list: GemProject[];
}

export function gemProject(o?: Partial<GemProject>): GemProject {
  return Object.assign(
    {
      id: uid(),
      name: 'New gem',
      type: 'skill',
      cur: 'div',
      start: '',
      startLow: true,
      prisms: '4',
      jew: 'perfect',
      jewN: '1',
      vals: { lvl: '', sock: '', q23: '', q2122: '', none: '', brick: '' },
      sell: { lvl: true, sock: true, q23: true, q2122: false, none: false, brick: false },
      batch: '30',
      tally: {},
      useTally: false,
      ccFrom: 'lvl',
      cc2123: '',
      ccDestroy: '50',
      ccWin: ''
    } as GemProject,
    o
  );
}
export function gemDefaults(): Gems {
  const g = gemProject({ name: 'Gem 1' });
  return { cur: g.id, list: [g] };
}
/** The gem being looked at. */
export function currentGem(d: Desk): GemProject {
  const G = d.st.gems as Gems;
  return G.list.find(x => x.id === G.cur) || G.list[0];
}

export interface GemCalc {
  cost: number;
  ev: number;
  profit: number;
  m: number;
  P: Record<Outcome, number>;
  net: Record<Outcome, number>;
  U: number;
  uId: string;
  start: number;
  nP: number;
  nJ: number;
  pP: number;
  pJ: number;
  pV: number;
  gold: number;
  miss: string[];
  vmiss: string[];
  be21: number;
  per21: number;
  n: number;
  useT: boolean;
  toEx: (v: unknown) => number;
}

/** Cost, expected value and break-even of one corruption attempt, in Exalted. */
export function gemCalc(d: Desk, pr: GemProject): GemCalc {
  const toEx = (v: unknown) => {
    const n = num(v);
    return n > 0 ? d.fromU(n, pr.cur) : n === 0 ? 0 : NaN;
  };
  // (pr.cur is Divine or Chaos; an Exalted one from before is changed over when the tab opens)
  const miss: string[] = [];
  const it = (id: string) => d.item(id);
  const price = (id: string, lab?: string) => {
    const x = it(id);
    const v = x ? d.bestBuy(x).v : NaN;
    if (!(v > 0)) miss.push(lab || (x && x.name) || id);
    return v > 0 ? v : 0;
  };
  const start = toEx(pr.start);
  if (!(start >= 0)) miss.push('starting gem');
  const nP = Math.max(0, Math.round(num(pr.prisms) || 0)),
    nJ = pr.jew === 'none' ? 0 : Math.max(0, Math.round(num(pr.jewN) || 0));
  const jewId = JEW[pr.jew][1] as string;
  const pP = nP ? price('gemcutter-s-prism') : 0,
    pJ = nJ ? price(jewId) : 0,
    pV = price('vaal-orb');
  const cost = (start > 0 ? start : 0) + nP * pP + nJ * pJ + pV;
  const uId = pr.type === 'spirit' ? 'uncut-spirit-gem-level-20' : 'uncut-skill-gem-level-20';
  const needU = GO.some(([k]) => pr.startLow && pr.sell[k]);
  const U = needU ? price(uId) : 0;
  const gold =
    nP * d.goldOf(it('gemcutter-s-prism')) +
    (nJ ? nJ * d.goldOf(it(jewId)) : 0) +
    d.goldOf(it('vaal-orb'));
  const tl = pr.tally || {},
    n = GO.reduce((a, [k]) => a + (tl[k] || 0), 0),
    useT = pr.useTally && n > 0;
  const P = {} as Record<Outcome, number>;
  GO.forEach(([k]) => {
    P[k] = useT ? (tl[k] || 0) / n : GODDS[k];
  });
  const net = {} as Record<Outcome, number>,
    vmiss: string[] = [];
  GO.forEach(([k, lab]) => {
    const v = toEx(pr.vals[k]);
    if (!(v >= 0)) {
      if (pr.sell[k] || k === 'lvl') vmiss.push(lab);
    }
    const up = pr.startLow && pr.sell[k] ? U : 0;
    net[k] = (v >= 0 ? v : 0) - up;
  });
  const ev = GO.reduce((a, [k]) => a + P[k] * net[k], 0),
    profit = ev - cost,
    m = ev / cost;
  const other = GO.reduce((a, [k]) => (k === 'lvl' ? a : a + P[k] * net[k]), 0);
  const be21 = P.lvl > 0 ? (cost - other) / P.lvl + (pr.startLow && pr.sell.lvl ? U : 0) : NaN;
  const per21 = P.lvl > 0 ? cost / P.lvl + (pr.startLow && pr.sell.lvl ? U : 0) : NaN;
  return {
    cost,
    ev,
    profit,
    m,
    P,
    net,
    U,
    uId,
    start,
    nP,
    nJ,
    pP,
    pJ,
    pV,
    gold,
    miss: [...new Set(miss)],
    vmiss,
    be21,
    per21,
    n,
    useT,
    toEx
  };
}

/** Profitable / barely / not, from the pay-back multiplier. */
export const gemVerdict = (m: number): ['pos' | 'warn' | 'neg', string] =>
  m >= 1.1 ? ['pos', 'Profitable'] : m >= 1 ? ['warn', 'Barely profitable'] : ['neg', 'Not profitable'];

/** Chance of at least one level 21 in N attempts. */
export const chance21 = (c: GemCalc, N: number): number => 1 - (1 - c.P.lvl) ** N;

/** An amount in Exalted, shown in the gem's currency: "1.25 div", "+38 c" (Divine for a gem not changed over yet). */
export function gemMoney(d: Desk, pr: { cur?: string }, ex: number, sign?: boolean): string {
  if (!isFinite(ex)) return '—';
  const u = gemCur(pr),
    v = ex / d.fromU(1, u);
  if (!isFinite(v)) return '—';
  return (sign && v > 0 ? '+' : '') + fnum(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2) + ' ' + (u === 'div' ? 'div' : 'c');
}
/** Changes the currency a gem's amounts are typed in, keeping what they are worth (at your rates). */
export function gemSetCur(d: Desk, pr: GemProject, to: GemCur): boolean {
  const from = pr.cur;
  if (from === to) return false;
  const k = d.fromU(1, from) / d.fromU(1, to);
  // without both rates the amounts can't be changed over: leave the gem as it is
  if (!(k > 0) || !isFinite(k)) return false;
  const conv = (s: string) => {
    const n = num(s);
    return n > 0 ? String(Number((n * k).toPrecision(4))) : s;
  };
  pr.start = conv(pr.start);
  for (const o of Object.keys(pr.vals) as Outcome[]) pr.vals[o] = conv(pr.vals[o]);
  pr.cc2123 = conv(pr.cc2123);
  pr.cur = to;
  return true;
}

/** Second corruption with a Crystallised Corruption: sell now, or gamble? */
export function secondCorruption(d: Desk, pr: GemProject, c: GemCalc) {
  const x = d.item('crystallised-corruption');
  const pCC = x ? d.bestBuy(x).v : NaN;
  const holdV = c.toEx(pr.vals[pr.ccFrom]);
  const dst = Math.min(100, Math.max(0, num(pr.ccDestroy))) / 100,
    win =
      Math.min(
        100,
        Math.max(
          0,
          num(pr.ccWin) >= 0 && String(pr.ccWin).trim() !== '' ? num(pr.ccWin) : pr.ccFrom === 'lvl' ? 8.3 : 25
        )
      ) / 100;
  const v2123 = c.toEx(pr.cc2123);
  const lose = Math.max(0, 1 - dst - win);
  const brick = c.toEx(pr.vals.brick) || 0;
  if (!(pCC > 0) || !(v2123 > 0) || !(holdV > 0)) return { ready: false as const };
  const evG = win * v2123 + lose * brick - pCC;
  const be = (holdV + pCC - lose * brick) / win;
  return { ready: true as const, holdV, evG, be, dst, win, lose, gamble: evG > holdV };
}

/** Every gem you have set up, best first. */
export function compareGems(d: Desk) {
  return (d.st.gems as Gems).list
    .map(g => ({ g, c: gemCalc(d, g) }))
    .sort((a, b) => (b.c.miss.length ? -1 : b.c.m) - (a.c.miss.length ? -1 : a.c.m));
}

export type Rand = () => number;
export interface GemConf {
  neg?: boolean;
  n90?: number;
  n95?: number;
  N?: number;
  at?: (m: number) => number;
}
const GCONF: Record<string, GemConf> = {};
/** How many gems before you're 90% / 95% sure to be ahead (simulated, same odds and values). */
export function gemConf(c: GemCalc, rand: Rand = Math.random): GemConf {
  const ks = GO.map(x => x[0]).filter(k => c.P[k] > 0),
    x = ks.map(k => c.net[k] - c.cost),
    pr = ks.map(k => c.P[k]);
  const key = x.map(v => v.toFixed(4)).join(',') + '|' + pr.map(v => v.toFixed(5)).join(',');
  if (GCONF[key]) return GCONF[key];
  const out: GemConf = {};
  if (!(c.profit > 0)) {
    out.neg = true;
    return (GCONF[key] = out);
  }
  const cum: number[] = [];
  let a = 0;
  pr.forEach(v => {
    a += v;
    cum.push(a);
  });
  const run = (R: number, N: number) => {
    const S = new Float64Array(R),
      ahead = new Uint32Array(N + 1);
    for (let m = 1; m <= N; m++) {
      for (let r = 0; r < R; r++) {
        const q = rand() * a;
        let i = 0;
        while (i < cum.length - 1 && cum[i] < q) i++;
        S[r] += x[i];
        if (S[r] >= 0) ahead[m]++;
      }
    }
    return Array.from(ahead, v => v / R);
  };
  const need = (w: number[], q: number) => {
    let ok = -1;
    for (let m = w.length - 1; m >= 1; m--) {
      if (w[m] >= q) ok = m;
      else break;
    }
    return ok;
  };
  let N = 400,
    R = 2000,
    w = run(R, N);
  for (let i = 0; i < 4 && need(w, 0.95) < 0; i++) {
    N *= 4;
    R = Math.max(300, Math.floor(R / 2.5));
    w = run(R, N);
  }
  const NN = N;
  Object.assign(out, { n90: need(w, 0.9), n95: need(w, 0.95), N, at: (m: number) => w[Math.min(NN, Math.max(1, m))] });
  return (GCONF[key] = out);
}

/** A batch of N gems simulated many times: unlucky / typical / lucky totals and the chance to be ahead. */
export function gemSim(c: GemCalc, N: number, rand: Rand = Math.random) {
  const ks = GO.map(x => x[0]),
    cum: number[] = [];
  let acc = 0;
  ks.forEach(k => {
    acc += c.P[k];
    cum.push(acc);
  });
  const runs = Math.max(300, Math.min(4000, Math.floor(4e5 / N))),
    res: number[] = [];
  for (let r0 = 0; r0 < runs; r0++) {
    let s = 0;
    for (let t = 0; t < N; t++) {
      const q = rand() * acc;
      let lo = 0;
      while (lo < cum.length - 1 && cum[lo] < q) lo++;
      s += c.net[ks[lo]];
    }
    res.push(s - N * c.cost);
  }
  res.sort((a, b) => a - b);
  const q = (f: number) => res[Math.min(runs - 1, Math.floor(f * runs))];
  const loss = res.filter(x => x < 0).length / runs;
  return { runs, N, p5: q(0.05), p50: q(0.5), p95: q(0.95), loss };
}

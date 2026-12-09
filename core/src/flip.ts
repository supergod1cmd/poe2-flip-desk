// Flipping one item between Exalted and Chaos, and the whole-item order planner shared by the
// Live screen and the recipe planner. Ported from 1.0.x 08-flip.js (its tab is gone; these stay).
import { CHID, DVID, EXID, type Desk, type Pair } from './desk.ts';
import type { Item, Market } from './model.ts';
import { fnum, num, rat } from './util.ts';

/** A currency as shown in orders: the item if it is in your list, else just its id and name. */
export type Named = Pick<Item, 'id' | 'name'> & Partial<Item>;
export const EXI: Named = { id: EXID, name: 'Exalted Orb' },
  CHI: Named = { id: CHID, name: 'Chaos Orb' },
  DVI: Named = { id: DVID, name: 'Divine Orb' };
/** The item for a base currency. */
export const curItem = (d: Desk, m: Market): Named =>
  m === 'ex' ? d.item(EXID) || EXI : m === 'div' ? d.item(DVID) || DVI : d.item(CHID) || CHI;

export type FlipRoute = { k: 'e2c' | 'c2e'; m: number };
/** Buy with one of Exalted / Chaos, sell for the other: the multiplier for each way. */
export function flipCalc(d: Desk, it: Item) {
  const r = d.R();
  const aE = d.each(it, 'ex', 'buy'),
    bE = d.each(it, 'ex', 'sell'),
    aC = d.each(it, 'c', 'buy'),
    bC = d.each(it, 'c', 'sell');
  const out: {
    routes: FlipRoute[];
    aE: number;
    bE: number;
    aC: number;
    bC: number;
    best?: FlipRoute;
    mkE?: number;
    mkC?: number;
    implied: number;
  } = { routes: [], aE, bE, aC, bC, implied: NaN };
  if (aE > 0 && bC > 0 && r.s > 0) out.routes.push({ k: 'e2c', m: (bC * r.s) / aE });
  if (aC > 0 && bE > 0 && r.b > 0) out.routes.push({ k: 'c2e', m: bE / r.b / aC });
  out.best = out.routes.slice().sort((a, b) => b.m - a.m)[0];
  if (d.st.spread) {
    if (aE > bE && bE > 0) out.mkE = aE / bE;
    if (aC > bC && bC > 0) out.mkC = aC / bC;
  }
  out.implied = aC > 0 ? aC * r.m : NaN;
  return out;
}

/** The sell side as [want currency, have item]; the buy ratio turned round when no sell side was read. */
export function sellPairOf(d: Desk, it: Item, m: Market): { w: number; h: number; stock?: number } | null {
  if (d.st.spread) {
    const s = d.pair(it, m, 's');
    if (s) return s;
  }
  const q: Pair | null = d.pair(it, m, 'b');
  return q ? { w: q.h, h: q.w } : null;
}

export type Order = { want: number; have: number; exact?: boolean };
/** One order: spend at most `budget` of what you have at market `rate` (want per 1 have). Prefer exact
 *  multiples of the ratio's whole-number step [W want : H have]; otherwise round to the closest order
 *  that still fills now. */
export function order(budget: number, rate: number, W: number, H: number, maxWant?: number): Order {
  budget = Math.floor(budget + 1e-9);
  if (budget < 1 || !(rate > 0)) return { want: 0, have: 0 };
  const cap = maxWant !== undefined && maxWant > 0 ? maxWant : Infinity;
  const k = Math.min(Math.floor(budget / H), Math.floor(cap / W));
  if (k >= 1 && W * H <= 1e9) return { want: k * W, have: k * H, exact: true };
  const want = Math.min(Math.floor(budget * rate + 1e-9), Math.floor(cap));
  if (want < 1) return { want: 0, have: 0 };
  return { want, have: Math.min(budget, Math.ceil(want / rate - 1e-9)), exact: false };
}

export interface Step {
  lab: string;
  want?: [number, Named];
  have?: [number, Named];
  gold: number;
  craft?: boolean;
  text?: string;
}
export interface FlipPlan {
  exact: number;
  loss: number;
  k: 'e2c' | 'c2e';
  c1: Market;
  c2: Market;
  I1: Named;
  I2: Named;
  steps: Step[];
  leftItems: number;
  left2: number;
  leftVal: number;
  have1: number;
  want3: number;
  end: number;
  profit: number;
  profitEx: number;
  m: number;
  gold: number;
  warn: string[];
  err?: undefined;
}
/** The three orders you would actually type into the exchange for a flip, in whole items.
 *  Gold is charged per unit on the "I want" side. */
export function plan(d: Desk, it: Item, k: 'e2c' | 'c2e'): FlipPlan | { err: string } | null {
  const st = d.st;
  const r = d.R();
  const c1: Market = k === 'e2c' ? 'ex' : 'c',
    c2: Market = k === 'e2c' ? 'c' : 'ex';
  const I1 = curItem(d, c1),
    I2 = curItem(d, c2);
  const bp = d.pair(it, c1, 'b'),
    sp = sellPairOf(d, it, c2);
  if (!bp || !sp || !(r.s > 0 && r.b > 0)) return null;
  const buyP = bp.h / bp.w,
    sellP = sp.w / sp.h,
    conv = c2 === 'c' ? r.s : 1 / r.b;
  const B = d.bankEx();
  const start = c1 === 'ex' ? B : B / r.b;
  const warn: string[] = [];
  const raw = (m: Market, kk: 'b' | 's') => num((it.r[m][kk] || [])[2]);
  const [bW, bH] = rat(bp.w, bp.h),
    [sW, sH] = rat(sp.w, sp.h),
    [cW, cH] = c2 === 'c' ? rat(r.s, 1) : rat(1, r.b);
  const sb = raw(c1, 'b'),
    o1 = order(start, 1 / buyP, bW, bH, sb);
  if (sb > 0 && o1.want >= sb) warn.push(`Only ${fnum(sb, 0)} ${it.name} listed at the buy ratio, so the trade is capped there.`);
  if (o1.want < 1)
    return {
      err: `Trade size is too small: one ${it.name} costs ${fnum(buyP)} ${c1 === 'ex' ? 'Exalted' : 'Chaos'} and orders are whole items.`
    };
  const o2 = order(o1.want, sellP, sW, sH, st.spread ? raw(c2, 's') : NaN);
  if (st.spread && raw(c2, 's') > 0 && o2.want >= raw(c2, 's'))
    warn.push(`Only ${fnum(raw(c2, 's'), 0)} ${I2.name} on offer at the sell ratio; unsold items stay with you.`);
  if (o2.want < 1)
    return { err: `Trade size is too small: ${fnum(1 / sellP)} ${it.name} are needed for 1 ${I2.name}. Raise the trade size.` };
  const o3 = order(o2.want, conv, cW, cH);
  const leftItems = o1.want - o2.have,
    left2 = o2.want - o3.have;
  const leftVal = leftItems * sellP * conv + left2 * conv,
    end = o3.want + leftVal,
    profit = end - o1.have;
  const exact = (sellP * conv) / buyP,
    loss = 1 - end / o1.have / exact;
  if (loss > 0.005) {
    const l1 = o1.exact ? 0 : 1 - (o1.want / o1.have) * buyP,
      l2 = o2.exact ? 0 : 1 - o2.want / o2.have / sellP,
      l3 = o3.exact || !o3.have ? 0 : 1 - o3.want / o3.have / conv;
    const w: [number, number, string, string, string] =
      l3 > l1 && l3 > l2
        ? [cW, cH, I1.name, I2.name, 'convert-back']
        : l1 >= l2
          ? [bW, bH, it.name, I1.name, 'buy']
          : [sW, sH, I2.name, it.name, 'sell'];
    warn.unshift(
      `Whole-item rounding costs ${(loss * 100).toFixed(1)}% at this trade size. The ${w[4]} ratio only fills exactly in steps of ${fnum(w[0], 0)} ${w[2]} : ${fnum(w[1], 0)} ${w[3]}${w[4] === 'convert-back' ? ' — you can also keep the leftover and convert later in a bigger batch.' : ' — raise the trade size to at least one step.'}`
    );
  }
  const g1 = o1.want * d.goldOf(it),
    g2 = o2.want * d.goldOf(I2 as Item),
    g3 = o3.want * d.goldOf(I1 as Item);
  return {
    exact,
    loss,
    k,
    c1,
    c2,
    I1,
    I2,
    steps: [
      { lab: 'Buy', want: [o1.want, it], have: [o1.have, I1], gold: g1 },
      { lab: 'Sell', want: [o2.want, I2], have: [o2.have, it], gold: g2 },
      { lab: 'Convert back', want: [o3.want, I1], have: [o3.have, I2], gold: g3 }
    ],
    leftItems,
    left2,
    leftVal,
    have1: o1.have,
    want3: o3.want,
    end,
    profit,
    profitEx: c1 === 'ex' ? profit : profit * r.m,
    m: end / o1.have,
    gold: g1 + g2 + g3,
    warn
  };
}

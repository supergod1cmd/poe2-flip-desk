// Recipes: margins, gold per craft and the whole-item recipe planner (buy inputs, craft, sell, convert
// back). Ported from 1.0.x 10-recipes.js and 09-recipe-flips.js.
import { perK, type Desk } from './desk.ts';
import { curItem, order, sellPairOf, type Named, type Order, type Step } from './flip.ts';
import type { Item, Market, Recipe } from './model.ts';
import { fnum, num, rat } from './util.ts';

export type RecipeKey = 'ee' | 'ec' | 'ce' | 'cc';
/** Buy with / sell for: ee = Ex→Ex, ec = Ex→Chaos, ce = Chaos→Ex, cc = Chaos→Chaos. */
export const RK: Record<RecipeKey, [Market, Market]> = { ee: ['ex', 'ex'], ec: ['ex', 'c'], ce: ['c', 'ex'], cc: ['c', 'c'] };
export const curName = (m: Market): string => (m === 'ex' ? 'Ex' : 'Chaos');

export interface RecCalc {
  M: Record<RecipeKey | 'mix', number>;
  P: Record<RecipeKey | 'mix', number>;
  cost: number;
  val: number;
  miss: string[];
  iE: number;
  iC: number;
  oE: number;
  oC: number;
}
/** What the inputs cost and the outputs fetch, each way round, plus the best mix (in Exalted). */
export function recCalc(d: Desk, rc: Recipe): RecCalc {
  const r = d.R();
  let iE = 0,
    iC = 0,
    oE = 0,
    oC = 0,
    iM = 0,
    oM = 0;
  const miss: string[] = [];
  for (const x of rc.inputs) {
    const it = d.item(x.id);
    if (!it) {
      miss.push('?');
      continue;
    }
    const q = num(x.q) || 0,
      bb = d.bestBuy(it);
    iE += q * d.each(it, 'ex', 'buy');
    iC += q * d.each(it, 'c', 'buy');
    iM += q * bb.v;
    if (!(bb.v > 0)) miss.push(it.name);
  }
  for (const x of rc.outputs) {
    const it = d.item(x.id);
    if (!it) {
      miss.push('?');
      continue;
    }
    const q = num(x.q) || 0,
      bs = d.bestSell(it);
    oE += q * d.each(it, 'ex', 'sell');
    oC += q * d.each(it, 'c', 'sell');
    oM += q * bs.v;
    if (!(bs.v > 0)) miss.push(it.name);
  }
  const M = { ee: oE / iE, ec: (oC * r.s) / iE, cc: oC / iC, ce: oE / r.b / iC, mix: oM / iM };
  const P = { ee: oE - iE, ec: oC * r.s - iE, cc: (oC - iC) * r.s, ce: (oE / r.b - iC) * r.s, mix: oM - iM };
  return { M, P, cost: iM, val: oM, miss: [...new Set(miss)], iE, iC, oE, oC };
}

export interface RecipePlan {
  k: RecipeKey;
  cb: Market;
  cs: Market;
  IB: Named;
  IS: Named;
  n: number;
  spent: number;
  back: number;
  leftVal: number;
  end: number;
  m: number;
  exact: number;
  loss: number;
  profit: number;
  profitEx: number;
  gold: number;
  steps: Step[];
  warn: string[];
  outs: { it: Item; q: number }[];
  so: (Order & { units: number })[];
  err?: undefined;
}
export type RecipePlanErr = { k: RecipeKey; cb: Market; cs: Market; err: string; exact: number };
/** A plan that worked (rather than an explanation of why it can't). */
export const isPlan = (P: RecipePlan | RecipePlanErr | null | undefined): P is RecipePlan => !!P && !P.err;

/** Buy every input with currency cb, craft n times, sell every output for cs, convert back to cb if
 *  needed. Whole items, gold per unit received. */
export function planRecipe(d: Desk, rc: Recipe, k: RecipeKey): RecipePlan | RecipePlanErr | null {
  const r = d.R();
  const [cb, cs] = RK[k];
  const IB = curItem(d, cb),
    IS = curItem(d, cs);
  const ins = rc.inputs.map(x => ({ it: d.item(x.id)!, q: Math.round(num(x.q) || 0) })),
    outs = rc.outputs.map(x => ({ it: d.item(x.id)!, q: Math.round(num(x.q) || 0) }));
  if (!ins.length || !outs.length || [...ins, ...outs].some(x => !x.it || x.q < 1)) return null;
  const inP = ins.map(x => d.pair(x.it, cb, 'b')),
    outP = outs.map(x => sellPairOf(d, x.it, cs));
  if (inP.some(v => !v) || outP.some(v => !v) || !(r.s > 0 && r.b > 0)) return null;
  const IP = inP.map(v => v!),
    OP = outP.map(v => v!);
  const conv = cs === cb ? 1 : cs === 'c' ? r.s : 1 / r.b;
  const costPer = ins.reduce((a, x, i) => a + (x.q * IP[i].h) / IP[i].w, 0),
    valPer = outs.reduce((a, x, i) => a + (x.q * OP[i].w) / OP[i].h, 0);
  const exact = (valPer * conv) / costPer;
  const B = d.bankEx(),
    start = Math.floor((cb === 'ex' ? B : B / r.b) + 1e-9);
  const buyO = (n: number) =>
    ins.map((x, i) => {
      const [W, H] = rat(IP[i].w, IP[i].h),
        want = x.q * n,
        ex = want % W === 0;
      return { want, have: ex ? (want / W) * H : Math.ceil((want * IP[i].h) / IP[i].w - 1e-9), exact: ex };
    });
  let n = Math.floor(start / costPer + 1e-9),
    bo = buyO(n);
  while (n > 0 && bo.reduce((a, o) => a + o.have, 0) > start) {
    n--;
    bo = buyO(n);
  }
  if (n < 1) return { k, cb, cs, err: `Trade size is too small: one craft needs ${fnum(costPer)} ${curName(cb)} of inputs.`, exact };
  const so = outs.map((x, i) => {
    const [W, H] = rat(OP[i].w, OP[i].h);
    return Object.assign(order(x.q * n, OP[i].w / OP[i].h, W, H), { units: x.q * n });
  });
  const recv = so.reduce((a, o) => a + o.want, 0);
  if (recv < 1)
    return {
      k,
      cb,
      cs,
      err: `Trade size is too small: ${n} craft${n > 1 ? 's' : ''} make less than one ${curName(cs)} worth of output.`,
      exact
    };
  let o3: Order | null = null,
    left2 = 0;
  if (cs !== cb) {
    const [W, H] = cs === 'c' ? rat(r.s, 1) : rat(1, r.b);
    o3 = order(recv, conv, W, H);
    left2 = recv - o3.have;
  }
  const spent = bo.reduce((a, o) => a + o.have, 0),
    leftOut = so.reduce((a, o, i) => a + ((o.units - o.have) * OP[i].w) / OP[i].h, 0);
  const back = o3 ? o3.want : recv,
    leftVal = (leftOut + left2) * conv,
    end = back + leftVal,
    m = end / spent,
    profit = end - spent,
    loss = 1 - m / exact;
  const gIn = bo.reduce((a, o, i) => a + o.want * d.goldOf(ins[i].it), 0),
    gOut = recv * d.goldOf(IS as Item),
    gConv = o3 ? o3.want * d.goldOf(IB as Item) : 0,
    gCraft = n * (num(rc.gold) || 0);
  const steps: Step[] = [
    ...bo.map((o, i) => ({ lab: 'Buy', want: [o.want, ins[i].it] as [number, Named], have: [o.have, IB] as [number, Named], gold: o.want * d.goldOf(ins[i].it) })),
    { craft: true, lab: 'Craft', text: `${rc.name} × ${fnum(n, 0)}`, gold: gCraft },
    ...so.map((o, i) => ({ lab: 'Sell', want: [o.want, IS] as [number, Named], have: [o.have, outs[i].it] as [number, Named], gold: o.want * d.goldOf(IS as Item) })),
    ...(o3 ? [{ lab: 'Convert back', want: [o3.want, IB] as [number, Named], have: [o3.want ? o3.have : recv, IS] as [number, Named], gold: gConv }] : [])
  ];
  const warn: string[] = [];
  if (loss > 0.005) {
    const inexact = bo.some(o => !o.exact) || so.some(o => !o.exact);
    warn.push(
      `Whole-item rounding costs ${(loss * 100).toFixed(1)}% at this trade size${inexact ? '. Raise the trade size so orders fill in exact steps.' : ' — mostly from converting back; keep the leftover and convert later in a bigger batch.'}`
    );
  }
  return { k, cb, cs, IB, IS, n, spent, back, leftVal, end, m, exact, loss, profit, profitEx: cb === 'ex' ? profit : profit * r.m, gold: gIn + gOut + gConv + gCraft, steps, warn, outs, so };
}

/** Every way to run the recipe that has prices. */
export function rfAll(d: Desk, rc: Recipe): Partial<Record<RecipeKey, RecipePlan | RecipePlanErr>> {
  const out: Partial<Record<RecipeKey, RecipePlan | RecipePlanErr>> = {};
  for (const k of Object.keys(RK) as RecipeKey[]) {
    const P = planRecipe(d, rc, k);
    if (P) out[k] = P;
  }
  return out;
}
/** The way that gets the most at exact ratios. */
export function rfBest(all: Partial<Record<RecipeKey, RecipePlan | RecipePlanErr>>): RecipePlan | RecipePlanErr | null {
  let b: RecipePlan | RecipePlanErr | null = null;
  for (const k in all) {
    const P = all[k as RecipeKey]!;
    if (isFinite(P.exact) && (!b || P.exact > b.exact)) b = P;
  }
  return b;
}
export const rfPriced = (d: Desk, rc: Recipe): boolean => Object.keys(rfAll(d, rc)).length > 0;

/** What one input is worth when pushed through the recipe vs what the market charges for it. */
export function implied(d: Desk, rc: Recipe) {
  if (rc.inputs.length !== 1) return null;
  const it = d.item(rc.inputs[0].id);
  if (!it) return null;
  const q = num(rc.inputs[0].q) || 1;
  let val = 0;
  for (const x of rc.outputs) {
    const o = d.item(x.id);
    const v = o && d.bestSell(o).v;
    if (!(v && v > 0)) return null;
    val += (num(x.q) || 0) * v;
  }
  return { it, via: val / q, mkt: d.bestBuy(it).v };
}

/** Profit per 1,000 gold for one craft: buy fees on the inputs + the bench cost + the fee on the
 *  currency received for the outputs. */
export function recPG(d: Desk, rc: Recipe): { pg: number; gold: number; per: 'craft' } | null {
  try {
    const P = rfBest(rfAll(d, rc));
    if (isPlan(P) && P.n > 0 && isFinite(perK(P.profitEx, P.gold))) return { pg: perK(P.profitEx, P.gold), gold: P.gold / P.n, per: 'craft' };
    const c = recCalc(d, rc);
    if (c.miss.length || !isFinite(c.P.mix)) return null;
    let g = num(rc.gold) || 0;
    for (const x of rc.inputs) {
      const k = d.goldK(d.item(x.id));
      if (!isFinite(k)) return null;
      g += (num(x.q) || 0) * k;
    }
    const kx = d.goldK(curItem(d, 'ex') as Item);
    if (!isFinite(kx)) return null;
    g += c.val * kx;
    const pg = perK(c.P.mix, g);
    return isFinite(pg) ? { pg, gold: g, per: 'craft' } : null;
  } catch (e) {
    return null;
  }
}

/** The Recipes tab order: by margin (m), by profit per 1,000 gold (g), or by name. */
export function sortRecipes(d: Desk, list: Recipe[], by: string): Recipe[] {
  const out = list.slice();
  const mOf = (rc: Recipe) => {
    const c = recCalc(d, rc);
    return c.miss.length ? -1e9 : c.M.mix;
  };
  const gOf = (rc: Recipe) => {
    const x = recPG(d, rc);
    return x ? x.pg : -1e9;
  };
  if (by === 'm') out.sort((a, b) => mOf(b) - mOf(a));
  else if (by === 'g') out.sort((a, b) => gOf(b) - gOf(a));
  else out.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return out;
}

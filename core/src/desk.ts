// The desk: your saved state plus the price and conversion rules every feature shares.
// Ported from 1.0.x (04-numbers, 05-prices, 03-price-strip, 07-rates-strip, 15-live-reader,
// the start of 22-live-routes). Every feature module takes a Desk instead of reading globals.
import type { Item, Market, State } from './model.ts';
import { fnum, num } from './util.ts';

export const EXID = 'exalted-orb',
  CHID = 'chaos-orb',
  DVID = 'divine-orb';
export const BASES: [Market, string][] = [
  ['ex', 'Exalted'],
  ['c', 'Chaos'],
  ['div', 'Divine']
];
export const BNAME: Record<Market, string> = { ex: 'Exalted', c: 'Chaos', div: 'Divine' };
export const BID: Record<Market, string> = { ex: EXID, c: CHID, div: DVID };
export const BASE: Record<string, Market> = { [EXID]: 'ex', [CHID]: 'c', [DVID]: 'div' };
export const UL: Record<Market, string> = { ex: 'ex', c: 'c', div: 'div' };

export type Pair = { w: number; h: number; stock: number };
export type Best = { v: number; via?: Market | 'ref' };

export class Desk {
  st: State;
  constructor(st: State) {
    this.st = st;
  }

  item(id: string): Item | undefined {
    return this.st.items.find(i => i.id === id);
  }

  /** Chaos rates: s = Exalted you get for 1 Chaos, b = what buying 1 Chaos costs, m = the middle. */
  R() {
    const s = num(this.st.rates.c);
    const b = this.st.rates.linked ? s : num(this.st.rates.cBuy) || s;
    return { s, b, m: (s + b) / 2 };
  }
  /** Exalted per Divine (typed, or through Chaos). */
  divEx(): number {
    const d = num(this.st.rates.divEx);
    if (d > 0) return d;
    return num(this.st.rates.divC) * this.R().m;
  }
  toU(ex: number, u: Market = this.st.unit): number {
    const r = this.R();
    return u === 'ex' ? ex : u === 'c' ? ex / r.m : ex / this.divEx();
  }
  fromU(v: number, u: Market): number {
    const r = this.R();
    return u === 'ex' ? v : u === 'c' ? v * r.m : v * this.divEx();
  }
  /** An amount in Exalted, shown in the chosen unit: "+12.5 c". */
  money(ex: number, sign?: boolean): string {
    if (!isFinite(ex)) return '—';
    const v = this.toU(ex);
    return (sign && v > 0 ? '+' : '') + fnum(v) + ' ' + UL[this.st.unit];
  }
  bankEx(): number {
    return this.fromU(num(this.st.bank) || 0, this.st.bankU);
  }

  // ---- one item's prices ----
  pair(it: Item, m: Market, k: 'b' | 's'): Pair | null {
    const a = it.r && it.r[m] && it.r[m][k];
    if (!a) return null;
    const w = num(a[0]),
      h = num(a[1]);
    return w > 0 && h > 0 ? { w, h, stock: num(a[2]) } : null;
  }
  /** Currency per item. buy: I want ITEM w : I have CUR h -> h/w. sell: I want CUR w : I have ITEM h -> w/h
   *  (falls back to the buy ratio). The three base currencies convert through the rates. */
  each(it: Item, m: Market, side: 'buy' | 'sell'): number {
    const bk = it && BASE[it.id];
    if (bk) {
      if (bk === m) return 1;
      const v = side === 'buy' ? 1 / this.conv(m, bk) : this.conv(bk, m);
      return v > 0 ? v : NaN;
    }
    const b = this.pair(it, m, 'b');
    if (side === 'sell' && this.st.spread) {
      const s = this.pair(it, m, 's');
      if (s) return s.w / s.h;
    }
    return b ? b.h / b.w : NaN;
  }
  stockOf(it: Item, m: Market, side: 'buy' | 'sell'): number {
    const p = this.pair(it, m, side === 'buy' ? 'b' : this.st.spread && this.pair(it, m, 's') ? 's' : 'b');
    return p && p.stock > 0 ? p.stock : NaN;
  }
  goldOf(it: Item | undefined): number {
    return num(it && it.g) || 0;
  }
  /** Gold fee to receive 1, or NaN when nobody has entered it. */
  goldK(it: Item | undefined): number {
    const v = it && it.g;
    return v === '' || v == null || !isFinite(num(v)) ? NaN : num(v);
  }
  /** Exalted per item through currency m. */
  exPer(m: Market, side: 'buy' | 'sell'): number {
    if (m === 'ex') return 1;
    const v = side === 'buy' ? this.conv('ex', m) : this.conv(m, 'ex');
    return v > 0 ? (side === 'buy' ? 1 / v : v) : NaN;
  }
  /** Cheapest way to buy one, in Exalted (falls back to the reference price). */
  bestBuy(it: Item): Best {
    const o = (
      [
        ['ex', this.each(it, 'ex', 'buy')],
        ['c', this.each(it, 'c', 'buy') * this.exPer('c', 'buy')],
        ['div', it.r && it.r.div ? this.each(it, 'div', 'buy') * this.exPer('div', 'buy') : NaN]
      ] as [Market, number][]
    )
      .filter(x => x[1] > 0)
      .sort((a, b) => a[1] - b[1])[0];
    if (!o) {
      const f = this.refEx(it);
      return f > 0 ? { v: f, via: 'ref' } : { v: NaN };
    }
    return { v: o[1], via: o[0] };
  }
  /** Best way to sell one, in Exalted (falls back to the reference price). */
  bestSell(it: Item): Best {
    const o = (
      [
        ['ex', this.each(it, 'ex', 'sell')],
        ['c', this.each(it, 'c', 'sell') * this.exPer('c', 'sell')],
        ['div', it.r && it.r.div ? this.each(it, 'div', 'sell') * this.exPer('div', 'sell') : NaN]
      ] as [Market, number][]
    )
      .filter(x => x[1] > 0)
      .sort((a, b) => b[1] - a[1])[0];
    if (!o) {
      const f = this.refEx(it);
      return f > 0 ? { v: f, via: 'ref' } : { v: NaN };
    }
    return { v: o[1], via: o[0] };
  }
  /** poe.ninja's reference price in Exalted (when turned on). */
  refEx(it: Item | undefined): number {
    const st = this.st;
    if (!it || !st.ref || (st.ninja && st.ninja.use === false)) return NaN;
    if (it.id === EXID) return 1;
    const r = st.ref[it.id];
    return r && r.ex > 0 ? r.ex : NaN;
  }
  /** The price squares at the top right: the middle of buy and sell, else the reference. */
  pxEx(id: string): number {
    const it = this.item(id);
    if (it) {
      const b = this.bestBuy(it).v,
        s = this.bestSell(it).v;
      if (b > 0 && s > 0) return (b + s) / 2;
      if (b > 0 || s > 0) return b > 0 ? b : s;
    }
    const r = this.st.ref && this.st.ref[id];
    return r && r.ex > 0 ? r.ex : NaN;
  }

  // ---- the three base currencies ----
  /** How much of `to` one `from` gets you now. */
  conv(from: Market, to: Market): number {
    if (from === to) return 1;
    const x = this.st.conv && this.st.conv[from + '>' + to];
    if (x && x.v > 0) return x.v;
    const r = this.R(),
      de = this.divEx(),
      dc = num(this.st.rates.divC);
    const f = (
      {
        'c>ex': r.s,
        'ex>c': r.b > 0 ? 1 / r.b : NaN,
        'div>ex': de,
        'ex>div': de > 0 ? 1 / de : NaN,
        'div>c': dc,
        'c>div': dc > 0 ? 1 / dc : NaN
      } as Record<string, number>
    )[from + '>' + to];
    return f > 0 ? f : NaN;
  }
  /** When that conversion was last read. */
  convT(from: Market, to: Market): number | undefined {
    const x = this.st.conv && this.st.conv[from + '>' + to];
    if (x && x.t) return x.t;
    const ts = this.st.rates.ts || {};
    return from === 'div' || to === 'div' ? (from === 'c' || to === 'c' ? ts.divC : ts.divEx) : ts.c;
  }
  /** Direct, or through the third currency when that gets more. */
  convBest(from: Market, to: Market): { v: number; via?: Market | null } {
    if (from === to) return { v: 1, via: null };
    const d = this.conv(from, to);
    const o = (['ex', 'c', 'div'] as Market[]).find(x => x !== from && x !== to)!;
    const two = this.conv(from, o) * this.conv(o, to);
    if (two > 0 && !(d >= two)) return { v: two, via: o };
    return d > 0 ? { v: d, via: null } : { v: NaN };
  }
  /** Ex → Div → Chaos → Ex and the reverse, as multipliers (NaN when a rate is missing). */
  triangle(): { a: number; b: number } {
    const r = this.R(),
      dc = num(this.st.rates.divC),
      de = num(this.st.rates.divEx);
    if (dc > 0 && de > 0 && r.s > 0) return { a: (dc * r.s) / de, b: de / (r.b * dc) };
    return { a: NaN, b: NaN };
  }
}

/** "1,234", "12.3", "1.23" for the price squares. */
export function pxPf(v: number): string {
  return v > 0
    ? v >= 100
      ? Math.round(v).toLocaleString('en-US')
      : v >= 10
        ? String(+v.toFixed(1))
        : String(+v.toFixed(2))
    : '—';
}
export const perK = (pex: number, g: number): number => (isFinite(pex) && g > 0 ? (pex / g) * 1000 : NaN);

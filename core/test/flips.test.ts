// Currency Desk → Flips: the size of each flip, set with − / + (as on the Arbitrage tab). Worked by hand.
import { beforeEach, describe, expect, it } from 'vitest';
import * as core from '../src/index.ts';

let d: core.Desk;
const AN = 'orb-of-annulment';
const routes = () => core.routesOf(d, d.item(AN)!);
const route = (kind: string, A: string, B: string) =>
  routes().find(r => r.kind === kind && r.A === A && r.B === B)!;

beforeEach(() => {
  d = new core.Desk(core.loadState(null).st);
  core.wipePricing(d.st, 0);
  Object.assign(d.st, { priceCut: 0, spread: true, bank: '1000', bankU: 'ex', flipN: {} });
  Object.assign(d.st.rates, { c: '30', cBuy: '30', linked: true, divC: '10', divEx: '300' });
});

describe('orders, one market', () => {
  // best buyer 10 Exalted, best seller 10.5: your orders buy at 10 and sell at 10.5
  beforeEach(() => {
    d.item(AN)!.r.ex = { b: ['1', '10.5', ''], s: ['10', '1', ''] };
  });

  it('uses your trade size until you set one', () => {
    const r = route('orders', 'ex', 'ex');
    expect([r.ch!.n, r.ch!.k, r.ch!.q, r.manual]).toEqual([100, 1000, 1050, false]);
  });

  it('steps only through sizes that pay after rounding, each at least 25% more profit', () => {
    const lad = core.flipLadder(d, route('orders', 'ex', 'ex'));
    // 1 pays nothing (10 for 10), 2 pays 1, 4 pays 2, 6 pays 3, 8 pays 4, 10 pays 5, 14 pays 7…
    expect(lad.slice(0, 6).map(c => [c.n, c.k, c.q])).toEqual([
      [2, 20, 21],
      [4, 40, 42],
      [6, 60, 63],
      [8, 80, 84],
      [10, 100, 105],
      [14, 140, 147]
    ]);
    for (let i = 1; i < lad.length; i++)
      expect(lad[i].q - lad[i].k).toBeGreaterThanOrEqual((lad[i - 1].q - lad[i - 1].k) * 1.25);
    // orders go up to 20 times your trade size
    expect(lad[lad.length - 1].n).toBeLessThanOrEqual(2000);
    expect(lad[lad.length - 1].n).toBeGreaterThan(1500);
  });

  it('uses the size you set, for every route of that currency', () => {
    d.st.flipN = { [AN]: 8 };
    const r = route('orders', 'ex', 'ex');
    expect([r.ch!.n, r.ch!.k, r.ch!.q, r.manual]).toEqual([8, 80, 84, true]);
    expect(r.m).toBeCloseTo(84 / 80);
    // and back to your trade size
    d.st.flipN = {};
    expect(route('orders', 'ex', 'ex').ch!.n).toBe(100);
  });
});

describe('now, through two markets', () => {
  // 5 listed at 10 Exalted; sell for 0.5 Chaos each (30 Exalted a Chaos)
  beforeEach(() => {
    const it = d.item(AN)!;
    it.r.ex = { b: ['1', '10', '5'], s: ['', '', ''] };
    it.r.c = { b: ['', '', ''], s: ['0.5', '1', ''] };
  });

  it('keeps the most profitable size within the listed stock', () => {
    // 4: 40 Exalted → 2 Chaos → 60 Exalted (+20); 5 would give 2 Chaos too (+10)
    const r = route('now', 'ex', 'c');
    expect([r.ch!.n, r.ch!.k, r.ch!.m, r.ch!.q]).toEqual([4, 40, 2, 60]);
    expect(core.flipLadder(d, r).map(c => c.n)).toEqual([2, 4]);
  });

  it('a size bigger than the listed stock takes all of it, and says so', () => {
    d.st.flipN = { [AN]: 8 };
    const r = route('now', 'ex', 'c');
    expect([r.ch!.n, r.ch!.k, r.ch!.m, r.ch!.q, r.capped, r.manual]).toEqual([5, 50, 2, 60, true, true]);
  });

  it('a size that pays nothing after rounding is still shown, with its result', () => {
    d.st.flipN = { [AN]: 3 };
    const r = route('now', 'ex', 'c');
    // 3: 30 Exalted → 1 Chaos → 30 Exalted
    expect([r.ch!.n, r.ch!.q, r.m]).toEqual([3, 30, 1]);
  });
});

describe('clearing the prices', () => {
  it('forgets the sizes too', () => {
    d.st.flipN = { [AN]: 8 };
    core.wipePricing(d.st, 0);
    expect(d.st.flipN).toEqual({});
  });
});

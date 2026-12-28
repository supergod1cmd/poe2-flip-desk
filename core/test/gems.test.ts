// The Gems tab: one set of odds (no Omen of Corruption), amounts in Divine or Chaos. Worked by hand.
import { beforeEach, describe, expect, it } from 'vitest';
import * as core from '../src/index.ts';

let d: core.Desk;
const inDiv = (id: string, p: number) => {
  d.item(id)!.r.div = { b: ['1', String(p), ''], s: ['', '', ''] };
};
const gem = (o: Partial<core.GemProject> = {}) =>
  core.gemProject({
    cur: 'div',
    start: '0.05',
    startLow: true,
    prisms: '4',
    jew: 'perfect',
    jewN: '1',
    vals: { lvl: '15', sock: '4', q23: '3', q2122: '0', none: '0', brick: '0' },
    sell: { lvl: true, sock: true, q23: true, q2122: false, none: false, brick: false },
    ...o
  });
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b));

beforeEach(() => {
  d = new core.Desk(core.loadState(null).st);
  core.wipePricing(d.st, 0);
  Object.assign(d.st, { priceCut: 0, spread: false });
  // 1 Divine = 10 Chaos = 300 Exalted
  Object.assign(d.st.rates, { c: '30', cBuy: '30', linked: true, divC: '10', divEx: '300' });
  inDiv('gemcutter-s-prism', 0.02);
  inDiv('perfect-jeweller-s-orb', 1);
  inDiv('vaal-orb', 0.01);
  inDiv('uncut-skill-gem-level-20', 2);
});

describe('odds', () => {
  it('one set: no change, level ±1, socket ±1, quality −3…+3', () => {
    expect(Object.values(core.GODDS).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(core.GODDS.lvl).toBe(0.125);
    expect(core.GODDS.brick).toBe(0.25);
  });
  it('a gem set up with the omen before uses the same odds, and needs no omen price', () => {
    const c = core.gemCalc(d, gem({ omen: true } as any));
    expect(c.P.lvl).toBe(0.125);
    expect(c.miss).toEqual([]);
  });
});

describe('start low, level only the winners', () => {
  it('pays the uncut gem only on the results you level', () => {
    const c = core.gemCalc(d, gem());
    // cost 0.05 + 4 × 0.02 + 1 + 0.01 = 1.14 Divine
    expect(near(c.cost, 1.14 * 300)).toBe(true);
    // worth: 15 − 2, 4 − 2, 3 − 2
    expect([c.net.lvl, c.net.sock, c.net.q23].map(v => v / 300)).toEqual([13, 2, 1]);
    // 1/8 × 13 + 1/8 × 2 + 1/28 × 1
    expect(near(c.ev, (13 / 8 + 2 / 8 + 1 / 28) * 300)).toBe(true);
    expect(core.gemMoney(d, gem(), c.profit, true)).toBe('+0.77 div');
  });
});

describe('Divine or Chaos', () => {
  it('changing the currency keeps what the amounts are worth', () => {
    const g = gem();
    const before = core.gemCalc(d, g).profit;
    expect(core.gemSetCur(d, g, 'c')).toBe(true);
    expect([g.cur, g.start, g.vals.lvl, g.vals.sock, g.vals.none]).toEqual(['c', '0.5', '150', '40', '0']);
    expect(near(core.gemCalc(d, g).profit, before)).toBe(true);
    expect(core.gemMoney(d, g, before, true)).toBe('+7.71 c');
    core.gemSetCur(d, g, 'div');
    expect([g.start, g.vals.lvl]).toEqual(['0.05', '15']);
  });
  it('a gem set up in Exalted before is changed over to Divine', () => {
    const g = gem({
      cur: 'ex',
      start: '15',
      vals: { lvl: '4500', sock: '', q23: '', q2122: '', none: '', brick: '' }
    });
    expect(core.gemSetCur(d, g, 'div')).toBe(true);
    expect([g.cur, g.start, g.vals.lvl, g.vals.sock]).toEqual(['div', '0.05', '15', '']);
  });
  it('is left alone when there is no Divine rate to change it with', () => {
    Object.assign(d.st.rates, { divC: '', divEx: '' });
    const g = gem({ cur: 'ex', start: '15' });
    expect(core.gemSetCur(d, g, 'div')).toBe(false);
    expect([g.cur, g.start]).toEqual(['ex', '15']);
  });
});

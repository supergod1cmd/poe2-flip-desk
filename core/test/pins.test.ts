// Pinned favourites: first in their tab, shown even when they don't pay, and listed on Overview.
import { beforeEach, describe, expect, it } from 'vitest';
import * as core from '../src/index.ts';

let d: core.Desk;
const NOW = Date.UTC(2026, 11, 13, 1);
beforeEach(() => {
  d = new core.Desk(core.loadState(null).st);
  core.wipePricing(d.st, 0);
  Object.assign(d.st, {
    priceCut: 0,
    spread: true,
    bank: '1000',
    bankU: 'ex',
    pins: {},
    onlyPos: true,
    recipes: []
  });
  Object.assign(d.st.rates, { c: '30', cBuy: '30', linked: true, divC: '10', divEx: '300' });
  // Annulment pays (buy 10, sell 0.5 Chaos = 15); Alchemy has only a buying price, so it can't be flipped
  const an = d.item('orb-of-annulment')!,
    al = d.item('orb-of-alchemy')!;
  an.r.ex = { b: ['1', '10', '50'], s: ['', '', ''] };
  an.r.c = { b: ['', '', ''], s: ['0.5', '1', ''] };
  al.r.ex = { b: ['1', '4', '50'], s: ['', '', ''] };
  an.ts = { exb: NOW - 5 * 60e3, cs: NOW - 5 * 60e3 };
  al.ts = { exb: NOW - 3 * 3600e3 };
});

describe('pins', () => {
  it('toggle on and off', () => {
    expect(core.togglePin(d, core.pinKey.flip('orb-of-alchemy'), 5)).toBe(true);
    expect(d.st.pins).toEqual({ 'F:orb-of-alchemy': 5 });
    expect(core.togglePin(d, core.pinKey.flip('orb-of-alchemy'))).toBe(false);
    expect(d.st.pins).toEqual({});
  });

  it('a pinned flip comes first on Flips, even with "only profitable" on', () => {
    expect(core.liveRows(d).map(x => x.it.id)).toEqual(['orb-of-annulment']);
    core.togglePin(d, 'F:orb-of-alchemy');
    expect(core.liveRows(d).map(x => x.it.id)).toEqual(['orb-of-alchemy', 'orb-of-annulment']);
  });

  it('keeps the rest in order, the pinned ones in the order you pinned them', () => {
    const list = ['a', 'b', 'c', 'd'];
    d.st.pins = { 'X:d': 2, 'X:b': 1 };
    expect(core.pinnedFirst(d, list, x => 'X:' + x)).toEqual(['b', 'd', 'a', 'c']);
  });

  it('Overview lists them with how they stand and how old the prices are', () => {
    d.st.recipes = [
      {
        id: 'r1',
        name: 'Two Alchemy for an Annulment',
        inputs: [{ id: 'orb-of-alchemy', q: 2 }],
        outputs: [{ id: 'orb-of-annulment', q: 1 }],
        verified: true,
        flip: false,
        gold: ''
      } as any
    ];
    d.st.pins = {
      'F:orb-of-alchemy': 1,
      'F:orb-of-annulment': 2,
      'R:r1': 3,
      'A:vaal-orb|exalted-orb': 4,
      'F:gone': 5
    };
    const p = core.pinRows(d, core.ggEmpty());
    expect(p.map(x => [x.kind, x.name])).toEqual([
      ['flip', 'Orb of Alchemy'],
      ['flip', 'Orb of Annulment'],
      ['recipe', 'Two Alchemy for an Annulment'],
      ['arb', 'Vaal Orb in Exalted']
    ]);
    expect(p[0].g).toBeNull();
    expect(p[0].note).toMatch(/needs prices/);
    expect(p[1].g!).toBeCloseTo(1.5, 1);
    expect(p[1].t).toBe(NOW - 5 * 60e3);
    expect(p[0].t).toBe(NOW - 3 * 3600e3);
    // the recipe: 2 Alchemy bought at 4 Exalted, 1 Annulment sold for 0.5 Chaos = 15 Exalted
    expect(p[2].g!).toBeGreaterThan(1);
    expect(p[3].g).toBeNull();
    expect(p[3].note).toMatch(/not read/);
    expect(p.map(x => [x.sub, x.open])).toEqual([
      ['flips', 'Lorb-of-alchemy'],
      ['flips', 'Lorb-of-annulment'],
      ['recipes', 'rr1'],
      ['arbitrage', 'Mvaal-orbexalted-orb']
    ]);
  });
});

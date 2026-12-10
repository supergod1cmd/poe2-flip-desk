// Currency Desk → Overview: GGG suggests (flips and recipes to check), your readings confirm. Worked by hand.
import { beforeEach, describe, expect, it } from 'vitest';
import * as core from '../src/index.ts';

const EX = 'CurrencyAddModToRare',
  CH = 'CurrencyRerollRare',
  DV = 'CurrencyModValues',
  AN = 'CurrencyRemoveMod',
  AL = 'CurrencyUpgradeToRare',
  OM = 'CurrencyOmenOfCorruption',
  ZZ = 'CurrencyNobodyKnows';
const ids = {
  [EX]: 'Exalted Orb',
  [CH]: 'Chaos Orb',
  [DV]: 'Divine Orb',
  [AN]: 'Orb of Annulment',
  [AL]: 'Orb of Alchemy',
  [OM]: 'Omen of Corruption',
  [ZZ]: 'Omen of Nothing Much'
};
const NOW = Date.UTC(2026, 11, 10, 12);
const MIN = 60e3;
const H0 = Math.floor(NOW / 3600e3) * 3600 - 3600;
/** One market for one hour: how much of each side traded (the price range is not used here). */
const row = (A: string, B: string, vA: number, vB: number): core.GGRow => [A, B, vA, vB, vA, vB, vA, vB];
const near = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

let d: core.Desk, gg: core.GGData;
const hours = (n: number, rows: core.GGRow[]) => {
  for (let i = 0; i < n; i++) gg.hours[H0 - i * 3600] = rows;
};
/** A reading of one market: buy (best Available) and sell (best Competing), each a price per item. */
const read = (id: string, m: core.Market, buy: number, sell: number, t = NOW - 5 * MIN) => {
  const it = d.item(id)!;
  it.r[m] = { b: ['1', String(buy), ''], s: [String(sell), '1', ''] };
  it.ts = { ...(it.ts || {}), [m + 'b']: t, [m + 's']: t };
  it.src = { ...(it.src || {}), [m + 'b']: 'scan', [m + 's']: 'scan' };
};
const readChaos = (exPerChaos: number, t = NOW - 5 * MIN) =>
  Object.assign(d.st.rates, {
    c: String(exPerChaos),
    cBuy: String(exPerChaos),
    linked: true,
    src: { c: 'scan', cBuy: 'scan' },
    ts: { c: t, cBuy: t }
  });

beforeEach(() => {
  d = new core.Desk(core.loadState(null).st);
  core.wipePricing(d.st, 0);
  Object.assign(d.st, {
    priceCut: 0,
    spread: true,
    bank: '1000',
    bankU: 'ex',
    mmSteps: 1,
    mmN: {},
    book: {},
    conv: {},
    recipes: []
  });
  Object.assign(d.st.rates, {
    c: '30',
    cBuy: '30',
    linked: true,
    divC: '10',
    divEx: '300',
    src: { c: 'ninja' },
    ts: { c: NOW }
  });
  d.st.ninja = { ...d.st.ninja, use: true };
  gg = { ...core.ggEmpty(), ids, league: 'L', t: NOW };
});

describe('GGG hourly data', () => {
  it('keeps the pairs between two other currencies too', () => {
    const j = {
      markets: [
        {
          league: 'L',
          market_id: `${AN}|${OM}`,
          volume_traded: { [AN]: 5, [OM]: 7 },
          lowest_ratio: { [AN]: 1, [OM]: 2 },
          highest_ratio: { [AN]: 1, [OM]: 3 }
        },
        { league: 'Other', market_id: `${AN}|${EX}`, volume_traded: {}, lowest_ratio: {}, highest_ratio: {} }
      ]
    };
    expect(core.ggParseHour(j, 'L', ids)).toEqual([[AN, OM, 5, 7, 1, 2, 1, 3]]);
  });
});

describe('your readings of the last hour', () => {
  it('leaves out older prices, poe.ninja rates and reference prices', () => {
    read('orb-of-annulment', 'ex', 10, 9);
    read('orb-of-alchemy', 'ex', 2, 1.8, NOW - 2 * 3600e3);
    d.st.ref = { 'vaal-orb': { ex: 5, t: NOW, n: 'Vaal Orb' } } as any;
    const fd = core.freshDesk(d, NOW);
    expect(fd.each(fd.item('orb-of-annulment')!, 'ex', 'buy')).toBe(10);
    expect(fd.pair(fd.item('orb-of-alchemy')!, 'ex', 'b')).toBeNull();
    expect(fd.conv('c', 'ex')).toBeNaN();
    expect(fd.refEx(fd.item('vaal-orb'))).toBeNaN();
    // the real desk is untouched, and the trade size stays
    expect(d.each(d.item('orb-of-alchemy')!, 'ex', 'buy')).toBe(2);
    expect(fd.bankEx()).toBe(1000);
    readChaos(32);
    expect(core.freshDesk(d, NOW).conv('c', 'ex')).toBe(32);
  });
});

describe('flips to check', () => {
  // 1 Annulment = 10 Exalted, 1 Annulment = 0.4 Chaos, 1 Chaos = 30 Exalted:
  // Exalted → Annulment → Chaos → Exalted pays 0.1 × 0.4 × 30 = 1.2
  const legs = () => [row(EX, AN, 1000, 100), row(CH, AN, 40, 100), row(EX, CH, 30000, 1000)];

  it('finds base → item → other base → back, with whole units at each step', () => {
    hours(3, legs());
    const f = core.flipIdeas(d, gg);
    expect(f.length).toBe(1);
    const x = f[0];
    expect(x.path.map(p => p.id)).toEqual(['exalted-orb', 'orb-of-annulment', 'chaos-orb', 'exalted-orb']);
    expect([x.S, x.T]).toEqual(['ex', 'c']);
    expect(near(x.margin, 0.2)).toBe(true);
    expect(x.legs.map(l => [l.give, l.get])).toEqual([
      [1000, 100],
      [100, 40],
      [40, 1200]
    ]);
    expect([x.k, x.q, x.profitEx, x.paid, x.seen, x.wide, x.overBudget]).toEqual([
      1000,
      1200,
      200,
      3,
      3,
      false,
      false
    ]);
    expect(near(x.minTradedEx, 1000)).toBe(true);
  });

  it('leaves out chains with an item → item step', () => {
    hours(3, [row(EX, AN, 1000, 100), row(AN, OM, 100, 100), row(EX, OM, 1500, 100)]);
    expect(core.flipIdeas(d, gg).length).toBe(0);
  });

  it('skips a market that trades less than your trade size an hour, and a flip that paid in one odd hour', () => {
    hours(3, legs());
    d.st.bank = '5000';
    expect(core.flipIdeas(d, gg).length).toBe(0);
    d.st.bank = '1000';
    gg.hours = {};
    const fair = [row(EX, AN, 3000, 300), row(CH, AN, 100, 300), row(EX, CH, 30000, 1000)];
    hours(6, fair);
    gg.hours[H0] = [fair[0], row(CH, AN, 120, 300), fair[2]];
    expect(core.flipIdeas(d, gg).length).toBe(0);
  });

  it('lists what to read, and the exact result once everything was read in the last hour', () => {
    hours(3, legs());
    let c = core.flipChecks(d, gg, { now: NOW });
    expect(c.length).toBe(1);
    expect(c[0].onDesk).toBe(true);
    expect(c[0].marks.map(m => [m.a.name, m.b.name, m.rate, m.ok])).toEqual([
      ['Orb of Annulment', 'Exalted Orb', false, false],
      ['Orb of Annulment', 'Chaos Orb', false, false],
      ['Chaos Orb', 'Exalted Orb', true, false]
    ]);
    expect(c[0].done).toBe(false);
    // read two of three
    read('orb-of-annulment', 'ex', 10, 9.9);
    read('orb-of-annulment', 'c', 0.42, 0.4);
    c = core.flipChecks(d, gg, { now: NOW });
    expect(c[0].marks.map(m => m.ok)).toEqual([true, true, false]);
    expect(c[0].marks[0].t).toBe(NOW - 5 * MIN);
    // the Chaos rate was from poe.ninja: read it too
    readChaos(29);
    c = core.flipChecks(d, gg, { now: NOW });
    expect(c[0].done).toBe(true);
    // buy 100 at 10 Exalted now, sell them at once for 0.4 Chaos each = 40 Chaos, at 29 = 1160 Exalted
    const r = c[0].exact!;
    expect([r.A, r.B, r.kind]).toEqual(['ex', 'c', 'now']);
    expect([r.ch!.k, r.ch!.m, r.ch!.q]).toEqual([1000, 40, 1160]);
    expect(near(r.m as number, 1.16)).toBe(true);
    // an hour later the readings are old: back to checking
    c = core.flipChecks(d, gg, { now: NOW + 3600e3 });
    expect(c[0].done).toBe(false);
  });

  it('says when the item is not on your desk', () => {
    hours(3, [row(EX, ZZ, 1000, 100), row(CH, ZZ, 40, 100), row(EX, CH, 30000, 1000)]);
    const c = core.flipChecks(d, gg, { now: NOW });
    expect(c[0].onDesk).toBe(false);
    expect(c[0].marks[0].a.name).toBe('Omen of Nothing Much');
  });
});

describe('recipes to check', () => {
  // 2 Alchemy → 1 Annulment
  beforeEach(() => {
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
  });

  it('estimates with GGG first, poe.ninja where GGG has no price', () => {
    // GGG: Annulment 10 Exalted; Alchemy has no GGG market, poe.ninja says 4 Exalted
    hours(3, [row(EX, AN, 1000, 100)]);
    d.st.ref = {
      'orb-of-alchemy': { ex: 4, t: NOW, n: 'Orb of Alchemy' },
      'orb-of-annulment': { ex: 99, t: NOW, n: 'Orb of Annulment' }
    } as any;
    const c = core.recipeChecks(d, gg, { now: NOW });
    expect(c.length).toBe(1);
    expect(near(c[0].est.M.mix, 10 / 8)).toBe(true);
    expect(c[0].src).toEqual({ gg: 1, ninja: 1 });
    expect(c[0].marks.map(m => [m.a.name, m.ok])).toEqual([
      ['Orb of Alchemy', false],
      ['Orb of Annulment', false]
    ]);
    expect(c[0].done).toBe(false);
  });

  it('works out the exact result once every item was read, and shows it even when it does not pay', () => {
    hours(3, [row(EX, AN, 1000, 100), row(EX, AL, 300, 100)]);
    expect(core.recipeChecks(d, gg, { now: NOW })[0].est.M.mix).toBeCloseTo(10 / 6);
    read('orb-of-alchemy', 'ex', 6, 5.5);
    read('orb-of-annulment', 'ex', 11, 11);
    const c = core.recipeChecks(d, gg, { now: NOW })[0];
    expect(c.done).toBe(true);
    expect(c.exact!.M.mix).toBeCloseTo(11 / 12);
  });

  it('asks for the Chaos rate when an item was read in Chaos', () => {
    hours(3, [row(EX, AN, 1000, 100), row(EX, AL, 300, 100)]);
    read('orb-of-alchemy', 'c', 0.1, 0.1);
    read('orb-of-annulment', 'ex', 11, 11);
    const c = core.recipeChecks(d, gg, { now: NOW })[0];
    expect(c.done).toBe(false);
    expect(c.marks.filter(m => m.rate).map(m => [m.a.name, m.ok])).toEqual([['Chaos Orb', false]]);
  });

  it('leaves out recipes that do not pay on the estimate', () => {
    hours(3, [row(EX, AN, 1000, 100), row(EX, AL, 600, 100)]);
    expect(core.recipeChecks(d, gg, { now: NOW }).length).toBe(0);
  });
});

describe('best now', () => {
  it('lists flips and recipes that pay on your readings of the last hour only', () => {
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
    read('orb-of-annulment', 'ex', 10, 9.9);
    read('orb-of-annulment', 'c', 0.42, 0.4);
    read('orb-of-alchemy', 'ex', 4, 3.9);
    readChaos(29);
    // an old reading that would pay a lot is left out
    read('vaal-orb', 'ex', 1, 1, NOW - 3 * 3600e3);
    read('vaal-orb', 'c', 5, 5, NOW - 3 * 3600e3);
    const b = core.bestNow(d, gg, { now: NOW });
    // Alchemy, read in Exalted only, could only be bought and sold in one market: that is arbitrage, not a flip
    expect(b.flips.map(x => x.it.id)).toEqual(['orb-of-annulment']);
    expect(b.flips[0].r.m as number).toBeGreaterThan(1.1);
    expect(b.recipes.map(x => x.rc.id)).toEqual(['r1']);
    expect(b.arb).toEqual([]);
  });
});

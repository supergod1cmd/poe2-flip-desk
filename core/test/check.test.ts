// "To check" lists: arbitrage (the gap within one market) and flips (chains of 3 exchanges), worked by hand.
import { beforeEach, describe, expect, it } from 'vitest';
import * as core from '../src/index.ts';

const EX = 'CurrencyAddModToRare',
  CH = 'CurrencyRerollRare',
  DV = 'CurrencyModValues',
  AN = 'CurrencyRemoveMod',
  OM = 'CurrencyOmenOfCorruption',
  ZZ = 'CurrencyNobodyKnows';
const ids = {
  [EX]: 'Exalted Orb',
  [CH]: 'Chaos Orb',
  [DV]: 'Divine Orb',
  [AN]: 'Orb of Annulment',
  [OM]: 'Omen of Corruption',
  [ZZ]: 'Omen of Nothing Much'
};
const NOW = Date.UTC(2026, 11, 10, 12);
const H0 = Math.floor(NOW / 3600e3) * 3600 - 3600;
/** One market for one hour: amounts of each side in the lowest and highest priced trades. */
const row = (
  A: string,
  B: string,
  vA: number,
  vB: number,
  lo: [number, number],
  hi: [number, number]
): core.GGRow => [A, B, vA, vB, lo[0], lo[1], hi[0], hi[1]];
const near = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

let d: core.Desk, gg: core.GGData;
const hours = (n: number, rows: core.GGRow[]) => {
  for (let i = 0; i < n; i++) gg.hours[H0 - i * 3600] = rows;
};
beforeEach(() => {
  d = new core.Desk(core.loadState(null).st);
  core.wipePricing(d.st, 0);
  Object.assign(d.st, {
    priceCut: 0,
    spread: false,
    bank: '1000',
    bankU: 'ex',
    mmSteps: 1,
    mmN: {},
    book: {}
  });
  Object.assign(d.st.rates, { c: '30', cBuy: '30', linked: true, divC: '10', divEx: '300', src: {}, ts: {} });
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

describe('arbitrage', () => {
  // Annulment traded between 10 and 12 Exalted each hour, 11 on average; 500 Annulments an hour.
  const annul = row(EX, AN, 5500, 500, [10, 1], [12, 1]);

  it('places both orders one step inside the usual gap around the average, in whole units at your trade size', () => {
    hours(6, [annul]);
    const a = core.arbIdeas(d, gg, { now: NOW });
    expect(a.length).toBe(1);
    const x = a[0];
    expect(x.src).toBe('gg');
    expect([x.X.id, x.Q.id]).toEqual(['orb-of-annulment', 'exalted-orb']);
    // the usual 20% gap around 11 is 10.04 to 12.05; the latest hour traded no higher than 12
    expect(near(x.lo, 11 / Math.sqrt(1.2))).toBe(true);
    expect(x.hi).toBe(12);
    expect(x.buy).toBe(10.05);
    expect(x.sell).toBe(11.99);
    // what you keep in whole units
    expect(near(x.margin, 1187 / 995 - 1)).toBe(true);
    expect(near(x.typical, 0.2)).toBe(true);
    // 1000 ex buys 99 at 10.05: pay 995, sell for 1187
    expect([x.n, x.k, x.m]).toEqual([99, 995, 1187]);
    expect(x.profitEx).toBe(192);
    expect(x.perH).toBe(500);
    expect(x.tradedEx).toBe(5500);
    expect(x.overBudget).toBe(false);
    expect(x.wide).toBe(false);
    // half of an hour's trades go your way: 99 / 250 per hour
    expect(near(x.tFill, 99 / 250)).toBe(true);
  });

  it('skips markets that trade less than your trade size an hour', () => {
    hours(6, [row(EX, AN, 550, 50, [10, 1], [12, 1])]);
    expect(core.arbIdeas(d, gg, { now: NOW }).length).toBe(0);
  });

  it('lists an item dearer than your trade size last, marked', () => {
    hours(6, [annul, row(DV, OM, 1000, 100, [10, 1], [12, 1])]);
    const a = core.arbIdeas(d, gg, { now: NOW });
    expect(a.map(x => [x.X.name, x.overBudget])).toEqual([
      ['Orb of Annulment', false],
      ['Omen of Corruption', true]
    ]);
    // buy at 10.01 Divine, sell at 10.94: one or two pay nothing after rounding (11 for 11, 21 for 21); three do
    expect([a[1].buy, a[1].sell]).toEqual([10.01, 10.94]);
    expect([a[1].n, a[1].k, a[1].m]).toEqual([3, 31, 32]);
  });

  it('needs at least 3 hours with trades, and a gap that is usually there', () => {
    hours(2, [annul]);
    expect(core.arbIdeas(d, gg, { now: NOW }).length).toBe(0);
    gg.hours = {};
    // the latest hour is wide, but the usual gap is 1%
    hours(5, [row(EX, AN, 5050, 500, [10, 1], [10.1, 1])]);
    gg.hours[H0] = [annul];
    expect(core.arbIdeas(d, gg, { now: NOW }).length).toBe(0);
  });

  it('skips markets between two items, and between two base currencies', () => {
    hours(6, [row(AN, OM, 500, 1000, [1, 1.5], [1, 2.5]), row(EX, CH, 30000, 1000, [28, 1], [32, 1])]);
    expect(core.arbIdeas(d, gg, { now: NOW }).length).toBe(0);
  });

  it('uses your reading of the market when it is under an hour old', () => {
    hours(6, [annul]);
    d.st.book = {
      'orb-of-annulment>exalted-orb': { t: NOW - 10 * 60e3, A: [[1, 11, 50]], C: [[1, 10, 50]] }
    };
    const a = core.arbIdeas(d, gg, { now: NOW, mm: core.mmRows(d, gg) });
    expect(a.length).toBe(1);
    expect(a[0].src).toBe('reading');
    expect(a[0].buy).toBe(10.01);
    expect(a[0].sell).toBe(10.99);
    // two hours old: back to GGG's data
    d.st.book['orb-of-annulment>exalted-orb'].t = NOW - 2 * 3600e3;
    const b = core.arbIdeas(d, gg, { now: NOW, mm: core.mmRows(d, gg) });
    expect(b[0].src).toBe('gg');
  });
});

describe('flips', () => {
  // 1 Omen = 10 Exalted, 1 Omen = 0.4 Chaos, 1 Chaos = 30 Exalted:
  // Exalted → Omen → Chaos → Exalted pays 0.1 × 0.4 × 30 = 1.2
  const legs = () => [
    row(EX, OM, 1000, 100, [10, 1], [10, 1]),
    row(CH, OM, 40, 100, [0.4, 1], [0.4, 1]),
    row(EX, CH, 30000, 1000, [30, 1], [30, 1])
  ];

  it('finds the chain once, from Exalted, with whole units at each step', () => {
    hours(3, legs());
    const f = core.flipIdeas(d, gg, { now: NOW });
    expect(f.length).toBe(1);
    const x = f[0];
    expect(x.path.map(p => p.id)).toEqual(['exalted-orb', 'omen-of-corruption', 'chaos-orb', 'exalted-orb']);
    expect(near(x.margin, 0.2)).toBe(true);
    expect([x.paid, x.seen, x.wide, x.overBudget]).toEqual([3, 3, false, false]);
    expect(x.legs.map(l => [l.give, l.get])).toEqual([
      [1000, 100],
      [100, 40],
      [40, 1200]
    ]);
    expect([x.k, x.q, x.profitEx]).toEqual([1000, 1200, 200]);
    expect(x.legs.every(l => l.src === 'gg')).toBe(true);
    // the slowest markets (Exalted ↔ Omen, Omen ↔ Chaos) trade 100 Omens = 1000 Exalted an hour
    expect(near(x.minTradedEx, 1000)).toBe(true);
    expect(x.legs.some(l => l.thin)).toBe(false);
  });

  it('skips chains through a market that trades less than your trade size an hour', () => {
    hours(3, legs());
    d.st.bank = '5000';
    expect(core.flipIdeas(d, gg, { now: NOW }).length).toBe(0);
  });

  it('skips a chain that paid in one odd hour only', () => {
    // fair hours: 1 Omen = 1/3 Chaos, so the chain comes back even; the newest hour paid 0.4
    const fair = legs();
    fair[1] = row(CH, OM, 100, 300, [1, 3], [1, 3]);
    fair[0] = row(EX, OM, 3000, 300, [10, 1], [10, 1]);
    hours(6, fair);
    const odd = [...fair];
    odd[1] = row(CH, OM, 120, 300, [1, 2.5], [1, 2.5]);
    gg.hours[H0] = odd;
    // the last three hours together still pay about 6.7%
    expect(core.flipIdeas(d, gg, { now: NOW, check: 3 }).length).toBe(0);
    expect(core.flipIdeas(d, gg, { now: NOW, check: 1 }).length).toBe(0);
  });

  it('uses your Chaos rate when you read it in the last hour', () => {
    hours(3, legs());
    Object.assign(d.st.rates, { c: '25', cBuy: '25', src: { c: 'scan' }, ts: { c: NOW - 5 * 60e3 } });
    expect(core.flipIdeas(d, gg, { now: NOW }).length).toBe(0);
    // a poe.ninja rate is not a reading
    d.st.rates.src = { c: 'ninja' };
    expect(core.flipIdeas(d, gg, { now: NOW }).length).toBe(1);
  });

  it('starts with more than your trade size when less does not pay after rounding, and says so', () => {
    hours(3, legs());
    d.st.bank = '30';
    // 30 Exalted → 3 Omens → 1 Chaos → 30 Exalted pays nothing; 50 → 5 → 2 → 60 does
    const x = core.flipIdeas(d, gg, { now: NOW })[0];
    expect([x.k, x.q, x.overBudget]).toEqual([50, 60, true]);
  });

  it('can start from Chaos only', () => {
    hours(3, legs());
    expect(core.flipIdeas(d, gg, { now: NOW, start: 'c' }).length).toBe(0);
    expect(core.flipIdeas(d, gg, { now: NOW, start: 'ex' }).length).toBe(1);
  });

  it('lists very big margins last, marked', () => {
    // a second chain through an omen the desk does not know pays 56%
    const r = legs();
    r.push(row(EX, ZZ, 1000, 100, [8, 1], [13, 1]), row(CH, ZZ, 52, 100, [0.4, 1], [0.6, 1]));
    hours(3, r);
    const f = core.flipIdeas(d, gg, { now: NOW });
    expect(f.map(x => [x.path[1].name, x.wide])).toEqual([
      ['Omen of Corruption', false],
      ['Omen of Nothing Much', true]
    ]);
    expect(near(f[1].margin, 0.56)).toBe(true);
    expect(f[1].path[1].it).toBeUndefined();
  });
});

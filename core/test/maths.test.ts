// The hand-worked maths checks from 1.0.x (desktop/test/maths.test.js), now on the core directly.
import { beforeEach, describe, expect, it } from 'vitest';
import * as core from '../src/index.ts';
import type { Market } from '../src/index.ts';

let d: core.Desk;
const near = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const setPrice = (id: string, m: Market, h: number) => {
  const it = d.item(id)!;
  it.r[m] = { b: ['1', String(h), '100'], s: ['1', String(h), '100'] };
  return it;
};
beforeEach(() => {
  d = new core.Desk(core.loadState(null).st);
  core.wipePricing(d.st, 0);
  Object.assign(d.st, { priceCut: 0, spread: false, bank: '1000', bankU: 'ex', mmSteps: 1, mmN: {} });
  Object.assign(d.st.rates, { c: '30', cBuy: '30', linked: true, divC: '10', divEx: '300' });
});

describe('maths (from 1.0.x)', () => {
  it('base currencies: Exalted is worth 1 ex, Chaos 30 ex, Divine 300 ex at the set rates', () => {
    const ex = d.item('exalted-orb')!,
      ch = d.item('chaos-orb')!,
      dv = d.item('divine-orb')!;
    expect(d.each(ex, 'ex', 'buy')).toBe(1);
    expect(near(d.each(ch, 'ex', 'buy'), 30)).toBe(true);
    expect(near(d.each(dv, 'ex', 'buy'), 300)).toBe(true);
    expect(near(d.each(ex, 'c', 'sell') * d.each(ch, 'ex', 'buy'), 1)).toBe(true);
  });
  it('recipe: 3 inputs at 2 ex make 1 output worth 10 ex, so it pays back 10/6', () => {
    const rc = d.st.recipes.find(r => r.inputs.length === 1 && r.outputs.length === 1 && r.inputs[0].q === 3 && r.outputs[0].q === 1)!;
    setPrice(rc.inputs[0].id, 'ex', 2);
    setPrice(rc.outputs[0].id, 'ex', 10);
    const c = core.recCalc(d, rc);
    expect(c.miss).toEqual([]);
    expect(near(c.M.mix, 10 / 6, 1e-3)).toBe(true);
  });
  it("reforge: catalyst odds are Belton's counts (Flesh 81 of 601) and add up to 100%", () => {
    const c = core.poolCalc(d, d.st.pools.find(x => x.id === 'cat')!);
    expect(near(c.P.reduce((a, b) => a + b, 0), 1, 1e-9)).toBe(true);
    const i = c.mem.findIndex(x => x.it.id === 'flesh-catalyst');
    expect(near(c.P[i], 81 / 601, 1e-9)).toBe(true);
  });
  it('reforge: when every result is worth 6 ex, one reforge (3 in) is worth 2 ex per input and all are sold', () => {
    const p = d.st.pools.find(x => x.id === 'cat')!;
    p.members.forEach(m => setPrice(m.id, 'ex', 6));
    const c = core.poolCalc(d, p);
    expect(near(c.Rv, 2, 1e-6)).toBe(true);
    expect(c.keep.every(Boolean)).toBe(true);
  });
  it('market making: every suggested order size makes money and each step makes at least 25% more', () => {
    d.st.book = { 'orb-of-annulment>chaos-orb': { t: Date.now(), A: [[1, 8, 50]], C: [[1, 5, 50]] } };
    const r = core.mmRows(d, core.ggEmpty()).find(x => x.X.id === 'orb-of-annulment' && x.Q.id === 'chaos-orb')!;
    expect(r && !r.need && !r.tight && !r.crossed).toBe(true);
    expect(r.lad!.length).toBeGreaterThan(1);
    r.lad!.forEach(({ n, k, m }, i) => {
      expect(m).toBeGreaterThan(k);
      expect(k / n < (r.ask as number) && m / n > (r.bid as number)).toBe(true);
      if (i) expect(m - k).toBeGreaterThanOrEqual(1.25 * (r.lad![i - 1].m - r.lad![i - 1].k));
    });
    expect(r.k!).toBeLessThanOrEqual((1000 / 30) * 1.05);
  });
  const gem = (margin: number) => {
    // cost 100 per attempt; outcomes worth 300/100/60/20 × scale with 25% each (pays back 1.2 × scale)
    const s = margin / 1.2;
    const net = { lvl: 300 * s, sock: 100 * s, q23: 60 * s, q2122: 0, none: 20 * s, brick: 0 };
    const P = { lvl: 0.25, sock: 0.25, q23: 0.25, q2122: 0, none: 0.25, brick: 0 };
    const ev = 120 * s;
    return { P, net, cost: 100, profit: ev - 100, ev, m: ev / 100, miss: [] } as unknown as core.GemCalc;
  };
  it('gems: thinner margins need more gems to be safe, and 95% always needs at least as many as 90%', () => {
    const a = core.gemConf(gem(1.6)),
      b = core.gemConf(gem(1.15)),
      c = core.gemConf(gem(1.03));
    for (const f of [a, b, c]) expect((f.n90 as number) > 0 && (f.n95 as number) >= (f.n90 as number)).toBe(true);
    expect((a.n90 as number) < (b.n90 as number) && (b.n90 as number) < (c.n90 as number)).toBe(true);
  });
  it('gems: the 90% number really is about 90% (independent simulation)', () => {
    const c = gem(1.3),
      f = core.gemConf(c),
      keys = ['lvl', 'sock', 'q23', 'none'] as const;
    const rnd = core.rng32(12345);
    let ahead = 0;
    const runs = 4000;
    for (let r = 0; r < runs; r++) {
      let s = 0;
      for (let i = 0; i < (f.n90 as number); i++) s += c.net[keys[Math.floor(rnd() * 4)]] - c.cost;
      if (s >= 0) ahead++;
    }
    expect(ahead / runs).toBeGreaterThanOrEqual(0.87);
    expect(ahead / runs).toBeLessThanOrEqual(0.97);
  });
  it('gems: a gem that loses money on average has no safe number', () => {
    expect(core.gemConf(gem(0.9)).neg).toBe(true);
  });
  it('clean start: readings older than the cut-off are refused, newer ones kept, newest wins', () => {
    const cut = Date.now() - 3600e3;
    core.wipePricing(d.st, cut);
    const rec = (t: number, h: number) => ({
      t,
      by: 'friend',
      want: { id: 'orb-of-annulment', name: 'Orb of Annulment' },
      have: { id: 'exalted-orb', name: 'Exalted Orb' },
      A: [[1, h, 10]],
      C: [[h + 5, 1, 10]],
      mr: null
    });
    expect(core.shareApply(d, rec(cut - 1000, 99))).toBe(false);
    expect(core.shareApply(d, rec(cut + 60e3, 150))).toBe(true);
    expect(core.shareApply(d, rec(cut + 30e3, 120))).toBe(false);
    expect(d.item('orb-of-annulment')!.r.ex.b[1]).toBe('150');
  });
  it('clean start: the built-in cut-off wipes prices once and keeps items and recipes', () => {
    setPrice('orb-of-annulment', 'ex', 150);
    const items = d.st.items.length,
      recipes = d.st.recipes.length;
    d.st.priceEpoch = 0;
    expect(core.priceEpochCheck(d.st)).toBe(true);
    expect(d.item('orb-of-annulment')!.r.ex.b[0]).toBe('');
    expect(d.st.priceCut).toBe(core.PRICE_EPOCH);
    expect(d.st.items.length === items && d.st.recipes.length === recipes).toBe(true);
    expect(core.priceEpochCheck(d.st)).toBe(false);
  });
});

describe('sharing', () => {
  it('a hostile item id is refused and a hostile name cleaned', () => {
    const t = Date.now();
    expect(core.shareApply(d, { t, want: { id: 'x"><img>', name: 'x' }, have: { id: 'divine-orb', name: 'Divine Orb' }, A: [[1, 2, 3]], C: [] })).toBe(false);
    expect(core.shareApply(d, { t, by: '<b>me</b>', want: { id: 'pwn-a', name: '<img src=x onerror=alert(1)>' }, have: { id: 'divine-orb', name: 'Divine Orb' }, A: [[1, 2, 3]], C: [] })).toBe(true);
    expect(d.item('pwn-a')!.name).not.toMatch(/[<>"=]/);
  });
  it('invite codes go both ways and the secret key is refused', () => {
    d.st.online = { url: 'https://abcd1234efgh.supabase.co/', key: 'sb_publishable_abc' };
    expect(core.sbParseInv(core.sbInvite(d))).toEqual({ u: 'https://abcd1234efgh.supabase.co', k: 'sb_publishable_abc' });
    expect(core.sbKeyBad('sb_secret_x')).toMatch(/SECRET/);
    expect(core.sbKeyBad('sb_publishable_x')).toBe('');
    expect(core.sbUrlOk('https://abcd1234efgh.supabase.co')).toBe(true);
    expect(core.sbUrlOk('https://evil.example')).toBe(false);
  });
  it('your own readings are not taken back from Supabase', () => {
    const me = core.devKey(d);
    const recs = core.sbTakeRows(d, [
      { id: 5, player: 'a', rec: { t: 1, dev: me } },
      { id: 6, player: 'Bob <x>', rec: { t: 2, dev: 'zzzz' } }
    ]);
    expect(recs.length).toBe(1);
    expect(recs[0].by).toBe('Bob x');
    expect(d.st.online.last).toBe(6);
  });
});

describe('reading', () => {
  const line = (t: string, x: number, y: number, w = 40, h = 14): core.OcrLine => ({ t, w: [[t, x, y, w, h]] });
  it('ratios as the game prints them', () => {
    const ws = (s: string) => core.wordsOf([line(s, 100, 10, 60)]);
    expect(core.parseRatioWS(ws('1 : 25'), 90, 14)).toEqual([1, 25]);
    expect(core.parseRatioWS(ws('2,5:1'), 90, 14)).toEqual([2.5, 1]);
    expect(core.pnum('12k')).toBe(12000);
    expect(core.pnum('1,234')).toBe(1234);
  });
  it('storing a reading against Exalted sets the buy and sell sides and the order lists', () => {
    const e = core.applyScan(d, { A: [[1, 45, 120], [1, 46, 300]], C: [[50, 1, 80]], mr: null }, 'orb-of-annulment', 'exalted-orb', { t: 123 });
    const it = d.item('orb-of-annulment')!;
    expect(it.r.ex.b).toEqual(['1', '45', '120']);
    expect(it.r.ex.s).toEqual(['1', '50', '80']);
    expect(e.did).toBe('buy + sell');
    expect(d.st.book['orb-of-annulment>exalted-orb'].t).toBe(123);
    expect(it.d!.ex!.asks![0]).toEqual([45, 120]);
  });
  describe('names that wrap onto two lines', () => {
    const ess = ['Ice', 'Insulation', 'Thawing'];
    const dict = () => {
      for (const e of ess) if (!d.item(core.slug('Greater Essence of ' + e))) d.st.items.push(core.blankItem({ id: core.slug('Greater Essence of ' + e), name: 'Greater Essence of ' + e }));
      d.st.items.push(core.blankItem({ id: 'uncut-support-gem-level-3', name: 'Uncut Support Gem (Level 3)' }));
      return core.nameDict(d);
    };
    // as Windows reads the I want box: the name's first line, the stack size beside the picture, the second line
    const want = [line('I WANT', 348, 190, 59, 14), line('Greater Essence of', 312, 225, 136, 14), line('1', 504, 236, 4, 11), line('Insulation', 312, 243, 73, 14)];
    it('joins the two lines', () => {
      const n = core.nameIn(dict(), want);
      expect([n.id, n.two, n.cut]).toEqual(['greater-essence-of-insulation', true, undefined]);
      expect(core.nameIn(dict(), [line('Uncut Support Gem', 312, 225, 146, 16), line('(Level 3)', 312, 243, 58, 17)]).id).toBe('uncut-support-gem-level-3');
    });
    it('does not guess when the second line was cut off', () => {
      const D = dict();
      // before, "Greater Essence of" was taken for Greater Essence of Ice
      expect(core.matchName('Greater Essence of', D)).toBeNull();
      expect(core.isCut('Greater Essence of', D)).toBe(true);
      const n = core.nameIn(D, want.slice(0, 3));
      expect([n.id, n.cut]).toEqual([null, true]);
      expect(core.isCut('Exalted Orb', D)).toBe(false);
      expect(core.matchName('Greater Essence of Insu1ation', D)!.id).toBe('greater-essence-of-insulation');
    });
    it('finds both names on the whole screen', () => {
      const an = { MR: { x: 555, y: 166, w: 145, h: 16, xc: 627, yc: 174 } } as core.Anchors;
      const lines = [...want, line('I HAVE', 851, 190, 52, 13), line('Exalted Orb', 812, 233, 83, 14), line('MARKET RATIO', 581, 167, 119, 14)];
      const nm = core.findNames(dict(), lines, an, 1920, null);
      expect([nm.want.id, nm.have.id]).toEqual(['greater-essence-of-insulation', 'exalted-orb']);
      // the areas learned from it reach well below a name's second line
      const z = core.zonesPx(core.learnZones(an, nm, 1920, 1080), 1920, 1080)!;
      expect(z.want[1] + z.want[3]).toBeGreaterThan(257 + 14);
      expect(z.have[1] + z.have[3]).toBeGreaterThan(257 + 14);
      // and not much bigger for a name on two lines
      expect(z.want[3]).toBeLessThan(150);
    });
  });
  it('the digit reader has its templates', () => {
    core.GLYPH.loadTemplates(core.GLYPH_T);
    expect(core.GLYPH.ready).toBe(true);
  });
  it('item search finds "dex ann"', () => {
    d.st.items.push(core.blankItem({ id: 'omen-of-dextral-annulment', name: 'Omen of Dextral Annulment' }));
    expect(core.itemSearch(d, 'dex ann')[0].id).toBe('omen-of-dextral-annulment');
  });
});

describe('pictures', () => {
  it('only paths on the game image server are kept', () => {
    expect(core.iconPathOf('https://web.poecdn.com/gen/image/a/b.png')).toBe('/gen/image/a/b.png');
    expect(core.iconPathOf('https://evil.example/gen/image/a.png')).toBe('');
    expect(core.iconPathOf('/gen/image/../x.png')).toBe('');
    expect(core.iconAddr({ id: 'divine-orb' })).toMatch(/^\/gen\/image\//);
  });
});

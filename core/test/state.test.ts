import { describe, expect, it } from 'vitest';
import { Desk, PRICE_EPOCH, RESET_TAG, defaults, loadState, CAT, slug } from '../src/index.ts';

describe('state', () => {
  it('a new desk has every catalogue item, the pools and a gem', () => {
    const st = defaults();
    expect(st.items.length).toBe(CAT.length);
    expect(st.pools.map(p => p.id)).toEqual(['cat', 'rcat', 'pess', 'sc', 'womb']);
    expect(st.gems.list.length).toBe(1);
  });
  it('loading nothing gives a blank, up-to-date desk', () => {
    const { st } = loadState(null);
    expect(st.resetTag).toBe(RESET_TAG);
    expect(st.priceEpoch).toBe(PRICE_EPOCH);
    expect(st.scan.hotkey).toBe('Alt+Shift+F9');
    expect(st.items.every(i => i.r.div)).toBe(true);
  });
  it('a 1.0.x save keeps its prices after the clean start and drops the shared folder', () => {
    const { st: a } = loadState(null);
    const ex = a.items.find(i => i.id === 'orb-of-annulment')!;
    ex.r.ex.b = ['1', '45', '120'];
    a.share.dir = 'D:\\OneDrive\\x';
    a.shareVia = 'folder';
    a.savedAt = Date.now();
    const { st: b } = loadState(JSON.parse(JSON.stringify(a)));
    expect(b.items.find(i => i.id === 'orb-of-annulment')!.r.ex.b).toEqual(['1', '45', '120']);
    expect(b.share.dir).toBeUndefined();
    expect(b.shareVia).toBe('online');
  });
  it('prices from before the clean start are wiped once', () => {
    const { st: a } = loadState(null);
    a.priceEpoch = 0;
    a.items[0].r.ex.b = ['1', '2', ''];
    const { st: b, changed } = loadState(JSON.parse(JSON.stringify(a)));
    expect(changed).toBe(true);
    expect(b.items[0].r.ex.b).toEqual(['', '1', '']);
  });
  it('a built-in invite joins its group unless sharing was turned off', () => {
    expect(loadState(null, { invite: { u: 'https://x.supabase.co', k: 'sb_publishable_x' } }).st.online.url).toBe('https://x.supabase.co');
    const { st: off } = loadState(null);
    off.online = { off: true };
    expect(loadState(JSON.parse(JSON.stringify(off)), { invite: { u: 'u', k: 'k' } }).st.online.url).toBeUndefined();
  });
});

describe('desk prices', () => {
  const desk = () => {
    const d = new Desk(loadState(null).st);
    Object.assign(d.st.rates, { c: '30', linked: true, divC: '10', divEx: '300' });
    return d;
  };
  it('reads a buy ratio as the game shows it', () => {
    const d = desk();
    const it = d.item(slug('Orb of Annulment'))!;
    it.r.ex.b = ['2', '90', '50']; // I want 2 Annul : I have 90 Ex
    expect(d.each(it, 'ex', 'buy')).toBe(45);
    expect(d.bestBuy(it)).toEqual({ v: 45, via: 'ex' });
  });
  it('converts between the base currencies', () => {
    const d = desk();
    expect(d.conv('c', 'ex')).toBe(30);
    expect(d.conv('div', 'ex')).toBe(300);
    expect(d.conv('div', 'c')).toBe(10);
    expect(d.toU(300, 'div')).toBe(1);
    expect(d.money(60)).toBe('60 ex');
  });
  it('checks the Ex / Div / Chaos triangle', () => {
    const t = desk().triangle();
    expect(t.a).toBeCloseTo(1);
    expect(t.b).toBeCloseTo(1);
  });
});

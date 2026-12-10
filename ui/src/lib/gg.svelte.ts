// GGG's public hourly summary of the Currency Exchange (market making, Arbitrage, Flip and "To check"): the last
// 24 hours, kept in the database between runs. Ported from 1.0.x 24-market-making.js (ggLoadCache, ggIds, ggUpdate,
// ggMaybe). Version 2 keeps every pair; older caches (Exalted, Chaos and Divine pairs only) are downloaded again.
import { ggEmpty, ggIdsFromRepoe, ggLeague, ggParseHour, type GGData } from '@pfd/core';
import { app } from './app.svelte';
import * as api from './api';

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const CACHE_V = 2;

class GG {
  /** the data; replaced (never mutated in place) so screens see changes through `ver` */
  data: GGData = ggEmpty();
  ver = $state(0);
  busy = $state(false);
  msg = $state('');
  loaded = false;
  /** a screen that uses the data has been opened (only then is it kept fresh) */
  wanted = false;
  delay = 1200;

  async loadCache() {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const o = await api.cacheGet<any>('gg');
      if (o && o.v === CACHE_V)
        Object.assign(this.data, { hours: o.hours || {}, league: o.league || '', t: o.t || 0 });
    } catch {}
    try {
      const ids = await api.cacheGet<Record<string, string>>('ggids');
      if (ids) this.data.ids = ids;
    } catch {}
    this.data.rev = null;
    this.ver++;
  }
  async ids() {
    if (this.data.ids) return this.data.ids;
    const j = await api.fetchJson({ kind: 'repoeBaseItems' });
    const ids = ggIdsFromRepoe(j);
    this.data.ids = ids;
    await api.cachePut('ggids', ids);
    return ids;
  }
  async update(manual: boolean) {
    if (this.busy || !app.info || app.info.platform !== 'windows') return;
    this.busy = true;
    this.msg = 'Loading GGG hourly data…';
    try {
      await this.loadCache();
      const ids = await this.ids();
      this.data.rev = null;
      const H = Math.floor(Date.now() / 3600e3) * 3600 - 3600;
      const want: number[] = [];
      for (let k = 0; k < 24; k++) {
        const h = H - k * 3600;
        if (!this.data.hours[h]) want.push(h);
      }
      let done = 0;
      for (const h of want) {
        this.msg = `Loading GGG hourly data ${++done} of ${want.length}…`;
        try {
          const j = await api.fetchJson({ kind: 'gggHour', hour: h });
          if (j.markets && j.markets.length) {
            const lg = ggLeague(j, app.st.refMeta && app.st.refMeta.league);
            this.data.league = lg;
            this.data.hours[h] = ggParseHour(j, lg, ids);
            this.data.rev = null;
            this.ver++;
          }
        } catch {}
        await sleep(this.delay);
      }
      for (const h of Object.keys(this.data.hours)) if (+h < H - 23 * 3600) delete this.data.hours[h];
      this.data.t = Date.now();
      this.msg = '';
      await api.cachePut('gg', {
        v: CACHE_V,
        league: this.data.league,
        t: this.data.t,
        hours: this.data.hours
      });
      if (manual) app.toast('Hourly data updated');
    } catch (e) {
      this.msg = 'Could not load the GGG hourly data: ' + errText(e);
    } finally {
      this.busy = false;
      this.ver++;
    }
  }
  /** A screen that uses the data: keep it fresh from now on. */
  want() {
    this.wanted = true;
    this.maybe();
  }
  maybe() {
    if (!this.wanted || !app.info || app.info.platform !== 'windows') return;
    this.loadCache().then(() => {
      if (!this.data.t || Date.now() - this.data.t > 58 * 60e3) this.update(false);
    });
  }
}
export const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
export const gg = new GG();

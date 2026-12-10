// Hourly prices and the currency list from poe.ninja (from Currency Exchange trades). Ported from 1.0.x
// 20-poe-ninja.js; reading the answers is core/src/ninja.ts, the addresses are built by the desktop side.
import { NINJA_TYPES, catSync, ninjaDue, ratesFromNinja, readOverview, type CatEntryIn } from '@pfd/core';
import { app } from './app.svelte';
import { errText } from './gg.svelte';
import * as api from './api';

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

class Ninja {
  busy = $state(false);
  tried = false;
  delay = 350;

  async update(manual: boolean, catOnly = false) {
    if (this.busy) return;
    this.busy = true;
    this.tried = true;
    const st = app.st;
    const meta = (st.refMeta = st.refMeta || {});
    const cat: CatEntryIn[] = [];
    try {
      let lg = st.ninja.league;
      if (!lg || lg === 'auto') {
        const L = await api.fetchJson<any[]>({ kind: 'ninjaLeagues' });
        meta.leagues = (L || []).map(x => String(x.id));
        lg = meta.leagues[0] || 'Standard';
      }
      let n = 0,
        rates: Record<string, number> | null = null;
      const now = Date.now();
      for (const ty of NINJA_TYPES) {
        let j;
        try {
          j = await api.fetchJson({ kind: 'ninjaOverview', league: lg, type: ty as api.NinjaType });
        } catch (e) {
          if (ty === 'Currency') throw e;
          continue;
        }
        const r = readOverview(app.desk, j, ty, cat, catOnly, now);
        n += r.n;
        if (!rates && r.rates) rates = r.rates;
        await sleep(this.delay);
      }
      const added = catSync(app.desk, cat);
      meta.catT = now;
      if (catOnly) {
        app.changed();
        return;
      }
      if (!n) throw new Error('no prices came back');
      Object.assign(meta, { t: now, league: lg, n, err: '' });
      if (rates) ratesFromNinja(app.desk, rates, now);
      app.changed();
      if (manual) app.toast(`Hourly prices: ${n} items` + (added ? ` · ${added} new currencies added` : ''));
    } catch (e) {
      meta.err = 'Could not reach poe.ninja: ' + errText(e);
      meta.errT = Date.now();
      app.changed();
    } finally {
      this.busy = false;
    }
  }
  maybe() {
    const due = ninjaDue(app.desk);
    if (due === 'catalogue') this.update(false, true);
    else if (due === 'prices') this.update(false);
  }
}
export const ninja = new Ninja();

// Price history from poe2scout for the Trends and Links tabs: this league and the earlier ones, kept in the
// database. Ported from 1.0.x 27-digit-reader.js (trLoad … trMaybe); the maths is in core/src/trends.ts.
import { TR_CH, TR_DV, iconPathOf, normName, slug, trName, histFromDaily, itemsFromPage, leagueStart, lkCompute, pickItems, trAnalyse, trCurrent, trEmpty, trPrev, trSoft, type Kind, type TrAnalysis, type TrendsDb } from '@pfd/core';
import { app } from './app.svelte';
import { gg, errText } from './gg.svelte';
import * as api from './api';

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

class Trends {
  db: TrendsDb | null = null;
  /** bumped when the history changes */
  ver = $state(0);
  busy = $state(false);
  msg = $state('');
  open = $state<Record<string, boolean>>({});
  q = $state('');
  shown = $state(40);
  delay = 400;
  private cache: TrAnalysis | null = null;
  private links: { key: string; v: ReturnType<typeof lkCompute> } | null = null;

  private get(source: api.Source) {
    return api.fetchJson(source, String(app.st.scoutContact || ''));
  }
  async load() {
    if (this.db) return;
    this.db = trEmpty();
    try {
      const o = await api.cacheGet<TrendsDb>('trends');
      if (o && o.v === 3) this.db = o;
    } catch {}
    this.ver++;
  }
  async save() {
    try {
      await api.cachePut('trends', this.db);
    } catch {}
  }
  private touch() {
    this.cache = null;
    this.links = null;
    this.ver++;
  }
  /** One item's daily prices in one league (skipped if fresh). */
  async hist(L: string, id: string, force?: boolean) {
    const db = this.db!;
    const H = (db.hist[L] = db.hist[L] || {});
    const lg = db.leagues[L];
    const h = H[id];
    if (h && !force && (!lg.isCur || Date.now() - h.t < 20 * 3600e3)) return h;
    let j = null;
    try {
      j = await this.get({ kind: 'scoutHistory', league: L, item: id });
    } catch (e) {
      if (!/404|400/.test(errText(e))) throw e;
    }
    return (H[id] = { t: Date.now(), s: histFromDaily(j, lg.start) });
  }
  /** The item list of one league: currencies or uniques, with how much traded last week. */
  async list(L: string, kind: Kind) {
    const cats = await this.get({ kind: 'scoutCategories', league: L });
    const list = kind === 'u' ? cats.UniqueCategories || [] : cats.CurrencyCategories || [];
    const out = [];
    for (const c of list) {
      let page = 1,
        pages = 1;
      do {
        this.msg = `Listing ${kind === 'u' ? 'uniques' : 'currencies'}: ${c.Label || c.ApiId}…`;
        const j = await this.get({ kind: 'scoutList', league: L, uniques: kind === 'u', category: String(c.ApiId), page });
        pages = +j.Pages || 1;
        out.push(...itemsFromPage(j, kind, c.Label || c.ApiId));
        await sleep(this.delay);
      } while (++page <= pages);
    }
    return out;
  }
  async update(kind: Kind, manual: boolean) {
    if (this.busy || app.info?.platform !== 'windows') return;
    this.busy = true;
    this.msg = 'Getting ready…';
    try {
      await this.load();
      const db = this.db!;
      // leagues and when each started (the first day poe2scout has a Divine price)
      const Ls = await this.get({ kind: 'scoutLeagues' });
      for (const l of Ls) {
        const n = l.Value || l.value;
        if (!trSoft(n)) continue;
        const o = (db.leagues[n] = db.leagues[n] || ({} as any));
        o.isCur = !!l.IsCurrent;
        o.divEx = +l.DivinePrice || o.divEx;
      }
      for (const n of Object.keys(db.leagues)) {
        const o = db.leagues[n];
        if (o.start && !o.isCur && db.hist[n] && db.hist[n][TR_DV]) continue;
        this.msg = 'Finding when ' + n + ' started…';
        const r = leagueStart(await this.get({ kind: 'scoutHistory', league: n, item: TR_DV }));
        if (!r) {
          delete db.leagues[n];
          continue;
        }
        o.start = r.start;
        (db.hist[n] = db.hist[n] || {})[TR_DV] = { t: Date.now(), s: r.s };
        await sleep(this.delay);
      }
      const cur = trCurrent(db, (app.st.refMeta || {}).league || gg.data.league || '');
      if (!cur) throw new Error('could not tell which league you play — read a market on Currency Desk first');
      db.cur = cur;
      const prev = trPrev(db, cur);
      db.prev = prev;
      // which items: the most traded of this league last week
      const lst = await this.list(cur, kind);
      for (const x of lst) db.items[x.id] = Object.assign(db.items[x.id] || {}, { n: x.n, b: x.b, i: x.i, k: kind, cat: x.cat, q: x.q, days: x.days });
      const pick = pickItems(lst, kind);
      db.sel[kind] = [...new Set([...(db.sel[kind] || []).filter(id => db.pin && db.pin[id]), ...pick])];
      db.listT = db.listT || ({} as any);
      db.listT![kind] = Date.now();
      const ids = [...new Set([TR_DV, TR_CH, ...db.sel[kind]])];
      const order = [cur, ...prev];
      let n = 0;
      const tot = ids.length * order.length;
      for (const L of order)
        for (const id of ids) {
          n++;
          const H = db.hist[L] && db.hist[L][id];
          if (H && (!db.leagues[L].isCur || Date.now() - H.t < 20 * 3600e3)) continue;
          this.msg = `Loading price history: ${L}, ${n} of ${tot}…`;
          await this.hist(L, id);
          if (n % 40 === 0) {
            await this.save();
            this.touch();
          }
          await sleep(this.delay);
        }
      db.t = Date.now();
      await this.save();
      this.msg = '';
      if (manual) app.toast('History updated');
    } catch (e) {
      this.msg = 'Could not load the history: ' + errText(e);
    } finally {
      this.busy = false;
      this.touch();
    }
  }
  /** Adds any single item on request. */
  async analyseOne(id: string) {
    if (this.busy || app.info?.platform !== 'windows' || !this.db) return;
    this.busy = true;
    const db = this.db;
    const it = db.items[id];
    this.msg = 'Loading ' + (it ? it.n : id) + '…';
    try {
      for (const L of [db.cur!, ...(db.prev || [])]) {
        await this.hist(L, id);
        await sleep(this.delay);
      }
      db.pin = db.pin || {};
      db.pin[id] = 1;
      const k: Kind = (it && (it.k as Kind)) || 'c';
      if (!db.sel[k].includes(id)) db.sel[k].push(id);
      await this.save();
      this.open[id] = true;
      this.msg = '';
    } catch (e) {
      this.msg = 'Could not load it: ' + errText(e);
    } finally {
      this.busy = false;
      this.touch();
    }
  }
  /** Opening the tab: load the saved history, refresh it if a day old. */
  maybe() {
    if (app.info?.platform !== 'windows') {
      this.load();
      return;
    }
    this.load().then(() => {
      const k: Kind = app.st.trK || 'c',
        db = this.db!;
      const t = db.listT && db.listT[k];
      if (t && Date.now() - t > 20 * 3600e3) this.update(k, false);
    });
  }
  /** The analysis, worked out once per (list, look-ahead, unit, update). */
  analyse(kind: Kind, h: number, inDiv: boolean): TrAnalysis | null {
    const db = this.db;
    if (!db || !db.listT || !db.listT[kind]) return null;
    const key = [kind, h, inDiv ? 1 : 0, db.t, (db.sel[kind] || []).length].join('|');
    if (this.cache && this.cache.key === key) return this.cache;
    return (this.cache = trAnalyse(db, kind, h, inDiv));
  }
  linksOf(kind: Kind | 'b') {
    const db = this.db;
    if (!db) return null;
    const key = kind + '|' + db.t + '|' + (db.sel.c || []).length + '|' + (db.sel.u || []).length;
    if (this.links && this.links.key === key) return this.links.v;
    const v = lkCompute(db, kind);
    this.links = { key, v };
    return v;
  }
}
export const trends = new Trends();

/** The desk's own item for a poe2scout item (by name), or a stand-in with poe2scout's picture. */
export function trItem(id: string): any {
  const db = trends.db;
  const nm = trName(db, id);
  const own = app.st.items.find((i: any) => normName(i.name) === normName(nm));
  if (own) return own;
  const x = db && db.items[id];
  return { id: slug(nm), name: nm, img: x ? iconPathOf(x.i) : '' };
}
/** Line colours of the earlier leagues. */
export const TR_COL = ['var(--l1)', 'var(--l2)', 'var(--l3)', 'var(--l4)', 'var(--l5)'];

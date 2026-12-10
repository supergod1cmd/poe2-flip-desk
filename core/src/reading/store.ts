// A confirmed reading: what it changes (prices, rates, order lists) and the words shown before saving.
// Ported from 1.0.x 17-store-reading.js and the helpers of 21-live-screen.js / 26-currency-search.js.
// Saving the state and adding the reading to the readings log is the caller's job.
import { blankItem } from '../catalogue.ts';
import { BASE, CHID, DVID, EXID, type Desk } from '../desk.ts';
import type { Item, Market } from '../model.ts';
import { fnum, normName, slug, tidy, uid } from '../util.ts';
import { lev, type NameRead, type Row } from './screen.ts';

/** A reading as stored: [want, have, stock] rows of both lists and the Market Ratio. */
export interface Scan {
  A: number[][];
  C: number[][];
  mr: [number, number] | null;
}
/** A reading waiting for you to confirm it. */
export interface Pending {
  pid: string;
  t: number;
  file: string;
  A: Row[];
  C: Row[];
  mr: [number, number] | null;
  want: NameRead;
  have: NameRead;
}
export interface LogEntry {
  t: number;
  want?: string;
  have?: string;
  A?: number[][];
  C?: number[][];
  mr?: [number, number] | null;
  did?: string;
  file: string;
  by?: string;
  fail?: string;
}

export const okR = (r: unknown): r is number[] => !!r && (r as number[])[0] > 0 && (r as number[])[1] > 0;
/** The rows you left in (edited or not), ready to store. */
export function effP(p: { A?: Row[] | number[][]; C?: Row[] | number[][]; mr?: number[] | null }): Scan {
  const rows = (a: number[][] | undefined) => (a || []).filter(okR).map(r => [r[0], r[1], r[2] > 0 ? r[2] : 0]);
  return { A: rows(p.A as number[][]), C: rows(p.C as number[][]), mr: okR(p.mr) ? [p.mr![0], p.mr![1]] : null };
}
/** The best price has little stock behind it compared with the next one: it will be gone soon. */
export const thinRows = (rows: number[][] | undefined): boolean => {
  const r = (rows || []).filter(okR);
  return r.length > 1 && r[0][2] > 0 && r[1][2] > 0 && r[0][2] < r[1][2] * 0.15;
};

export const bestOf = (arr: number[][] | undefined, lo?: boolean): number[] | null =>
  arr && arr.length ? arr.reduce((b, r) => (lo ? (r[0] / r[1] < b[0] / b[1] ? r : b) : r[0] / r[1] > b[0] / b[1] ? r : b)) : null;

function ratesFromScan(d: Desk, wa: string, ha: string, A: number[] | null, C: number[] | null, mr: number[] | null, t: number, did: string[]): void {
  const r = d.st.rates,
    ts = (r.ts = r.ts || {}) as Record<string, number>,
    src = (r.src = r.src || {}) as Record<string, string>;
  const q = (x: number[] | null) => (x ? x[0] / x[1] : NaN);
  let sellC = NaN,
    buyC = NaN;
  if (wa === EXID && ha === CHID) {
    sellC = A ? q(A) : mr ? q(mr) : NaN;
    buyC = C ? q(C) : NaN;
  } else if (wa === CHID && ha === EXID) {
    buyC = A ? 1 / q(A) : mr ? 1 / q(mr) : NaN;
    sellC = C ? 1 / q(C) : NaN;
  }
  if (sellC > 0 || buyC > 0) {
    if (sellC > 0 && buyC > 0 && Math.abs(buyC / sellC - 1) > 0.003) {
      r.linked = false;
      r.c = tidy(sellC);
      r.cBuy = tidy(buyC);
      ts.c = ts.cBuy = t;
      src.c = src.cBuy = 'scan';
    } else {
      r.c = tidy(sellC > 0 ? sellC : buyC);
      ts.c = t;
      src.c = 'scan';
      if (!r.linked && buyC > 0) {
        r.cBuy = tidy(buyC);
        ts.cBuy = t;
        src.cBuy = 'scan';
      }
    }
    did.push('Exalted/Chaos rate');
    return;
  }
  const dv = (cur: string) => {
    let b = NaN,
      s = NaN;
    if (wa === DVID && ha === cur) {
      b = A ? 1 / q(A) : mr ? 1 / q(mr) : NaN;
      s = C ? 1 / q(C) : NaN;
    } else if (wa === cur && ha === DVID) {
      s = A ? q(A) : mr ? q(mr) : NaN;
      b = C ? q(C) : NaN;
    }
    return b > 0 && s > 0 ? Math.sqrt(b * s) : b > 0 ? b : s;
  };
  const de = dv(EXID);
  if (de > 0) {
    r.divEx = tidy(de);
    ts.divEx = t;
    src.divEx = 'scan';
    did.push('Divine rate');
    return;
  }
  const dc = dv(CHID);
  if (dc > 0) {
    r.divC = tidy(dc);
    ts.divC = t;
    src.divC = 'scan';
    did.push('Divine rate');
  }
}
/** Rows are [I want, I have, stock] as the game shows them. */
function baseScan(d: Desk, A: Market, B: Market, bA: number[] | null, bC: number[] | null, mr: number[] | null, t: number): void {
  d.st.conv = d.st.conv || {};
  const set = (k: string, v: number, src: string) => {
    if (v > 0) d.st.conv[k] = { v, t, src };
  };
  if (bA) set(B + '>' + A, bA[0] / bA[1], 'scan');
  else if (mr) set(B + '>' + A, mr[0] / mr[1], 'market');
  if (bC) set(A + '>' + B, bC[1] / bC[0], 'scan');
  else if (mr) set(A + '>' + B, mr[1] / mr[0], 'market');
}
/** Every level of both lists, as [price in the base currency per item, how many items]. */
export function depthFromScan(P: Scan, wa: string, ha: string) {
  const W = BASE[wa],
    H = BASE[ha];
  const ok = (r: number[]) => r && r[0] > 0 && r[1] > 0;
  let asks: [number, number][] = [],
    bids: [number, number][] = [],
    m: Market;
  if (H && !W) {
    m = H;
    asks = P.A.filter(ok).map(([a, b, s]) => [b / a, s > 0 ? s : 0]);
    bids = P.C.filter(ok).map(([a, b, s]) => [b / a, s > 0 ? (s * a) / b : 0]);
  } else if (W && !H) {
    m = W;
    bids = P.A.filter(ok).map(([a, b, s]) => [a / b, s > 0 ? (s * b) / a : 0]);
    asks = P.C.filter(ok).map(([a, b, s]) => [a / b, s > 0 ? s : 0]);
  } else return null;
  asks.sort((x, y) => x[0] - y[0]);
  bids.sort((x, y) => y[0] - x[0]);
  return { m, asks, bids };
}

/** Stores a reading of the market "I want wa : I have ha". Returns the log entry (also added to st.log). */
export function applyScan(d: Desk, P: Scan, wa: string, ha: string, meta: { t?: number; by?: string; file?: string; remote?: boolean }): LogEntry {
  const st = d.st;
  const t = meta.t || Date.now();
  const W = d.item(wa),
    H = d.item(ha);
  const bA = bestOf(P.A),
    bC = bestOf(P.C, true);
  {
    const dd = depthFromScan(P, wa, ha),
      X = BASE[ha] ? W : H;
    if (dd && X) {
      X.d = X.d || {};
      X.d[dd.m] = { asks: dd.asks, bids: dd.bids, t };
    }
  }
  st.book = st.book || {};
  st.book[wa + '>' + ha] = { t, A: P.A, C: P.C, mr: P.mr || null };
  if (meta.by) st.book[wa + '>' + ha].by = meta.by;
  const M = BASE;
  const did: string[] = [];
  const put = (it: Item, m: Market, k: 'b' | 's', r: number[], src: string) => {
    it.r[m][k] = [tidy(r[0]), tidy(r[1]), r[2] > 0 ? String(Math.round(r[2])) : ''];
    it.ts = it.ts || {};
    (it.src as Record<string, string>) = (it.src as Record<string, string>) || {};
    it.ts[m + k] = t;
    (it.src as Record<string, string>)[m + k] = src;
    it.example = false;
    it.watch = true;
    did.push(k === 'b' ? 'buy' : 'sell');
    if (k === 's') st.spread = true;
  };
  if (M[ha] && W && !M[wa]) {
    const m = M[ha];
    if (!W.r.div) W.r.div = { b: ['', '1', ''], s: ['', '', ''] };
    if (bA) put(W, m, 'b', bA, 'scan');
    else if (P.mr) put(W, m, 'b', [P.mr[0], P.mr[1], 0], 'market');
    if (bC) put(W, m, 's', [bC[1], bC[0], bC[2]], 'scan');
  } else if (M[wa] && H && !M[ha]) {
    const m = M[wa];
    if (!H.r.div) H.r.div = { b: ['', '1', ''], s: ['', '', ''] };
    if (bA) put(H, m, 's', bA, 'scan');
    else if (P.mr) put(H, m, 's', [P.mr[0], P.mr[1], 0], 'market');
    if (bC) put(H, m, 'b', [bC[1], bC[0], bC[2]], 'scan');
  } else if (M[wa] && M[ha]) {
    baseScan(d, M[wa], M[ha], bA, bC, P.mr, t);
    ratesFromScan(d, wa, ha, bA, bC, P.mr, t, did);
    if (!did.length) did.push('rate');
  }
  const e: LogEntry = {
    t,
    want: wa,
    have: ha,
    A: P.A.slice(0, 8),
    C: P.C.slice(0, 8),
    mr: P.mr || null,
    did: did.length ? [...new Set(did)].join(' + ') : 'kept for reference',
    file: meta.file || ''
  };
  if (meta.by) e.by = meta.by;
  st.log = st.log || [];
  st.log.unshift(e);
  if (st.log.length > 100) st.log.length = 100;
  return e;
}
/** A failed reading, kept in the log. */
export function noteFail(d: Desk, text: string, file: string): LogEntry {
  const e: LogEntry = { t: Date.now(), fail: text, file: file || '' };
  d.st.log = d.st.log || [];
  d.st.log.unshift(e);
  if (d.st.log.length > 100) d.st.log.length = 100;
  return e;
}

/** What Save will store, in words. Ids starting with "new:" are currencies you are adding. */
export function previewText(d: Desk, p: Scan, wa: string, ha: string): string {
  if (!wa || !ha) return 'Pick both currencies.';
  if (wa === ha) return 'Pick two different currencies.';
  const nm = (id: string) => (id.startsWith('new:') ? id.slice(4) : (d.item(id) || { name: id }).name || id);
  const bA = bestOf(p.A),
    bC = bestOf(p.C, true);
  const M: Record<string, string> = { [EXID]: 'Exalted', [CHID]: 'Chaos', [DVID]: 'Divine' };
  const out: string[] = [];
  const f = fnum;
  if (M[ha] && !M[wa]) {
    const b = bA || p.mr;
    if (b) out.push(`buy ${f(b[0])} ${nm(wa)} for ${f(b[1])} ${M[ha]}`);
    if (bC) out.push(`sell ${f(bC[0])} for ${f(bC[1])} ${M[ha]}`);
  } else if (M[wa] && !M[ha]) {
    const s = bA || p.mr;
    if (s) out.push(`sell ${f(s[1])} ${nm(ha)} for ${f(s[0])} ${M[wa]}`);
    if (bC) out.push(`buy ${f(bC[1])} for ${f(bC[0])} ${M[wa]}`);
  } else if (M[wa] && M[ha]) out.push(`the ${M[wa]}/${M[ha]} rate`);
  else return 'Kept for reference — not a trade against Exalted, Chaos or Divine.';
  return out.length ? 'Saves: ' + out.join(' · ') : 'Nothing to save.';
}
/** The id to store for a picked currency; adds a new Custom item for "new:<name>". */
export function pickedId(d: Desk, v: string): string {
  if (!v.startsWith('new:')) return v;
  const name = v.slice(4).trim();
  const id = slug(name) || uid();
  if (d.item(id)) return id;
  d.st.items.push(blankItem({ id, name, group: 'Custom' }));
  return id;
}
/** The value a pending reading's currency stands for: an id, or "new:<name>" for one you are adding. */
export const pendingValue = (v: NameRead): string => v.id || (v.nw && v.name ? 'new:' + v.name : '');

/** Finding a currency by name when the reading did not recognise it ("dex ann" finds Omen of Dextral Annulment). */
export function itemSearch(d: Desk, q: string, lim = 8): Item[] {
  const n = normName(q);
  if (!n) return [];
  const words = n.split(' ').filter(w => w.length > 0 && !['of', 'the'].includes(w));
  const out: { it: Item; s: number }[] = [];
  for (const it of d.st.items) {
    const nn = normName(it.name),
      tw = nn.split(' ');
    let s: number;
    if (nn === n) s = 1;
    else if (nn.startsWith(n)) s = 0.97;
    else if (words.length && words.every(w => tw.some(x => x.startsWith(w)))) s = 0.93;
    else if (nn.includes(n)) s = 0.9;
    else {
      s = (1 - lev(n, nn) / Math.max(n.length, nn.length)) * 0.85;
      if (words.length) {
        let m = 0;
        for (const w of words) {
          let b = 0;
          for (const x of tw) {
            const tt = 1 - lev(w, x) / Math.max(w.length, x.length);
            if (tt > b) b = tt;
          }
          m += b;
        }
        s = Math.max(s, (m / words.length) * 0.82);
      }
    }
    if (s >= 0.55) out.push({ it, s });
  }
  return out
    .sort((a, b) => b.s - a.s || a.it.name.length - b.it.name.length)
    .slice(0, lim)
    .map(x => x.it);
}

// Trends and Links: price history from poe2scout, how this league compares with earlier ones, and which
// prices move together. Ported from 1.0.x 28-maths.js, 29-trends.js, 30-links.js and the pure parts of
// the poe2scout loader in 27-digit-reader.js. The requests themselves are made by the desktop side.
import { cleanName, normName } from './util.ts';

export const SCOUT = 'https://api.poe2scout.com/poe2';
/** poe2scout ids of Divine and Chaos. */
export const TR_DV = '291',
  TR_CH = '287';

export type Kind = 'c' | 'u';
export interface TrLeague {
  isCur?: boolean;
  divEx?: number;
  /** first day poe2scout has a Divine price (YYYY-MM-DD) */
  start?: string;
}
export interface TrItem {
  n: string;
  b: string;
  i: string;
  k: Kind;
  cat: string;
  q: number;
  days: number;
}
/** [day of league, price, volume] */
export type DayPt = [number, number, number];
export interface TrendsDb {
  v: 3;
  leagues: Record<string, TrLeague>;
  items: Record<string, TrItem>;
  hist: Record<string, Record<string, { t: number; s: DayPt[] }>>;
  sel: Record<Kind, string[]>;
  cur?: string;
  prev?: string[];
  listT?: Partial<Record<Kind, number>>;
  t?: number;
  pin?: Record<string, number>;
}
export const trEmpty = (): TrendsDb => ({ v: 3, leagues: {}, items: {}, hist: {}, sel: { c: [], u: [] } });

/** League initials for the chart legend. */
export const trShort = (n: string): string =>
  ({ 'Dawn of the Hunt': 'DotH', 'Rise of the Abyssal': 'RotA', 'Fate of the Vaal': 'FotV', 'Runes of Aldur': 'RoA', 'Forbidden Rites': 'FR' })[n] ||
  n
    .split(' ')
    .filter(w => !/^(of|the)$/i.test(w))
    .map(w => w[0])
    .join('')
    .toUpperCase();
/** Day number of a time within a league that started on `start`. */
export const dayOf = (time: unknown, start: string): number =>
  Math.round((Date.parse(String(time).slice(0, 10) + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z')) / 864e5);
/** Temporary softcore leagues only. */
export const trSoft = (n: string | undefined): boolean => !!n && !/^(Standard|Hardcore|Early Access)$|^HC |Hardcore|SSF|Ruthless/i.test(n);

/** Your league if poe2scout knows it, else the newest current one. */
export function trCurrent(db: TrendsDb, want: string): string {
  const L = Object.keys(db.leagues);
  if (want && db.leagues[want]) return want;
  const cur = L.filter(n => db.leagues[n].isCur && db.leagues[n].start).sort((a, b) =>
    (db.leagues[b].start as string).localeCompare(db.leagues[a].start as string)
  );
  return cur[0] || '';
}
/** Earlier leagues, newest first. */
export function trPrev(db: TrendsDb, cur: string): string[] {
  return Object.keys(db.leagues)
    .filter(n => n !== cur && db.leagues[n].start && (db.leagues[n].start as string) < (db.leagues[cur].start as string))
    .sort((a, b) => (db.leagues[b].start as string).localeCompare(db.leagues[a].start as string));
}
/** A poe2scout DailyStatsHistory answer as [day, price, volume] points. */
export function histFromDaily(j: any, start: string | undefined): DayPt[] {
  const ds = (j && j.DailyStats) || [];
  const r6 = (v: number) => +(+v).toPrecision(5);
  const s: DayPt[] = [];
  if (start)
    for (const x of ds) {
      const a = +x.Average || +x.Close;
      if (a > 0) s.push([dayOf(x.Time, start), r6(a), Math.round(+x.Volume || 0)]);
    }
  return s.sort((a, b) => a[0] - b[0]);
}
/** The league's first day (from Divine's history), and Divine's own history. */
export function leagueStart(j: any): { start: string; s: DayPt[] } | null {
  const ds = ((j && j.DailyStats) || []).map((x: any) => String(x.Time).slice(0, 10)).sort();
  if (!ds.length) return null;
  const start = ds[0];
  const s: DayPt[] = ((j.DailyStats || []) as any[])
    .map(x => [dayOf(x.Time, start), +(+(x.Average || x.Close)).toPrecision(5), Math.round(+x.Volume || 0)] as DayPt)
    .filter(x => x[1] > 0)
    .sort((a, b) => a[0] - b[0]);
  return { start, s };
}
export interface ListedItem {
  id: string;
  n: string;
  b: string;
  i: string;
  cat: string;
  q: number;
  days: number;
}
/** One page of poe2scout's ByCategory list. */
export function itemsFromPage(j: any, kind: Kind, cat: string): ListedItem[] {
  const out: ListedItem[] = [];
  for (const x of (j && j.Items) || []) {
    const logs = (x.PriceLogs || []).filter(Boolean);
    out.push({
      id: String(x.ItemId),
      n: kind === 'u' ? x.Name || x.Text : x.Text || x.Name,
      b: kind === 'u' ? x.Type || '' : '',
      i: x.IconUrl || '',
      cat,
      q: logs.reduce((s: number, l: any) => s + (+l.Quantity || 0), 0),
      days: logs.length
    });
  }
  return out;
}
/** Which items to follow: the most traded of this league last week (up to 250 currencies / 150 uniques). */
export function pickItems(lst: ListedItem[], kind: Kind): string[] {
  const cap = kind === 'u' ? 150 : 250;
  let pick = lst.filter(x => x.days >= (kind === 'u' ? 3 : 4) && x.q >= (kind === 'u' ? 4 : 15));
  if (pick.length < 60) pick = lst.filter(x => x.days >= 1);
  return pick
    .sort((a, b) => b.q - a.q)
    .slice(0, cap)
    .map(x => x.id);
}

/** One item's daily prices in one league (in Divine when asked); uniques smoothed over 3 days. */
export function trSeries(db: TrendsDb, L: string, id: string, inDiv: boolean): Record<number, number> {
  const H = db.hist[L];
  if (!H || !H[id]) return {};
  const o: Record<number, number> = {};
  const dv: Record<number, number> = {};
  if (inDiv && H[TR_DV]) for (const [d, p] of H[TR_DV].s) dv[d] = p;
  const uniq = db.items[id] && db.items[id].k === 'u';
  const raw = H[id].s;
  for (let i = 0; i < raw.length; i++) {
    const [d] = raw[i];
    let p = raw[i][1];
    if (uniq) {
      const w = raw
        .slice(Math.max(0, i - 1), i + 2)
        .map(x => x[1])
        .sort((a, b) => a - b);
      p = w[Math.floor(w.length / 2)];
    }
    if (inDiv) {
      if (!(dv[d] > 0)) continue;
      p = id === TR_DV ? 1 : p / dv[d];
    }
    o[d] = p;
  }
  return o;
}
/** Pearson correlation (NaN with fewer than 4 points). */
export const trCorr = (a: number[], b: number[]): number => {
  const n = a.length;
  if (n < 4) return NaN;
  const ma = a.reduce((s, x) => s + x, 0) / n,
    mb = b.reduce((s, x) => s + x, 0) / n;
  let sab = 0,
    saa = 0,
    sbb = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] - ma,
      y = b[i] - mb;
    sab += x * y;
    saa += x * x;
    sbb += y * y;
  }
  return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : NaN;
};
const near = (P: Record<number, number>, d: number): number => (P[d] > 0 ? P[d] : P[d - 1] > 0 ? P[d - 1] : P[d + 1] > 0 ? P[d + 1] : NaN);

export interface Forecast {
  legs: { n: string; mv: number; sim: number; w: number; a: number; b: number }[];
  mv: number;
  lo: number;
  hi: number;
  up: number;
  down: number;
  n: number;
  agree: boolean;
}
/** What happened h days after day d in earlier leagues, weighted by how alike the last three weeks were. */
export function trForecast(db: TrendsDb, d: number, h: number, S: Record<string, Record<number, number>>, cur: string): Forecast | null {
  const out = { legs: [] } as unknown as Forecast;
  for (const n of db.prev || []) {
    const P = S[n];
    if (!P) continue;
    const a = near(P, d),
      b = near(P, d + h);
    if (!(a > 0 && b > 0)) continue;
    const xs: number[] = [],
      ys: number[] = [];
    for (let k = Math.max(0, d - 21); k <= d; k++)
      if (S[cur][k] > 0 && P[k] > 0) {
        xs.push(Math.log(S[cur][k]));
        ys.push(Math.log(P[k]));
      }
    const r = trCorr(xs, ys);
    out.legs.push({ n, mv: Math.log(b / a), sim: r, w: isFinite(r) ? Math.max(0.1, r) : 0.3, a, b });
  }
  if (!out.legs.length) return null;
  let sw = 0,
    sm = 0;
  for (const l of out.legs) {
    sw += l.w;
    sm += l.w * l.mv;
  }
  out.mv = sm / sw;
  const mv = out.legs.map(l => l.mv);
  out.lo = Math.min(...mv);
  out.hi = Math.max(...mv);
  out.up = mv.filter(x => x > 0.01).length;
  out.down = mv.filter(x => x < -0.01).length;
  out.n = mv.length;
  out.agree = out.n >= 2 && (out.up === out.n || out.down === out.n);
  return out;
}
export interface TrRow {
  id: string;
  d: number;
  now: number;
  vol: number;
  f: Forecast | null;
  ih: number;
  it: number;
  mom: number;
  S: Record<string, Record<number, number>>;
}
export interface TrAnalysis {
  key: string;
  rows: TrRow[];
  hit: number;
  tot: number;
  h: number;
  inDiv: boolean;
  D: number;
  kind: Kind;
}
/** Every followed item: today's price, the forecast for h days, last week's move, and how often the
 *  forecast was right earlier in this league. */
export function trAnalyse(db: TrendsDb, kind: Kind, h: number, inDiv: boolean): TrAnalysis | null {
  const cur = db.cur;
  if (!cur || !db.hist[cur]) return null;
  const key = [kind, h, inDiv ? 1 : 0, db.t, (db.sel[kind] || []).length].join('|');
  const dvS = trSeries(db, cur, TR_DV, false);
  const D = Math.max(...Object.keys(dvS).map(Number));
  const rows: TrRow[] = [];
  let hit = 0,
    tot = 0;
  for (const id of db.sel[kind] || []) {
    const S: Record<string, Record<number, number>> = {};
    for (const n of [cur, ...(db.prev || [])]) S[n] = trSeries(db, n, id, inDiv);
    const C = S[cur];
    const ds = Object.keys(C)
      .map(Number)
      .sort((a, b) => a - b);
    if (!ds.length) continue;
    const d = ds[ds.length - 1];
    if (D - d > 3) continue;
    const f = trForecast(db, d, h, S, cur);
    const H = (db.hist[cur][id] || {}).s || [];
    const last = H[H.length - 1];
    let ih = 0,
      it = 0;
    for (const d0 of ds) {
      if (d0 < 7 || d0 + h > d || (d0 - ds[0]) % 2) continue;
      if (!(C[d0 + h] > 0)) continue;
      const f0 = trForecast(db, d0, h, S, cur);
      if (!f0) continue;
      const act = Math.log(C[d0 + h] / C[d0]);
      if (Math.abs(act) < 0.015 || Math.abs(f0.mv) < 0.005) continue;
      it++;
      if (Math.sign(act) === Math.sign(f0.mv)) ih++;
    }
    hit += ih;
    tot += it;
    const p7 = ds.filter(x => x <= d - 7).pop();
    rows.push({ id, d, now: C[d], vol: last ? last[2] : 0, f, ih, it, mom: p7 != null ? Math.log(C[d] / C[p7]) : NaN, S });
  }
  return { key, rows, hit, tot, h, inDiv, D, kind };
}

/** Item name from poe2scout (cleaned), or Divine / Chaos, or "#id". */
export const trName = (db: TrendsDb | null, id: string): string => {
  const x = db && db.items[id];
  return x ? cleanName(x.n) : id === TR_DV ? 'Divine Orb' : id === TR_CH ? 'Chaos Orb' : '#' + id;
};
/** A log move as a percentage: "+12%", "−3.4%". */
export const trPct = (lg: number): string =>
  isFinite(lg) ? (lg >= 0 ? '+' : '−') + Math.abs((Math.exp(lg) - 1) * 100).toFixed(Math.abs(lg) < 0.1 ? 1 : 0) + '%' : '—';
/** The calendar date of day d of league L. */
export const trDate = (db: TrendsDb, L: string, d: number): string => {
  const s = db.leagues[L] && db.leagues[L].start;
  if (!s) return '';
  return new Date(Date.parse(s + 'T00:00:00Z') + d * 864e5).toISOString().slice(0, 10);
};
export const TR_SORT: [string, string][] = [
  ['up', 'Biggest rise'],
  ['down', 'Biggest drop'],
  ['inv', 'Rose in every league (invest)'],
  ['sell', 'Fell in every league (sell)'],
  ['name', 'Name']
];
export function trSorted(db: TrendsDb, A: TrAnalysis, sort: string): TrRow[] {
  const rows = A.rows.filter(r => r.f);
  const keyOf: Record<string, (r: TrRow) => number> = {
    up: r => -(r.f as Forecast).mv,
    down: r => (r.f as Forecast).mv,
    inv: r => -(r.f as Forecast).lo,
    sell: r => (r.f as Forecast).hi,
    name: () => 0
  };
  const k = keyOf[sort] || keyOf.up;
  let L =
    sort === 'inv'
      ? rows.filter(r => (r.f as Forecast).n >= 2 && (r.f as Forecast).up === (r.f as Forecast).n)
      : sort === 'sell'
        ? rows.filter(r => (r.f as Forecast).n >= 2 && (r.f as Forecast).down === (r.f as Forecast).n)
        : rows;
  L = L.slice().sort((a, b) => (sort === 'name' ? trName(db, a.id).localeCompare(trName(db, b.id)) : k(a) - k(b)));
  return L;
}

// ---- Links ----
export interface LinkPer {
  L: string;
  r: number;
  n: number;
}
export interface Link {
  t: 'same' | 'lead';
  a: string;
  b: string;
  per: LinkPer[];
  m?: number;
}
/** Which prices move together (same day) or one a day after another, league by league: Spearman rank
 *  correlation of daily moves with the market's own daily move taken out. */
export function lkCompute(db: TrendsDb, kind: Kind | 'b'): { key: string; out: Link[]; Ls: string[] } {
  const key = 'r2|' + kind + '|' + db.t + '|' + (db.sel.c || []).length + '|' + (db.sel.u || []).length;
  const ids = [...new Set(kind === 'b' ? [...(db.sel.c || []), ...(db.sel.u || [])] : db.sel[kind] || [])].filter(id => id !== TR_DV || kind !== 'u');
  const Ls = [db.cur as string, ...(db.prev || [])].filter(L => db.hist[L]);
  const per: Record<string, Record<string, Float64Array>> = {};
  for (const L of Ls) {
    const R: Record<string, Float64Array> = {};
    let maxD = 0;
    for (const id of ids) {
      const s = trSeries(db, L, id, false);
      const ds = Object.keys(s).map(Number);
      if (ds.length < 20) continue;
      const m = Math.max(...ds);
      if (m > maxD) maxD = m;
      const a = new Float64Array(m + 2).fill(NaN);
      for (const d of ds) if (s[d - 1] > 0) a[d] = Math.log(s[d] / s[d - 1]);
      R[id] = a;
    }
    const mk = new Float64Array(maxD + 2).fill(NaN);
    for (let d = 1; d <= maxD; d++) {
      const v: number[] = [];
      for (const id in R) {
        const x = R[id][d];
        if (isFinite(x)) v.push(x);
      }
      if (v.length >= 5) {
        v.sort((a, b) => a - b);
        mk[d] = v[v.length >> 1];
      }
    }
    for (const id in R) {
      const a = R[id];
      for (let d = 0; d < a.length; d++) a[d] = isFinite(a[d]) && isFinite(mk[d]) ? a[d] - mk[d] : NaN;
    }
    per[L] = R;
  }
  const rk = (v: number[]) => {
    const ix = v.map((_x, i) => i).sort((i, j) => v[i] - v[j]),
      r = new Float64Array(v.length);
    for (let i = 0; i < ix.length; ) {
      let j = i;
      while (j + 1 < ix.length && v[ix[j + 1]] === v[ix[i]]) j++;
      for (let k = i; k <= j; k++) r[ix[k]] = (i + j) / 2;
      i = j + 1;
    }
    return r;
  };
  const C = (a: Float64Array, b: Float64Array, lag: number) => {
    const X: number[] = [],
      Y: number[] = [];
    const m = Math.min(a.length, b.length - lag);
    for (let d = 1; d < m; d++) {
      const x = a[d],
        y = b[d + lag];
      if (!isFinite(x) || !isFinite(y)) continue;
      X.push(x);
      Y.push(y);
    }
    const n = X.length;
    if (n < 20) return null;
    const rx = rk(X),
      ry = rk(Y);
    let sa = 0,
      sb = 0,
      saa = 0,
      sbb = 0,
      sab = 0;
    for (let i = 0; i < n; i++) {
      const x = rx[i],
        y = ry[i];
      sa += x;
      sb += y;
      saa += x * x;
      sbb += y * y;
      sab += x * y;
    }
    const va = saa - (sa * sa) / n,
      vb = sbb - (sb * sb) / n;
    if (!(va > 0 && vb > 0)) return null;
    return { r: (sab - (sa * sb) / n) / Math.sqrt(va * vb), n };
  };
  const out: Link[] = [];
  const list = ids.filter(id => Ls.some(L => per[L][id]));
  for (let i = 0; i < list.length; i++)
    for (let j = 0; j < list.length; j++) {
      if (i === j) continue;
      const a = list[i],
        b = list[j];
      const same: LinkPer[] = [],
        lead: LinkPer[] = [];
      for (const L of Ls) {
        const A = per[L][a],
          B = per[L][b];
        if (!A || !B) continue;
        if (i < j) {
          const c = C(A, B, 0);
          if (c) same.push({ L, r: c.r, n: c.n });
        }
        const c1 = C(A, B, 1);
        if (c1) lead.push({ L, r: c1.r, n: c1.n });
      }
      if (i < j && same.length >= 2) out.push({ t: 'same', a, b, per: same });
      if (lead.length >= 2) out.push({ t: 'lead', a, b, per: lead });
    }
  return { key, out, Ls };
}
/** The Links list for the chosen kind of link, strength and how many leagues must agree; strongest first. */
export function lkFilter(db: TrendsDb, out: Link[], o: { type: 'tog' | 'opp' | 'lead'; thr: number; need: 'all' | 'most'; q?: string }): Link[] {
  const { type, thr, need } = o;
  const q = normName(o.q || '');
  const ok = (x: Link) => {
    const rs = x.per.map(p => p.r);
    const good =
      type === 'opp'
        ? rs.filter(r => r <= -thr).length
        : type === 'tog'
          ? rs.filter(r => r >= thr).length
          : Math.max(rs.filter(r => r >= thr).length, rs.filter(r => r <= -thr).length);
    const sameSign = rs.every(r => Math.sign(r) === Math.sign(rs[0]));
    return sameSign && (need === 'all' ? good === rs.length : good >= rs.length - 1 && good >= 2);
  };
  let L = out.filter(x => (type === 'lead' ? x.t === 'lead' : x.t === 'same') && ok(x));
  if (q) L = L.filter(x => normName(trName(db, x.a)).includes(q) || normName(trName(db, x.b)).includes(q));
  L = L.map(x => Object.assign({}, x, { m: x.per.reduce((s, p) => s + p.r, 0) / x.per.length }));
  L.sort((x, y) => y.per.length - x.per.length || Math.abs(y.m as number) - Math.abs(x.m as number));
  return L;
}

// Reading the Currency Exchange from Windows' text recognition (OCR): the two currency names, the
// Market Ratio and the Available / Competing lists. Ported from 1.0.x 16-screen-reading.js.
// The OCR itself runs on the desktop side; this file only turns its words into numbers. The scan
// pipeline takes the desktop operations as arguments, so it runs the same in tests with recorded OCR.
import type { Desk } from '../desk.ts';
import { normName } from '../util.ts';

/** One OCR line: text and words as [text, x, y, w, h]. */
export interface OcrLine {
  t: string;
  w: [string, number, number, number, number][];
}
export interface Word {
  t: string;
  x: number;
  y: number;
  w: number;
  h: number;
  li: number;
  yc: number;
  xc: number;
}
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  yc: number;
  xc: number;
}
export interface Anchors {
  MR: Box | null;
  AV: Box | null;
  CO: Box | null;
}
/** A list row as the game shows it: [I want, I have, stock]; box/left are where it was read. */
export type Row = number[] & { box?: number[]; left?: number; yc?: number };
export interface NameRead {
  id: string | null;
  name: string;
  read: string;
  s: number;
  b?: Box | null;
  nw?: boolean;
  /** the name was cut off (only "Greater Essence of" was read): it fits several items, so it isn't guessed */
  cut?: boolean;
  /** read from two lines (a long name wraps) */
  two?: boolean;
}
export type Rect = [number, number, number, number];
export interface Zones {
  want: Rect;
  have: Rect;
  mid: Rect;
  src?: 'auto' | 'mark';
  w?: number;
  h?: number;
}

/** Edit distance. */
export function lev(a: string, b: string): number {
  const m = a.length,
    n = b.length;
  let p = [...Array(n + 1).keys()];
  for (let i = 1; i <= m; i++) {
    const c = [i];
    for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = c;
  }
  return p[n];
}
/** A number as the game prints it: "1,234", "2,5", "12k", "1.2M". */
export function pnum(s: unknown): number {
  let t = String(s);
  let mul = 1;
  if (/\d[kK]$/.test(t)) mul = 1e3;
  else if (/\d[mM]$/.test(t)) mul = 1e6;
  t = t.replace(/[^\d.,]/g, '');
  if (!/\d/.test(t)) return NaN;
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
  else if (/^\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.');
  else t = t.replace(/,/g, '');
  const v = parseFloat(t) * mul;
  return isFinite(v) ? v : NaN;
}
const LC = (s: unknown) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z]/g, '');

export function wordsOf(lines: OcrLine[] | undefined): Word[] {
  const ws: Word[] = [];
  (lines || []).forEach((ln, li) =>
    (ln.w || []).forEach(w => {
      if (w && w[3] > 0 && w[4] > 0) ws.push({ t: String(w[0]), x: +w[1], y: +w[2], w: +w[3], h: +w[4], li, yc: +w[2] + w[4] / 2, xc: +w[1] + w[3] / 2 });
    })
  );
  return ws;
}
export const boxOf = (ws: { x: number; y: number; w: number; h: number }[]): Box => {
  const x = Math.min(...ws.map(w => w.x)),
    y = Math.min(...ws.map(w => w.y)),
    x2 = Math.max(...ws.map(w => w.x + w.w)),
    y2 = Math.max(...ws.map(w => w.y + w.h));
  return { x, y, w: x2 - x, h: y2 - y, yc: (y + y2) / 2, xc: (x + x2) / 2 };
};
export function rowsOf(words: Word[]): { yc: number; h: number; w: Word[] }[] {
  const ws = words.slice().sort((a, b) => a.yc - b.yc);
  const rows: { yc: number; h: number; w: Word[] }[] = [];
  for (const w of ws) {
    const r = rows.find(r => Math.abs(r.yc - w.yc) < Math.max(r.h, w.h) * 0.55);
    if (r) {
      r.w.push(w);
      r.yc = (r.yc * (r.w.length - 1) + w.yc) / r.w.length;
      r.h = Math.max(r.h, w.h);
    } else rows.push({ yc: w.yc, h: w.h, w: [w] });
  }
  rows.forEach(r => r.w.sort((a, b) => a.x - b.x));
  return rows.sort((a, b) => a.yc - b.yc);
}
/** Two-word headings like MARKET RATIO; tolerant of the icon junk the reader sometimes glues on ("-G*cMARkET"). */
function findHdr(ws: Word[], A: string, B: string): Box | null {
  for (const w of ws) {
    const lw = LC(w.t);
    if (lw.length < 3) continue;
    if (lev(lw, A) <= 2 || lw.endsWith(A) || (A.length >= 6 && lw.includes(A.slice(1)))) {
      const n = ws.find(v => v !== w && Math.abs(v.yc - w.yc) < w.h * 0.7 && v.x > w.x && v.x < w.x + w.w + w.h * 3 && lev(LC(v.t), B) <= 1);
      if (n) return boxOf([w, n]);
    }
    if (lw.length >= A.length + B.length - 2 && lev(lw.slice(-(A.length + B.length)), A + B) <= 2) return boxOf([w]);
  }
  return null;
}
export function anchorsOf(ws: Word[]): Anchors {
  return { MR: findHdr(ws, 'market', 'ratio'), AV: findHdr(ws, 'available', 'trades'), CO: findHdr(ws, 'competing', 'trades') };
}
/** "1 : 25", "1: 25", "1 c 30", "I 5.83", "T: 25", "> 1 : 1" -> [want, have]. The game shows one side as 1,
 *  so a lone number gets a 1 on the other side. */
export function parseRatioWS(ws: Word[], left: number, u: number): [number, number] | null {
  const nums: { v: number; x: number }[] = [];
  let colonX: number | null = null;
  for (const w of ws.slice().sort((a, b) => a.x - b.x)) {
    const t = w.t.trim();
    if (!t) continue;
    const parts = t.split(/([:;])/);
    let off = 0;
    for (const p of parts) {
      const px = w.x + w.w * (off / Math.max(1, t.length));
      off += p.length;
      if (p === ':' || p === ';') {
        colonX = px;
        continue;
      }
      const q = p.replace(/^[›‹>»«<(\[\-–—·•.,'"*]+/, '').trim();
      if (!q) continue;
      if (/^[IlT|!1vV\[\]\/\\]$/.test(q)) {
        nums.push({ v: 1, x: px });
        continue;
      }
      if (/^[cC]$/.test(q) && nums.length === 1) {
        colonX = px;
        continue;
      }
      const m = q
        .replace(/[Oo]/g, '0')
        .replace(/(^|\D)[Il|](?=\D|$)/g, '$11')
        .match(/\d[\d,.]*/g);
      if (m)
        m.forEach(s => {
          const v = pnum(s.replace(/[.,]$/, ''));
          if (v > 0) nums.push({ v, x: px });
        });
    }
  }
  if (nums.length >= 2) return [nums[0].v, nums[1].v];
  if (nums.length === 1) {
    const n = nums[0];
    const right = colonX != null ? n.x > colonX : n.x - left > u * 1.1;
    return right ? [1, n.v] : [n.v, 1];
  }
  return null;
}
export function parseStockWS(ws: Word[]): number {
  const s = ws
    .slice()
    .sort((a, b) => a.x - b.x)
    .map(w => w.t)
    .join('')
    .replace(/[Oo]/g, '0')
    .replace(/[Il|]/g, '1')
    .replace(/[^\d.,kKmM]/g, '');
  return pnum(s);
}
/** Two reads of the same area (plain and high-contrast): keep the first, add words from the second only
 *  where the first found nothing. */
export function mergeWords(pri: Word[], sec: Word[]): Word[] {
  const out = pri.slice();
  const clean = (w: Word) => /\d/.test(w.t) && /^[\d.,:;<>›‹'"•·\s-]+$/.test(w.t),
    dirty = (w: Word) => /\d/.test(w.t) && /[a-z]/i.test(w.t);
  for (const w of sec || []) {
    const i = out.findIndex(v => Math.abs(v.yc - w.yc) < Math.max(v.h, w.h) * 0.6 && Math.min(v.x + v.w, w.x + w.w) - Math.max(v.x, w.x) > Math.min(v.w, w.w) * 0.4);
    if (i < 0) {
      out.push(w);
      continue;
    }
    if (dirty(out[i]) && clean(w)) out[i] = w;
  }
  return out;
}
/** One list (Available or Competing): only words inside the Ratio/Stock columns, only rows that have a
 *  stock. A ratio far off from the rest of its list was misread: it is cleared so you can type it in. */
export function readSection(ws: Word[], H: Box | null, next: Box | null, u: number): Row[] {
  if (!H) return [];
  const hw = H.w;
  const y1 = H.y + H.h * 0.8,
    y2 = next && next.y > H.y ? next.y - H.h * 0.3 : H.y + u * 21;
  const inY = ws.filter(w => w.yc > y1 && w.yc < y2);
  const top = (w: Word) => w.yc < H.y + u * 3.6;
  const isH = (w: Word, k: string) => {
    const l = LC(w.t);
    return l === k || (l.length <= k.length + 4 && l.endsWith(k)) || lev(l, k) <= 1;
  };
  const sH = inY.find(w => isH(w, 'stock') && top(w) && w.xc > H.x && w.xc < H.x + hw * 1.4),
    rH = inY.find(w => isH(w, 'ratio') && top(w) && w.xc > H.x - hw * 0.3 && w.xc < H.x + hw);
  const x1 = rH ? rH.x - u * 0.8 : H.x - hw * 0.15,
    x2 = sH ? sH.x + sH.w + u * 3 : H.x + hw * 1.35;
  const split = sH ? sH.x - u * 0.7 : H.x + hw * 0.55,
    left = rH ? rH.x : H.x + u * 0.4;
  const inR = inY.filter(w => w.xc > x1 && w.xc < x2 && w !== sH && w !== rH && !(top(w) && /[a-z]{3}/i.test(w.t)));
  const out: Row[] = [];
  for (const r of rowsOf(inR)) {
    const sk = parseStockWS(r.w.filter(w => w.xc >= split));
    if (!(sk > 0)) continue;
    const rt = parseRatioWS(
      r.w.filter(w => w.xc < split),
      left,
      u
    );
    const row = [rt ? rt[0] : NaN, rt ? rt[1] : NaN, sk] as Row;
    row.box = [Math.max(0, x1), r.yc - r.h * 0.9, split - x1, r.h * 1.8];
    row.left = left;
    out.push(row);
  }
  const v = out
    .filter(r => r[0] > 0 && r[1] > 0)
    .map(r => r[0] / r[1])
    .sort((a, b) => a - b);
  if (v.length >= 3) {
    const md = v[v.length >> 1];
    out.forEach(r => {
      const x = r[0] / r[1];
      if (!(x > 0) || x / md > 2.5 || x / md < 0.4) {
        r[0] = NaN;
        r[1] = NaN;
      }
    });
  }
  return out;
}
export function readMR(ws: Word[], M: Box | null): [number, number] | null {
  if (!M) return null;
  const u = M.h;
  const rows = rowsOf(ws.filter(w => w.yc > M.y + M.h * 0.7 && w.yc < M.y + M.h + u * 2.4 && w.xc > M.x - M.w * 0.5 && w.xc < M.x + M.w * 1.5));
  for (const r of rows) {
    const rt = parseRatioWS(r.w, M.xc - u * 1.1, u);
    if (rt) return rt;
  }
  return null;
}
/** The area around both lists, to read again closer. */
export const tipRect = (an: Anchors, W: number, H: number): Rect | null => {
  const hs = [an.AV, an.CO].filter(Boolean) as Box[];
  if (!hs.length) return null;
  const hw = Math.max(...hs.map(h => h.w)),
    u = Math.max(...hs.map(h => h.h));
  const x1 = Math.max(0, Math.min(...hs.map(h => h.x)) - hw * 0.45),
    x2 = Math.min(W, Math.max(...hs.map(h => h.x + h.w)) + hw * 0.55),
    y1 = Math.max(0, Math.min(...hs.map(h => h.y)) - u * 0.6),
    y2 = Math.min(H, Math.max(...hs.map(h => h.y)) + u * 17);
  return [Math.round(x1), Math.round(y1), Math.round(x2 - x1), Math.round(y2 - y1)];
};
/** The area around the Market Ratio. */
export const mrRect = (M: Box | null, W: number, H: number): Rect | null =>
  M ? [Math.max(0, Math.round(M.x - M.w * 0.5)), Math.max(0, Math.round(M.y + M.h * 0.5)), Math.round(Math.min(W, M.w * 2)), Math.round(Math.min(H, M.h * 3))] : null;

// ---- currency names: read as text and matched against every known name ----
export type NameDict = Map<string, { name: string; id: string | null }>;
export function nameDict(d: Desk): NameDict {
  const m: NameDict = new Map();
  const add = (name: string, id: string | null) => {
    const k = normName(name);
    if (k.length > 2 && !m.has(k)) m.set(k, { name, id });
  };
  d.st.items.forEach(i => add(i.name, i.id));
  Object.entries((d.st.ref || {}) as Record<string, { n?: string }>).forEach(([id, r]) => r && r.n && add(r.n, d.item(id) ? id : null));
  return m;
}
export function matchName(text: string, D: NameDict): { name: string; id: string | null; s: number } | null {
  const t = normName(text);
  if (t.length < 3) return null;
  const ex = D.get(t);
  if (ex) return Object.assign({}, ex, { s: 1 });
  if (isCut(t, D)) return null;
  let best: { name: string; id: string | null; s: number } | null = null;
  for (const [k, v] of D) {
    if (Math.abs(k.length - t.length) > Math.max(3, k.length * 0.3)) continue;
    const s = 1 - lev(t, k) / Math.max(k.length, t.length);
    if (!best || s > best.s) best = Object.assign({}, v, { s });
  }
  return best && best.s >= 0.78 ? best : null;
}
/** A name that stops short: it ends in "of" or "the", or it is the start of other names ("greater essence of" of
 *  "greater essence of ice", "… of insulation"). Long names wrap onto a second line in the game. */
export function isCut(text: string, D: NameDict): boolean {
  const t = normName(text);
  if (/\b(of|the|of the|and)$/.test(t)) return true;
  if (D.has(t) || t.split(' ').length < 2) return false;
  for (const k of D.keys()) if (k.length > t.length + 2 && k.startsWith(t + ' ')) return true;
  return false;
}
/** The text lines that could be a name, and every pair where a long name wraps onto the line below it
 *  ("Greater Essence of" / "Insulation", "Uncut Support Gem" / "(Level 3)"). Numbers between them (the stack size
 *  beside the picture) are skipped: the second line starts where the first one does. */
function nameLines(lines: OcrLine[]): { txt: string; b: Box | null; two: boolean }[] {
  const L: { txt: string; b: Box | null }[] = [];
  for (const ln of lines || []) {
    const txt = String(ln.t || '').trim();
    if (!/[a-z]{2}/i.test(txt) || NOTNAME.test(LC(txt))) continue;
    const ws = wordsOf([ln]);
    L.push({ txt, b: ws.length ? boxOf(ws) : null });
  }
  const out = L.filter(x => /[a-z]{3}/i.test(x.txt)).map(x => Object.assign({}, x, { two: false }));
  for (const a of L)
    for (const c of L) {
      if (a === c || !a.b || !c.b || !/[a-z]{3}/i.test(a.txt)) continue;
      const u = Math.max(a.b.h, c.b.h, 8),
        dy = c.b.y - a.b.y;
      if (dy > u * 0.6 && dy < u * 2.2 && Math.abs(c.b.x - a.b.x) < u * 1.5)
        out.push({ txt: a.txt + ' ' + c.txt, b: boxOf([a.b, c.b]), two: true });
    }
  return out;
}
const NOTNAME = /market|ratio|ihave|iwant|placeorder|trades|available|competing|stock|currencyexchange|inventory|cosmetics/;
export function findNames(D: NameDict, lines: OcrLine[], an: Anchors, W: number, tip: Rect | null): { want: NameRead; have: NameRead } {
  const u = (an.MR || an.AV || an.CO || { h: 18 }).h;
  const inTip = (b: Box) => !!tip && b.xc > tip[0] && b.xc < tip[0] + tip[2] && b.yc > tip[1] && b.yc < tip[1] + tip[3];
  const c: { b: Box; txt: string; m: ReturnType<typeof matchName>; two: boolean }[] = [];
  for (const x of nameLines(lines)) {
    const b = x.b;
    if (!b || inTip(b)) continue;
    if (an.MR && (b.yc < an.MR.y - u || b.yc > an.MR.y + u * 8)) continue;
    const m = matchName(x.txt, D);
    if (!m && !an.MR) continue;
    c.push({ b, txt: x.txt, m, two: x.two });
  }
  let mid = an.MR ? an.MR.xc : NaN;
  if (!(mid > 0)) {
    const k = c.filter(x => x.m).sort((a, b) => (b.m as { s: number }).s - (a.m as { s: number }).s);
    const two = k.find((x, i) => i > 0 && Math.abs(x.b.yc - k[0].b.yc) < u * 1.5);
    mid = two ? (two.b.xc + k[0].b.xc) / 2 : W / 2;
  }
  const pick = (L: boolean): NameRead => {
    const ref = an.MR ? an.MR.y + u * 4 : 0;
    const s = c
      .filter(x => (L ? x.b.xc < mid : x.b.xc > mid))
      .sort((a, b) => (b.m ? b.m.s : 0) - (a.m ? a.m.s : 0) || +b.two - +a.two || Math.abs(a.b.yc - ref) - Math.abs(b.b.yc - ref));
    const x = s[0];
    return x
      ? { id: x.m ? x.m.id : null, name: x.m ? x.m.name : x.txt, read: x.txt, s: x.m ? x.m.s : 0, b: x.b, cut: !x.m && isCut(x.txt, D), two: x.two }
      : { id: null, name: '', read: '', s: 0 };
  };
  return { want: pick(true), have: pick(false) };
}
/** Reading areas, as fractions of the game window: the I want box, the I have box and the trades list in
 *  the middle. Learned from the first reading that finds the window, or marked by you in Settings. */
export function zonesPx(z: Zones | undefined | null, W: number, H: number): { want: Rect; have: Rect; mid: Rect } | null {
  if (!z || !z.want || !z.have || !z.mid) return null;
  const f = (r: Rect): Rect => [Math.max(0, Math.round(r[0] * W)), Math.max(0, Math.round(r[1] * H)), Math.round(r[2] * W), Math.round(r[3] * H)];
  return { want: f(z.want), have: f(z.have), mid: f(z.mid) };
}
export function learnZones(an: Anchors, nm: { want: NameRead; have: NameRead }, W: number, H: number): Zones | null {
  const a = nm.want && nm.want.b,
    b = nm.have && nm.have.b;
  if (!a || !b) return null;
  // one line's height (a name on two lines is about 2.2 lines tall)
  const u = Math.max(a.h / (nm.want.two ? 2.2 : 1), b.h / (nm.have.two ? 2.2 : 1), 12);
  const fr = (x: number, y: number, w: number, h: number): Rect => {
    const x1 = Math.max(0, x),
      y1 = Math.max(0, y),
      x2 = Math.min(W, x + w),
      y2 = Math.min(H, y + h);
    return [x1 / W, y1 / H, (x2 - x1) / W, (y2 - y1) / H];
  };
  const xc = an.MR ? an.MR.xc : (a.x + b.x + b.w) / 2;
  // down to well below the name: long names wrap onto a second line (Greater Essence of / Insulation)
  const below = (r: Box) => r.y + r.h + u * 2.6 - (r.y - u * 4.4);
  return {
    want: fr(a.x - u * 2.4, a.y - u * 4.4, u * 17, below(a)),
    have: fr(b.x - u * 2.4, b.y - u * 4.4, u * 19, below(b)),
    mid: fr(xc - u * 12, a.y - u * 6.5, u * 24, u * 48),
    src: 'auto',
    w: W,
    h: H
  };
}
export function nameIn(D: NameDict, lines: OcrLine[]): NameRead {
  let best: NameRead | null = null,
    raw: NameRead | null = null,
    cut = false;
  for (const x of nameLines(lines)) {
    const m = matchName(x.txt, D);
    if (m && (!best || m.s > best.s || (m.s === best.s && x.txt.length > best.read.length))) best = { id: m.id, name: m.name, read: x.txt, s: m.s, b: x.b, two: x.two };
    if (!m && isCut(x.txt, D)) cut = true;
    if (/[a-z]{4}/i.test(x.txt) && (!raw || x.txt.length > raw.read.length)) raw = { id: null, name: x.txt, read: x.txt, s: 0, b: x.b };
  }
  if (best) return best;
  return Object.assign(raw || { id: null, name: '', read: '', s: 0 }, cut ? { cut: true } : {});
}

// ---- the scan: desktop operations come in as arguments ----
export interface OcrOpts {
  crop?: number[];
  scale: number;
  pre?: string;
}
export type Ocr = (o: OcrOpts) => Promise<{ lines: OcrLine[] }>;
export interface Read {
  an: Anchors;
  want: NameRead;
  have: NameRead;
  A: Row[];
  C: Row[];
  mr: [number, number] | null;
  ok: boolean;
}

/** Reads only the learned areas: both names (black-and-white first, then plain), then the middle twice,
 *  and once more, closer, any row whose ratio could not be read. */
export async function readZones(ocr: Ocr, D: NameDict, Z: { want: Rect; have: Rect; mid: Rect }, json: Record<string, unknown>): Promise<Read> {
  const oc = (crop: number[], scale: number, pre?: string) => ocr(Object.assign({ crop, scale }, pre ? { pre } : {}));
  const ow = await oc(Z.want, 2, 'bw'),
    oh = await oc(Z.have, 2, 'bw');
  let want = nameIn(D, ow.lines),
    have = nameIn(D, oh.lines);
  if (!want.id) {
    const x = nameIn(D, (await oc(Z.want, 2)).lines);
    if (x.id || !want.read) want = x;
  }
  if (!have.id) {
    const x = nameIn(D, (await oc(Z.have, 2)).lines);
    if (x.id || !have.read) have = x;
  }
  const om = await oc(Z.mid, 2),
    ob = await oc(Z.mid, 3, 'bw');
  const wm = wordsOf(om.lines),
    wb = wordsOf(ob.lines);
  const an = anchorsOf(wm),
    an2 = anchorsOf(wb);
  for (const k of ['MR', 'AV', 'CO'] as const) if (!an[k] && an2[k]) an[k] = an2[k];
  const u = (an.AV || an.CO || an.MR || { h: 18 }).h;
  const wx = mergeWords(wb, wm);
  const A = readSection(wx, an.AV, an.CO, u),
    C = readSection(wx, an.CO, an.AV, u);
  for (const L of [A, C]) {
    const v = L.filter(r => r[0] > 0)
      .map(r => r[0] / r[1])
      .sort((a, b) => a - b);
    const md = v[v.length >> 1];
    for (const row of L) {
      if (row[0] > 0 || !row.box) continue;
      try {
        const o = await oc(row.box.map(Math.round), 4, 'bw');
        const rt = parseRatioWS(wordsOf(o.lines), row.left as number, u);
        if (rt && (!md || (rt[0] / rt[1] / md < 2.5 && rt[0] / rt[1] / md > 0.4))) {
          row[0] = rt[0];
          row[1] = rt[1];
        }
      } catch (e) {}
    }
  }
  const mr = readMR(wb, an.MR) || readMR(wm, an.MR);
  Object.assign(json, { zones: Z, lw: ow.lines, lh: oh.lines, lm: om.lines, lmb: ob.lines, anch: an });
  const okN = (r: Row) => r[0] > 0;
  // a name cut off at the bottom of its area means the areas are too small: read the whole window and learn them again
  return { an, want, have, A, C, mr, ok: !!((want.id || have.id) && !want.cut && !have.cut && (A.some(okN) || C.some(okN) || mr)) };
}
/** The fallback: read the whole picture to find the window (and learn the areas from it). */
export async function fullRead(ocr: Ocr, D: NameDict, W: number, H: number, json: Record<string, unknown>): Promise<Read | null> {
  const o1 = await ocr({ scale: 1 });
  json.lines = o1.lines;
  const w1 = wordsOf(o1.lines),
    an = anchorsOf(w1);
  if (!an.MR && !an.AV && !an.CO) return null;
  const tip = tipRect(an, W, H),
    mrr = mrRect(an.MR, W, H);
  const nm = findNames(D, o1.lines, an, W, tip);
  let w2 = w1,
    w3 = w1;
  if (tip) {
    try {
      const o2 = await ocr({ crop: tip, scale: 3, pre: 'bw' });
      json.lines2 = o2.lines;
      w2 = wordsOf(o2.lines);
    } catch (e) {}
  }
  if (mrr) {
    try {
      const o3 = await ocr({ crop: mrr, scale: 3, pre: 'bw' });
      json.lines3 = o3.lines;
      w3 = wordsOf(o3.lines);
    } catch (e) {}
  }
  const u = ((an.AV || an.CO || an.MR) as Box).h;
  const wx = w2 === w1 ? w1 : mergeWords(w2, w1);
  const A = readSection(wx, an.AV, an.CO, u),
    C = readSection(wx, an.CO, an.AV, u);
  return { an, want: nm.want, have: nm.have, A, C, mr: readMR(w3, an.MR) || readMR(w1, an.MR), ok: !!(nm.want.id || nm.have.id) };
}

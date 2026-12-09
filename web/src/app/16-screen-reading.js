/* ---------- reading the screen ---------- */
function lev(a, b) {
  const m = a.length,
    n = b.length;
  let p = [...Array(n + 1).keys()];
  for (let i = 1; i <= m; i++) {
    const c = [i];
    for (let j = 1; j <= n; j++)
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = c;
  }
  return p[n];
}
function pnum(s) {
  s = String(s);
  let mul = 1;
  if (/\d[kK]$/.test(s)) mul = 1e3;
  else if (/\d[mM]$/.test(s)) mul = 1e6;
  s = s.replace(/[^\d.,]/g, '');
  if (!/\d/.test(s)) return NaN;
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  else if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.');
  else s = s.replace(/,/g, '');
  const v = parseFloat(s) * mul;
  return isFinite(v) ? v : NaN;
}
const LC = s =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z]/g, '');
function wordsOf(lines) {
  const ws = [];
  (lines || []).forEach((ln, li) =>
    (ln.w || []).forEach(w => {
      if (w && w[3] > 0 && w[4] > 0)
        ws.push({
          t: String(w[0]),
          x: +w[1],
          y: +w[2],
          w: +w[3],
          h: +w[4],
          li,
          yc: +w[2] + w[4] / 2,
          xc: +w[1] + w[3] / 2
        });
    })
  );
  return ws;
}
const boxOf = ws => {
  const x = Math.min(...ws.map(w => w.x)),
    y = Math.min(...ws.map(w => w.y)),
    x2 = Math.max(...ws.map(w => w.x + w.w)),
    y2 = Math.max(...ws.map(w => w.y + w.h));
  return { x, y, w: x2 - x, h: y2 - y, yc: (y + y2) / 2, xc: (x + x2) / 2 };
};
function rowsOf(words) {
  const ws = words.slice().sort((a, b) => a.yc - b.yc);
  const rows = [];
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
/* two-word headings like MARKET RATIO; tolerant of the icon junk the reader sometimes glues on ("-G*cMARkET") */
function findHdr(ws, A, B) {
  for (const w of ws) {
    const lw = LC(w.t);
    if (lw.length < 3) continue;
    if (lev(lw, A) <= 2 || lw.endsWith(A) || (A.length >= 6 && lw.includes(A.slice(1)))) {
      const n = ws.find(
        v =>
          v !== w &&
          Math.abs(v.yc - w.yc) < w.h * 0.7 &&
          v.x > w.x &&
          v.x < w.x + w.w + w.h * 3 &&
          lev(LC(v.t), B) <= 1
      );
      if (n) return boxOf([w, n]);
    }
    if (lw.length >= A.length + B.length - 2 && lev(lw.slice(-(A.length + B.length)), A + B) <= 2)
      return boxOf([w]);
  }
  return null;
}
function anchorsOf(ws) {
  return {
    MR: findHdr(ws, 'market', 'ratio'),
    AV: findHdr(ws, 'available', 'trades'),
    CO: findHdr(ws, 'competing', 'trades')
  };
}
/* "1 : 25", "1: 25", "1 c 30", "I 5.83", "T: 25", "> 1 : 1" -> [want, have]. The game shows one side as 1, so a lone number gets a 1 on the other side. */
function parseRatioWS(ws, left, u) {
  const nums = [];
  let colonX = null;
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
function parseStockWS(ws) {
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
/* two reads of the same area (plain and high-contrast): keep the first, add words from the second only where the first found nothing */
function mergeWords(pri, sec) {
  const out = pri.slice();
  const clean = w => /\d/.test(w.t) && /^[\d.,:;<>›‹'"•·\s-]+$/.test(w.t),
    dirty = w => /\d/.test(w.t) && /[a-z]/i.test(w.t);
  for (const w of sec || []) {
    const i = out.findIndex(
      v =>
        Math.abs(v.yc - w.yc) < Math.max(v.h, w.h) * 0.6 &&
        Math.min(v.x + v.w, w.x + w.w) - Math.max(v.x, w.x) > Math.min(v.w, w.w) * 0.4
    );
    if (i < 0) {
      out.push(w);
      continue;
    }
    if (dirty(out[i]) && clean(w)) out[i] = w;
  }
  return out;
}
/* one list (Available or Competing): only words inside the Ratio/Stock columns, only rows that have a stock.
   A ratio far off from the rest of its list was misread: it is cleared so you can type it in. */
function readSection(ws, H, next, u) {
  if (!H) return [];
  const hw = H.w;
  const y1 = H.y + H.h * 0.8,
    y2 = next && next.y > H.y ? next.y - H.h * 0.3 : H.y + u * 21;
  const inY = ws.filter(w => w.yc > y1 && w.yc < y2);
  const top = w => w.yc < H.y + u * 3.6;
  const isH = (w, k) => {
    const l = LC(w.t);
    return l === k || (l.length <= k.length + 4 && l.endsWith(k)) || lev(l, k) <= 1;
  };
  const sH = inY.find(w => isH(w, 'stock') && top(w) && w.xc > H.x && w.xc < H.x + hw * 1.4),
    rH = inY.find(w => isH(w, 'ratio') && top(w) && w.xc > H.x - hw * 0.3 && w.xc < H.x + hw);
  const x1 = rH ? rH.x - u * 0.8 : H.x - hw * 0.15,
    x2 = sH ? sH.x + sH.w + u * 3 : H.x + hw * 1.35;
  const split = sH ? sH.x - u * 0.7 : H.x + hw * 0.55,
    left = rH ? rH.x : H.x + u * 0.4;
  const inR = inY.filter(
    w => w.xc > x1 && w.xc < x2 && w !== sH && w !== rH && !(top(w) && /[a-z]{3}/i.test(w.t))
  );
  const out = [];
  for (const r of rowsOf(inR)) {
    const sk = parseStockWS(r.w.filter(w => w.xc >= split));
    if (!(sk > 0)) continue;
    const rt = parseRatioWS(
      r.w.filter(w => w.xc < split),
      left,
      u
    );
    const row = [rt ? rt[0] : NaN, rt ? rt[1] : NaN, sk];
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
function readMR(ws, M) {
  if (!M) return null;
  const u = M.h;
  const rows = rowsOf(
    ws.filter(
      w =>
        w.yc > M.y + M.h * 0.7 &&
        w.yc < M.y + M.h + u * 2.4 &&
        w.xc > M.x - M.w * 0.5 &&
        w.xc < M.x + M.w * 1.5
    )
  );
  for (const r of rows) {
    const rt = parseRatioWS(r.w, M.xc - u * 1.1, u);
    if (rt) return rt;
  }
  return null;
}
const tipRect = (an, W, H) => {
  const hs = [an.AV, an.CO].filter(Boolean);
  if (!hs.length) return null;
  const hw = Math.max(...hs.map(h => h.w)),
    u = Math.max(...hs.map(h => h.h));
  const x1 = Math.max(0, Math.min(...hs.map(h => h.x)) - hw * 0.45),
    x2 = Math.min(W, Math.max(...hs.map(h => h.x + h.w)) + hw * 0.55),
    y1 = Math.max(0, Math.min(...hs.map(h => h.y)) - u * 0.6),
    y2 = Math.min(H, Math.max(...hs.map(h => h.y)) + u * 17);
  return [Math.round(x1), Math.round(y1), Math.round(x2 - x1), Math.round(y2 - y1)];
};
const mrRect = (M, W, H) =>
  M
    ? [
        Math.max(0, Math.round(M.x - M.w * 0.5)),
        Math.max(0, Math.round(M.y + M.h * 0.5)),
        Math.round(Math.min(W, M.w * 2)),
        Math.round(Math.min(H, M.h * 3))
      ]
    : null;
/* currency names: the game prints them next to the two slots, so read them as text and match them against every known name */
const normName = s =>
  String(s)
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[^a-z0-9' ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
function nameDict() {
  const m = new Map();
  const add = (name, id) => {
    const k = normName(name);
    if (k.length > 2 && !m.has(k)) m.set(k, { name, id });
  };
  st.items.forEach(i => add(i.name, i.id));
  Object.entries(st.ref || {}).forEach(([id, r]) => r && r.n && add(r.n, item(id) ? id : null));
  return m;
}
function matchName(text, D) {
  const t = normName(text);
  if (t.length < 3) return null;
  let best = null;
  for (const [k, v] of D) {
    if (Math.abs(k.length - t.length) > Math.max(3, k.length * 0.3)) continue;
    const s = 1 - lev(t, k) / Math.max(k.length, t.length);
    if (!best || s > best.s) best = Object.assign({}, v, { s });
  }
  return best && best.s >= 0.78 ? best : null;
}
const NOTNAME =
  /market|ratio|ihave|iwant|placeorder|trades|available|competing|stock|currencyexchange|inventory|cosmetics/;
function findNames(lines, an, W, tip) {
  const D = nameDict();
  const u = (an.MR || an.AV || an.CO || { h: 18 }).h;
  const inTip = b =>
    tip && b.xc > tip[0] && b.xc < tip[0] + tip[2] && b.yc > tip[1] && b.yc < tip[1] + tip[3];
  const c = [];
  for (const ln of lines || []) {
    const ws = wordsOf([ln]);
    if (!ws.length) continue;
    const b = boxOf(ws);
    const txt = String(ln.t || '').trim();
    if (!/[a-z]{3}/i.test(txt) || NOTNAME.test(LC(txt)) || inTip(b)) continue;
    if (an.MR && (b.yc < an.MR.y - u || b.yc > an.MR.y + u * 8)) continue;
    const m = matchName(txt, D);
    if (!m && !an.MR) continue;
    c.push({ b, txt, m });
  }
  let mid = an.MR ? an.MR.xc : NaN;
  if (!(mid > 0)) {
    const k = c.filter(x => x.m).sort((a, b) => b.m.s - a.m.s);
    const two = k.find((x, i) => i > 0 && Math.abs(x.b.yc - k[0].b.yc) < u * 1.5);
    mid = two ? (two.b.xc + k[0].b.xc) / 2 : W / 2;
  }
  const pick = L => {
    const s = c
      .filter(x => (L ? x.b.xc < mid : x.b.xc > mid))
      .sort(
        (a, b) =>
          (b.m ? b.m.s : 0) - (a.m ? a.m.s : 0) ||
          Math.abs(a.b.yc - (an.MR ? an.MR.y + u * 4 : 0)) - Math.abs(b.b.yc - (an.MR ? an.MR.y + u * 4 : 0))
      );
    const x = s[0];
    return x
      ? { id: x.m ? x.m.id : null, name: x.m ? x.m.name : x.txt, read: x.txt, s: x.m ? x.m.s : 0, b: x.b }
      : { id: null, name: '', read: '', s: 0 };
  };
  return { want: pick(true), have: pick(false) };
}
/* Reading areas, as fractions of the game window: the I want box, the I have box and the trades list in the middle.
   Learned from the first reading that finds the window, or marked by you in Settings. Only these areas are read. */
function zonesPx(W, H) {
  const z = st.scan.zones;
  if (!z || !z.want || !z.have || !z.mid) return null;
  const f = r => [
    Math.max(0, Math.round(r[0] * W)),
    Math.max(0, Math.round(r[1] * H)),
    Math.round(r[2] * W),
    Math.round(r[3] * H)
  ];
  return { want: f(z.want), have: f(z.have), mid: f(z.mid) };
}
function learnZones(an, nm, W, H) {
  const a = nm.want && nm.want.b,
    b = nm.have && nm.have.b;
  if (!a || !b) return null;
  const u = Math.max(a.h, b.h, 12);
  const fr = (x, y, w, h) => {
    const x1 = Math.max(0, x),
      y1 = Math.max(0, y),
      x2 = Math.min(W, x + w),
      y2 = Math.min(H, y + h);
    return [x1 / W, y1 / H, (x2 - x1) / W, (y2 - y1) / H];
  };
  const xc = an.MR ? an.MR.xc : (a.x + b.x + b.w) / 2;
  return {
    want: fr(a.x - u * 2.4, a.y - u * 4.4, u * 17, u * 6.2),
    have: fr(b.x - u * 2.4, b.y - u * 4.4, u * 19, u * 6.2),
    mid: fr(xc - u * 12, a.y - u * 6.5, u * 24, u * 48),
    src: 'auto',
    w: W,
    h: H
  };
}
function nameIn(lines) {
  const D = nameDict();
  let best = null,
    raw = null;
  for (const ln of lines || []) {
    const txt = String(ln.t || '').trim();
    if (!/[a-z]{3}/i.test(txt) || NOTNAME.test(LC(txt))) continue;
    const ws = wordsOf([ln]);
    const b = ws.length ? boxOf(ws) : null;
    const m = matchName(txt, D);
    if (m && (!best || m.s > best.s)) best = { id: m.id, name: m.name, read: txt, s: m.s, b };
    if (/[a-z]{4}/i.test(txt) && (!raw || txt.length > raw.read.length))
      raw = { id: null, name: txt, read: txt, s: 0, b };
  }
  return best || raw || { id: null, name: '', read: '', s: 0 };
}
async function readZones(file, Z, json) {
  const oc = (crop, scale, pre) =>
    wcmd(Object.assign({ op: 'ocr', file, crop, scale }, pre ? { pre } : {}), 30000);
  const ow = await oc(Z.want, 2, 'bw'),
    oh = await oc(Z.have, 2, 'bw');
  let want = nameIn(ow.lines),
    have = nameIn(oh.lines);
  if (!want.id) {
    const x = nameIn((await oc(Z.want, 2)).lines);
    if (x.id || !want.read) want = x;
  }
  if (!have.id) {
    const x = nameIn((await oc(Z.have, 2)).lines);
    if (x.id || !have.read) have = x;
  }
  const om = await oc(Z.mid, 2),
    ob = await oc(Z.mid, 3, 'bw');
  const wm = wordsOf(om.lines),
    wb = wordsOf(ob.lines);
  const an = anchorsOf(wm),
    an2 = anchorsOf(wb);
  for (const k of ['MR', 'AV', 'CO']) if (!an[k] && an2[k]) an[k] = an2[k];
  const u = (an.AV || an.CO || an.MR || { h: 18 }).h;
  const wx = mergeWords(wb, wm);
  const A = readSection(wx, an.AV, an.CO, u),
    C = readSection(wx, an.CO, an.AV, u);
  /* a row whose ratio could not be read: read just that cell again, closer */
  for (const L of [A, C]) {
    const v = L.filter(r => r[0] > 0)
      .map(r => r[0] / r[1])
      .sort((a, b) => a - b);
    const md = v[v.length >> 1];
    for (const row of L) {
      if (row[0] > 0 || !row.box) continue;
      try {
        const o = await oc(row.box.map(Math.round), 4, 'bw');
        const rt = parseRatioWS(wordsOf(o.lines), row.left, u);
        if (rt && (!md || (rt[0] / rt[1] / md < 2.5 && rt[0] / rt[1] / md > 0.4))) {
          row[0] = rt[0];
          row[1] = rt[1];
        }
      } catch (e) {}
    }
  }
  const mr = readMR(wb, an.MR) || readMR(wm, an.MR);
  Object.assign(json, { zones: Z, lw: ow.lines, lh: oh.lines, lm: om.lines, lmb: ob.lines, anch: an });
  const okN = r => r[0] > 0;
  return { an, want, have, A, C, mr, ok: !!((want.id || have.id) && (A.some(okN) || C.some(okN) || mr)) };
}
/* the fallback: read the whole picture to find the window (and learn the areas from it) */
async function fullRead(file, W, H, json) {
  const o1 = await wcmd({ op: 'ocr', file, scale: 1 }, 30000);
  json.lines = o1.lines;
  const w1 = wordsOf(o1.lines),
    an = anchorsOf(w1);
  if (!an.MR && !an.AV && !an.CO) return null;
  const tip = tipRect(an, W, H),
    mrr = mrRect(an.MR, W, H);
  const nm = findNames(o1.lines, an, W, tip);
  let w2 = w1,
    w3 = w1;
  if (tip) {
    try {
      const o2 = await wcmd({ op: 'ocr', file, crop: tip, scale: 3, pre: 'bw' }, 30000);
      json.lines2 = o2.lines;
      w2 = wordsOf(o2.lines);
    } catch (e) {}
  }
  if (mrr) {
    try {
      const o3 = await wcmd({ op: 'ocr', file, crop: mrr, scale: 3, pre: 'bw' }, 30000);
      json.lines3 = o3.lines;
      w3 = wordsOf(o3.lines);
    } catch (e) {}
  }
  const u = (an.AV || an.CO || an.MR).h;
  const wx = w2 === w1 ? w1 : mergeWords(w2, w1);
  const A = readSection(wx, an.AV, an.CO, u),
    C = readSection(wx, an.CO, an.AV, u);
  return {
    an,
    want: nm.want,
    have: nm.have,
    A,
    C,
    mr: readMR(w3, an.MR) || readMR(w1, an.MR),
    ok: !!(nm.want.id || nm.have.id)
  };
}
async function scanNow() {
  if (SC.busy) return;
  if (!SC.w || !SC.hello) {
    toast('The scanner is still starting');
    return;
  }
  SC.busy = true;
  renderLiveBar();
  const json = {};
  try {
    const n = (st.scan.n = ((st.scan.n || 0) + 1) % 30);
    const file = SC.dir + '\\captures\\cap-' + String(n).padStart(2, '0') + '.png';
    const cap = await wcmd({ op: 'cap', file });
    const W = cap.w,
      H = cap.h;
    Object.assign(json, { t: Date.now(), cap });
    let Rd = null,
      Z = zonesPx(W, H);
    if (Z) {
      try {
        Rd = await readZones(file, Z, json);
      } catch (e) {
        json.errZ = e.message;
      }
    }
    if (!Rd || !Rd.ok) {
      const F = await fullRead(file, W, H, json);
      if (F) {
        const marked = st.scan.zones && st.scan.zones.src === 'mark';
        const Zn = learnZones(F.an, F, W, H);
        if (Zn && !marked) {
          st.scan.zones = Zn;
          persist();
          try {
            const R2 = await readZones(file, zonesPx(W, H), json);
            if (R2.ok && R2.A.length + R2.C.length >= F.A.length + F.C.length) Rd = R2;
          } catch (e) {}
        }
        if (!Rd || !Rd.ok) Rd = F;
        if (marked && Z) SC.zoneMiss = true;
      } else if (!Rd) {
        noteFail('Currency Exchange not found on screen.', file, json);
        return;
      }
    }
    try {
      const G = await glyphRead(file, Rd.an, zonesPx(W, H), W, H);
      if (G) {
        json.glyph = G;
        json.ocrA = Rd.A;
        json.ocrC = Rd.C;
        Rd.A = mergeRows(Rd.A, G.A);
        Rd.C = mergeRows(Rd.C, G.C);
      }
    } catch (e) {
      json.errG = e.message;
    }
    Object.assign(json, { A: Rd.A, C: Rd.C, mr: Rd.mr, names: { want: Rd.want, have: Rd.have } });
    if (!Rd.A.length && !Rd.C.length && !Rd.mr) {
      noteFail('Found the exchange but no numbers. Point at the Market Ratio and try again.', file, json);
      return;
    }
    SC.pending.unshift({
      pid: uid(),
      t: Date.now(),
      file,
      A: Rd.A.map(r => r.slice()),
      C: Rd.C.map(r => r.slice()),
      mr: Rd.mr,
      want: Rd.want,
      have: Rd.have
    });
    if (SC.pending.length > 3) SC.pending.length = 3;
    SC.msg = SC.zoneMiss
      ? {
          t: Date.now(),
          text: 'Your marked reading areas did not match this screen, so the whole screen was read. Mark them again in Settings if the window moved.',
          bad: true
        }
      : null;
    SC.zoneMiss = false;
    chime(1);
    if (view() !== 'live') toast('New reading — confirm it on the Live tab');
  } catch (e) {
    json.err = e.message;
    noteFail('Reading failed: ' + e.message, '', json);
  } finally {
    if (json.cap && SC.desk)
      SC.desk.fs.writeFile(json.cap.file.replace(/\.png$/, '.json'), JSON.stringify(json)).catch(() => {});
    SC.busy = false;
    renderLive();
  }
}
function noteFail(text, file, json) {
  const e = { t: Date.now(), fail: text, file: file || '' };
  st.log.unshift(e);
  if (st.log.length > 100) st.log.length = 100;
  persist();
  SC.msg = { t: Date.now(), text, bad: true, i: 0 };
  chime(2);
}

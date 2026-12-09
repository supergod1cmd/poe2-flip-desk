/* ---------- the maths ---------- */
const trShort = n =>
  ({
    'Dawn of the Hunt': 'DotH',
    'Rise of the Abyssal': 'RotA',
    'Fate of the Vaal': 'FotV',
    'Runes of Aldur': 'RoA',
    'Forbidden Rites': 'FR'
  })[n] ||
  n
    .split(' ')
    .filter(w => !/^(of|the)$/i.test(w))
    .map(w => w[0])
    .join('')
    .toUpperCase();
const TR_COL = ['var(--l1)', 'var(--l2)', 'var(--l3)', 'var(--l4)', 'var(--l5)'];
function trSeries(L, id, inDiv) {
  const db = TR.db,
    H = db.hist[L];
  if (!H || !H[id]) return {};
  const o = {};
  const dv = {};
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
const trCorr = (a, b) => {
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
const near = (P, d) => (P[d] > 0 ? P[d] : P[d - 1] > 0 ? P[d - 1] : P[d + 1] > 0 ? P[d + 1] : NaN);
function trForecast(d, h, S, cur) {
  const out = { legs: [] };
  for (const n of TR.db.prev || []) {
    const P = S[n];
    if (!P) continue;
    const a = near(P, d),
      b = near(P, d + h);
    if (!(a > 0 && b > 0)) continue;
    const xs = [],
      ys = [];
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
function trAnalyse(kind, h, inDiv) {
  const db = TR.db,
    cur = db.cur;
  if (!cur || !db.hist[cur]) return null;
  const key = [kind, h, inDiv ? 1 : 0, db.t, (db.sel[kind] || []).length].join('|');
  if (TR.cache && TR.cache.key === key) return TR.cache;
  const dvS = trSeries(cur, TR_DV, false);
  const D = Math.max(...Object.keys(dvS).map(Number));
  const rows = [];
  let hit = 0,
    tot = 0;
  for (const id of db.sel[kind] || []) {
    const S = {};
    for (const n of [cur, ...(db.prev || [])]) S[n] = trSeries(n, id, inDiv);
    const C = S[cur];
    const ds = Object.keys(C)
      .map(Number)
      .sort((a, b) => a - b);
    if (!ds.length) continue;
    const d = ds[ds.length - 1];
    if (D - d > 3) continue;
    const f = trForecast(d, h, S, cur);
    const H = (db.hist[cur][id] || {}).s || [];
    const last = H[H.length - 1];
    let ih = 0,
      it = 0;
    for (const d0 of ds) {
      if (d0 < 7 || d0 + h > d || (d0 - ds[0]) % 2) continue;
      if (!(C[d0 + h] > 0)) continue;
      const f0 = trForecast(d0, h, S, cur);
      if (!f0) continue;
      const act = Math.log(C[d0 + h] / C[d0]);
      if (Math.abs(act) < 0.015 || Math.abs(f0.mv) < 0.005) continue;
      it++;
      if (Math.sign(act) === Math.sign(f0.mv)) ih++;
    }
    hit += ih;
    tot += it;
    const p7 = ds.filter(x => x <= d - 7).pop();
    rows.push({
      id,
      d,
      now: C[d],
      vol: last ? last[2] : 0,
      f,
      ih,
      it,
      mom: p7 != null ? Math.log(C[d] / C[p7]) : NaN,
      S
    });
  }
  return (TR.cache = { key, rows, hit, tot, h, inDiv, D, kind });
}

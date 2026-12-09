/* ---------- prices ---------- */
function pair(it, m, k) {
  const a = it.r && it.r[m] && it.r[m][k];
  if (!a) return null;
  const w = num(a[0]),
    h = num(a[1]);
  return w > 0 && h > 0 ? { w, h, stock: num(a[2]) } : null;
}
/* currency per item. buy: I want ITEM w : I have CUR h -> h/w.  sell: I want CUR w : I have ITEM h -> w/h (falls back to the buy ratio) */
function each(it, m, side) {
  const bk = typeof BASE !== 'undefined' && it && BASE[it.id];
  if (bk) {
    if (bk === m) return 1;
    const v = side === 'buy' ? 1 / conv(m, bk) : conv(bk, m);
    return v > 0 ? v : NaN;
  }
  const b = pair(it, m, 'b');
  if (side === 'sell' && st.spread) {
    const s = pair(it, m, 's');
    if (s) return s.w / s.h;
  }
  return b ? b.h / b.w : NaN;
}
function stockOf(it, m, side) {
  const p = pair(it, m, side === 'buy' ? 'b' : st.spread && pair(it, m, 's') ? 's' : 'b');
  return p && p.stock > 0 ? p.stock : NaN;
}
const goldOf = it => num(it && it.g) || 0;
/* gold fee to receive 1, or NaN when nobody has entered it */
const goldK = it => {
  const v = it && it.g;
  return v === '' || v == null || !isFinite(num(v)) ? NaN : num(v);
};
const perK = (pex, g) => (isFinite(pex) && g > 0 ? (pex / g) * 1000 : NaN);
const ratioTxt = (w, h) => (!(w > 0 && h > 0) ? '—' : w >= h ? fnum(w / h) + ' : 1' : '1 : ' + fnum(h / w));
const gcd = (a, b) => {
  a = Math.round(a);
  b = Math.round(b);
  while (b) {
    [a, b] = [b, a % b];
  }
  return a;
};
/* smallest whole-number form of a ratio, e.g. 7.4 : 1 -> 37 : 5 (the step an order fills in at exactly that ratio) */
function rat(w, h) {
  const d = x => {
    const t = String(+(+x).toPrecision(9));
    const i = t.indexOf('.');
    return i < 0 ? 0 : t.length - i - 1;
  };
  const k = 10 ** Math.min(6, Math.max(d(w), d(h)));
  const W = Math.round(w * k),
    H = Math.round(h * k),
    g = gcd(W, H) || 1;
  return [W / g, H / g];
}
function exPer(m, side) {
  if (m === 'ex') return 1;
  const v = side === 'buy' ? conv('ex', m) : conv(m, 'ex');
  return v > 0 ? (side === 'buy' ? 1 / v : v) : NaN;
}
function bestBuy(it) {
  const o = [
    ['ex', each(it, 'ex', 'buy')],
    ['c', each(it, 'c', 'buy') * exPer('c', 'buy')],
    ['div', it.r && it.r.div ? each(it, 'div', 'buy') * exPer('div', 'buy') : NaN]
  ]
    .filter(x => x[1] > 0)
    .sort((a, b) => a[1] - b[1])[0];
  if (!o) {
    const f = refEx(it);
    return f > 0 ? { v: f, via: 'ref' } : { v: NaN };
  }
  return { v: o[1], via: o[0] };
}
function bestSell(it) {
  const o = [
    ['ex', each(it, 'ex', 'sell')],
    ['c', each(it, 'c', 'sell') * exPer('c', 'sell')],
    ['div', it.r && it.r.div ? each(it, 'div', 'sell') * exPer('div', 'sell') : NaN]
  ]
    .filter(x => x[1] > 0)
    .sort((a, b) => b[1] - a[1])[0];
  if (!o) {
    const f = refEx(it);
    return f > 0 ? { v: f, via: 'ref' } : { v: NaN };
  }
  return { v: o[1], via: o[0] };
}

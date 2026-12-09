/* ---------- numbers ---------- */
function num(s) {
  if (s === undefined || s === null) return NaN;
  s = String(s).trim().replace(/,/g, '.').replace(/\s/g, '');
  if (!s) return NaN;
  if (/^[0-9.]+\/[0-9.]+$/.test(s)) {
    const [a, b] = s.split('/').map(Number);
    return b ? a / b : NaN;
  }
  const v = Number(s);
  return isFinite(v) ? v : NaN;
}
const R = () => {
  const s = num(st.rates.c);
  const b = st.rates.linked ? s : num(st.rates.cBuy) || s;
  return { s, b, m: (s + b) / 2 };
};
function divEx() {
  const d = num(st.rates.divEx);
  if (d > 0) return d;
  return num(st.rates.divC) * R().m;
}
function fnum(x, dp) {
  if (!isFinite(x)) return '—';
  const a = Math.abs(x);
  const d = dp ?? (a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 2 : a >= 0.1 ? 3 : a >= 0.01 ? 4 : 5);
  return x.toLocaleString('en-US', { maximumFractionDigits: d });
}
const UL = { ex: 'ex', c: 'c', div: 'div' };
function toU(ex, u = st.unit) {
  const r = R();
  return u === 'ex' ? ex : u === 'c' ? ex / r.m : ex / divEx();
}
function fromU(v, u) {
  const r = R();
  return u === 'ex' ? v : u === 'c' ? v * r.m : v * divEx();
}
function money(ex, sign) {
  if (!isFinite(ex)) return '—';
  const v = toU(ex);
  return (sign && v > 0 ? '+' : '') + fnum(v) + ' ' + UL[st.unit];
}
function pct(m) {
  if (!isFinite(m)) return '—';
  const v = (m - 1) * 100;
  return (v > 0 ? '+' : '') + v.toFixed(Math.abs(v) < 10 ? 2 : 1) + '%';
}
const cls = m => (!isFinite(m) ? 'dim' : m > 1.0005 ? 'pos' : m < 0.9995 ? 'neg' : 'mute');
const bankEx = () => fromU(num(st.bank) || 0, st.bankU);

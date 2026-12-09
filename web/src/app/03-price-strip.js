/* ---------- price strip (every tab) ---------- */
function pxPf(v) {
  return v > 0
    ? v >= 100
      ? Math.round(v).toLocaleString('en-US')
      : v >= 10
        ? String(+v.toFixed(1))
        : String(+v.toFixed(2))
    : '—';
}
function pxEx(id) {
  const it = item(id);
  if (it) {
    const b = bestBuy(it).v,
      s = bestSell(it).v;
    if (b > 0 && s > 0) return (b + s) / 2;
    if (b > 0 || s > 0) return b > 0 ? b : s;
  }
  const r = st.ref && st.ref[id];
  return r && r.ex > 0 ? r.ex : NaN;
}
let pxT = 0;
function renderPrices() {
  const el = $('#px');
  if (!el) return;
  const dEx = divEx(),
    cEx = R().s,
    dC = num(st.rates.divC) > 0 ? num(st.rates.divC) : dEx / cEx;
  const U = [
    [DVI, dEx > 0 ? dEx : NaN],
    [CHI, cEx > 0 ? cEx : NaN],
    [EXI, 1]
  ];
  const row = (f, t, v) =>
    v > 0
      ? `<div class="pxr"><span>${icon(f, 26)}<b>1</b></span><span class="ar">→</span><span class="v"><b>${pxPf(v)}</b>${icon(t, 26)}</span></div>`
      : '';
  const a = [row(DVI, CHI, dC), row(DVI, EXI, dEx), row(CHI, EXI, cEx)].join('');
  const T = [
    ['orb-of-annulment', 'Orb of Annulment'],
    ['fracturing-orb', 'Fracturing Orb'],
    ['omen-of-whittling', 'Omen of Whittling']
  ];
  const b = T.map(([id, n]) => {
    const e = pxEx(id);
    if (!(e > 0)) return '';
    const it = item(id) || { id, name: n };
    return `<div class="pxr" title="${esc(n)}"><span>${icon(it, 26)}</span>${U.map(([ic, per]) => (per > 0 ? `<span class="v"><b>${pxPf(e / per)}</b>${icon(ic, 26)}</span>` : '<span></span>')).join('')}</div>`;
  }).join('');
  el.innerHTML = (a ? `<div class="pxc a">${a}</div>` : '') + (b ? `<div class="pxc b">${b}</div>` : '');
}
function pxSoon() {
  if (pxT) return;
  pxT = requestAnimationFrame(() => {
    pxT = 0;
    try {
      renderPrices();
    } catch (e) {}
  });
}
function persist() {
  st.savedAt = Date.now();
  dirtyCloud = true;
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try {
      localStorage.setItem(LS, JSON.stringify(st));
    } catch (e) {}
  }, 300);
  saveUI();
  pxSoon();
  deskBackup();
}
const item = id => st.items.find(i => i.id === id);
const pool = () => st.pools.find(p => p.id === st.pool) || st.pools[0];

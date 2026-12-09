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
const PXW =
  'data:image/webp;base64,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';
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
    const it = id === 'omen-of-whittling' ? { name: n, icon: PXW } : item(id) || { name: n, icon: 'n:' + id };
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

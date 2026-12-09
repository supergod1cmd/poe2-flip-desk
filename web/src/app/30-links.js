/* ---------- Links: which prices move together, opposite, or one day after another ---------- */
/* Daily changes are compared after removing what every item did that day (the market move), so a general Exalted
   inflation does not make everything look linked. A link is kept only if it shows up in several leagues, not just one. */
function lkCompute(kind) {
  const db = TR.db;
  const key = 'r2|' + kind + '|' + db.t + '|' + (db.sel.c || []).length + '|' + (db.sel.u || []).length;
  if (TR.links && TR.links.key === key) return TR.links;
  const ids = [
    ...new Set(kind === 'b' ? [...(db.sel.c || []), ...(db.sel.u || [])] : db.sel[kind] || [])
  ].filter(id => id !== TR_DV || kind !== 'u');
  const Ls = [db.cur, ...(db.prev || [])].filter(L => db.hist[L]);
  const per = {};
  for (const L of Ls) {
    const R = {};
    let maxD = 0;
    for (const id of ids) {
      const s = trSeries(L, id, false);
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
      const v = [];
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
  const rk = v => {
    const ix = v.map((x, i) => i).sort((i, j) => v[i] - v[j]),
      r = new Float64Array(v.length);
    for (let i = 0; i < ix.length;) {
      let j = i;
      while (j + 1 < ix.length && v[ix[j + 1]] === v[ix[i]]) j++;
      for (let k = i; k <= j; k++) r[ix[k]] = (i + j) / 2;
      i = j + 1;
    }
    return r;
  };
  const C = (a, b, lag) => {
    const X = [],
      Y = [];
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
  const out = [];
  const list = ids.filter(id => Ls.some(L => per[L][id]));
  for (let i = 0; i < list.length; i++)
    for (let j = 0; j < list.length; j++) {
      if (i === j) continue;
      const a = list[i],
        b = list[j];
      const same = [],
        lead = [];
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
  return (TR.links = { key, out, Ls });
}
function renderLinks() {
  const el = $('#lkBody');
  if (!el || view() !== 'links') return;
  const kind = st.lkK || 'c',
    type = st.lkT || 'tog',
    thr = st.lkR || 0.4,
    need = st.lkN || 'all';
  const db = TR.db;
  const head = $('#lkHead');
  if (head)
    head.innerHTML = `<p class="mute" style="margin:0;max-width:90ch">Pairs whose prices moved <b>together</b>, <b>opposite</b>, or where one moved <b>a day before</b> the other — checked separately in every league, after removing the move the whole market made that day. A pair only shows when it held in several leagues, because with hundreds of items some pairs line up once by pure chance. Strength is a rank correlation, so one huge spike day can’t make a link on its own.</p>
  <div class="bar" style="margin:10px 0 0"><span class="seg">${[
    ['c', 'Currencies'],
    ['u', 'Uniques'],
    ['b', 'Both']
  ]
    .map(([k, l]) => `<button data-act="lkK" data-v="${k}" aria-pressed="${kind === k}">${l}</button>`)
    .join('')}</span><span class="seg">${[
    ['tog', 'Rise & fall together'],
    ['opp', 'Move opposite'],
    ['lead', 'One leads, a day later']
  ]
    .map(([k, l]) => `<button data-act="lkT" data-v="${k}" aria-pressed="${type === k}">${l}</button>`)
    .join('')}</span>
   <span class="small mute">Strength</span><span class="seg">${[0.3, 0.4, 0.5, 0.7].map(k => `<button data-act="lkR" data-v="${k}" aria-pressed="${thr === k}">${k}</button>`).join('')}</span><span class="small mute">Leagues</span><span class="seg">${[
     ['all', 'every one'],
     ['most', 'all but one']
   ]
     .map(([k, l]) => `<button data-act="lkN" data-v="${k}" aria-pressed="${need === k}">${l}</button>`)
     .join('')}</span></div>`;
  if (!db || !db.listT || !(db.listT.c || db.listT.u)) {
    el.innerHTML =
      '<p class="mute empty">Load the history on the Trends tab first — Links uses the same data.</p>';
    return;
  }
  if (kind !== 'b' && !db.listT[kind]) {
    el.innerHTML = `<p class="mute empty">Load ${kind === 'u' ? 'uniques' : 'currencies'} on the Trends tab first.</p>`;
    return;
  }
  el.innerHTML = '<p class="small dim">Working out every pair…</p>';
  setTimeout(() => {
    const Lk = lkCompute(kind);
    const q = normName(TR.lq || '');
    const ok = x => {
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
    let L = Lk.out.filter(x => (type === 'lead' ? x.t === 'lead' : x.t === 'same') && ok(x));
    if (q) L = L.filter(x => normName(trName(x.a)).includes(q) || normName(trName(x.b)).includes(q));
    L.forEach(x => {
      x.m = x.per.reduce((s, p) => s + p.r, 0) / x.per.length;
    });
    L.sort((x, y) => y.per.length - x.per.length || Math.abs(y.m) - Math.abs(x.m));
    const total = L.length;
    L = L.slice(0, st.lkShown || 60);
    const cell = id => {
      const it = trItem(id);
      return `${icon(it, 20)} <b>${esc(trName(id))}</b>`;
    };
    const rel = x =>
      x.t === 'lead'
        ? x.m > 0
          ? '<span class="dim">moves → next day</span> <span class="pos">same way</span>'
          : '<span class="dim">moves → next day</span> <span class="neg">the other way</span>'
        : x.m > 0
          ? '<span class="pos">rise and fall together</span>'
          : '<span class="neg">move opposite</span>';
    el.innerHTML = `<input id="lkQ" class="dataq" placeholder="Show links for… (type a name)" value="${esc(TR.lq || '')}" autocomplete="off" aria-label="Filter by item">
   ${L.length ? `<div class="trlinks">${L.map(x => `<div class="trl">${cell(x.a)} ${rel(x)} ${cell(x.b)}<span class="sp"></span><span class="small"><b>${x.m.toFixed(2)}</b></span> <span class="small dim">${x.per.map(p => `<span title="${esc(p.L)}: ${p.n} days">${esc(trShort(p.L))} ${p.r.toFixed(2)}</span>`).join(' · ')}</span></div>`).join('')}</div>` : '<p class="mute empty">No pair passes these settings. Try a lower strength or “all but one”.</p>'}
   <div class="bar" style="margin-top:6px"><span class="small dim">Showing ${fnum(L.length, 0)} of ${fnum(total, 0)}</span>${total > L.length ? '<button class="btn sm" data-act="lkMore">Show 60 more</button>' : ''}</div>
   <details class="adv" style="margin-top:10px"><summary>How to read this</summary><p class="small mute" style="max-width:90ch">The number is the correlation of the two items' daily price changes (1 = always the same way, −1 = always opposite, 0 = no link), averaged over the leagues; the small numbers are each league on its own. “One leads” compares one item's change on a day with the other's the next day — the first item is the early signal. A correlation says the prices moved alike, not why; two items can share a cause (a patch, a build going popular) without one driving the other.</p></details>`;
    const qi = $('#lkQ');
    if (qi && document.activeElement !== qi && TR.lqFocus) {
      qi.focus();
      qi.setSelectionRange(qi.value.length, qi.value.length);
    }
  }, 30);
}

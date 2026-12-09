/* ---------- the Trends tab ---------- */
const trName = id => {
  const x = TR.db && TR.db.items[id];
  return x ? cleanName(x.n) : id === '291' ? 'Divine Orb' : id === '287' ? 'Chaos Orb' : '#' + id;
};
const trItem = id => {
  const nm = trName(id);
  const own = st.items.find(i => normName(i.name) === normName(nm));
  if (own) return own;
  const x = TR.db && TR.db.items[id];
  return { id: slug(nm), name: nm, img: x ? iconPathOf(x.i) : '' };
};
const trPct = lg =>
  isFinite(lg)
    ? (lg >= 0 ? '+' : '−') + Math.abs((Math.exp(lg) - 1) * 100).toFixed(Math.abs(lg) < 0.1 ? 1 : 0) + '%'
    : '—';
const trDate = (L, d) => {
  const s = TR.db.leagues[L] && TR.db.leagues[L].start;
  if (!s) return '';
  const t = new Date(Date.parse(s + 'T00:00:00Z') + d * 864e5);
  return t.toISOString().slice(0, 10);
};
function trChart(r, h, inDiv) {
  const S = r.S,
    D = r.d,
    cur = TR.db.cur,
    x0 = Math.max(0, D - 28),
    x1 = D + h,
    W = 540,
    Lg = 50,
    Rg = 64,
    T = 10,
    PH = 160,
    HT = T + PH + 30;
  const cx = d => Lg + ((d - x0) / (x1 - x0)) * (W - Lg - Rg);
  const lines = [];
  const now = r.now;
  (TR.db.prev || []).forEach((n, i) => {
    const P = S[n];
    const a = P && near(P, D);
    if (!(a > 0)) return;
    const k = now / a;
    const pts = [];
    for (let d = x0; d <= x1; d++) if (P[d] > 0) pts.push([d, P[d] * k]);
    if (pts.length > 1) lines.push({ n, pts, c: TR_COL[i % 5] });
  });
  const curP = [];
  for (let d = x0; d <= D; d++) if (S[cur][d] > 0) curP.push([d, S[cur][d]]);
  const f = r.f;
  if (!f) return '';
  const fc = [
      [D, now],
      [x1, now * Math.exp(f.mv)]
    ],
    band = [now * Math.exp(f.lo), now * Math.exp(f.hi)];
  const all = [...curP, ...fc, ...lines.flatMap(l => l.pts)]
    .map(p => p[1])
    .concat(band)
    .filter(v => v > 0);
  let lo = Math.min(...all),
    hi = Math.max(...all);
  if (hi / lo < 1.04) {
    const m = Math.sqrt(hi * lo);
    lo = m / 1.03;
    hi = m * 1.03;
  }
  const lL = Math.log(lo),
    lH = Math.log(hi),
    pad = (lH - lL) * 0.08;
  const y = v => T + PH - ((Math.log(v) - lL + pad) / (lH - lL + 2 * pad)) * PH;
  const path = pts =>
    pts.map((p, i) => (i ? 'L' : 'M') + cx(p[0]).toFixed(1) + ',' + y(p[1]).toFixed(1)).join(' ');
  let g = '';
  const labs = [];
  g += `<rect x="${cx(D)}" y="${T}" width="${cx(x1) - cx(D)}" height="${PH}" fill="var(--hl)" fill-opacity=".025"/><line x1="${cx(D)}" x2="${cx(D)}" y1="${T}" y2="${T + PH}" stroke="var(--line)"/>`;
  g += `<path d="M${cx(D)},${y(now)} L${cx(x1)},${y(band[1])} L${cx(x1)},${y(band[0])} Z" fill="var(--gold)" fill-opacity=".12"/>`;
  lines.forEach(l => {
    g += `<path d="${path(l.pts)}" fill="none" stroke="${l.c}" stroke-width="1.3" stroke-opacity=".8"/>`;
    labs.push({ y: y(l.pts[l.pts.length - 1][1]), c: l.c, t: esc(trShort(l.n)) });
  });
  g += `<path d="${path(curP)}" fill="none" stroke="var(--ink)" stroke-width="2.2"/><path d="${path(fc)}" fill="none" stroke="var(--gold)" stroke-width="2" stroke-dasharray="5 4"/><circle cx="${cx(D)}" cy="${y(now)}" r="3" fill="var(--ink)"/>`;
  labs.push({ y: y(fc[1][1]), c: 'var(--gold)', t: trPct(f.mv), b: 1 });
  labs.sort((a, b) => a.y - b.y);
  for (let i = 1; i < labs.length; i++) if (labs[i].y - labs[i - 1].y < 11) labs[i].y = labs[i - 1].y + 11;
  const over = labs.length ? labs[labs.length - 1].y - (T + PH) : 0;
  if (over > 0) labs.forEach(l => (l.y -= over));
  labs.forEach(l => {
    g += `<text x="${W - Rg + 6}" y="${l.y + 3}" fill="${l.c}" font-size="10"${l.b ? ' font-weight="700"' : ''}>${l.t}</text>`;
  });
  const u = inDiv ? 'div' : 'ex';
  g += `<text x="${Lg - 6}" y="${T + 8}" fill="var(--dim)" font-size="10" text-anchor="end">${fnum(Math.exp(lH + pad))} ${u}</text><text x="${Lg - 6}" y="${T + PH}" fill="var(--dim)" font-size="10" text-anchor="end">${fnum(Math.exp(lL - pad))} ${u}</text>`;
  g += `<text x="${cx(x0)}" y="${T + PH + 16}" fill="var(--dim)" font-size="10">day ${x0}</text><text x="${cx(D)}" y="${T + PH + 16}" fill="var(--ink)" font-size="10" text-anchor="middle">today · day ${D}</text><text x="${cx(x1)}" y="${T + PH + 16}" fill="var(--dim)" font-size="10" text-anchor="end">day ${x1}</text>`;
  return `<svg viewBox="0 0 ${W} ${HT}" class="trchart" role="img" aria-label="Price over the league days">${g}</svg><p class="small dim" style="margin:2px 0 0">Thick line: this league. Thin lines: earlier leagues on the same league days, scaled to today's price so only their shape counts. Gold: the expected path; the shaded area spans what the earlier leagues did.</p>`;
}
function trDetail(r, h, inDiv) {
  const u = inDiv ? 'div' : 'ex';
  const legs = (r.f ? r.f.legs : [])
    .map(
      l =>
        `<tr><td class="first"><b>${esc(l.n)}</b> <span class="dim small">${esc(trDate(l.n, r.d))}</span></td><td class="n">${fnum(l.a)} ${u}</td><td class="n">${fnum(l.b)} ${u}</td><td class="n"><b class="${l.mv > 0 ? 'pos' : 'neg'}">${trPct(l.mv)}</b></td><td class="n small dim">${isFinite(l.sim) ? Math.round(l.sim * 100) + '%' : '—'}</td></tr>`
    )
    .join('');
  return `<div class="trd">${trChart(r, h, inDiv)}<div class="scroll" style="margin-top:8px"><table class="stack simple" style="max-width:640px"><thead><tr><th>Earlier league (same day)</th><th class="n">Day ${r.d}</th><th class="n">Day ${r.d + h}</th><th class="n">Move</th><th class="n" title="How closely its 3 weeks before this day matched this league">Matched</th></tr></thead><tbody>${legs}</tbody></table></div>
  <p class="small dim" style="margin:6px 0 0">${r.it ? `Made on earlier days of this league, this forecast pointed the right way <b>${r.ih} of ${r.it}</b> times.` : 'Not enough days in this league yet to check the forecast against.'}</p></div>`;
}
const TR_SORT = [
  ['up', 'Biggest rise'],
  ['down', 'Biggest drop'],
  ['inv', 'Rose in every league (invest)'],
  ['sell', 'Fell in every league (sell)'],
  ['name', 'Name']
];
function trSorted(A, sort) {
  const rows = A.rows.filter(r => r.f);
  const k =
    { up: r => -r.f.mv, down: r => r.f.mv, inv: r => -r.f.lo, sell: r => r.f.hi, name: r => 0 }[sort] ||
    (r => -r.f.mv);
  let L =
    sort === 'inv'
      ? rows.filter(r => r.f.n >= 2 && r.f.up === r.f.n)
      : sort === 'sell'
        ? rows.filter(r => r.f.n >= 2 && r.f.down === r.f.n)
        : rows;
  L = L.slice().sort((a, b) => (sort === 'name' ? trName(a.id).localeCompare(trName(b.id)) : k(a) - k(b)));
  return L;
}
function renderTrends() {
  const el = $('#trBody');
  if (!el || view() !== 'trends') return;
  const h = st.trH || 7,
    inDiv = st.trU === 'div',
    kind = st.trK || 'c',
    sort = st.trS || 'up';
  const db = TR.db;
  if (db && db.listT && db.listT[kind] && !TR.busy) trAnalyse(kind, h, inDiv);
  const head = $('#trHead');
  if (head) {
    const prev = (db && db.prev) || [];
    const has = db && db.listT && db.listT[kind];
    head.innerHTML = `<p class="mute" style="margin:0;max-width:90ch">Each currency or unique on <b>the same league day</b> in earlier leagues: how it moved from this point on, whether every league agreed, and how often that would have been right in this league.</p>
  <div class="bar" style="margin:10px 0 0"><span class="seg">${[
    ['c', 'Currencies'],
    ['u', 'Uniques']
  ]
    .map(([k, l]) => `<button data-act="trK" data-v="${k}" aria-pressed="${kind === k}">${l}</button>`)
    .join(
      ''
    )}</span><span class="small mute">Look ahead</span><span class="seg">${[3, 7, 14].map(k => `<button data-act="trH" data-v="${k}" aria-pressed="${h === k}">${k} days</button>`).join('')}</span><span class="small mute">In</span><span class="seg">${[
    ['ex', 'Exalted'],
    ['div', 'Divine']
  ]
    .map(
      ([k, l]) =>
        `<button data-act="trU" data-v="${k}" aria-pressed="${(st.trU || 'ex') === k}">${l}</button>`
    )
    .join('')}</span>
   <label class="rate small">Sort <select id="trSort" style="min-height:36px;width:auto">${TR_SORT.map(([k, l]) => `<option value="${k}" ${sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><span class="sp"></span>${SC.mode === 'app' ? `<button class="btn sm${has ? '' : ' pri'}" data-act="trLoad" ${TR.busy ? 'disabled' : ''}>${has ? 'Update' : 'Load ' + (kind === 'u' ? 'uniques' : 'currencies')}</button>` : ''}</div>
  <div class="small dim" style="margin-top:6px">${SC.mode !== 'app' ? 'History loads in the desktop app (from poe2scout).' : TR.busy ? esc(TR.msg) : TR.msg ? '<span style="color:var(--warn)">' + esc(TR.msg) + '</span>' : has ? `<b>${esc(db.cur)}</b>, day ${TR.cache && TR.cache.D != null ? TR.cache.D : '…'} · compared with ${prev.map(n => `<span title="started ${esc(db.leagues[n].start)}">${esc(n)}</span>`).join(', ')} · daily prices from poe2scout · updated ${ago(db.t || db.listT[kind])}` : `Downloads each ${kind === 'u' ? 'unique' : 'currency'}’s daily price for this league and the earlier ones from poe2scout. The first time takes about ${kind === 'u' ? '5' : '10'} minutes (small files, ${kind === 'u' ? '~750' : '~1,250'} requests); then only this league is refreshed, once a day.`}</div>`;
  }
  if (!db || !db.listT || !db.listT[kind]) {
    el.innerHTML = '';
    return;
  }
  const A = trAnalyse(kind, h, inDiv);
  if (!A) {
    el.innerHTML = '<p class="mute empty">No history yet.</p>';
    return;
  }
  const q = normName(TR.q || '');
  let rows = trSorted(A, sort);
  if (q) rows = rows.filter(r => normName(trName(r.id)).includes(q));
  const total = rows.length;
  rows = rows.slice(0, TR.shown);
  const rec = A.tot
    ? `<div class="trrec"><b>${Math.round((A.hit / A.tot) * 100)}%</b> <span class="small mute">of ${fnum(A.tot, 0)} forecasts replayed on earlier days of ${esc(db.cur)} pointed the right way over ${h} days. 50% would be a coin flip.</span></div>`
    : '';
  const u = inDiv ? 'div' : 'ex';
  const prev = db.prev || [];
  const row = r => {
    const it = trItem(r.id),
      o = !!TR.open[r.id];
    const f = r.f;
    const x = db.items[r.id] || {};
    const chips = prev
      .map((n, i) => {
        const l = f.legs.find(l => l.n === n);
        return l
          ? `<span class="trc" title="${esc(n)}: ${fnum(l.a)} → ${fnum(l.b)} ${u}"><i style="background:${TR_COL[i % 5]}"></i>${esc(trShort(n))} <b class="${l.mv > 0.01 ? 'pos' : l.mv < -0.01 ? 'neg' : ''}">${trPct(l.mv)}</b></span>`
          : `<span class="trc dim" title="${esc(n)}: no price on these days"><i style="background:${TR_COL[i % 5]}"></i>${esc(trShort(n))} —</span>`;
      })
      .join('');
    const agr =
      f.n < 2
        ? '<span class="small dim">one league</span>'
        : f.up + f.down === 0
          ? '<span class="chip" title="Every earlier league stayed within 1%">flat</span>'
          : f.agree
            ? `<span class="chip ok" title="Every earlier league moved the same way over these days">${f.up === f.n ? f.n + '/' + f.n + ' up' : f.n + '/' + f.n + ' down'}</span>`
            : `<span class="chip" title="Earlier leagues disagree">${f.up} up · ${f.down} down</span>`;
    return `<tr class="lrw" data-act="trOpen" data-id="${esc(r.id)}"><td class="first"><div class="it">${icon(it, 24)}<div><div class="nm">${esc(trName(r.id))}</div>${x.b ? `<div class="small dim">${esc(x.b)}</div>` : ''}</div></div></td><td class="n" data-l="Now">${fnum(r.now)} ${u}</td>
   <td class="n" data-l="Next ${h} days"><b class="${f.mv > 0 ? 'pos' : 'neg'}">${trPct(f.mv)}</b><div class="small dim">${f.n < 2 ? '' : f.hi - f.lo > 0.01 ? trPct(f.lo) + ' to ' + trPct(f.hi) : 'same in all'}</div></td>
   <td data-l="Earlier leagues, same days"><div class="trcs">${chips}</div></td><td class="n" data-l="Agree">${agr}</td><td class="n" data-l="Right before">${r.it ? `${r.ih}/${r.it}` : '—'}</td><td class="n" data-l="Last 7 days">${trPct(r.mom)}</td><td class="n"><span class="tog" aria-hidden="true">${o ? '▴' : '▾'}</span></td></tr>${o ? `<tr class="det"><td colspan="8">${trDetail(r, h, inDiv)}</td></tr>` : ''}`;
  };
  /* search: items not analysed yet can be added */
  let extra = '';
  if (q && SC.mode === 'app') {
    const have = new Set(A.rows.map(r => r.id));
    const more = Object.entries(db.items)
      .filter(([id, x]) => x.k === kind && !have.has(id) && normName(x.n).includes(q))
      .slice(0, 6);
    if (more.length)
      extra = `<div class="small mute" style="margin:8px 0 4px">Not analysed yet:</div><div class="chips">${more.map(([id, x]) => `<button class="wchip" data-act="trOne" data-id="${esc(id)}">${esc(x.n)}${x.b ? ' <span class="dim">' + esc(x.b) + '</span>' : ''} <span class="gold">analyse</span></button>`).join('')}</div>`;
  }
  const why = `<details class="adv" style="margin-top:10px"><summary>Why these ${kind === 'u' ? 'uniques' : 'currencies'}? <span class="small dim">and what “4/4 up” means</span></summary><p class="small mute" style="max-width:90ch">The list holds the ${kind === 'u' ? '150 uniques' : '250 currencies'} traded most in ${esc(db.cur)} over the last week (on poe2scout), plus anything you add with search, and only those with a price on the same days of at least one earlier league. Thin markets jump around, so they are left out unless you ask for them. <b>“4/4 up”</b> means every earlier league with data rose over the same days; “3 up · 1 down” means they disagree. “Rose/Fell in every league” sorts by the weakest league, so the move at the top held even in the worst league.</p></details>`;
  el.innerHTML = `${rec}${rows.length ? `<div class="scroll"><table class="stack lt"><thead><tr><th>${kind === 'u' ? 'Unique' : 'Currency'}</th><th class="n">Now</th><th class="n">Next ${h} days</th><th>Earlier leagues, same days</th><th class="n">Agree</th><th class="n" title="How often this forecast pointed the right way earlier in this league">Right before</th><th class="n">Last 7 days</th><th></th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table></div>` : `<p class="mute empty">${sort === 'inv' ? 'Nothing rose in every earlier league over these days.' : sort === 'sell' ? 'Nothing fell in every earlier league over these days.' : 'Nothing matches.'}</p>`}
  <div class="bar" style="margin-top:6px"><span class="small dim">Showing ${fnum(rows.length, 0)} of ${fnum(total, 0)}</span>${total > rows.length ? `<button class="btn sm" data-act="trMore">Show 40 more</button><button class="btn sm ghost" data-act="trAll">Show all</button>` : ''}</div>${extra}${why}`;
}

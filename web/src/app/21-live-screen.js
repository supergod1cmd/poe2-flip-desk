/* ---------- the Live screen ---------- */
function liveFlips() {
  const out = [];
  const r = R(),
    rt = st.rates.ts || {},
    rs = st.rates.src || {};
  for (const it of st.items) {
    if ([EXID, CHID, DVID].includes(it.id) || it.example) continue;
    const f = flipCalc(it);
    if (!f.best) continue;
    const k = f.best.k,
      ts = it.ts || {};
    const sk = m => (st.spread && pair(it, m, 's') ? m + 's' : m + 'b');
    const keys = k === 'e2c' ? ['exb', sk('c')] : ['cb', sk('ex')];
    const tt = keys.map(x => ts[x] || 0).concat([rt.c || 0]);
    out.push({
      type: 'item',
      it,
      k,
      m: f.best.m,
      P: plan(it, k),
      t: Math.min(...tt),
      typed: tt.some(x => !x)
    });
  }
  for (const rc of st.recipes) {
    if (rc.flip === false) continue;
    const ids = [...rc.inputs, ...rc.outputs].map(x => item(x.id)).filter(Boolean);
    if (ids.some(i => i.example)) continue;
    const b = rfBest(rfAll(rc));
    if (!b) continue;
    const tt = ids.map(it => Math.max(0, ...Object.values(it.ts || {})));
    out.push({ type: 'rec', rc, m: b.exact, P: b, t: Math.min(...tt), typed: tt.some(x => !x) });
  }
  return out.sort((a, b) => b.m - a.m);
}
const ageChip = (t, typed) =>
  typed && !t
    ? '<span class="age none">typed</span>'
    : `<span class="age ${freshK(t)}">${t ? age(t) : '—'}</span>`;
function renderLive() {
  if (!st.liveTab) st.liveTab = 'flips';
  renderLiveBar();
  renderLiveProps();
  $$('#liveTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === st.liveTab));
  $('#liveFlips').hidden = st.liveTab !== 'flips';
  $('#liveMM').hidden = st.liveTab !== 'mm';
  if (st.liveTab === 'mm') {
    renderMM();
    ggMaybe();
  } else renderLiveBoards();
}
function renderLiveBar() {
  const el = $('#liveBar');
  if (!el) return;
  const r = R(),
    m = st.refMeta || {};
  let s,
    btn = '';
  if (SC.mode === 'web') {
    s = '<span class="dot"></span><span>Reading the exchange works in the desktop app.</span>';
    if (SC.install === 'available')
      btn = '<button class="btn sm pri" data-act="liveInstall">Install as app</button>';
  } else if (SC.mode === 'nowin')
    s = '<span class="dot bad"></span><span>Reading the exchange needs Windows.</span>';
  else if (SC.mode === 'needperm') {
    s = '<span class="dot warn"></span><span>Allow screen reading and the hotkey once.</span>';
    btn = '<button class="btn sm pri" data-act="scanStart">Turn on</button>';
  } else {
    const ready = SC.w && SC.hello && SC.hello.ocr;
    s = SC.busy
      ? '<span class="dot warn"></span><span>Reading…</span>'
      : ready
        ? `<span class="dot ok"></span><span>Press ${kbd(SC.hot || st.scan.hotkey)} on the Currency Exchange</span>`
        : SC.w
          ? '<span class="dot warn"></span><span>Starting…</span>'
          : '<span class="dot bad"></span><span>Stopped</span>';
    if (!SC.w && !SC.busy) btn = '<button class="btn sm" data-act="scanRestart">Restart</button>';
  }
  const msg =
    SC.shareErr && !(SC.msg && Date.now() - SC.msg.t < 30000)
      ? `<div class="lmsg bad">${esc(SC.shareErr)}</div>`
      : SC.msg && Date.now() - SC.msg.t < 30000
        ? `<div class="lmsg${SC.msg.bad ? ' bad' : ''}">${esc(SC.msg.text)}${SC.msg.bad && st.log[0] && st.log[0].file && SC.mode === 'app' ? ` <button class="linkb" data-act="logOpen" data-id="0">See the capture</button> · <button class="linkb" data-act="zonesOpen" data-f="${esc(st.log[0].file)}">Mark reading areas</button>` : ''}</div>`
        : SC.err
          ? `<div class="lmsg bad">${esc(SC.err)}</div>`
          : '';
  const info = [
    r.s > 0 ? `1 c = ${fnum(r.s)} ex` : '',
    num(st.rates.divEx) > 0 ? `1 div = ${fnum(num(st.rates.divEx))} ex` : '',
    st.ninja.use === false ? '' : SC.ninjaBusy ? 'prices updating…' : m.t ? 'prices ' + ago(m.t) : '',
    SC.shareErr ? '' : shareInfo()
  ]
    .filter(Boolean)
    .join(' · ');
  el.innerHTML = `<div class="lrow1"><div class="lstat">${s}${btn}</div><span class="sp"></span><span class="small mute">${esc(info)}</span><button class="btn sm ghost" data-act="liveSettings">Settings</button></div>${msg}`;
}
function nameSel(p, k) {
  const v = p[k];
  p.ns = p.ns || {};
  const open = p.ns[k] || !v.id;
  const it = v.id ? item(v.id) : null;
  const key = p.pid + '|' + k;
  if (!open)
    return `<button class="nmb" data-act="nsOpen" data-k="${key}" title="Change">${esc(it ? it.name : v.name)}<span class="dim"> ▾</span></button>`;
  const q = p.ns[k + 'q'] != null ? p.ns[k + 'q'] : v.id ? '' : v.read || '';
  return `<div class="ns">${v.id ? '' : v.nw ? `<div class="small" style="color:var(--warn)">New currency: “${esc(v.name)}” <button class="linkb" data-act="nsOpen" data-k="${key}">change</button></div>` : `<div class="small" style="color:var(--warn)">Not recognised${v.read ? `: “${esc(v.read)}”` : ''} — pick it below</div>`}
  ${v.nw ? '' : `<input data-nsq="${key}" value="${esc(q)}" placeholder="Search currencies…" autocomplete="off" spellcheck="false" aria-label="Search currencies"><div class="nsl" data-nsl="${key}">${nsList(p, k, q)}</div>`}${v.id && !v.nw ? `<button class="linkb small" data-act="nsClose" data-k="${key}">cancel</button>` : ''}</div>`;
}
const okR = r => r && r[0] > 0 && r[1] > 0;
function effP(p) {
  const rows = a => (a || []).filter(okR).map(r => [r[0], r[1], r[2] > 0 ? r[2] : 0]);
  return { A: rows(p.A), C: rows(p.C), mr: okR(p.mr) ? [p.mr[0], p.mr[1]] : null };
}
function propPrev(p) {
  const v = x => x.id || (x.nw && x.name ? 'new:' + x.name : '');
  return previewText(effP(p), v(p.want), v(p.have));
}
/* the best price has little stock behind it compared with the next one: it will be gone soon and the price moves */
const thinRows = rows => {
  const r = (rows || []).filter(okR);
  return r.length > 1 && r[0][2] > 0 && r[1][2] > 0 && r[0][2] < r[1][2] * 0.15;
};
function propHTML(p) {
  const ic = v => (v.id ? item(v.id) : { name: v.read || '?' });
  const inp = (k, i, j, v, cl) =>
    `<input class="${cl || ''}" data-pe="${p.pid}|${k}|${i}|${j}" value="${v > 0 ? esc(j === 2 ? String(Math.round(v)) : tidy(v)) : ''}" inputmode="decimal" aria-label="${k} row ${i + 1}">`;
  const lad = (k, lab, sub, unit) => {
    const rows = p[k] || [];
    const th = thinRows(rows);
    return `<div class="lad"><div class="lad-h"><b>${lab}</b> <span class="small dim">${sub}</span></div>${rows.length ? rows.map((r, i) => `<div class="lr${i === 0 && th ? ' thin' : ''}${okR(r) ? '' : ' miss'}"><span class="rx">${inp(k, i, 0, r[0])}<span class="co">:</span>${inp(k, i, 1, r[1])}</span>${inp(k, i, 2, r[2], r[2] > 0 ? 'pst' : 'pst bad')}${icon(unit, 16)}${i === 0 && th ? '<span class="tw" title="Little stock at the best price">⚠</span>' : ''}</div>`).join('') : '<div class="small dim">not read — hold Alt while pressing the hotkey</div>'}</div>`;
  };
  const missN = [...(p.A || []), ...(p.C || [])].filter(r => !okR(r)).length;
  const warn = [
    ['A', p.want],
    ['C', p.have]
  ]
    .map(([k, u]) => {
      const r = (p[k] || []).filter(okR);
      if (!thinRows(r)) return '';
      return `Only ${fnum(r[0][2], 0)} ${esc((ic(u).name || '').replace(/ Orb$/, ''))} at ${fnum(r[0][0])} : ${fnum(r[0][1])} in ${k === 'A' ? 'Available' : 'Competing'} — after that it is ${fnum(r[1][0])} : ${fnum(r[1][1])}.`;
    })
    .filter(Boolean);
  return `<div class="card prop"><div class="prow"><div class="pslot">${icon(ic(p.want), 30)}${nameSel(p, 'want')}</div><span class="gold arrow">⇄</span><div class="pslot">${icon(ic(p.have), 30)}${nameSel(p, 'have')}</div><span class="sp"></span><span class="small dim">${ago(p.t)}</span></div>
  <div class="pe" style="margin-top:10px"><span class="pl">Market</span><span class="rx">${inp('mr', 0, 0, p.mr && p.mr[0])}<span class="co">:</span>${inp('mr', 0, 1, p.mr && p.mr[1])}</span><span class="small dim">I want : I have — fix any number that was misread</span></div>
  <div class="lads">${lad('A', 'Available', 'fills now', ic(p.want))}${lad('C', 'Competing', 'orders like yours', ic(p.have))}</div>
  ${warn.length ? `<div class="tline">⚠ ${warn.join(' ')}</div>` : ''}${missN ? `<div class="tline bad">${missN} ratio${missN > 1 ? 's' : ''} could not be read (red) — type ${missN > 1 ? 'them' : 'it'} in, or ${missN > 1 ? 'they are' : 'it is'} left out.</div>` : ''}
  <div class="small mute" data-prev="${p.pid}">${esc(propPrev(p))}</div>
  <div class="bar" style="margin:10px 0 0"><button class="btn pri" data-act="propOk" data-id="${p.pid}">Save</button><button class="btn ghost" data-act="propDrop" data-id="${p.pid}">Discard</button><span class="sp"></span>${SC.mode === 'app' && p.file ? `<button class="btn sm ghost" data-act="zonesOpen" data-f="${esc(p.file)}">Mark reading areas</button>` : ''}</div></div>`;
}
function renderLiveProps() {
  const el = $('#liveProps');
  if (el) el.innerHTML = SC.pending.map(propHTML).join('');
}

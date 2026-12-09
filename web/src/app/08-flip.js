/* ---------- flip ---------- */
function flipCalc(it) {
  const r = R();
  const aE = each(it, 'ex', 'buy'),
    bE = each(it, 'ex', 'sell'),
    aC = each(it, 'c', 'buy'),
    bC = each(it, 'c', 'sell');
  const out = { routes: [], aE, bE, aC, bC };
  if (aE > 0 && bC > 0 && r.s > 0) out.routes.push({ k: 'e2c', m: (bC * r.s) / aE });
  if (aC > 0 && bE > 0 && r.b > 0) out.routes.push({ k: 'c2e', m: bE / r.b / aC });
  out.best = out.routes.slice().sort((a, b) => b.m - a.m)[0];
  if (st.spread) {
    if (aE > bE && bE > 0) out.mkE = aE / bE;
    if (aC > bC && bC > 0) out.mkC = aC / bC;
  }
  out.implied = aC > 0 ? aC * r.m : NaN;
  return out;
}
const CURI = m =>
  m === 'ex'
    ? item('exalted-orb') || EXI
    : m === 'div'
      ? item('divine-orb') || DVI
      : item('chaos-orb') || CHI;
/* one exchange ratio box: [icon] want : have [icon], exactly like the Market Ratio */
function rbox(it, m, k, lab) {
  const a = (it.r && it.r[m] && it.r[m][k]) || ['', '', ''];
  const cur = CURI(m),
    id = esc(it.id),
    buy = k === 'b';
  const L = buy ? it : cur,
    Rr = buy ? cur : it;
  const rf = refEx(it),
    rfP = rf > 0 ? (m === 'ex' ? rf : m === 'div' ? rf / divEx() : rf / R().m) : NaN;
  const ph =
    k === 's'
      ? (() => {
          const b = pair(it, m, 'b');
          return b ? [tidy(b.h), tidy(b.w)] : rfP > 0 ? sellPair(rfP).slice(0, 2) : ['', ''];
        })()
      : rfP > 0 && it.id !== (m === 'ex' ? EXID : m === 'div' ? DVID : CHID)
        ? buyPair(rfP).slice(0, 2)
        : ['', ''];
  const tsv = it.ts && it.ts[m + k],
    srcv = it.src && it.src[m + k];
  const tip =
    `I want ${esc(L.name)} : I have ${esc(Rr.name)}` +
    (tsv
      ? ` · ${srcv === 'typed' ? 'typed' : srcv === 'market' ? 'Market Ratio read' : 'read from the exchange'} ${ago(tsv)}`
      : rfP > 0 && !(num(a[0]) > 0)
        ? ' · grey = hourly price (poe.ninja)'
        : '');
  return `<div class="rx${tsv && srcv !== 'typed' ? ' scanned' : ''}" title="${tip}">${lab ? `<span class="rl">${lab}</span>` : ''}${icon(L, 22)}<input data-b="x|${id}|${m}|${k}|0" value="${esc(a[0])}" placeholder="${esc(ph[0])}" inputmode="decimal" aria-label="I want ${esc(L.name)}"><span class="co">:</span><input data-b="x|${id}|${m}|${k}|1" value="${esc(a[1])}" placeholder="${esc(ph[1])}" inputmode="decimal" aria-label="I have ${esc(Rr.name)}">${icon(Rr, 22)}</div>`;
}
function market(it, m) {
  return st.spread ? rbox(it, m, 'b', 'buy') + rbox(it, m, 's', 'sell') : rbox(it, m, 'b');
}
function renderFlip() {
  if (!$('#flipT')) return;
  $('#spreadBtn').setAttribute('aria-pressed', st.spread);
  $('#onlyPosBtn').setAttribute('aria-pressed', st.onlyPos);
  $('#flipSort').value = st.sort;
  $('#exNote').innerHTML = st.items.some(i => i.example)
    ? `<div class="note"><b>Starter ratios on this tab are made-up examples</b> so you can see the maths. Replace them with the Market Ratio the in-game exchange shows. (Catalyst prices on the reforge tab are a real snapshot: 28 Nov 2026, Forbidden Rites, from farmofexile and poe.ninja.) <button class="btn sm" data-act="clearEx">Clear example prices</button></div>`
    : '';
  const rows = st.items.filter(i => i.watch);
  const mOf = it => {
    const b = flipCalc(it).best;
    return b ? b.m : -1;
  };
  const gOf = it => {
    const b = flipCalc(it).best;
    if (!b) return -1e9;
    const P = plan(it, b.k);
    return P && !P.err && isFinite(perK(P.profitEx, P.gold)) ? perK(P.profitEx, P.gold) : -1e9;
  };
  if (st.sort === 'm') rows.sort((a, b) => mOf(b) - mOf(a));
  else if (st.sort === 'g') rows.sort((a, b) => gOf(b) - gOf(a));
  else rows.sort((a, b) => a.name.localeCompare(b.name));
  let h = `<thead><tr><th>Currency</th><th>Exalted market <span class="dim">I want : I have</span></th><th>Chaos market <span class="dim">I want : I have</span></th><th class="n">Each, in ${UL[st.unit]}</th><th>Best route</th><th class="n">Margin</th><th class="n">Profit / trade</th><th></th></tr></thead><tbody>`;
  if (!rows.length)
    h += `<tr><td colspan="8" class="mute">No currencies yet. Use “+ Add currency”.</td></tr>`;
  for (const it of rows) {
    const id = esc(it.id),
      o = st.open['f' + it.id];
    h += `<tr data-row="${id}"><td class="first"><div class="it">${icon(it, 34)}<div><div class="nm">${esc(it.name)}</div><div class="small dim">${goldOf(it) ? fnum(goldOf(it), 0) + ' gold each to receive' : ''}</div></div></div></td>
  <td data-l="Exalted market">${market(it, 'ex')}</td><td data-l="Chaos market">${market(it, 'c')}</td>
  <td class="n" data-l="Each" data-c="imp"></td><td data-l="Best route" data-c="route"></td><td class="n" data-l="Margin" data-c="m"></td><td class="n" data-l="Profit / trade" data-c="p"></td>
  <td class="n"><button class="tog" data-act="openFlip" data-id="${id}" aria-expanded="${!!o}" title="Orders to place">${o ? '▴' : '▾'}</button><button class="x" data-act="unwatch" data-id="${id}" title="Remove from list">×</button></td></tr>`;
    if (o)
      h += `<tr class="det" data-det="${id}"><td colspan="8"><div data-c="det"></div>${stockInputs(it)}</td></tr>`;
  }
  $('#flipT').innerHTML = h + '</tbody>';
  renderRF();
  calcFlip();
}
function stockInputs(it) {
  const id = esc(it.id);
  const f = (m, k, lab) =>
    `<label class="rate small">${lab} <input data-b="x|${id}|${m}|${k}|2" value="${esc((it.r[m][k] || [])[2] || '')}" placeholder="any" inputmode="numeric" style="width:84px"></label>`;
  return `<div class="small mute" style="margin-top:12px">Stock at these ratios (from the Market Ratio tooltip, optional — caps the trade):</div><div class="bar" style="margin:6px 0 0">${f('ex', 'b', 'Ex market, ' + esc(it.name) + ' for sale')}${f('ex', 's', 'Ex market, Exalted on offer')}${f('c', 'b', 'Chaos market, ' + esc(it.name) + ' for sale')}${f('c', 's', 'Chaos market, Chaos on offer')}</div>`;
}
function calcFlip() {
  if (!$('#flipT')) return;
  let best = null;
  for (const tr of $$('#flipT tr[data-row]')) {
    const it = item(tr.dataset.row);
    if (!it) continue;
    const f = flipCalc(it);
    const set = (k, v) => {
      const c = tr.querySelector(`[data-c="${k}"]`);
      if (c) c.innerHTML = v;
    };
    set(
      'imp',
      `<div class="small">${isFinite(f.aE) ? 'Ex mkt ' + fnum(toU(f.aE)) : '<span class="dim">Ex mkt —</span>'}</div><div class="small">${isFinite(f.aC) ? 'C mkt ' + fnum(toU(f.aC * R().m)) : '<span class="dim">C mkt —</span>'}</div>`
    );
    if (f.best) {
      const b = f.best,
        P = plan(it, b.k);
      set(
        'route',
        `<span class="route">${b.k === 'e2c' ? 'Buy with <b>Ex</b> → sell for <b>Chaos</b>' : 'Buy with <b>Chaos</b> → sell for <b>Ex</b>'}</span>`
      );
      set('m', `<span class="margin ${cls(b.m)}">${pct(b.m)}</span>`);
      set(
        'p',
        P && !P.err
          ? `<span class="${cls(P.m)}">${money(P.profitEx, 1)}</span><div class="small dim">${fnum(P.gold, 0)} gold · ${isFinite(perK(P.profitEx, P.gold)) ? money(perK(P.profitEx, P.gold), 1) + ' / 1k' : '—'}</div>${P.loss > 0.005 ? `<div class="small" style="color:var(--warn)">rounding −${(P.loss * 100).toFixed(1)}%</div>` : ''}`
          : `<span class="small dim">${P && P.err ? 'trade too small' : ''}</span>`
      );
      if (!best || b.m > best.f.best.m) best = { it, f, P };
    } else {
      set('route', '<span class="dim small">needs an Ex and a Chaos ratio</span>');
      set('m', '');
      set('p', '');
    }
    const show = !st.onlyPos || (f.best && f.best.m > 1);
    tr.hidden = !show;
    const d = $(`#flipT tr[data-det="${CSS.escape(it.id)}"]`);
    if (d) {
      d.hidden = !show;
      const c = d.querySelector('[data-c=det]');
      if (c) c.innerHTML = flipDetail(it, f);
    }
  }
  const rb = calcRF();
  flipHero(best, rb);
}
/* one order: spend at most `budget` of what you have at market `rate` (want per 1 have).
   Prefer exact multiples of the ratio's whole-number step [W want : H have]; otherwise round to the closest order that still fills now. */
function order(budget, rate, W, H, maxWant) {
  budget = Math.floor(budget + 1e-9);
  if (budget < 1 || !(rate > 0)) return { want: 0, have: 0 };
  const cap = maxWant > 0 ? maxWant : Infinity;
  const k = Math.min(Math.floor(budget / H), Math.floor(cap / W));
  if (k >= 1 && W * H <= 1e9) return { want: k * W, have: k * H, exact: true };
  const want = Math.min(Math.floor(budget * rate + 1e-9), Math.floor(cap));
  if (want < 1) return { want: 0, have: 0 };
  return { want, have: Math.min(budget, Math.ceil(want / rate - 1e-9)), exact: false };
}
function sellPairOf(it, m) {
  if (st.spread) {
    const s = pair(it, m, 's');
    if (s) return s;
  }
  const q = pair(it, m, 'b');
  return q ? { w: q.h, h: q.w } : null;
}
/* Integer order planner: the three orders you would actually type into the exchange.
   Gold is charged per unit on the "I want" side. */
function plan(it, k) {
  const r = R();
  const c1 = k === 'e2c' ? 'ex' : 'c',
    c2 = k === 'e2c' ? 'c' : 'ex';
  const I1 = CURI(c1),
    I2 = CURI(c2);
  const bp = pair(it, c1, 'b'),
    sp = sellPairOf(it, c2);
  if (!bp || !sp || !(r.s > 0 && r.b > 0)) return null;
  const buyP = bp.h / bp.w,
    sellP = sp.w / sp.h,
    conv = c2 === 'c' ? r.s : 1 / r.b;
  const B = bankEx();
  const start = c1 === 'ex' ? B : B / r.b;
  const warn = [];
  const raw = (m, kk) => num((it.r[m][kk] || [])[2]);
  const [bW, bH] = rat(bp.w, bp.h),
    [sW, sH] = rat(sp.w, sp.h),
    [cW, cH] = c2 === 'c' ? rat(r.s, 1) : rat(1, r.b);
  const sb = raw(c1, 'b'),
    o1 = order(start, 1 / buyP, bW, bH, sb);
  if (sb > 0 && o1.want >= sb)
    warn.push(`Only ${fnum(sb, 0)} ${it.name} listed at the buy ratio, so the trade is capped there.`);
  if (o1.want < 1)
    return {
      err: `Trade size is too small: one ${it.name} costs ${fnum(buyP)} ${c1 === 'ex' ? 'Exalted' : 'Chaos'} and orders are whole items.`
    };
  const ss = raw(c2, st.spread && pair(it, c2, 's') ? 's' : 'b'),
    o2 = order(o1.want, sellP, sW, sH, st.spread ? raw(c2, 's') : NaN);
  if (st.spread && raw(c2, 's') > 0 && o2.want >= raw(c2, 's'))
    warn.push(
      `Only ${fnum(raw(c2, 's'), 0)} ${I2.name} on offer at the sell ratio; unsold items stay with you.`
    );
  if (o2.want < 1)
    return {
      err: `Trade size is too small: ${fnum(1 / sellP)} ${it.name} are needed for 1 ${I2.name}. Raise the trade size.`
    };
  const o3 = order(o2.want, conv, cW, cH);
  const leftItems = o1.want - o2.have,
    left2 = o2.want - o3.have;
  const leftVal = leftItems * sellP * conv + left2 * conv,
    end = o3.want + leftVal,
    profit = end - o1.have;
  const exact = (sellP * conv) / buyP,
    loss = 1 - end / o1.have / exact;
  if (loss > 0.005) {
    const l1 = o1.exact ? 0 : 1 - (o1.want / o1.have) * buyP,
      l2 = o2.exact ? 0 : 1 - o2.want / o2.have / sellP,
      l3 = o3.exact || !o3.have ? 0 : 1 - o3.want / o3.have / conv;
    const w =
      l3 > l1 && l3 > l2
        ? [cW, cH, I1.name, I2.name, 'convert-back']
        : l1 >= l2
          ? [bW, bH, it.name, I1.name, 'buy']
          : [sW, sH, I2.name, it.name, 'sell'];
    warn.unshift(
      `Whole-item rounding costs ${(loss * 100).toFixed(1)}% at this trade size. The ${w[4]} ratio only fills exactly in steps of ${fnum(w[0], 0)} ${w[2]} : ${fnum(w[1], 0)} ${w[3]}${w[4] === 'convert-back' ? ' — you can also keep the leftover and convert later in a bigger batch.' : ' — raise the trade size to at least one step.'}`
    );
  }
  const g1 = o1.want * goldOf(it),
    g2 = o2.want * goldOf(I2),
    g3 = o3.want * goldOf(I1);
  return {
    exact,
    loss,
    k,
    c1,
    c2,
    I1,
    I2,
    steps: [
      { lab: 'Buy', want: [o1.want, it], have: [o1.have, I1], gold: g1 },
      { lab: 'Sell', want: [o2.want, I2], have: [o2.have, it], gold: g2 },
      { lab: 'Convert back', want: [o3.want, I1], have: [o3.have, I2], gold: g3 }
    ],
    leftItems,
    left2,
    leftVal,
    have1: o1.have,
    want3: o3.want,
    end,
    profit,
    profitEx: c1 === 'ex' ? profit : profit * r.m,
    m: end / o1.have,
    gold: g1 + g2 + g3,
    warn
  };
}
const qty = (n, it) => `<span class="q">${icon(it, 20)}<b>${fnum(n, 0)}</b></span>`;
function planHTML(P, it) {
  if (!P) return '';
  if (P.err) return `<p class="small" style="color:var(--warn)">${esc(P.err)}</p>`;
  const u1 = P.c1 === 'ex' ? 'ex' : 'c',
    u2 = P.c2 === 'ex' ? 'ex' : 'c';
  const rows = P.steps
    .map((s, i) => {
      if (!(s.want[0] > 0))
        return `<tr><td class="first">${i + 1}. ${s.lab}</td><td colspan="5" class="small mute">Skip: ${fnum(P.left2, 0)} ${u2} is less than one clean step. Keep it for your next round.</td></tr>`;
      const g = gcd(s.want[0], s.have[0]);
      return `<tr><td class="first">${i + 1}. ${s.lab}</td><td data-l="I want">${qty(s.want[0], s.want[1])}</td><td data-l="I have">${qty(s.have[0], s.have[1])}</td><td class="n" data-l="Ratio">${ratioTxt(s.want[0], s.have[0])}</td><td class="n" data-l="Gold fee">${fnum(s.gold, 0)}</td><td class="n small mute" data-l="Fills in steps of">${fnum(s.want[0] / g, 0)} : ${fnum(s.have[0] / g, 0)}</td></tr>`;
    })
    .join('');
  const left = [
    P.leftItems ? `${fnum(P.leftItems, 0)} ${esc(it.name)}` : '',
    P.left2 ? `${fnum(P.left2, 0)} ${u2}` : ''
  ]
    .filter(Boolean)
    .join(' and ');
  return `<table class="stack plan"><thead><tr><th>Order</th><th>I want</th><th>I have</th><th class="n">Ratio</th><th class="n">Gold fee</th><th class="n">Fills in steps of</th></tr></thead><tbody>${rows}</tbody></table>
  <p class="small" style="margin:8px 0 0">Spend <b>${fnum(P.have1, 0)} ${u1}</b>, end with <b>${fnum(P.want3, 0)} ${u1}</b>${left ? ` plus ${left} left over (worth ${fnum(P.leftVal)} ${u1})` : ''} → <b class="${cls(P.m)}">${pct(P.m)}</b>, ${money(P.profitEx, 1)} for <b>${fnum(P.gold, 0)}</b> gold.</p>${P.warn.map(w => `<p class="small" style="color:var(--warn);margin:4px 0 0">${esc(w)}</p>`).join('')}`;
}
function flipDetail(it, f) {
  let h = '';
  const has = k => f.routes.some(r => r.k === k);
  for (const k of ['e2c', 'c2e'])
    if (has(k)) {
      const m = f.routes.find(r => r.k === k).m;
      h += `<h3 style="margin:${h ? '16px' : '0'} 0 6px;font-size:17px">${k === 'e2c' ? 'Exalted → ' + esc(it.name) + ' → Chaos → Exalted' : 'Chaos → ' + esc(it.name) + ' → Exalted → Chaos'} <span class="${cls(m)}" style="font-family:Inter;font-size:14px">${pct(m)} at market ratios</span></h3>${planHTML(plan(it, k), it)}`;
    }
  if (!h)
    h =
      '<p class="small mute">Enter a ratio in both the Exalted and the Chaos market to get the orders to place.</p>';
  const mk = [];
  if (f.mkE)
    mk.push(
      `Exalted market: post “I want ${esc(it.name)} : I have Ex” at ${ratioTxt(1 / f.bE, 1)} and “I want Ex : I have ${esc(it.name)}” at ${ratioTxt(1, 1 / f.aE)} → <span class="pos">${pct(f.mkE)}</span> per round trip if both fill.`
    );
  if (f.mkC)
    mk.push(
      `Chaos market: post the same pair at ${ratioTxt(1 / f.bC, 1)} and ${ratioTxt(1, 1 / f.aC)} → <span class="pos">${pct(f.mkC)}</span> per round trip if both fill.`
    );
  if (mk.length)
    h += `<h3 style="margin:16px 0 6px;font-size:17px">Waiting orders instead (spread)</h3><ul class="steps">${mk.map(x => '<li>' + x + '</li>').join('')}</ul>`;
  return (
    h +
    `<p class="small dim" style="margin-top:10px">Orders are whole items, so each one is rounded to the closest whole-number order that still fills now (a hair more generous than the exact market ratio). Gold is charged per unit you receive and is not refunded if you cancel.</p>`
  );
}

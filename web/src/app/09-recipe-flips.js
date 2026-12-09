/* ---------- recipe flips ---------- */
const RK = { ee: ['ex', 'ex'], ec: ['ex', 'c'], ce: ['c', 'ex'], cc: ['c', 'c'] };
const curName = m => (m === 'ex' ? 'Ex' : 'Chaos');
/* Buy every input with currency cb, craft n times, sell every output for cs, convert back to cb if needed. Whole items, gold per unit received. */
function planRecipe(rc, k) {
  const r = R();
  const [cb, cs] = RK[k];
  const IB = CURI(cb),
    IS = CURI(cs);
  const ins = rc.inputs.map(x => ({ it: item(x.id), q: Math.round(num(x.q) || 0) })),
    outs = rc.outputs.map(x => ({ it: item(x.id), q: Math.round(num(x.q) || 0) }));
  if (!ins.length || !outs.length || [...ins, ...outs].some(x => !x.it || x.q < 1)) return null;
  const inP = ins.map(x => pair(x.it, cb, 'b')),
    outP = outs.map(x => sellPairOf(x.it, cs));
  if (inP.some(v => !v) || outP.some(v => !v) || !(r.s > 0 && r.b > 0)) return null;
  const conv = cs === cb ? 1 : cs === 'c' ? r.s : 1 / r.b;
  const costPer = ins.reduce((a, x, i) => a + (x.q * inP[i].h) / inP[i].w, 0),
    valPer = outs.reduce((a, x, i) => a + (x.q * outP[i].w) / outP[i].h, 0);
  const exact = (valPer * conv) / costPer;
  const B = bankEx(),
    start = Math.floor((cb === 'ex' ? B : B / r.b) + 1e-9);
  const buyO = n =>
    ins.map((x, i) => {
      const [W, H] = rat(inP[i].w, inP[i].h),
        want = x.q * n,
        ex = want % W === 0;
      return { want, have: ex ? (want / W) * H : Math.ceil((want * inP[i].h) / inP[i].w - 1e-9), exact: ex };
    });
  let n = Math.floor(start / costPer + 1e-9),
    bo = buyO(n);
  while (n > 0 && bo.reduce((a, o) => a + o.have, 0) > start) {
    n--;
    bo = buyO(n);
  }
  if (n < 1)
    return {
      k,
      cb,
      cs,
      err: `Trade size is too small: one craft needs ${fnum(costPer)} ${curName(cb)} of inputs.`,
      exact
    };
  const so = outs.map((x, i) => {
    const [W, H] = rat(outP[i].w, outP[i].h);
    return Object.assign(order(x.q * n, outP[i].w / outP[i].h, W, H), { units: x.q * n });
  });
  const recv = so.reduce((a, o) => a + o.want, 0);
  if (recv < 1)
    return {
      k,
      cb,
      cs,
      err: `Trade size is too small: ${n} craft${n > 1 ? 's' : ''} make less than one ${curName(cs)} worth of output.`,
      exact
    };
  let o3 = null,
    left2 = 0;
  if (cs !== cb) {
    const [W, H] = cs === 'c' ? rat(r.s, 1) : rat(1, r.b);
    o3 = order(recv, conv, W, H);
    left2 = recv - o3.have;
  }
  const spent = bo.reduce((a, o) => a + o.have, 0),
    leftOut = so.reduce((a, o, i) => a + ((o.units - o.have) * outP[i].w) / outP[i].h, 0);
  const back = o3 ? o3.want : recv,
    leftVal = (leftOut + left2) * conv,
    end = back + leftVal,
    m = end / spent,
    profit = end - spent,
    loss = 1 - m / exact;
  const gIn = bo.reduce((a, o, i) => a + o.want * goldOf(ins[i].it), 0),
    gOut = recv * goldOf(IS),
    gConv = o3 ? o3.want * goldOf(IB) : 0,
    gCraft = n * (num(rc.gold) || 0);
  const steps = [
    ...bo.map((o, i) => ({
      lab: 'Buy',
      want: [o.want, ins[i].it],
      have: [o.have, IB],
      gold: o.want * goldOf(ins[i].it)
    })),
    { craft: true, lab: 'Craft', text: `${rc.name} × ${fnum(n, 0)}`, gold: gCraft },
    ...so.map((o, i) => ({
      lab: 'Sell',
      want: [o.want, IS],
      have: [o.have, outs[i].it],
      gold: o.want * goldOf(IS)
    })),
    ...(o3
      ? [{ lab: 'Convert back', want: [o3.want, IB], have: [o3.want ? o3.have : recv, IS], gold: gConv }]
      : [])
  ];
  const warn = [];
  if (loss > 0.005) {
    const inexact = bo.some(o => !o.exact) || so.some(o => !o.exact);
    warn.push(
      `Whole-item rounding costs ${(loss * 100).toFixed(1)}% at this trade size${inexact ? '. Raise the trade size so orders fill in exact steps.' : ' — mostly from converting back; keep the leftover and convert later in a bigger batch.'}`
    );
  }
  return {
    k,
    cb,
    cs,
    IB,
    IS,
    n,
    spent,
    back,
    leftVal,
    end,
    m,
    exact,
    loss,
    profit,
    profitEx: cb === 'ex' ? profit : profit * r.m,
    gold: gIn + gOut + gConv + gCraft,
    steps,
    warn,
    outs,
    so
  };
}
function stepsHTML(steps) {
  return `<table class="stack plan"><thead><tr><th>Order</th><th>I want</th><th>I have</th><th class="n">Ratio</th><th class="n">Gold fee</th><th class="n">Fills in steps of</th></tr></thead><tbody>${steps
    .map((s, i) => {
      if (s.craft)
        return `<tr><td class="first">${i + 1}. ${s.lab}</td><td colspan="3" class="small" data-l="Do">${esc(s.text)}</td><td class="n" data-l="Gold fee">${s.gold ? fnum(s.gold, 0) : '—'}</td><td></td></tr>`;
      if (!(s.want[0] > 0))
        return `<tr><td class="first">${i + 1}. ${s.lab}</td><td colspan="5" class="small mute">Skip: ${fnum(s.have[0], 0)} ${esc(s.have[1].name)} is less than one ${esc(s.want[1].name)}. Keep it for the next round.</td></tr>`;
      const g = gcd(s.want[0], s.have[0]);
      return `<tr><td class="first">${i + 1}. ${s.lab}</td><td data-l="I want">${qty(s.want[0], s.want[1])}</td><td data-l="I have">${qty(s.have[0], s.have[1])}</td><td class="n" data-l="Ratio">${ratioTxt(s.want[0], s.have[0])}</td><td class="n" data-l="Gold fee">${fnum(s.gold, 0)}</td><td class="n small mute" data-l="Fills in steps of">${fnum(s.want[0] / g, 0)} : ${fnum(s.have[0] / g, 0)}</td></tr>`;
    })
    .join('')}</tbody></table>`;
}
function recPlanHTML(P) {
  if (!P) return '';
  if (P.err) return `<p class="small" style="color:var(--warn)">${esc(P.err)}</p>`;
  const u = P.cb === 'ex' ? 'ex' : 'c';
  return (
    stepsHTML(P.steps) +
    `<p class="small" style="margin:8px 0 0">Spend <b>${fnum(P.spent, 0)} ${u}</b>, end with <b>${fnum(P.back, 0)} ${u}</b>${P.leftVal > 0 ? ` plus leftovers worth ${fnum(P.leftVal)} ${u}` : ''} → <b class="${cls(P.m)}">${pct(P.m)}</b>, ${money(P.profitEx, 1)} for <b>${fnum(P.gold, 0)}</b> gold.</p>${P.warn.map(w => `<p class="small" style="color:var(--warn);margin:4px 0 0">${esc(w)}</p>`).join('')}`
  );
}
function rfAll(rc) {
  const out = {};
  for (const k of Object.keys(RK)) {
    const P = planRecipe(rc, k);
    if (P) out[k] = P;
  }
  return out;
}
function rfBest(all) {
  let b = null;
  for (const k in all) {
    const P = all[k];
    if (isFinite(P.exact) && (!b || P.exact > b.exact)) b = P;
  }
  return b;
}
/* what one input is worth when pushed through the recipe vs what the market charges for it */
function implied(rc) {
  if (rc.inputs.length !== 1) return null;
  const it = item(rc.inputs[0].id);
  if (!it) return null;
  const q = num(rc.inputs[0].q) || 1;
  let val = 0;
  for (const x of rc.outputs) {
    const o = item(x.id);
    const v = o && bestSell(o).v;
    if (!(v > 0)) return null;
    val += (num(x.q) || 0) * v;
  }
  return { it, via: val / q, mkt: bestBuy(it).v };
}
const rfPriced = rc => Object.keys(rfAll(rc)).length > 0;
function renderRF() {
  const list = st.recipes.filter(r => r.flip !== false);
  const shown = list.filter(r => st.showUnp || rfPriced(r)),
    hiddenN = list.length - shown.length;
  $('#showUnpBtn').setAttribute('aria-pressed', !!st.showUnp);
  const sorted = shown.slice().sort((a, b) => {
    const x = rfBest(rfAll(a)),
      y = rfBest(rfAll(b));
    return (y ? y.exact : -1) - (x ? x.exact : -1);
  });
  let h = `<thead><tr><th>Recipe</th><th class="n">Input worth: via recipe / market</th><th>Best route</th><th class="n">Margin</th><th class="n">Profit / trade</th><th></th></tr></thead><tbody>`;
  if (!sorted.length)
    h += `<tr><td colspan="6" class="mute small">No recipe has prices yet. Click “Show recipes without prices” and open one to enter its ratios.</td></tr>`;
  for (const rc of sorted) {
    const id = esc(rc.id),
      o = st.open['q' + rc.id];
    const ids = [...new Set([...rc.inputs, ...rc.outputs].map(x => x.id))].map(item).filter(Boolean);
    h += `<tr data-rf="${id}"><td class="first"><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">${side(rc.inputs)}<span class="gold">→</span>${side(rc.outputs)}</div><div class="nm small" style="margin-top:4px">${esc(rc.name)} ${rc.verified ? '' : '<span class="chip warn">unverified</span>'}</div></td>
   <td class="n" data-l="Input worth" data-c="imp"></td><td data-l="Best route" data-c="route"></td><td class="n" data-l="Margin" data-c="m"></td><td class="n" data-l="Profit / trade" data-c="p"></td>
   <td class="n"><button class="tog" data-act="openRF" data-id="${id}" aria-expanded="${!!o}" title="Orders to place">${o ? '▴' : '▾'}</button><button class="btn sm ghost" data-act="editRec" data-id="${id}">Edit</button></td></tr>`;
    if (o)
      h += `<tr class="det" data-rfd="${id}"><td colspan="6"><div class="small mute">Market ratios for this recipe (I want : I have)</div><div class="prices">${ids.map(it => `<div class="pi">${icon(it, 28)}<div><div class="small" style="font-weight:600">${esc(it.name)}</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px"><div>${market(it, 'ex')}</div><div>${market(it, 'c')}</div></div></div></div>`).join('')}</div>${rc.note ? `<p class="small mute" style="margin-top:10px">${esc(rc.note)}</p>` : ''}<div data-c="det" style="margin-top:12px"></div></td></tr>`;
  }
  $('#rfT').innerHTML = h + '</tbody>';
  const names = list.filter(r => !shown.includes(r)).map(r => r.name);
  $('#rfMore').textContent = hiddenN
    ? `${hiddenN} more recipe${hiddenN > 1 ? 's' : ''} waiting for prices: ${names.slice(0, 6).join(', ')}${names.length > 6 ? '…' : ''}`
    : '';
}
function calcRF() {
  let best = null;
  for (const tr of $$('#rfT tr[data-rf]')) {
    const rc = st.recipes.find(x => x.id === tr.dataset.rf);
    if (!rc) continue;
    const all = rfAll(rc),
      b = rfBest(all);
    const set = (k, v) => {
      const c = tr.querySelector(`[data-c="${k}"]`);
      if (c) c.innerHTML = v;
    };
    const im = implied(rc);
    set(
      'imp',
      im
        ? `<div class="small">via recipe <b>${money(im.via)}</b></div><div class="small ${im.mkt > 0 ? (im.via > im.mkt ? 'pos' : 'neg') : 'dim'}">market ${im.mkt > 0 ? money(im.mkt) : '—'}</div>`
        : '<span class="dim small">—</span>'
    );
    if (b) {
      const [cb, cs] = RK[b.k];
      set(
        'route',
        `<span class="route">Buy with <b>${curName(cb)}</b> → craft → sell for <b>${curName(cs)}</b></span>`
      );
      set('m', `<span class="margin ${cls(b.exact)}">${pct(b.exact)}</span>`);
      set(
        'p',
        !b.err
          ? `<span class="${cls(b.m)}">${money(b.profitEx, 1)}</span><div class="small dim">${fnum(b.gold, 0)} gold</div>${b.loss > 0.005 ? `<div class="small" style="color:var(--warn)">rounding −${(b.loss * 100).toFixed(1)}%</div>` : ''}`
          : '<span class="small dim">trade too small</span>'
      );
      if (!best || b.exact > best.P.exact) best = { rc, P: b };
    } else {
      set('route', '<span class="dim small">needs prices for every input and output</span>');
      set('m', '');
      set('p', '');
    }
    const d = $(`#rfT tr[data-rfd="${CSS.escape(rc.id)}"] [data-c=det]`);
    if (d) {
      let x = '';
      for (const k of ['ee', 'ec', 'ce', 'cc'])
        if (all[k]) {
          const P = all[k];
          x += `<h3 style="margin:${x ? '16px' : '0'} 0 6px;font-size:17px">Buy with ${curName(RK[k][0])}, sell for ${curName(RK[k][1])} <span class="${cls(P.exact)}" style="font-family:Inter;font-size:14px">${pct(P.exact)} at market ratios</span></h3>${recPlanHTML(P)}`;
        }
      d.innerHTML =
        x ||
        '<p class="small mute">Enter a ratio for every input (to buy) and every output (to sell) in at least one market.</p>';
    }
  }
  return best;
}
function recHero({ rc, P }) {
  const r = R();
  const el = $('#flipHero');
  const ok = !P.err;
  const inIt = item(rc.inputs[0].id),
    outIt = item(rc.outputs[0].id);
  const steps = ok
    ? [
        [P.IB, fnum(P.spent, 0), 'I have'],
        [inIt, fnum(P.steps[0].want[0], 0), 'buy'],
        [outIt, fnum(P.so[0].units, 0), 'craft'],
        [
          P.IS,
          fnum(
            P.so.reduce((a, o) => a + o.want, 0),
            0
          ),
          'sell'
        ]
      ].concat(P.cb !== P.cs ? [[P.IB, fnum(P.back, 0), 'convert back']] : [])
    : [];
  el.innerHTML = `<div class="card"><div class="small mute">Best flip at these ratios — through a recipe</div><div class="it" style="margin-top:6px">${icon(inIt, 52)}<div><h2>${esc(rc.name)}</h2><div class="small mute">Buy with ${curName(P.cb)}, craft, sell for ${curName(P.cs)} ${rc.verified ? '' : '· <span class="chip warn">unverified recipe</span>'}</div></div></div>
  <div style="display:flex;align-items:baseline;gap:14px;margin-top:12px;flex-wrap:wrap"><span class="big ${cls(P.exact)}">${pct(P.exact)}</span><span class="mute">${ok ? money(P.profitEx, 1) + ' on a ' + fnum(num(st.bank)) + ' ' + st.bankU + ' trade, ' + fnum(P.gold, 0) + ' gold' : esc(P.err)}</span></div></div>
  <div class="card"><div class="small mute">The orders, in whole items</div><div class="loop">${steps.map((s, i) => `${i ? '<span class="ar">→</span>' : ''}<div class="st">${icon(s[0], 34)}<b>${s[1]}</b><span>${s[2]}</span></div>`).join('')}</div><p class="small dim" style="margin-top:10px">Open the recipe below (▾) for every order. Rate: 1 c = ${fnum(r.s)} ex.</p></div>`;
}
function flipHero(best, rb) {
  if (rb && (!best || rb.P.exact > best.f.best.m)) return recHero(rb);
  const r = R();
  const el = $('#flipHero');
  if (!best) {
    el.innerHTML = `<div class="card"><h2>No flip found yet</h2><p class="mute">Enter a Market Ratio for at least one currency in both the Exalted and the Chaos market.</p></div><div class="card"><h3>How the loop works</h3><p class="mute small">If an item is cheaper in one market than in the other once you convert at the Ex/Chaos rate, buy it where it is cheap, sell it where it is dear, convert back. The margin must beat the whole-item rounding and your gold.</p></div>`;
    return;
  }
  const { it, f, P } = best,
    b = f.best;
  const ok = P && !P.err;
  const steps = ok
    ? [
        [P.I1, fnum(P.have1, 0), 'I have'],
        [it, fnum(P.steps[0].want[0], 0), 'buy'],
        [P.I2, fnum(P.steps[1].want[0], 0), 'sell'],
        [P.I1, fnum(P.want3, 0), 'convert back']
      ]
    : [];
  el.innerHTML = `<div class="card"><div class="small mute">Best flip at these ratios</div><div class="it" style="margin-top:6px">${icon(it, 52)}<div><h2>${esc(it.name)}</h2><div class="small mute">${b.k === 'e2c' ? 'Buy with Exalted, sell for Chaos' : 'Buy with Chaos, sell for Exalted'}</div></div></div>
  <div style="display:flex;align-items:baseline;gap:14px;margin-top:12px;flex-wrap:wrap"><span class="big ${cls(b.m)}">${pct(b.m)}</span><span class="mute">${ok ? money(P.profitEx, 1) + ' on a ' + fnum(num(st.bank)) + ' ' + st.bankU + ' trade, ' + fnum(P.gold, 0) + ' gold' : esc((P && P.err) || '')}</span></div></div>
  <div class="card"><div class="small mute">The orders, in whole items</div><div class="loop">${steps.map((s, i) => `${i ? '<span class="ar">→</span>' : ''}<div class="st">${icon(s[0], 34)}<b>${s[1]}</b><span>${s[2]}</span></div>`).join('')}</div><p class="small dim" style="margin-top:10px">Open the row (▾) for each order’s I want : I have, gold fee and fill steps. Rate: 1 c = ${fnum(r.s)} ex${st.rates.linked ? '' : ' selling, ' + fnum(r.b) + ' ex buying'}.</p></div>`;
}

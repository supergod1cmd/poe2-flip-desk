/* ---------- reforge ---------- */
function poolCalc(p) {
  const r = R();
  const mem = p.members.map(m => ({ m, it: item(m.id) })).filter(x => x.it);
  const tl = st.tally[p.id] || {};
  const n = mem.reduce((s, x) => s + (tl[x.it.id] || 0), 0);
  const useT = p.useTally && n > 0;
  const W = mem.map(x => (useT ? tl[x.it.id] || 0 : Math.max(0, num(x.m.w) || 0)));
  const Wt = W.reduce((a, b) => a + b, 0) || 1;
  const P = W.map(w => w / Wt);
  const hc = Math.min(95, Math.max(0, num(p.hair) || 0)) / 100;
  const S = mem.map(x => {
    const v = bestSell(x.it).v;
    return v > 0 ? v * (1 - hc) : 0;
  });
  const A = mem.map(x => bestBuy(x.it).v);
  const k = Math.max(2, num(p.inQty) || 3);
  let Rv = 0;
  for (let i = 0; i < 200; i++) {
    let s = 0;
    for (let j = 0; j < P.length; j++) s += P[j] * Math.max(S[j], Rv);
    const nr = s / k;
    if (Math.abs(nr - Rv) < 1e-12) {
      Rv = nr;
      break;
    }
    Rv = nr;
  }
  const ev1 = P.reduce((s, pp, j) => s + pp * S[j], 0);
  let bi = -1;
  if (p.buy && p.buy !== 'auto') bi = mem.findIndex(x => x.it.id === p.buy);
  if (bi < 0) {
    let lo = Infinity;
    A.forEach((a, j) => {
      if (a > 0 && a < lo) {
        lo = a;
        bi = j;
      }
    });
  }
  const keep = S.map(s => s >= Rv && s > 0);
  const q = P.reduce((s, pp, j) => s + (keep[j] ? 0 : pp), 0);
  const N = Math.max(0, Math.floor(num(p.batch) || 0));
  const F = N / (1 - q / k);
  const reforges = F / k;
  const a = bi >= 0 ? A[bi] : NaN;
  const rev = N * Rv;
  const cost = N * a;
  return {
    mem,
    P,
    S,
    A,
    Rv,
    ev1,
    bi,
    a,
    keep,
    q,
    k,
    N,
    F,
    reforges,
    rev,
    cost,
    profit: rev - cost,
    useT,
    n,
    unpriced: mem.filter((x, j) => !(S[j] > 0)).length
  };
}
function renderPools() {
  $('#poolChips').innerHTML = st.pools
    .map(
      p =>
        `<button class="btn sm" data-act="pool" data-id="${esc(p.id)}" aria-pressed="${p.id === pool().id}">${esc(p.name)}</button>`
    )
    .join('');
}
const viaName = v => ({ ex: 'via Exalted', c: 'via Chaos', div: 'via Divine', ref: 'hourly price' })[v] || '';
function priceCell(it) {
  const b = bestBuy(it),
    s = bestSell(it);
  if (!(b.v > 0) && !(s.v > 0))
    return `<span class="small dim">no price</span> <button class="btn sm ghost" data-act="editLive" data-id="${esc(it.id)}">add</button>`;
  const tag = (x, k) =>
    x.via === 'ref'
      ? '<span class="age none">hourly</span>'
      : ageChip(
          (it.ts || {})[x.via + k] || (it.ts || {})[x.via + 'b'],
          !((it.ts || {})[x.via + k] || (it.ts || {})[x.via + 'b'])
        );
  return `<div class="small">${b.v > 0 ? fnum(toU(b.v)) : '—'} · ${s.v > 0 ? fnum(toU(s.v)) : '—'} ${UL[st.unit]} ${tag(b.v > 0 ? b : s, b.v > 0 ? 'b' : 's')} <button class="btn sm ghost" data-act="editLive" data-id="${esc(it.id)}" title="Change on Live">edit</button></div>`;
}
function renderRef() {
  renderPools();
  const p = pool();
  if (!p) {
    $('#refT').innerHTML = '';
    return;
  }
  {
    const w = $('#poolWarn');
    if (w) {
      w.hidden = !(p.warn && !p.useTally);
      w.textContent = p.warn ? '⚠ ' + p.warn : '';
    }
  }
  const c = poolCalc(p);
  $('#refBatch').innerHTML =
    `<label class="rate">Batch <input data-b="pool|batch" value="${esc(p.batch)}" inputmode="numeric" style="width:84px"> ${esc(p.name.toLowerCase())} bought</label>`;
  $('#refCtl').innerHTML =
    `<label class="rate">Buy <select data-b="pool|buy" style="width:auto;min-height:38px"><option value="auto" ${p.buy === 'auto' ? 'selected' : ''}>the cheapest</option>${c.mem.map(x => `<option value="${esc(x.it.id)}" ${p.buy === x.it.id ? 'selected' : ''}>${esc(x.it.name)}</option>`).join('')}</select></label>
  <label class="rate" title="Assume you sell results this much below the listed price">Sell haircut <input data-b="pool|hair" value="${esc(p.hair || '')}" placeholder="0" inputmode="decimal" style="width:64px">%</label>
  <label class="rate">Gold per reforge <input data-b="pool|gold" value="${esc(p.gold)}" placeholder="0" inputmode="numeric" style="width:90px"></label>
  <span class="rate">Odds from <span class="seg"><button data-act="useT" data-v="0" aria-pressed="${!p.useTally}">Default</button><button data-act="useT" data-v="1" aria-pressed="${!!p.useTally}">My tally (${c.n})</button></span></span>
  <button class="btn sm ghost" data-act="editPool">Edit this pool</button><button class="btn sm ghost" data-act="newPool">+ New pool</button>`;
  $('#refNote').innerHTML = p.src ? `<p class="small dim">${esc(p.src)}</p>` : '';
  $('#simOut').innerHTML = '';
  renderUpg();
  calcRef();
}
const srcTag = (it, via, k) => {
  if (via === 'ref') return '<span class="age none">hourly</span>';
  const t = (it.ts || {})[via + k] || (it.ts || {})[via + 'b'] || (it.ts || {})[via + 's'];
  return ageChip(t, !t);
};

/* what one item costs to buy (or brings when sold) through each base market, in ex */
function mktEx(it, side) {
  return ['ex', 'c', 'div'].map(m => {
    const v = each(it, m, side);
    const e = v > 0 ? v * exPer(m, side) : NaN;
    return { m, e: e > 0 ? e : NaN };
  });
}
function mktCell(it, side) {
  const L = mktEx(it, side),
    ok = L.filter(x => x.e > 0);
  if (!ok.length) return '<span class="small dim">no price</span>';
  const best =
    side === 'buy' ? ok.reduce((a, b) => (b.e < a.e ? b : a)) : ok.reduce((a, b) => (b.e > a.e ? b : a));
  return `<span class="mks">${L.map(x => `<span class="mk${x === best ? ' best' : ''}${x.e > 0 ? '' : ' none'}" title="${side === 'buy' ? 'Buying' : 'Selling'} through the ${BNAME[x.m]} market">${icon(BI(x.m), 16)}${x.e > 0 ? fnum(toU(x.e)) : '—'}</span>`).join('')}</span>`;
}
function refPath(p, c) {
  if (!(c.bi >= 0 && c.a > 0)) return '';
  const inIt = c.mem[c.bi].it,
    bb = bestBuy(inIt);
  const L = mktEx(inIt, 'buy');
  const cur = ['ex', 'c', 'div'].includes(bb.via) ? bb.via : null;
  const cmp = L.map(x => `${BNAME[x.m]} ${x.e > 0 ? money(x.e) : '—'}`).join(' · ');
  const bp = cur && pair(inIt, cur, 'b');
  const s1 = `Buy <b>${esc(inIt.name)}</b> with <b>${cur ? BNAME[cur] : '—'}</b>${bp ? ` at ${ratioTxt(bp.w, bp.h)}` : bb.via === 'ref' ? ' (hourly price — read it on Live for an exact ratio)' : ''}<div class="small dim">cost of one: ${cmp}${c.mem.length > 1 && p.buy === 'auto' ? ` · cheapest of the ${c.mem.length} to feed in` : ''}</div>`;
  const s2 = `Put them in the bench ${c.k} at a time — about <b>${fnum(Math.round(c.reforges), 0)}</b> reforges for a batch of ${fnum(c.N, 0)}`;
  const keep = c.mem
    .map((x, j) => ({ x, j }))
    .filter(o => c.keep[o.j] && o.j !== c.bi && c.S[o.j] > 0)
    .sort((a, b) => c.P[b.j] * c.S[b.j] - c.P[a.j] * c.S[a.j]);
  const outs = {};
  const sl = keep
    .map(({ x }) => {
      const sv = bestSell(x.it);
      const m = ['ex', 'c', 'div'].includes(sv.via) ? sv.via : null;
      if (m) outs[m] = 1;
      const sp = m && sellPairOf(x.it, m);
      return `<li>${icon(x.it, 18)} ${esc(x.it.name)} → <b>${m ? BNAME[m] : '—'}</b>${sp ? ` at ${ratioTxt(sp.w, sp.h)}` : ''}</li>`;
    })
    .join('');
  const s3 = keep.length
    ? `Sell the results marked <b>sell</b>, each where it pays most:<ul class="rpl">${sl}</ul>`
    : 'Nothing comes out worth selling at these prices';
  const back = Object.keys(outs).filter(m => m !== cur);
  const s4 =
    cur && back.length
      ? `Swap the ${back.map(m => BNAME[m]).join(' and ')} you got back into <b>${BNAME[cur]}</b> to start the next batch`
      : '';
  const s5 =
    'Everything worth less than the bench value goes back in — reforge it again. These are averages; the numbers below show how much luck matters';
  return `<div class="rpath"><div class="small gold" style="margin-bottom:4px">Best path</div><ol class="steps">${[
    s1,
    s2,
    s3,
    s5,
    s4
  ]
    .filter(Boolean)
    .map(x => '<li>' + x + '</li>')
    .join('')}</ol></div>`;
}
function bestCell(it, side) {
  const ok = mktEx(it, side).filter(x => x.e > 0);
  if (!ok.length) return '<span class="small dim">no price</span>';
  const b =
    side === 'buy' ? ok.reduce((a, x) => (x.e < a.e ? x : a)) : ok.reduce((a, x) => (x.e > a.e ? x : a));
  return `<span class="bcur${side === 'buy' ? ' buy' : ''}">${side === 'buy' ? '<span class="small">buy with</span> ' : ''}${icon(BI(b.m), 18)}<b>${BNAME[b.m]}</b> <span class="small mute">${fnum(toU(b.e))} ${UL[st.unit]}</span></span>`;
}
function calcRef() {
  const p = pool();
  if (!p) return;
  const c = poolCalc(p);
  const tl = st.tally[p.id] || {};
  const okBuy = c.bi >= 0 && c.a > 0;
  const inIt = okBuy ? c.mem[c.bi].it : null;
  const pill = (q, ic) =>
      `<span class="cq" title="${esc(ic.name)}">${icon(ic, 26)}${q != null ? `<b>${q}</b>` : ''}</span>`,
    ar = v => `<span class="ca"><i>${v}</i></span>`;
  if (!okBuy) {
    const miss = c.mem.filter(x => !(bestBuy(x.it).v > 0)).length;
    $('#refHero').innerHTML =
      `<div class="vtop"><span class="vbig dim">—</span><div><b class="vlab">Needs a price</b><div class="small mute">No buy price for any of these ${esc(p.name.toLowerCase())} yet (${miss} of ${c.mem.length} missing). Read one on Live against Exalted, Chaos or Divine — or wait for the hourly prices.</div></div></div>`;
  } else {
    const m = c.Rv / c.a;
    const lv =
      m >= 1.05 ? ['pos', 'Profitable'] : m >= 1 ? ['warn', 'Barely profitable'] : ['neg', 'Not profitable'];
    const bb = bestBuy(inIt);
    const cur = ['ex', 'c', 'div'].includes(bb.via) ? bb.via : 'ex';
    const pc = bb.via === cur ? each(inIt, cur, 'buy') : c.a;
    const exPC = c.a / pc;
    const N = Math.max(1, Math.round(c.N) || c.k),
      cost = N * pc,
      back = (N * c.Rv) / exPC,
      reforges = Math.round(c.reforges);
    const keepers = c.mem
      .map((x, j) => ({ x, j }))
      .filter(o => c.keep[o.j] && o.j !== c.bi)
      .sort((a, b) => c.P[b.j] * c.S[b.j] - c.P[a.j] * c.S[a.j])
      .slice(0, 3);
    const bp = pair(inIt, cur, 'b');
    const how = bb.via === 'ref' ? 'the hourly price' : `${ratioTxt(bp.w, bp.h)} ${BNAME[cur]}`;
    $('#refHero').innerHTML =
      `<div class="vtop"><span class="vbig ${lv[0]}">${pct(m)}</span><div><b class="vlab ${lv[0]}">${lv[1]}</b><div class="small mute">Each ${esc(inIt.name)} costs ${money(c.a)} and is worth ${money(c.Rv)} once reforged — ${money(c.Rv - c.a, 1)} each on average.</div></div></div>
   <div class="chain big" style="margin-top:14px">${pill(cost >= 10 ? fnum(cost, 0) : fnum(cost, 2), BI(cur))}${ar('buy')}${pill(fnum(N, 0), inIt)}${ar('reforge ×' + fnum(reforges, 0))}<span class="cq">${keepers.map(o => icon(o.x.it, 22)).join('')}${keepers.length ? '' : '—'}</span>${ar('sell')}${pill('≈ ' + (back >= 10 ? fnum(back, 0) : fnum(back, 2)), BI(cur))}</div>
   <div id="refConf" class="rconf"><span class="small dim">Working out the safe batch size…</span></div>`;
    setTimeout(() => refConfHTML(p, c), 0);
  }
  {
    const r = R(),
      de = num(st.rates.divEx);
    $('#refHero').insertAdjacentHTML(
      'beforeend',
      `<p class="small dim" style="margin:6px 0 0">Values in ${{ ex: 'Exalted', c: 'Chaos', div: 'Divine' }[st.unit]}${r.s > 0 ? ' · 1 c = ' + fnum(r.s) + ' ex' : ''}${de > 0 ? ' · 1 div = ' + fnum(de) + ' ex' : ''} — from Live (Settings there for trade size)</p>`
    );
  }
  const rows = c.mem
    .map((x, j) => ({ x, j }))
    .sort((a, b) => (c.keep[b.j] && b.j !== c.bi) - (c.keep[a.j] && a.j !== c.bi) || c.S[b.j] - c.S[a.j]);
  $('#refT').innerHTML =
    `<thead><tr><th>Result</th><th class="n">Chance</th><th>Sell for <span class="dim">best currency, each</span></th><th>Then</th></tr></thead><tbody>${rows
      .map(({ x, j }) => {
        const sv = bestSell(x.it);
        const it = x.it;
        return `<tr><td class="first"><div class="it">${icon(it, 26)}<div class="nm">${esc(it.name)}</div></div></td><td class="n" data-l="Chance">${(c.P[j] * 100).toFixed(1)}%</td>
   <td data-l="Sell for">${bestCell(it, j === c.bi ? 'buy' : 'sell')} <button class="linkb small" data-act="editLive" data-id="${esc(it.id)}">edit</button></td>
   <td data-l="Then">${j === c.bi ? '<span class="do r">you buy this</span>' : c.keep[j] ? '<span class="do k">sell</span>' : '<span class="do r">reforge again</span>'}</td></tr>`;
      })
      .join('')}</tbody>`;
  $('#refTally').innerHTML =
    `<div class="small mute" style="margin-top:12px">Your tally — press + for each result you get from the bench:</div><div class="tgrid">${c.mem
      .map(
        x =>
          `<div class="tc">${icon(x.it, 22)}<span class="small">${esc(
            x.it.name
              .replace(/^(Refined |Greater |Perfect )/, '')
              .replace(/ Catalyst$| Wombgift$/, '')
              .replace(/^Essence of (the )?/, '')
              .replace(/^Soul Core of /, '')
          )}</span><span class="tally"><button data-act="tl" data-id="${esc(x.it.id)}" data-d="-1" aria-label="minus one">−</button><span>${tl[x.it.id] || 0}</span><button data-act="tl" data-id="${esc(x.it.id)}" data-d="1" aria-label="plus one">+</button></span></div>`
      )
      .join(
        ''
      )}</div><div class="bar"><button class="btn sm ghost" data-act="tlReset">Clear tally</button></div>`;
  $('#refLogic').innerHTML =
    `A result is sold when it is worth more than the bench value V (what one reforge input is worth on average), otherwise it goes back in: V = (Σ chance × max(worth, V)) ÷ ${c.k}. Prices come from your Live readings — the best of the Exalted, Chaos and Divine markets — or the hourly price where you have none.`;
  $('#ledger').innerHTML = ledgerHTML(p, c);
  calcUpg();
}

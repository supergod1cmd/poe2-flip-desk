/* ---------- guaranteed 3-to-1 upgrades (no luck involved) ---------- */
const UPF = {
  essLN: 'Essences: 3 Lesser → 1 regular',
  essNG: 'Essences: 3 regular → 1 Greater',
  emo: 'Liquid Emotions: 3 → 1 next tier'
};
function upSteps(f) {
  if (f === 'emo') return EMO.slice(0, -1).map((e, i) => [slug(e), slug(EMO[i + 1])]);
  const [a, b] = f === 'essLN' ? [0, 1] : [1, 2];
  return ESS.map(e => [slug(essName(e, ETIER[a])), slug(essName(e, ETIER[b]))]);
}
function upCalc(inIt, outIt) {
  const a = bestBuy(inIt).v,
    v = bestSell(outIt).v;
  if (!(a > 0 && v > 0)) return null;
  return { cost: 3 * a, val: v, m: v / (3 * a), prof: v - 3 * a };
}
function renderUpg() {
  if (!$('#upg')) return;
  const f = UPF[st.upFam] ? st.upFam : 'essLN';
  const rows = upSteps(f)
    .map(([i, o]) => ({ inIt: item(i), outIt: item(o) }))
    .filter(r => r.inIt && r.outIt)
    .map(r => Object.assign(r, { c: upCalc(r.inIt, r.outIt) }))
    .sort((x, y) => (y.c ? y.c.m : -1) - (x.c ? x.c.m : -1));
  const sh = n =>
    esc(
      n
        .replace(/^(Lesser |Greater )/, '')
        .replace(/^Essence of /, '')
        .replace(/^(Diluted |Concentrated )?Liquid /, '')
    );
  $('#upg').innerHTML =
    `<div class="bar" style="margin:10px 0"><select data-b="s|upFam" style="width:auto;min-height:38px">${Object.entries(
      UPF
    )
      .map(([k, v]) => `<option value="${k}" ${k === f ? 'selected' : ''}>${esc(v)}</option>`)
      .join(
        ''
      )}</select><span class="small dim">3 of the same always become 1 of the next tier. Prices from Live, or hourly.</span></div>
  <div class="scroll"><table class="stack lt" id="upT"><thead><tr><th>Upgrade</th><th class="n">3 cost</th><th class="n">1 sells for</th><th class="n">Profit</th></tr></thead><tbody>
  ${rows.map((r, k) => `<tr data-up="${k}" data-in="${esc(r.inIt.id)}" data-out="${esc(r.outIt.id)}"><td class="first"><div class="it" style="gap:6px"><span class="small">3×</span>${icon(r.inIt, 24)}<span class="gold">→</span>${icon(r.outIt, 24)}<span class="small" style="font-weight:600">${sh(r.outIt.name)}</span></div></td><td class="n" data-l="3 cost" data-c="c"></td><td class="n" data-l="1 sells for" data-c="v"></td><td class="n" data-l="Profit" data-c="p"></td></tr>`).join('')}</tbody></table></div>`;
  calcUpg();
}
function calcUpg() {
  if (!$('#upg')) return;
  let best = null;
  $$('#upT tr[data-up]').forEach(tr => {
    const i = item(tr.dataset.in),
      o = item(tr.dataset.out);
    if (!i || !o) return;
    const c = upCalc(i, o);
    const set = (k, v) => {
      const e = tr.querySelector(`[data-c="${k}"]`);
      if (e) e.innerHTML = v;
    };
    if (!c) {
      set('c', '');
      set('v', '');
      set(
        'p',
        `<span class="small dim">needs prices</span> <button class="btn sm ghost" data-act="editLive" data-id="${esc(bestBuy(i).v > 0 ? o.id : i.id)}">add</button>`
      );
      return;
    }
    set('c', money(c.cost));
    set('v', money(c.val));
    set(
      'p',
      `<span class="margin ${cls(c.m)}">${money(c.prof, 1)}</span><div class="small ${cls(c.m)}">${pct(c.m)}</div>`
    );
  });
}
/* normal CDF, for "chance you're ahead after n reforges" */
function Phi(z) {
  const t = 1 / (1 + (0.3275911 * Math.abs(z)) / Math.SQRT2),
    y =
      1 -
      ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
        t *
        Math.exp((-z * z) / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}
/* Does it pay? Average value of one reforge (selling everything) vs its cost, split into jackpots (one drop pays back a whole reforge) and cheap results. */
function meterHTML(p, c) {
  const k = c.k;
  const inIt = c.bi >= 0 ? c.mem[c.bi].it : null;
  const u = UL[st.unit];
  const v = x => fnum(toU(x));
  const short = n =>
    n
      .replace(/^Refined /, '')
      .replace(/ Catalyst$/, '')
      .replace(/^(Greater |Perfect )?Essence of /, '')
      .replace(/^Soul Core of /, '')
      .replace(/ Wombgift$/, '');
  if (!(inIt && c.a > 0))
    return `<h3>Does it pay?</h3><p class="mute small">Enter the price of the item you will buy and the prices of the results. The meter fills in as you type.</p>`;
  const cost = k * c.a,
    ret = c.P.reduce((a, pp, j) => a + pp * c.S[j], 0),
    cov = ret / cost;
  const J = c.mem.map((x, j) => j).filter(j => c.S[j] >= cost);
  const retJ = J.reduce((a, j) => a + c.P[j] * c.S[j], 0),
    pJ = J.reduce((a, j) => a + c.P[j], 0),
    retC = ret - retJ;
  const mu = ret - cost,
    sd = Math.sqrt(Math.max(0, c.P.reduce((a, pp, j) => a + pp * c.S[j] * c.S[j], 0) - ret * ret));
  const nR = Math.max(1, Math.floor(c.N / k));
  /* chance to be ahead after your batch: simulated (drops are lumpy, so a bell-curve guess is off for small batches); fixed seed so it doesn't flicker while typing */
  let pAhead;
  {
    let sd0 = 0x9e3779b9;
    const rnd = () => {
      sd0 |= 0;
      sd0 = (sd0 + 0x6d2b79f5) | 0;
      let t = Math.imul(sd0 ^ (sd0 >>> 15), 1 | sd0);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const cum = [];
    let acc = 0;
    c.P.forEach(x => {
      acc += x;
      cum.push(acc);
    });
    const runs = Math.max(300, Math.min(4000, Math.floor(4e5 / nR)));
    let win = 0;
    for (let r0 = 0; r0 < runs; r0++) {
      let sum = 0;
      for (let t = 0; t < nR; t++) {
        const q = rnd() * acc;
        let lo = 0;
        while (lo < cum.length - 1 && cum[lo] < q) lo++;
        sum += c.S[lo];
      }
      if (sum > nR * cost) win++;
    }
    pAhead = win / runs;
  }
  const n90 = mu > 0 && sd > 0 ? Math.ceil(((1.2816 * sd) / mu) ** 2) : Infinity;
  const lvl =
    cov >= 1.1
      ? ['pos', 'Profitable', 'The expensive drops more than cover the cost of reforging.']
      : cov >= 1
        ? [
            'warn',
            'Barely profitable',
            'It covers its cost, but small price drops, gold or undercutting can wipe the margin out.'
          ]
        : ['neg', 'Not profitable', `On average you get back less than the ${k} you feed in.`];
  const scale = Math.max(1.5, cov * 1.08),
    w = x => Math.min(100, (x / cost / scale) * 100).toFixed(2);
  const jNames = J.slice()
    .sort((a, b) => c.S[b] - c.S[a])
    .map(j => short(c.mem[j].it.name));
  const drop = retJ > 0 ? mu / retJ : NaN;
  return `<div class="mt"><div><div class="small mute">Does it pay? · ${esc(p.name)}, buying ${esc(short(inIt.name))} at ${v(c.a)} ${u}</div>
   <div class="verdict ${lvl[0]}"><span class="big">${(cov * 100).toFixed(0)}%</span><span><b>${lvl[1]}</b><br><span class="small">${lvl[2]}</span></span></div>
   <p class="small mute" style="margin:6px 0 0">Each reforge costs <b>${v(cost)} ${u}</b> and gives back <b>${v(ret)} ${u}</b> on average, so it returns <b>${(cov * 100).toFixed(0)}%</b> of what you put in (100% = break-even).</p></div>
  <div><div class="cov" role="img" aria-label="Return ${(cov * 100).toFixed(0)} percent of cost"><div class="j" style="width:${w(retJ)}%"></div><div class="c" style="width:${w(retC)}%"></div><i style="left:${w(cost)}%"><span>break-even</span></i></div>
   <div class="legend"><span><i style="background:var(--exp)"></i>Expensive drops: ${((retJ / cost) * 100).toFixed(0)}% of the cost</span><span><i style="background:var(--cheap)"></i>Cheap drops: ${((retC / cost) * 100).toFixed(0)}%</span></div>
   <dl class="kv" style="margin-top:10px">
    <dt>Expensive drops${jNames.length ? ` (${esc(jNames.slice(0, 4).join(', '))}${jNames.length > 4 ? '…' : ''})` : ''}</dt><dd>${J.length ? `1 in every ${fnum(1 / pJ, 1)} reforges` : 'none — no result pays back a reforge alone'}</dd>
    <dt>Most you can pay per ${esc(short(inIt.name))}</dt><dd>${v(ret / k)} ${u}</dd>
    <dt>${mu >= 0 ? 'Expensive drops can lose' : 'Expensive drops would need to gain'}</dt><dd>${isFinite(drop) ? `${(Math.abs(drop) * 100).toFixed(0)}% of their price ${mu >= 0 ? 'before it stops paying' : 'to break even'}` : '—'}</dd>
    <dt>Chance you are ahead after ${fnum(nR, 0)} reforges (your batch)</dt><dd class="${pAhead >= 0.9 ? 'pos' : pAhead >= 0.6 ? '' : 'neg'}">${(pAhead * 100).toFixed(0)}%</dd>
    <dt>Reforges for a 90% chance to be ahead</dt><dd>${isFinite(n90) ? `about ${fnum(n90, 0)} (${fnum(n90 * k, 0)} bought)` : 'never at these prices'}</dd></dl>
   <p class="small dim" style="margin-top:6px">“Expensive” = a result worth more than one whole reforge (${v(cost)} ${u}). This assumes you sell every result; putting the cheap ones back into the bench makes it ${((c.Rv / c.a) * 100).toFixed(0)}%.</p></div></div>`;
}
/* Belton's method, in plain steps: average value of one reforge vs what it costs, then your real results. */
function ledgerHTML(p, c) {
  const tl = st.tally[p.id] || {};
  const N = c.mem.reduce((a, x) => a + (tl[x.it.id] || 0), 0);
  const k = c.k;
  const inIt = c.bi >= 0 ? c.mem[c.bi].it : null;
  const short = n =>
    esc(
      n
        .replace(/^Refined /, '')
        .replace(/ Catalyst$/, '')
        .replace(/^(Greater |Perfect )?Essence of /, '')
        .replace(/^Soul Core of /, '')
        .replace(/ Wombgift$/, '')
    );
  const u = UL[st.unit];
  const v = x => fnum(toU(x));
  const rows = c.mem
    .map((x, j) => ({ x, j, p: c.P[j], s: c.S[j], e: c.P[j] * c.S[j] }))
    .sort((a, b) => b.e - a.e);
  const ret = rows.reduce((a, r) => a + r.e, 0);
  const table = `<div class="scroll"><table class="plan simple"><thead><tr><th>Result</th><th class="n">Chance</th><th class="n">Price</th><th class="n">Adds to one reforge</th></tr></thead><tbody>${rows.map(r => `<tr><td>${icon(r.x.it, 22)} ${short(r.x.it.name)}</td><td class="n">${(r.p * 100).toFixed(1)}%</td><td class="n">${r.s > 0 ? v(r.s) : '—'}</td><td class="n">${v(r.e)}</td></tr>`).join('')}<tr class="tot"><td colspan="3">Average value of one reforge</td><td class="n">${v(ret)} ${u}</td></tr></tbody></table></div>`;
  let verdict = '<p class="small dim">Set a buy ratio for the item you feed in.</p>';
  if (inIt && c.a > 0) {
    const cost = k * c.a,
      prof = ret - cost,
      m = ret / cost,
      de = divEx(),
      n = de / c.a,
      rd = n / k;
    verdict = `<div class="eq"><div><span class="mute">Cost of one reforge</span><b>${k} × ${v(c.a)} = ${v(cost)} ${u}</b><span class="small dim">${k} ${short(inIt.name)} at ${v(c.a)} ${u} each</span></div>
   <div><span class="mute">Average you get back</span><b>${v(ret)} ${u}</b><span class="small dim">from the table</span></div>
   <div class="res"><span class="mute">Profit per reforge</span><b class="${cls(m)}">${prof >= 0 ? '+' : ''}${v(prof)} ${u} <small>(${pct(m)})</small></b></div>
   <div><span class="mute">With 1 Divine</span><b>${fnum(n)} bought → ${fnum(rd)} reforges</b><span class="small ${cls(m)}">${prof >= 0 ? '+' : ''}${v(prof * rd)} ${u} profit per Divine</span></div></div>
   <p class="small mute" style="margin-top:10px">${m > 1 ? 'It pays: the rare results more than cover the cheap ones.' : 'It does not pay at these prices: what comes out is worth less than the 3 you put in.'} Tip: don’t sell the cheap results, put them back into the bench. That is what the numbers at the top of this tab assume, and it makes <b class="${cls(c.Rv / c.a)}">${c.Rv >= c.a ? '+' : ''}${v(k * (c.Rv - c.a))} ${u}</b> per reforge.</p>`;
  }
  let mine;
  if (!N)
    mine = `<p class="small mute">Press + in the Tally column each time you reforge and your real results show up here.${p.id === 'rcat' ? ' Or load the 601 results from Belton’s video:' : ''}</p>${p.id === 'rcat' ? '<button class="btn sm" data-act="loadBelton">Load Belton’s 601 results</button>' : ''}`;
  else {
    let worth = 0,
      miss = 0;
    c.mem.forEach((x, j) => {
      const h = tl[x.it.id] || 0;
      if (h && !(c.S[j] > 0)) miss++;
      worth += h * c.S[j];
    });
    const used = N * k,
      spent = inIt && c.a > 0 ? used * c.a : NaN,
      m = worth / spent;
    mine = `<p style="margin:0">You reforged <b>${fnum(N, 0)}</b> times, using <b>${fnum(used, 0)}</b> items${isFinite(spent) ? ` (cost <b>${v(spent)} ${u}</b>)` : ''}. What came out is worth <b>${v(worth)} ${u}</b> today.${isFinite(spent) ? ` Profit: <b class="${cls(m)}">${worth >= spent ? '+' : ''}${v(worth - spent)} ${u} (${pct(m)})</b>.` : ''}</p>${miss ? `<p class="small" style="color:var(--warn)">${miss} result type${miss > 1 ? 's have' : ' has'} no price yet and count as 0.</p>` : ''}
   <details style="margin-top:8px"><summary class="small gold" style="cursor:pointer">Show each result</summary><div class="scroll"><table class="plan simple" style="margin-top:6px;width:100%"><thead><tr><th>Result</th><th class="n">Times</th><th class="n">Price</th><th class="n">Worth</th></tr></thead><tbody>${c.mem
     .map((x, j) => ({ x, j, h: tl[x.it.id] || 0 }))
     .filter(r => r.h)
     .sort((a, b) => b.h * c.S[b.j] - a.h * c.S[a.j])
     .map(
       r =>
         `<tr><td>${icon(r.x.it, 22)} ${short(r.x.it.name)}</td><td class="n">${r.h}</td><td class="n">${c.S[r.j] > 0 ? v(c.S[r.j]) : '—'}</td><td class="n">${v(r.h * c.S[r.j])}</td></tr>`
     )
     .join('')}</tbody></table></div></details>`;
  }
  return `<h3>Is it worth it? Belton’s method</h3><p class="small mute" style="margin:4px 0 14px;max-width:95ch">Each reforge eats ${k} of the same item and gives back 1 random one. It pays when the <b>average value of what comes out</b> is more than the ${k} you put in. Prices are in ${st.unit === 'ex' ? 'Exalted' : st.unit === 'c' ? 'Chaos' : 'Divine'} (change with “Show in”); chances come from ${c.useT ? 'your tally' : 'the default odds'}.</p>
  <div class="hero" style="margin:0;align-items:start"><div><div class="small gold" style="margin-bottom:6px">1 · What one reforge gives back, on average</div>${table}<p class="small dim" style="margin-top:6px">Chance × price for each result, added up.</p></div>
  <div><div class="small gold" style="margin-bottom:6px">2 · The verdict</div>${verdict}<div class="small gold" style="margin:18px 0 6px">3 · Your real results</div>${mine}</div></div>`;
}
function refOrders(p, c) {
  const r = R();
  if (!(c.bi >= 0 && c.a > 0 && c.N >= 1)) return null;
  const inIt = c.mem[c.bi].it,
    via = bestBuy(inIt).via,
    bp = pair(inIt, via, 'b');
  if (!bp) return null;
  const hc = Math.min(95, Math.max(0, num(p.hair) || 0)) / 100;
  const [W, H] = rat(bp.w, bp.h);
  const N = c.N,
    ex = N % W === 0;
  const have = ex ? (N / W) * H : Math.ceil((N * bp.h) / bp.w - 1e-9);
  const toEx = (v, m) => (m === 'ex' ? v : v * (m === 'c' ? r.s : m === 'div' ? divEx() : 1));
  const buy = { lab: 'Buy', want: [N, inIt], have: [have, CURI(via)], gold: N * goldOf(inIt) };
  const cost = via === 'ex' ? have : via === 'c' ? have * r.b : have * divEx();
  const sells = [];
  let recvEx = 0,
    leftEx = 0,
    gs = 0;
  c.mem.forEach((x, j) => {
    if (!c.keep[j] || j === c.bi) return;
    const n = Math.round((c.P[j] * c.F) / c.k);
    if (n < 1) return;
    const v = bestSell(x.it).via;
    const sp = sellPairOf(x.it, v);
    if (!sp) return;
    const P = (sp.w / sp.h) * (1 - hc);
    const [sW, sH] = hc ? rat(+(sp.w * (1 - hc)).toPrecision(6), sp.h) : rat(sp.w, sp.h);
    const o = order(n, P, sW, sH);
    const g = o.want * goldOf(CURI(v));
    gs += g;
    recvEx += toEx(o.want, v);
    leftEx += toEx((n - o.have) * P, v);
    sells.push({ lab: 'Sell', want: [o.want, CURI(v)], have: [o.have, x.it], gold: g });
  });
  const reforges = Math.round(c.reforges),
    bench = reforges * (num(p.gold) || 0);
  const steps = [
    buy,
    {
      craft: true,
      lab: 'Reforge',
      text: `${fnum(reforges, 0)} reforges (${fnum(Math.floor(N / c.k), 0)} from the batch, the rest on cheap results)`,
      gold: bench
    },
    ...sells
  ];
  const end = recvEx + leftEx;
  return { steps, cost, end, profit: end - cost, gold: buy.gold + bench + gs, via };
}
function simulate() {
  const p = pool(),
    c = poolCalc(p);
  if (!(c.bi >= 0 && c.a > 0 && c.N >= c.k)) {
    $('#simOut').innerHTML =
      '<p class="small dim">Needs a buy price and a batch of at least ' + c.k + '.</p>';
    return;
  }
  const n = c.P.length,
    cum = [];
  let acc = 0;
  c.P.forEach(x => {
    acc += x;
    cum.push(acc);
  });
  const rec = c.keep.map(k => !k);
  const runs = Math.max(200, Math.min(2000, Math.floor(3e6 / Math.max(1, c.N)))),
    res = [];
  for (let r = 0; r < runs; r++) {
    const cnt = new Array(n).fill(0);
    cnt[c.bi] = c.N;
    let first = true,
      loop = true,
      guard = 0;
    while (loop && guard++ < 200) {
      loop = false;
      for (let j = 0; j < n; j++) {
        if ((rec[j] || (first && j === c.bi)) && cnt[j] >= c.k) {
          const k = Math.floor(cnt[j] / c.k);
          cnt[j] -= k * c.k;
          for (let t = 0; t < k; t++) {
            const u = Math.random() * acc;
            let lo = 0;
            while (lo < n - 1 && cum[lo] < u) lo++;
            cnt[lo]++;
          }
          loop = true;
        }
      }
      first = false;
    }
    let rev = 0;
    for (let j = 0; j < n; j++) rev += cnt[j] * c.S[j];
    res.push(rev - c.cost);
  }
  res.sort((a, b) => a - b);
  const q = f => res[Math.min(runs - 1, Math.floor(f * runs))];
  const loss = res.filter(x => x < 0).length / runs;
  const lo = res[0],
    hi = res[runs - 1],
    bins = 30,
    H = new Array(bins).fill(0);
  res.forEach(v => {
    H[Math.min(bins - 1, Math.floor(((v - lo) / (hi - lo || 1)) * bins))]++;
  });
  const mx = Math.max(...H);
  $('#simOut').innerHTML =
    `<p class="small dim" style="margin-top:8px">${runs.toLocaleString()} simulated batches of ${fnum(c.N, 0)}.</p><dl class="kv"><dt>Unlucky (5th pct)</dt><dd class="${q(0.05) >= 0 ? 'pos' : 'neg'}">${money(q(0.05), 1)}</dd><dt>Typical (median)</dt><dd class="${q(0.5) >= 0 ? 'pos' : 'neg'}">${money(q(0.5), 1)}</dd><dt>Lucky (95th pct)</dt><dd class="pos">${money(q(0.95), 1)}</dd><dt>Chance of a loss</dt><dd>${(loss * 100).toFixed(1)}%</dd></dl>
  <div class="hist" aria-label="Profit distribution">${H.map((v, i) => `<div class="${lo + ((i + 0.5) * (hi - lo)) / bins < 0 ? 'l' : ''}" style="height:${((v / mx) * 100).toFixed(1)}%"></div>`).join('')}</div><div class="small dim" style="display:flex;justify-content:space-between"><span>${money(lo, 1)}</span><span>${money(hi, 1)}</span></div>`;
}

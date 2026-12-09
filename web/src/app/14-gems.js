/* ---------- gem corrupting ---------- */
/* Vaal Orb on a skill gem: four 25% buckets — no change, level ±1, socket ±1, quality −3..+3 (7 equal steps assumed).
   Omen of Corruption removes "no change", so each other bucket becomes 1/3. */
const GO = [
  ['lvl', '+1 level → level 21', 'sell as level 21'],
  ['sock', '+1 socket', 'e.g. 6 sockets on a 5-socket gem'],
  ['q23', 'Quality +3 → 23%', 'only a +3 roll reaches 23%'],
  ['q2122', 'Quality +1 / +2 → 21–22%', ''],
  ['none', 'Nothing useful', 'no change, or same / lower quality'],
  ['brick', 'Bricked', '−1 level or −1 socket']
];
const GODDS = {
  plain: { lvl: 0.125, sock: 0.125, q23: 0.25 / 7, q2122: 0.5 / 7, none: 0.25 + 1 / 7, brick: 0.25 },
  omen: { lvl: 1 / 6, sock: 1 / 6, q23: 1 / 21, q2122: 2 / 21, none: 4 / 21, brick: 1 / 3 }
};
const JEW = {
  none: ['None — keep 2', null, 0],
  lesser: ['Lesser Jeweller — 3', 'lesser-jeweller-s-orb', 3],
  greater: ['Greater Jeweller — 4', 'greater-jeweller-s-orb', 4],
  perfect: ['Perfect Jeweller — 5', 'perfect-jeweller-s-orb', 5]
};
const pb = m => (isFinite(m) ? (m * 100).toFixed(0) + '%' : '—');
function gemProject(o) {
  return Object.assign(
    {
      id: uid(),
      name: 'New gem',
      type: 'skill',
      cur: 'div',
      start: '',
      startLow: true,
      prisms: '4',
      jew: 'perfect',
      jewN: '1',
      omen: true,
      vals: { lvl: '', sock: '', q23: '', q2122: '', none: '', brick: '' },
      sell: { lvl: true, sock: true, q23: true, q2122: false, none: false, brick: false },
      batch: '30',
      tally: {},
      useTally: false,
      ccFrom: 'lvl',
      cc2123: '',
      ccDestroy: '50',
      ccWin: ''
    },
    o
  );
}
function gemDefaults() {
  const g = gemProject({ name: 'Gem 1' });
  return { cur: g.id, list: [g] };
}
const gp = () => {
  const G = st.gems;
  return G.list.find(x => x.id === G.cur) || G.list[0];
};
function gemCalc(pr) {
  const r = R();
  const toEx = v => {
    const n = num(v);
    return n > 0 ? fromU(n, pr.cur) : n === 0 ? 0 : NaN;
  };
  const miss = [];
  const it = id => item(id);
  const price = (id, lab) => {
    const x = it(id);
    const v = x ? bestBuy(x).v : NaN;
    if (!(v > 0)) miss.push(lab || (x && x.name) || id);
    return v > 0 ? v : 0;
  };
  const start = toEx(pr.start);
  if (!(start >= 0)) miss.push('starting gem');
  const nP = Math.max(0, Math.round(num(pr.prisms) || 0)),
    nJ = pr.jew === 'none' ? 0 : Math.max(0, Math.round(num(pr.jewN) || 0));
  const pP = nP ? price('gemcutter-s-prism') : 0,
    pJ = nJ ? price(JEW[pr.jew][1]) : 0,
    pO = pr.omen ? price('omen-of-corruption') : 0,
    pV = price('vaal-orb');
  const cost = (start > 0 ? start : 0) + nP * pP + nJ * pJ + pO + pV;
  const uId = pr.type === 'spirit' ? 'uncut-spirit-gem-level-20' : 'uncut-skill-gem-level-20';
  const needU = GO.some(([k]) => pr.startLow && pr.sell[k]);
  const U = needU ? price(uId) : 0;
  const gold =
    nP * goldOf(it('gemcutter-s-prism')) +
    (nJ ? nJ * goldOf(it(JEW[pr.jew][1])) : 0) +
    (pr.omen ? goldOf(it('omen-of-corruption')) : 0) +
    goldOf(it('vaal-orb'));
  const tl = pr.tally || {},
    n = GO.reduce((a, [k]) => a + (tl[k] || 0), 0),
    useT = pr.useTally && n > 0;
  const base = GODDS[pr.omen ? 'omen' : 'plain'];
  const P = {};
  GO.forEach(([k]) => {
    P[k] = useT ? (tl[k] || 0) / n : base[k];
  });
  const net = {},
    vmiss = [];
  GO.forEach(([k, lab]) => {
    const v = toEx(pr.vals[k]);
    if (!(v >= 0)) {
      if (pr.sell[k] || k === 'lvl') vmiss.push(lab);
    }
    const up = pr.startLow && pr.sell[k] ? U : 0;
    net[k] = (v >= 0 ? v : 0) - up;
  });
  const ev = GO.reduce((a, [k]) => a + P[k] * net[k], 0),
    profit = ev - cost,
    m = ev / cost;
  const other = GO.reduce((a, [k]) => (k === 'lvl' ? a : a + P[k] * net[k]), 0);
  const be21 = P.lvl > 0 ? (cost - other) / P.lvl + (pr.startLow && pr.sell.lvl ? U : 0) : NaN;
  const per21 = P.lvl > 0 ? cost / P.lvl + (pr.startLow && pr.sell.lvl ? U : 0) : NaN;
  return {
    cost,
    ev,
    profit,
    m,
    P,
    net,
    U,
    uId,
    start,
    nP,
    nJ,
    pP,
    pJ,
    pO,
    pV,
    gold,
    miss: [...new Set(miss)],
    vmiss,
    be21,
    per21,
    n,
    useT,
    toEx
  };
}
function gemSel(name, opts, val) {
  return `<select data-b="${name}" style="width:auto;min-height:38px">${opts.map(([v, l]) => `<option value="${v}" ${v === val ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
}
function gemPriceRow(id, label, qty) {
  const it = item(id);
  if (!it) return '';
  return `<div class="pi">${icon(it, 28)}<div><div class="small" style="font-weight:600">${qty ? esc(qty) + ' × ' : ''}${esc(label || it.name)}</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px"><div>${market(it, 'ex')}</div><div>${market(it, 'c')}</div></div></div></div>`;
}
function renderGems() {
  if (!st.gems || !st.gems.list || !st.gems.list.length) st.gems = gemDefaults();
  const pr = gp();
  const CU = { div: 'Divine', ex: 'Exalted', c: 'Chaos' };
  $('#gemChips').innerHTML =
    st.gems.list
      .map(
        g =>
          `<button class="btn sm" data-act="gemPick" data-id="${esc(g.id)}" aria-pressed="${g.id === pr.id}">${esc(g.name || 'Gem')}</button>`
      )
      .join('') +
    `<button class="btn sm ghost" data-act="gemNew">+ New gem</button><button class="btn sm ghost" data-act="gemCopy">Duplicate</button><button class="btn sm ghost danger" data-act="gemDel">Delete</button>`;
  $('#gemSetup').innerHTML = `<h3>1 · Your gem and what each attempt costs</h3>
  <div class="form" style="margin-top:10px"><label>Gem name<input data-b="gm|name" value="${esc(pr.name)}" placeholder="e.g. Spark"></label><label>Gem type${gemSel(
    'gm|type',
    [
      ['skill', 'Skill gem'],
      ['spirit', 'Spirit gem']
    ],
    pr.type
  )}</label><label>Gem prices in${gemSel(
    'gm|cur',
    [
      ['div', 'Divine'],
      ['ex', 'Exalted'],
      ['c', 'Chaos']
    ],
    pr.cur
  )}</label>
  <label>Starting gem costs (${CU[pr.cur]})<input data-b="gm|start" value="${esc(pr.start)}" inputmode="decimal" placeholder="e.g. 0.05"></label>
  <label>Starting gem level${gemSel(
    'gm|startLow',
    [
      ['1', 'Low — level to 20 later'],
      ['0', 'Already level 20']
    ],
    pr.startLow ? '1' : '0'
  )}</label>
  <label>Gemcutter’s Prisms (+5% quality each)<input data-b="gm|prisms" value="${esc(pr.prisms)}" inputmode="numeric"></label>
  <label>Sockets before corrupting${gemSel(
    'gm|jew',
    Object.entries(JEW).map(([k, v]) => [k, v[0]]),
    pr.jew
  )}</label>
  ${pr.jew === 'none' ? '' : `<label>How many Jeweller’s Orbs<input data-b="gm|jewN" value="${esc(pr.jewN)}" inputmode="numeric"></label>`}
  <label>Omen of Corruption (removes “no change”)${gemSel(
    'gm|omen',
    [
      ['1', 'Yes'],
      ['0', 'No']
    ],
    pr.omen ? '1' : '0'
  )}</label></div>
  <div class="small mute" style="margin-top:14px">Currency prices (I want : I have), shared with the other tabs</div>
  <div class="prices">${gemPriceRow('vaal-orb', 'Vaal Orb', 1)}${num(pr.prisms) > 0 ? gemPriceRow('gemcutter-s-prism', null, pr.prisms) : ''}${pr.jew !== 'none' ? gemPriceRow(JEW[pr.jew][1], null, pr.jewN) : ''}${pr.omen ? gemPriceRow('omen-of-corruption', null, 1) : ''}${pr.startLow ? gemPriceRow(pr.type === 'spirit' ? 'uncut-spirit-gem-level-20' : 'uncut-skill-gem-level-20', 'Level-20 uncut gem (only for gems you level up and sell)') : ''}</div>
  ${pr.example ? `<p class="small" style="color:var(--warn);margin-top:10px">The example gem’s prices are made up — rename it and type your own, or delete it.</p>` : ''}`;
  const c = gemCalc(pr);
  $('#gemOut').innerHTML =
    `<h3>2 · What each outcome sells for</h3><p class="small mute" style="margin:4px 0 10px">Type what each result sells for on the trade site (${CU[pr.cur]}). ${pr.startLow ? 'Tick “level to 20” for results you would upgrade with a level-20 uncut gem before selling; that gem’s cost is taken off.' : ''}</p>
  <div class="scroll"><table class="stack"><thead><tr><th>Outcome</th><th class="n">Chance</th><th>Sells for (${CU[pr.cur]})</th>${pr.startLow ? '<th>Level to 20</th>' : ''}<th class="n">Worth after costs</th><th>Tally</th></tr></thead><tbody>
  ${GO.map(([k, lab, sub]) => `<tr data-go="${k}"><td class="first"><div class="nm">${esc(lab)}</div>${sub ? `<div class="small dim">${esc(sub)}</div>` : ''}</td><td class="n" data-l="Chance" data-c="p"></td><td data-l="Sells for"><input data-b="gv|${k}" value="${esc(pr.vals[k])}" inputmode="decimal" placeholder="0" style="width:110px;text-align:right"></td>${pr.startLow ? `<td data-l="Level to 20"><input type="checkbox" data-b="gs|${k}" ${pr.sell[k] ? 'checked' : ''} style="width:22px;min-height:22px" aria-label="Level ${esc(lab)} to 20 before selling"></td>` : ''}<td class="n" data-l="Worth" data-c="net"></td><td data-l="Tally"><div class="tally"><button data-act="gtl" data-k="${k}" data-d="-1" aria-label="minus one">−</button><span data-c="t"></span><button data-act="gtl" data-k="${k}" data-d="1" aria-label="plus one">+</button></div></td></tr>`).join('')}</tbody></table></div>
  <div class="bar" style="margin:10px 0 0"><span class="rate">Odds from <span class="seg"><button data-act="gemUseT" data-v="0" aria-pressed="${!pr.useTally}">The game’s odds</button><button data-act="gemUseT" data-v="1" aria-pressed="${!!pr.useTally}">My tally (<span data-c="tn">${c.n}</span>)</button></span></span><button class="btn sm ghost" data-act="gemTlReset">Clear tally</button></div>`;
  $('#gemCC').innerHTML =
    `<h3>Optional · Second corruption with Crystallised Corruption</h3><p class="small mute" style="margin:4px 0 10px;max-width:90ch">Crystallised Corruption corrupts a gem a second time — or destroys it. Use it on a level-21 gem hoping for 23% quality, or on a 23% gem hoping for +1 level, to make a 21/23 gem.</p>
  <div class="form"><label>Gem you gamble${gemSel(
    'gm|ccFrom',
    [
      ['lvl', 'Level 21 gem (want 23%)'],
      ['q23', '23% quality gem (want level 21)']
    ],
    pr.ccFrom
  )}</label><label>21/23 gem sells for (${CU[pr.cur]})<input data-b="gm|cc2123" value="${esc(pr.cc2123)}" inputmode="decimal"></label><label>Chance it is destroyed (%)<input data-b="gm|ccDestroy" value="${esc(pr.ccDestroy)}" inputmode="decimal"></label><label>Chance you hit 21/23 (%)<input data-b="gm|ccWin" value="${esc(pr.ccWin)}" placeholder="${pr.ccFrom === 'lvl' ? '8.3' : '25'}" inputmode="decimal"></label></div>
  <div class="prices">${gemPriceRow('crystallised-corruption')}</div><div data-c="ccres" style="margin-top:10px"></div>`;
  $('#gemBatchCtl').innerHTML =
    `<div class="bar" style="margin:8px 0"><label class="rate">Attempts <input data-b="gm|batch" value="${esc(pr.batch)}" inputmode="numeric" style="width:80px"></label><button class="btn" data-act="gemSim">Simulate this batch</button></div>`;
  $('#gemSimOut').innerHTML = '';
  calcGems();
}
function calcGems() {
  const pr = gp();
  if (!pr) return;
  const c = gemCalc(pr);
  const u = UL[st.unit];
  const tl = pr.tally || {};
  $$('#gemOut tr[data-go]').forEach(tr => {
    const k = tr.dataset.go;
    const set = (x, v) => {
      const e = tr.querySelector(`[data-c="${x}"]`);
      if (e) e.innerHTML = v;
    };
    set('p', (c.P[k] * 100).toFixed(1) + '%');
    set('net', `<span class="${c.net[k] < 0 ? 'neg' : ''}">${money(c.net[k])}</span>`);
    set('t', String(tl[k] || 0));
  });
  const tn = $('#gemOut [data-c=tn]');
  if (tn) tn.textContent = c.n;
  const ok = !c.miss.length && c.cost > 0;
  const lvl =
    c.m >= 1.1 ? ['pos', 'Profitable'] : c.m >= 1 ? ['warn', 'Barely profitable'] : ['neg', 'Not profitable'];
  const N = Math.max(1, Math.floor(num(pr.batch) || 0));
  const at1 = 1 - (1 - c.P.lvl) ** N;
  $('#gemHero').innerHTML =
    `<div class="mt"><div><div class="small mute">Pays back per attempt · ${esc(pr.name)}${pr.omen ? ', with Omen of Corruption' : ''}</div>
  ${
    ok
      ? `<div class="verdict ${lvl[0]}"><span class="big">${(c.m * 100).toFixed(0)}%</span><span><b>${lvl[1]}</b><br><span class="small">${c.m >= 1 ? 'On average the results are worth more than the attempt costs.' : 'On average you get back less than each attempt costs.'}</span></span></div>
   <p class="small mute" style="margin:6px 0 0">Each attempt costs <b>${money(c.cost)}</b> and is worth <b>${money(c.ev)}</b> on average → <b class="${cls(c.m)}">${money(c.profit, 1)}</b> per attempt.</p>`
      : `<p class="mute" style="margin-top:8px">Fill in the missing prices: <b>${esc(c.miss.join(', '))}</b>.</p>`
  }
  ${c.vmiss.length ? `<p class="small" style="color:var(--warn);margin-top:6px">No sale price yet for: ${esc(c.vmiss.join(', '))} (counted as 0).</p>` : ''}</div>
  ${
    ok
      ? `<div><dl class="kv"><dt>Cost per attempt</dt><dd>${money(c.cost)}</dd>${(() => {
          const alt = gemCalc(Object.assign({}, pr, { omen: !pr.omen }));
          if (alt.miss.length) return '';
          const w = pr.omen ? c : alt,
            wo = pr.omen ? alt : c;
          const use = w.profit > wo.profit;
          return `<dt>Omen of Corruption</dt><dd>pays back <span class="${cls(w.m)}">${pb(w.m)} with</span> · <span class="${cls(wo.m)}">${pb(wo.m)} without</span> → <b>${use ? 'use it' : 'skip it'}</b></dd>`;
        })()}
   <dt>Chance of level 21</dt><dd>${(c.P.lvl * 100).toFixed(1)}% · 1 in ${fnum(1 / c.P.lvl, 1)}</dd>
   <dt>Average cost of one level-21 gem</dt><dd>${money(c.per21)}</dd>
   <dt>Level-21 gem must sell for at least</dt><dd>${money(c.be21)}</dd>
   <dt>Gold per attempt (buying the currency)</dt><dd>${fnum(c.gold, 0)}</dd></dl>
   <p class="small dim" style="margin-top:6px">“Average cost of one level-21 gem” counts every attempt as spent on chasing level 21; “must sell for at least” also credits what the other results sell for.</p></div>`
      : ''
  }</div>`;
  gemConfHTML(pr, c);
  $('#gemBatch').innerHTML =
    `${ok ? `<dl class="kv"><dt>Spend</dt><dd>${money(c.cost * N)}</dd><dt>Expected results worth</dt><dd>${money(c.ev * N)}</dd><dt>Expected profit</dt><dd class="${cls(c.m)}">${money(c.profit * N, 1)}</dd><dt>Expected level-21 gems</dt><dd>${fnum(c.P.lvl * N, 1)}</dd><dt>Chance of at least one level 21</dt><dd>${(at1 * 100).toFixed(0)}%</dd><dt>Gold</dt><dd>${fnum(c.gold * N, 0)}</dd></dl>` : '<p class="small dim">Needs every price above.</p>'}
  ${c.n ? `<p class="small mute" style="margin-top:10px">Your tally: ${c.n} attempts, ${tl.lvl || 0} level 21 (expected ${fnum(GODDS[pr.omen ? 'omen' : 'plain'].lvl * c.n, 1)}). Worth so far ${money(GO.reduce((a, [k]) => a + (tl[k] || 0) * c.net[k], 0))} vs ${money(c.cost * c.n)} spent.</p>` : ''}`;
  // second corruption
  const cc = $('#gemCC [data-c=ccres]');
  if (cc) {
    const pCC = (() => {
      const x = item('crystallised-corruption');
      return x ? bestBuy(x).v : NaN;
    })();
    const hold = c.net[pr.ccFrom] + (pr.startLow && pr.sell[pr.ccFrom] ? c.U : 0);
    const holdV = c.toEx(pr.vals[pr.ccFrom]);
    const dst = Math.min(100, Math.max(0, num(pr.ccDestroy))) / 100,
      win =
        Math.min(
          100,
          Math.max(
            0,
            num(pr.ccWin) >= 0 && String(pr.ccWin).trim() !== ''
              ? num(pr.ccWin)
              : pr.ccFrom === 'lvl'
                ? 8.3
                : 25
          )
        ) / 100;
    const v2123 = c.toEx(pr.cc2123);
    const lose = Math.max(0, 1 - dst - win);
    const brick = c.toEx(pr.vals.brick) || 0;
    if (!(pCC > 0) || !(v2123 > 0) || !(holdV > 0))
      cc.innerHTML =
        '<p class="small dim">Enter the Crystallised Corruption price, the 21/23 price, and the price of the gem you gamble (in the outcomes table).</p>';
    else {
      const evG = win * v2123 + lose * brick - pCC;
      const be = (holdV + pCC - lose * brick) / win;
      cc.innerHTML = `<dl class="kv"><dt>Sell the gem now</dt><dd>${money(holdV)}</dd><dt>Gamble it (average)</dt><dd class="${evG > holdV ? 'pos' : 'neg'}">${money(evG)}</dd><dt>Verdict</dt><dd class="${evG > holdV ? 'pos' : 'neg'}">${evG > holdV ? 'Gamble — it pays on average' : 'Sell — gambling loses on average'}</dd><dt>21/23 must sell for at least</dt><dd>${money(be)}</dd></dl><p class="small dim" style="margin-top:6px">${(dst * 100).toFixed(0)}% destroyed, ${(win * 100).toFixed(1)}% hit, ${(lose * 100).toFixed(1)}% survive without the hit (valued as “Bricked”). Destruction and hit chances are community estimates — edit them if you know better.</p>`;
    }
  }
  // compare all gems
  const rows = st.gems.list
    .map(g => ({ g, c: gemCalc(g) }))
    .sort((a, b) => (b.c.miss.length ? -1 : b.c.m) - (a.c.miss.length ? -1 : a.c.m));
  $('#gemCmp').innerHTML =
    `<h3>Which gem is the best niche?</h3><p class="small mute" style="margin:4px 0 10px">Every gem you have set up, best first. Add a gem for each one you’re considering and compare.</p><div class="scroll"><table class="stack"><thead><tr><th>Gem</th><th class="n">Cost / attempt</th><th class="n">Worth / attempt</th><th class="n">Profit / attempt</th><th class="n">Pays back</th><th class="n">Cost of one level 21</th></tr></thead><tbody>${rows.map(({ g, c }) => `<tr><td class="first"><button class="btn sm ghost" data-act="gemPick" data-id="${esc(g.id)}">${esc(g.name || 'Gem')}</button></td>${c.miss.length ? `<td colspan="5" class="small dim">needs prices: ${esc(c.miss.slice(0, 3).join(', '))}</td>` : `<td class="n" data-l="Cost">${money(c.cost)}</td><td class="n" data-l="Worth">${money(c.ev)}</td><td class="n ${cls(c.m)}" data-l="Profit">${money(c.profit, 1)}</td><td class="n ${cls(c.m)}" data-l="Pays back">${pb(c.m)}</td><td class="n" data-l="Level 21">${money(c.per21)}</td>`}</tr>`).join('')}</tbody></table></div>`;
}

/* how many gems before you're 90% / 95% sure to be ahead (simulated, same odds and values as above) */
const GCONF = {};
function gemConf(c) {
  const ks = GO.map(x => x[0]).filter(k => c.P[k] > 0),
    x = ks.map(k => c.net[k] - c.cost),
    pr = ks.map(k => c.P[k]);
  const key = x.map(v => v.toFixed(4)).join(',') + '|' + pr.map(v => v.toFixed(5)).join(',');
  if (GCONF[key]) return GCONF[key];
  const out = {};
  if (!(c.profit > 0)) {
    out.neg = true;
    return (GCONF[key] = out);
  }
  const cum = [];
  let a = 0;
  pr.forEach(v => {
    a += v;
    cum.push(a);
  });
  const run = (R, N) => {
    const S = new Float64Array(R),
      ahead = new Uint32Array(N + 1);
    for (let m = 1; m <= N; m++) {
      for (let r = 0; r < R; r++) {
        const q = Math.random() * a;
        let i = 0;
        while (i < cum.length - 1 && cum[i] < q) i++;
        S[r] += x[i];
        if (S[r] >= 0) ahead[m]++;
      }
    }
    return Array.from(ahead, v => v / R);
  };
  const need = (w, q) => {
    let ok = -1;
    for (let m = w.length - 1; m >= 1; m--) {
      if (w[m] >= q) ok = m;
      else break;
    }
    return ok;
  };
  let N = 400,
    R = 2000,
    w = run(R, N);
  for (let i = 0; i < 4 && need(w, 0.95) < 0; i++) {
    N *= 4;
    R = Math.max(300, Math.floor(R / 2.5));
    w = run(R, N);
  }
  Object.assign(out, { n90: need(w, 0.9), n95: need(w, 0.95), N, at: m => w[Math.min(N, Math.max(1, m))] });
  return (GCONF[key] = out);
}
function gemConfHTML(pr, c) {
  const el = $('#gemConf');
  if (!el) return;
  if (c.miss.length || !(c.cost > 0)) {
    el.innerHTML = '<h3>How many gems to be safe</h3><p class="small dim">Needs every price first.</p>';
    return;
  }
  const f = gemConf(c);
  if (f.neg) {
    el.innerHTML = `<h3>How many gems to be safe</h3><p class="neg" style="margin:6px 0 0"><b>No number is safe</b> — on average each gem loses ${money(-c.profit)}, so more gems only lose more.</p>`;
    return;
  }
  const box = (q, n) =>
    `<div class="gcbox"><div class="small mute">${q}% sure to end in profit</div>${n > 0 ? `<div class="gcn">${fnum(n, 0)} <span class="small mute">gems</span></div><div class="small mute">costs ≈ ${money(n * c.cost)} · <button class="linkb" data-act="gemUseN" data-v="${n}">use ${fnum(n, 0)}</button></div>` : `<div class="gcn small">more than ${fnum(f.N, 0)}</div>`}</div>`;
  el.innerHTML = `<h3>How many gems to be safe</h3><div class="gcrow">${box(90, f.n90)}${box(95, f.n95)}</div><p class="small dim" style="margin-top:8px">Simulated with the chances and prices above. Below this many, a run of bad luck can leave you behind even though the gem pays on average${c.P.lvl > 0 && c.P.lvl < 0.05 ? ' — most of the profit comes from the rare level 21' : ''}.</p>`;
}
function gemSim() {
  const pr = gp(),
    c = gemCalc(pr);
  const N = Math.max(1, Math.floor(num(pr.batch) || 0));
  if (c.miss.length) {
    $('#gemSimOut').innerHTML = '<p class="small dim">Needs every price first.</p>';
    return;
  }
  const ks = GO.map(x => x[0]),
    cum = [];
  let acc = 0;
  ks.forEach(k => {
    acc += c.P[k];
    cum.push(acc);
  });
  const runs = Math.max(300, Math.min(4000, Math.floor(4e5 / N))),
    res = [];
  for (let r0 = 0; r0 < runs; r0++) {
    let s = 0;
    for (let t = 0; t < N; t++) {
      const q = Math.random() * acc;
      let lo = 0;
      while (lo < cum.length - 1 && cum[lo] < q) lo++;
      s += c.net[ks[lo]];
    }
    res.push(s - N * c.cost);
  }
  res.sort((a, b) => a - b);
  const q = f => res[Math.min(runs - 1, Math.floor(f * runs))],
    loss = res.filter(x => x < 0).length / runs;
  $('#gemSimOut').innerHTML =
    `<dl class="kv" style="margin-top:10px"><dt>Unlucky (5th pct)</dt><dd class="${q(0.05) >= 0 ? 'pos' : 'neg'}">${money(q(0.05), 1)}</dd><dt>Typical (median)</dt><dd class="${q(0.5) >= 0 ? 'pos' : 'neg'}">${money(q(0.5), 1)}</dd><dt>Lucky (95th pct)</dt><dd class="pos">${money(q(0.95), 1)}</dd><dt>Chance you end up ahead</dt><dd class="${loss < 0.1 ? 'pos' : loss < 0.4 ? '' : 'neg'}">${((1 - loss) * 100).toFixed(0)}%</dd></dl><p class="small dim">${runs.toLocaleString()} simulated batches of ${N}.</p>`;
}

/* ---------- best way to flip each currency (Exalted, Chaos, Divine) ---------- */
const BASES = [
  ['ex', 'Exalted'],
  ['c', 'Chaos'],
  ['div', 'Divine']
];
const BNAME = { ex: 'Exalted', c: 'Chaos', div: 'Divine' };
const BID = { ex: EXID, c: CHID, div: DVID };
const BASE = { [EXID]: 'ex', [CHID]: 'c', [DVID]: 'div' };
/* instant conversion between the three: how much of `to` one `from` gets you now */
function conv(from, to) {
  if (from === to) return 1;
  const x = st.conv && st.conv[from + '>' + to];
  if (x && x.v > 0) return x.v;
  const r = R(),
    de = divEx(),
    dc = num(st.rates.divC);
  const f = {
    'c>ex': r.s,
    'ex>c': r.b > 0 ? 1 / r.b : NaN,
    'div>ex': de,
    'ex>div': de > 0 ? 1 / de : NaN,
    'div>c': dc,
    'c>div': dc > 0 ? 1 / dc : NaN
  }[from + '>' + to];
  return f > 0 ? f : NaN;
}
function convT(from, to) {
  const x = st.conv && st.conv[from + '>' + to];
  if (x && x.t) return x.t;
  const ts = st.rates.ts || {};
  return from === 'div' || to === 'div' ? (from === 'c' || to === 'c' ? ts.divC : ts.divEx) : ts.c;
}
function convBest(from, to) {
  if (from === to) return { v: 1, via: null };
  const d = conv(from, to);
  const o = ['ex', 'c', 'div'].find(x => x !== from && x !== to);
  const two = conv(from, o) * conv(o, to);
  if (two > 0 && !(d >= two)) return { v: two, via: o };
  return d > 0 ? { v: d, via: null } : { v: NaN };
}
/* one currency in one market: ask = what 1 costs now (Available), bid = what 1 sells for now (Competing) */
function sides(it, m) {
  const b = pair(it, m, 'b'),
    s = pair(it, m, 's');
  return {
    ask: b ? b.h / b.w : NaN,
    bid: s ? s.w / s.h : NaN,
    b,
    s,
    tb: (it.ts || {})[m + 'b'] || 0,
    ts: (it.ts || {})[m + 's'] || 0
  };
}
/* every price level with how many items it holds; the saved best price wins if you edited it since */
function depthOf(it, m) {
  const S = sides(it, m),
    d = it.d && it.d[m];
  const inf = q => (q > 0 ? q : Infinity);
  const same = (a, b) => Math.abs(a / b - 1) < 2e-3;
  let asks = [],
    bids = [];
  if (S.ask > 0)
    asks =
      d && d.t >= S.tb && d.asks && d.asks.length && same(d.asks[0][0], S.ask)
        ? d.asks.map(x => [x[0], inf(x[1])])
        : [[S.ask, inf(S.b && S.b.stock)]];
  if (S.bid > 0)
    bids =
      d && d.t >= S.ts && d.bids && d.bids.length && same(d.bids[0][0], S.bid)
        ? d.bids.map(x => [x[0], inf(x[1])])
        : [[S.bid, S.s && S.s.stock > 0 ? S.s.stock / S.bid : Infinity]];
  return { asks, bids, S };
}
const thinL = L => L.length > 1 && isFinite(L[0][1]) && isFinite(L[1][1]) && L[0][1] < L[1][1] * 0.15;
const swapOf = (r, m) => {
  let c1 = r.cv.v,
    c2 = 0;
  if (r.cv.via) {
    c1 = conv(r.B, r.cv.via);
    c2 = conv(r.cv.via, r.A);
  }
  const same = r.A === r.B;
  if (same) return { q: m, v: 0 };
  if (c2) {
    const v = Math.floor(m * c1 + 1e-9);
    return { v, q: Math.floor(v * c2 + 1e-9) };
  }
  return { v: 0, q: Math.floor(m * c1 + 1e-9) };
};
/* "now": walk down the listed prices one item at a time — the stock decides how far each price goes. Keeps the size with the most profit (or the least loss) within your trade size. */
function nowRound(r, asks, bids, budget) {
  if (!asks.length || !bids.length) return null;
  let ai = 0,
    al = asks[0][1],
    bi = 0,
    bl = bids[0][1],
    cost = 0,
    proc = 0,
    best = null,
    bestG = null;
  for (let n = 1; n <= 3000; n++) {
    while (al <= 1e-9 && ai < asks.length - 1) {
      ai++;
      al = asks[ai][1];
    }
    while (bl <= 1e-9 && bi < bids.length - 1) {
      bi++;
      bl = bids[bi][1];
    }
    if (al <= 1e-9 || bl <= 1e-9) break;
    cost += asks[ai][0];
    proc += bids[bi][0];
    al -= 1;
    bl -= 1;
    const k = Math.ceil(cost - 1e-9);
    if (k > budget && best) break;
    const m = Math.floor(proc + 1e-9);
    if (k < 1 || m < 1) continue;
    const w = swapOf(r, m);
    if (w.q < 1) continue;
    const c = { n, k, m, v: w.v, q: w.q, g: w.q / k, ai, bi };
    if (!best || c.q - c.k > best.q - best.k) best = c;
    if (!bestG || c.g > bestG.g + 1e-12) bestG = c;
  }
  return best && best.q > best.k ? best : bestG;
}
/* "orders": your own buy and sell orders at the best prices, as big as your trade size (whole items) */
function ordRound(r, pb, ps, budget) {
  let n = Math.max(1, Math.floor(budget / pb + 1e-9));
  for (let t = 0; t < 4000; t++, n++) {
    const k = Math.ceil(n * pb - 1e-9),
      m = Math.floor(n * ps + 1e-9);
    if (k < 1 || m < 1) continue;
    const w = swapOf(r, m);
    if (w.q < 1) continue;
    return { n, k, m, v: w.v, q: w.q, g: w.q / k };
  }
  return null;
}
function routesOf(it) {
  const D = {};
  BASES.forEach(([m]) => (D[m] = depthOf(it, m)));
  const out = [];
  for (const [A] of BASES)
    for (const [B] of BASES) {
      const cv = convBest(B, A);
      if (!(cv.v > 0)) continue;
      const a = D[A],
        b = D[B];
      const ct = A === B ? Infinity : convT(B, A) || 0;
      const budget = bankEx() * (A === 'ex' ? 1 : convBest('ex', A).v) || 1;
      if (a.asks.length && b.bids.length) {
        const r = {
          kind: 'now',
          A,
          B,
          cv,
          buyL: a.asks,
          sellL: b.bids,
          mx: (b.bids[0][0] * cv.v) / a.asks[0][0],
          t: Math.min(a.S.tb, b.S.ts, ct)
        };
        r.ch = nowRound(r, a.asks, b.bids, budget);
        if (r.ch) {
          r.m = r.ch.g;
          r.warn = r.ch.ai > 0 || r.ch.bi > 0 || thinL(a.asks) || thinL(b.bids);
          out.push(r);
        }
      }
      if (a.bids.length && b.asks.length) {
        const pb = a.bids[0][0],
          ps = b.asks[0][0];
        const r = {
          kind: 'orders',
          A,
          B,
          cv,
          pb,
          ps,
          aheadB: a.bids[0][1],
          aheadS: b.asks[0][1],
          thinB: thinL(a.bids),
          thinS: thinL(b.asks),
          nextB: a.bids[1],
          nextS: b.asks[1],
          mx: (ps * cv.v) / pb,
          t: Math.min(a.S.ts, b.S.tb, ct)
        };
        r.ch = ordRound(r, pb, ps, budget);
        if (r.ch) {
          r.m = r.ch.g;
          r.warn = r.thinB || r.thinS;
          out.push(r);
        }
      }
    }
  out.forEach(r => routeGold(r, it));
  return out.sort((x, y) => y.m - x.m);
}
function routeGold(r, it) {
  const c = r.ch;
  if (!c) return;
  const gI = goldK(it),
    gA = goldK(BI(r.A)),
    gB = goldK(BI(r.B)),
    gV = r.cv.via ? goldK(BI(r.cv.via)) : 0;
  let G = c.n * gI + c.m * gB;
  if (r.A !== r.B) {
    if (r.cv.via) G += c.v * gV;
    G += c.q * gA;
  }
  r.gold = G;
  r.pex = (c.q - c.k) * (r.A === 'ex' ? 1 : exPer(r.A, 'sell'));
  r.pg = perK(r.pex, G);
}
function bestRoutes(it) {
  const R0 = routesOf(it);
  const now = R0.find(r => r.kind === 'now') || null,
    ord = R0.find(r => r.kind === 'orders') || null;
  const pick = now && now.m > 1 ? now : ord && (!now || ord.m > now.m) ? ord : now;
  return { now, ord, pick };
}
const rt = (w, h) => ratioTxt(Array.isArray(w) ? w[0] : w.w, Array.isArray(w) ? w[1] : w.h);
function routeLine(r, it) {
  const A = BNAME[r.A],
    B = BNAME[r.B];
  if (r.kind === 'now')
    return r.A === r.B ? `Buy and sell in ${A} at once` : `Buy with ${A} → sell for ${B} → back to ${A}`;
  return r.A === r.B
    ? `Orders in ${A}: buy low, sell high`
    : `Order to buy with ${A} → order to sell for ${B} → back to ${A}`;
}
const BI = k =>
  item(BID[k]) || { name: BNAME[k], icon: 's:' + (k === 'c' ? 'chaos' : k === 'div' ? 'divine' : 'ex') };
function chainHTML(r, it, z) {
  z = z || 18;
  const c = r.ch;
  const pill = (q, ic) =>
    `<span class="cq" title="${esc(ic.name)}">${icon(ic, z)}<b>${fnum(q, 0)}</b></span>`;
  const ar = v => `<span class="ca"><i>${v}</i></span>`;
  const vb = r.kind === 'now' ? ['buy', 'sell'] : ['order', 'order'];
  return `<span class="chain">${pill(c.k, BI(r.A))}${ar(vb[0])}${pill(c.n, it)}${ar(vb[1])}${pill(c.m, BI(r.B))}${r.A !== r.B ? (r.cv.via ? ar('swap') + pill(c.v, BI(r.cv.via)) : '') + ar('swap') + pill(c.q, BI(r.A)) : ''}</span>`;
}
const rIn = p => ratioTxt(1, p),
  rOut = p => ratioTxt(p, 1);
/* how a "now" trade walks the listed prices: [[ratio, how many]] */
function walkTxt(L, n, out, X) {
  let need = n;
  const parts = [];
  for (const [p, q] of L) {
    if (need <= 0) break;
    const t = Math.min(need, q);
    parts.push(`${isFinite(q) && t < n ? fnum(t, 0) + ' at ' : ''}${out ? rOut(p) : rIn(p)}`);
    need -= t;
    if (!isFinite(q)) break;
  }
  return parts.join(', then ');
}
function routeSteps(r, it) {
  const c = r.ch,
    A = BNAME[r.A],
    B = BNAME[r.B],
    X = esc(it.name),
    s = [];
  const n0 = v => fnum(v, 0);
  if (r.kind === 'now') {
    const multiB = c.ai > 0,
      multiS = c.bi > 0;
    s.push(
      `Buy <b>${n0(c.n)} ${X}</b> for <b>${n0(c.k)} ${A}</b> <span class="dim">— at ${walkTxt(r.buyL, c.n, false)}${multiB ? ` · set your ratio to ${rIn(r.buyL[c.ai][0])} to fill all` : ''}</span>${isFinite(r.buyL[0][1]) ? `<div class="small dim">${n0(r.buyL[0][1])} listed at the best price</div>` : ''}`
    );
    s.push(
      `Sell the <b>${n0(c.n)}</b> for <b>${n0(c.m)} ${B}</b> <span class="dim">— at ${walkTxt(r.sellL, c.n, true)}</span>${multiS ? `<div class="tline">⚠ The best sell price only takes ${n0(r.sellL[0][1])} — the rest goes at a lower price.</div>` : thinL(r.sellL) ? `<div class="tline">⚠ Only ${n0(r.sellL[0][1])} wanted at ${rOut(r.sellL[0][0])}; next is ${rOut(r.sellL[1][0])}. It can vanish before you sell.</div>` : ''}`
    );
  } else {
    s.push(
      `Place a buy order: <b>${n0(c.n)} ${X}</b> for <b>${n0(c.k)} ${A}</b> <span class="dim">— at ${rIn(r.pb)}, then wait</span><div class="small dim">${isFinite(r.aheadB) ? n0(r.aheadB) + ' already wanted at this price — you queue behind them' : 'stock at this price not read'}</div>${r.thinB ? `<div class="tline">⚠ Thin: next price is ${rIn(r.nextB[0])} — this one may not last.</div>` : ''}`
    );
    s.push(
      `Place a sell order: the <b>${n0(c.n)}</b> for <b>${n0(c.m)} ${B}</b> <span class="dim">— at ${rOut(r.ps)}, then wait</span><div class="small dim">${isFinite(r.aheadS) ? n0(r.aheadS) + ' already for sale at this price — you queue behind them' : 'stock at this price not read'}</div>${r.thinS ? `<div class="tline">⚠ Thin: next price is ${rOut(r.nextS[0])} — this one may not last.</div>` : ''}`
    );
  }
  if (r.A !== r.B)
    s.push(
      r.cv.via
        ? `Swap <b>${n0(c.m)} ${B}</b> for <b>${n0(c.v)} ${BNAME[r.cv.via]}</b>, then those for <b>${n0(c.q)} ${A}</b> <span class="dim">(better than swapping directly)</span>`
        : `Swap <b>${n0(c.m)} ${B}</b> for <b>${n0(c.q)} ${A}</b>`
    );
  return `<ol class="steps">${s.map(x => '<li>' + x + '</li>').join('')}</ol><p class="small" style="margin:6px 0 0">${n0(c.k)} ${A} in, ${n0(c.q)} ${A} out: <b class="${cls(c.g)}">${c.q - c.k >= 0 ? '+' : ''}${n0(c.q - c.k)} ${A}</b> — whole items, within your trade size and the listed stock${r.mx && Math.abs(r.mx - c.g) > 0.0005 ? ` <span class="dim">(${pct(r.mx)} at the best prices alone)</span>` : ''}.</p><p class="small mute" style="margin:4px 0 0">Gold: ${isFinite(r.gold) ? `<b>${fnum(r.gold, 0)}</b> in exchange fees → <b class="${r.pg > 0 ? 'pos' : 'neg'}">${money(r.pg, 1)}</b> per 1,000 gold` : 'a fee is missing for one of these items — add it on the Data tab'}</p>`;
}

function liveRows() {
  const out = [];
  for (const it of st.items) {
    if (BASE[it.id] || it.example) continue;
    if (!BASES.some(([m]) => pair(it, m, 'b') || pair(it, m, 's'))) continue;
    const br = bestRoutes(it);
    if (st.onlyPos && !(br.pick && br.pick.m > 1)) continue;
    out.push({ it, br });
  }
  const key =
    st.liveSort === 'g'
      ? x => (x.br.pick && isFinite(x.br.pick.pg) ? x.br.pick.pg : -1e9)
      : x => (x.br.pick ? x.br.pick.m : 0);
  return out.sort((a, b) => key(b) - key(a));
}
function detailHTML(it, br) {
  const B = bankEx();
  const blk = (r, lab) =>
    `<div class="rblk"><div class="rh"><b>${lab}</b>${r ? ` <span class="margin ${cls(r.m)}">${pct(r.m)}</span>` : ' <span class="small dim">needs more prices</span>'}</div>${r ? `<div class="small mute">${esc(routeLine(r, it))}</div><div style="margin:8px 0 4px">${chainHTML(r, it, 24)}</div>${routeSteps(r, it)}` : ''}</div>`;
  const ed = BASES.map(
    ([m, n]) =>
      `<div class="emk"><div class="small mute">${n}</div>${rbox(it, m, 'b', 'buy')}${rbox(it, m, 's', 'sell')}</div>`
  ).join('');
  return `<div class="rgrid">${blk(br.now, 'Right now')}${blk(br.ord, 'With orders')}</div><div class="small mute" style="margin-top:14px">Saved prices, I want : I have — “buy” is the best Available, “sell” the best Competing. Change any that are wrong.</div><div class="emks">${ed}</div>`;
}

function liveRecRows() {
  const out = [];
  for (const rc of st.recipes) {
    let c;
    try {
      c = recCalc(rc);
    } catch (e) {
      continue;
    }
    if (c.miss.length || !isFinite(c.M.mix)) continue;
    out.push({ rc, c, g: recPG(rc) });
  }
  const key = st.liveSort === 'g' ? x => (x.g ? x.g.pg : -1e9) : x => x.c.M.mix;
  return out.sort((a, b) => key(b) - key(a));
}
function liveRecHTML() {
  const all = liveRecRows(),
    good = all.filter(x => x.c.M.mix > 1.0005);
  const head = `<div class="lhrow" style="margin-top:22px"><h2 class="lh">Recipes</h2><span class="sp"></span><a class="small" href="#recipes">All recipes →</a></div>`;
  if (!good.length)
    return (
      head +
      `<p class="small dim" style="margin:6px 0 0">${all.length ? `No recipe is profitable at your current prices (${all.length} of ${st.recipes.length} have every price).` : `No recipe has every price yet. Read the inputs and outputs of a recipe on the exchange and it appears here when it pays.`}</p>`
    );
  const row = ({ rc, c, g }) =>
    `<tr class="lrw" data-act="goRec" data-id="${esc(rc.id)}"><td class="first"><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">${side(rc.inputs)}<span class="gold">→</span>${side(rc.outputs)}</div><div class="nm small" style="margin-top:3px">${esc(rc.name)}</div></td><td class="n" data-l="Cost">${money(c.cost)}</td><td class="n" data-l="Margin"><span class="margin ${cls(c.M.mix)}">${pct(c.M.mix)}</span></td><td class="n" data-l="Per 1k gold">${g ? `<span class="${g.pg > 0 ? 'pos' : 'neg'}">${money(g.pg, 1)}</span>` : '<span class="small dim">fee?</span>'}</td><td class="n" data-l="Profit / craft"><span class="${cls(c.M.mix)}">${money(c.P.mix, 1)}</span></td><td class="n"><span class="tog" aria-hidden="true">→</span></td></tr>`;
  return (
    head +
    `<div class="scroll"><table class="stack lt"><thead><tr><th>Recipe</th><th class="n">Cost</th><th class="n">Margin</th><th class="n">Per 1k gold</th><th class="n">Profit / craft</th><th></th></tr></thead><tbody>${good.map(row).join('')}</tbody></table></div><p class="small dim" style="margin-top:6px">Best mix of Exalted and Chaos, from the prices you read · open one for the exact orders</p>`
  );
}
function renderLiveBoards() {
  const el = $('#liveFlips');
  if (!el) return;
  const rows = liveRows();
  const empty =
    SC.mode === 'app'
      ? `Nothing yet. In game, put a currency against Exalted, Chaos or Divine, point at the Market Ratio and press ${kbd(SC.hot || st.scan.hotkey)}.`
      : 'Currencies you read appear here with the best way to flip each.';
  const row = ({ it, br }) => {
    const p = br.pick,
      o = !!st.open['L' + it.id];
    const main = p
      ? `<div class="bw"><span class="kind ${p.kind}">${p.kind === 'now' ? 'now' : 'orders'}</span>${chainHTML(p, it, 18)}</div>`
      : '<span class="dim">needs a buy and a sell price</span>';
    return `<tr class="lrw" data-act="lOpen" data-id="${esc(it.id)}"><td class="first"><div class="it">${icon(it, 26)}<div class="nm">${esc(it.name)}</div></div></td><td data-l="Best way" class="small">${main}</td><td class="n" data-l="Margin">${p ? `<span class="margin ${cls(p.m)}">${pct(p.m)}</span>${p.warn ? ' <span class="tw" title="Little stock at the best price — open for details">⚠</span>' : ''}` : ''}</td><td class="n" data-l="Per 1k gold">${p ? (isFinite(p.pg) ? `<span class="${p.pg > 0 ? 'pos' : 'neg'}">${money(p.pg, 1)}</span>` : '<span class="small dim">fee?</span>') : ''}</td><td class="n" data-l="Updated">${p ? ageChip(p.t, !p.t) : ''}</td><td class="n"><span class="tog" aria-hidden="true">${o ? '▴' : '▾'}</span></td></tr>${o ? `<tr class="det"><td colspan="6">${detailHTML(it, br)}</td></tr>` : ''}`;
  };
  el.innerHTML = `<div class="lhrow"><h2 class="lh">Currencies</h2><span class="sp"></span><span class="small mute">Sort by</span><span class="seg"><button data-act="liveSort" data-v="m" aria-pressed="${st.liveSort !== 'g'}">Margin</button><button data-act="liveSort" data-v="g" aria-pressed="${st.liveSort === 'g'}">Per gold</button></span><button class="btn sm" data-act="onlyPos" aria-pressed="${!!st.onlyPos}" style="margin-left:6px">Only profitable</button></div>${rows.length ? `<div class="scroll"><table class="stack lt"><thead><tr><th>Currency</th><th>Best way</th><th class="n">Margin</th><th class="n" title="Profit for every 1,000 gold of exchange fees">Per 1k gold</th><th class="n">Updated</th><th></th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table></div><p class="small dim" style="margin-top:6px"><b>now</b> fills at once from listed orders · <b>orders</b> means placing a buy and a sell order and waiting · whole items, within your trade size and the listed stock · ⚠ little stock at the best price · <b>per 1k gold</b>: profit for every 1,000 gold the exchange charges (fees per item received; “fee?” = a fee is missing on the Data tab)</p>` : `<p class="mute empty">${empty}</p>`}${liveRecHTML()}`;
}
const inLive = () => {
  const a = document.activeElement;
  return a && a.closest && a.closest('#liveFlips,#liveProps');
};
function renderLiveSetup() {
  renderLiveBar();
}
function calcLive() {
  renderLiveBar();
  if (!inLive()) {
    if (st.liveTab === 'mm') renderMM();
    else renderLiveBoards();
  }
}
function liveSettings() {
  const s = st.scan,
    m = st.refMeta || {},
    h = SC.hello;
  st.share = st.share || { dir: '', me: '', seen: {}, who: {} };
  openModal(`<div class="hd"><h2>Settings</h2><button class="x" data-act="close" aria-label="Close">×</button></div>
 <div class="form"><label>Hotkey<select data-b="sc|hotkey">${HOTKEYS.map(k => `<option ${k === s.hotkey ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
  <label>Hourly prices<select data-b="nj|use"><option value="1" ${st.ninja.use !== false ? 'selected' : ''}>On (poe.ninja)</option><option value="0" ${st.ninja.use === false ? 'selected' : ''}>Off</option></select></label>
  <label>Trade size<span style="display:flex;gap:6px"><input data-b="s|bank" value="${esc(st.bank)}" inputmode="decimal"><select data-b="s|bankU" style="width:auto">${['ex', 'c', 'div'].map(u => `<option value="${u}" ${st.bankU === u ? 'selected' : ''}>${u}</option>`).join('')}</select></span></label>
  <label>League<select data-b="nj|league"><option value="auto" ${st.ninja.league === 'auto' ? 'selected' : ''}>Current${m.league && st.ninja.league === 'auto' ? ' (' + esc(m.league) + ')' : ''}</option>${(m.leagues || []).map(l => `<option ${l === st.ninja.league ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label></div>
 <p class="small mute" style="margin-top:8px"><b>Two price sources.</b> <b>poe.ninja</b> (${m.t ? 'updated ' + ago(m.t) : 'not loaded yet'}, then every hour): a price for every currency and the full currency list — used where you have no reading of your own. <b>GGG trade data</b> (${GG.t ? 'updated ' + ago(GG.t) : 'not loaded yet'}): what actually traded each hour — used by Market making for fill times. Your own readings always come first.</p>
 <div class="form" style="margin-top:8px"><label>Contact for poe2scout <span class="small dim">(optional — they ask apps to include an email or Discord name)</span><input data-b="s|scoutContact" value="${esc(st.scoutContact || '')}" placeholder="you@example.com" spellcheck="false"></label></div>
 <p class="small dim" style="margin-top:8px">Windows only allows app hotkeys with two modifier keys, so plain F9 can’t be used — Alt+Shift+F9 is the closest, and its Alt also shows Competing Trades. For a single key, map one to Alt+Shift+F9 in your mouse or keyboard software (or Microsoft PowerToys → Keyboard Manager).</p>
 <div class="pe" style="margin-top:12px"><span class="pl">Reading areas</span><span class="small">${st.scan.zones ? (st.scan.zones.src === 'mark' ? '<b>marked by you</b>' : '<b>learned automatically</b>') : '<span class="dim">not set yet — learned on the first reading</span>'}</span>${SC.mode === 'app' ? '<button class="btn sm" data-act="zonesOpen">Mark them…</button>' : ''}${st.scan.zones ? '<button class="btn sm ghost" data-act="zonesReset">Reset</button>' : ''}</div>
 <div class="bar">${SC.mode === 'app' ? `<button class="btn sm" data-act="scanDelay">Read in 3 s</button>${SC.hot ? '' : '<button class="btn sm" data-act="scanStart">Turn on the hotkey</button>'}<button class="btn sm" data-act="capsOpen">Captures folder</button>` : ''}<button class="btn sm" data-act="ninjaNow" title="Item prices and the list of currencies, from poe.ninja">Update poe.ninja prices</button><button class="btn sm" data-act="ggNow" title="How much traded each hour and at what prices, from GGG">Update GGG trade data</button><span class="sp"></span><button class="btn sm ghost danger" data-act="wipe">Clear all data</button></div>
 ${NATIVE && updApi() ? `<div class="pe" id="updRow" style="margin-top:12px;flex-wrap:wrap">${updRowHTML()}</div>` : ''}${shareUI()}
 <h3 style="margin-top:16px">Recent readings</h3>${
   st.log.length
     ? `<ul class="logl">${st.log
         .slice(0, 8)
         .map(
           (L, i) =>
             `<li><button class="lrow" data-act="logOpen" data-id="${i}">${L.fail ? '<span class="dot bad"></span><span class="small">' + esc(L.fail) + '</span>' : `${icon(item(L.want), 20)}<span class="gold">⇄</span>${icon(item(L.have), 20)}<span class="small">${esc((item(L.want) || {}).name || '')} / ${esc((item(L.have) || {}).name || '')} · ${esc(L.did)}${L.by ? ' · by ' + esc(L.by) : ''}</span>`}<span class="sp"></span><span class="small dim">${ago(L.t)}</span></button></li>`
         )
         .join('')}</ul>`
     : '<p class="small mute">None yet.</p>'
 }
 ${h ? `<p class="small dim" style="margin-top:12px">PowerShell ${esc(h.ps)} · text recognition ${h.ocr ? esc(h.lang) : 'not available'}${SC.dir ? ' · files in ' + esc(SC.dir) : ''}</p>` : ''}`);
}
async function logOpen(i) {
  const L = st.log[+i];
  if (!L) return;
  const rows = (arr, lab) =>
    arr && arr.length
      ? `<p class="small" style="margin:8px 0 0"><span class="dim">${lab}</span> ${arr.map(r => `${fnum(r[0])} : ${fnum(r[1])}${r[2] > 0 ? ' (' + fnum(r[2], 0) + ')' : ''}`).join(' · ')}</p>`
      : '';
  openModal(
    `<div class="hd"><h2>${L.fail ? 'Not read' : esc((item(L.want) || {}).name || L.want) + ' / ' + esc((item(L.have) || {}).name || L.have)}</h2><button class="x" data-act="close" aria-label="Close">×</button></div><p class="small mute">${esc(new Date(L.t).toLocaleString())} · ${esc(L.fail || L.did)}</p>${rows(L.mr && [L.mr], 'Market')}${rows(L.A, 'Available')}${rows(L.C, 'Competing')}<div id="logPic" style="margin-top:12px"></div>`,
    null,
    true
  );
  if (L.file && SC.mode === 'app') {
    try {
      const img = await loadCap(L.file);
      let j = null;
      try {
        j = JSON.parse(await SC.desk.fs.readFile(L.file.replace(/\.png$/, '.json'), 'utf8'));
      } catch (e) {}
      const c = document.createElement('canvas');
      const sc = Math.min(1, 1100 / img.width);
      c.width = img.width * sc;
      c.height = img.height * sc;
      c.style.width = '100%';
      c.style.borderRadius = '8px';
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, c.width, c.height);
      if (j) {
        g.lineWidth = 1;
        g.strokeStyle = 'rgba(134,201,143,.85)';
        ['lines', 'lw', 'lh', 'lmb'].forEach(k =>
          (j[k] || []).forEach(l =>
            l.w.forEach(w => g.strokeRect(w[1] * sc, w[2] * sc, w[3] * sc, w[4] * sc))
          )
        );
        g.lineWidth = 2;
        const Z = j.zones || {};
        [
          [Z.want, '#ec7a63'],
          [Z.have, '#ec7a63'],
          [Z.mid, '#9aa6ff'],
          [!j.zones && j.tip, '#9aa6ff']
        ].forEach(([r, col]) => {
          if (r) {
            g.strokeStyle = col;
            g.strokeRect(r[0] * sc, r[1] * sc, r[2] * sc, r[3] * sc);
          }
        });
      }
      const box = $('#logPic');
      if (box) {
        box.innerHTML =
          '<p class="small dim">Red: the I want / I have areas. Blue: the trades list. Green: text that was read.</p>';
        box.appendChild(c);
      }
    } catch (e) {
      const box = $('#logPic');
      if (box) box.innerHTML = '<p class="small dim">The picture is no longer on disk.</p>';
    }
  }
}

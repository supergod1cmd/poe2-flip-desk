/* ---------- market making planner (Live → Market making) ---------- */
/* GGG's public hourly summary of the Currency Exchange: per pair and hour, units traded on each side and the lowest/highest ratio. */
const GG = {
  hours: {},
  ids: null,
  rev: null,
  t: 0,
  busy: false,
  msg: '',
  league: '',
  loaded: false,
  wanted: false
};
const GGU = 'https://web.poecdn.com/api/currency-exchange/poe2/';
async function ggLoadCache() {
  if (GG.loaded || !SC.dir || !SC.desk) return;
  GG.loaded = true;
  try {
    const f = SC.dir + '\\ggg.json';
    if (await SC.desk.fs.exists(f)) {
      const o = JSON.parse(await SC.desk.fs.readFile(f, 'utf8'));
      GG.hours = o.hours || {};
      GG.league = o.league || '';
      GG.t = o.t || 0;
    }
  } catch (e) {}
  try {
    const f = SC.dir + '\\ggg-ids.json';
    if (await SC.desk.fs.exists(f)) GG.ids = JSON.parse(await SC.desk.fs.readFile(f, 'utf8'));
  } catch (e) {}
}
async function ggIds() {
  if (GG.ids) return GG.ids;
  const tmp = SC.dir + '\\base_items.json';
  await wcmd(
    { op: 'get', url: 'https://repoe-fork.github.io/poe2/base_items.min.json', file: tmp, ua: NINJA_UA },
    180000
  );
  const j = JSON.parse((await SC.desk.fs.readFile(tmp, 'utf8')).replace(/^\uFEFF/, ''));
  const ids = {};
  for (const [k, v] of Object.entries(j)) if (v && v.name) ids[k.split('/').pop()] = v.name;
  GG.ids = ids;
  await SC.desk.fs.writeFile(SC.dir + '\\ggg-ids.json', JSON.stringify(ids));
  return ids;
}
const ggShort = s => String(s).split('/').pop();
function ggLeague(j) {
  const want = st.refMeta && st.refMeta.league;
  const cnt = {};
  for (const m of j.markets || []) cnt[m.league] = (cnt[m.league] || 0) + 1;
  if (want && cnt[want]) return want;
  return (
    Object.entries(cnt)
      .filter(([l]) => !/^(Standard|Hardcore)$|^HC |Hardcore|SSF/i.test(l))
      .sort((a, b) => b[1] - a[1])
      .map(x => x[0])[0] || ''
  );
}
/* one hour, one league, only pairs that involve Exalted, Chaos or Divine: [idA, idB, volA, volB, lowA, lowB, highA, highB] */
function ggParseHour(j, league) {
  const base = new Set(['CurrencyAddModToRare', 'CurrencyRerollRare', 'CurrencyModValues']);
  const ids = GG.ids || {};
  for (const [k, v] of Object.entries(ids))
    if (['Exalted Orb', 'Chaos Orb', 'Divine Orb'].includes(v)) base.add(k);
  const out = [];
  for (const m of j.markets || []) {
    if (m.league !== league) continue;
    const pr = (m.market_pair || String(m.market_id || '').split('|')).map(ggShort);
    if (pr.length !== 2) continue;
    const [A, B] = pr;
    if (!base.has(A) && !base.has(B)) continue;
    const g = (o, k) => {
      if (!o) return 0;
      for (const [kk, v] of Object.entries(o)) if (ggShort(kk) === k) return +v || 0;
      return 0;
    };
    out.push([
      A,
      B,
      g(m.volume_traded, A),
      g(m.volume_traded, B),
      g(m.lowest_ratio, A),
      g(m.lowest_ratio, B),
      g(m.highest_ratio, A),
      g(m.highest_ratio, B)
    ]);
  }
  return out;
}
async function ggUpdate(manual) {
  if (GG.busy || SC.mode !== 'app' || !SC.w || !SC.dir) return;
  GG.busy = true;
  GG.msg = 'Loading GGG hourly data…';
  renderMM();
  try {
    await ggLoadCache();
    await ggIds();
    GG.rev = null;
    const H = Math.floor(Date.now() / 3600e3) * 3600 - 3600;
    const want = [];
    for (let k = 0; k < 24; k++) {
      const h = H - k * 3600;
      if (!GG.hours[h]) want.push(h);
    }
    let done = 0;
    for (const h of want) {
      GG.msg = `Loading GGG hourly data ${++done} of ${want.length}…`;
      renderMM();
      try {
        await wcmd({ op: 'get', url: GGU + h, file: SC.dir + '\\ggg-hour.json', ua: NINJA_UA }, 120000);
        const j = JSON.parse(
          (await SC.desk.fs.readFile(SC.dir + '\\ggg-hour.json', 'utf8')).replace(/^\uFEFF/, '')
        );
        if (j.markets && j.markets.length) {
          const lg = ggLeague(j);
          GG.league = lg;
          GG.hours[h] = ggParseHour(j, lg);
        }
      } catch (e) {}
      await sleep(GG.delay != null ? GG.delay : 1200);
    }
    for (const h of Object.keys(GG.hours)) if (+h < H - 23 * 3600) delete GG.hours[h];
    GG.t = Date.now();
    GG.msg = '';
    await SC.desk.fs.writeFile(
      SC.dir + '\\ggg.json',
      JSON.stringify({ league: GG.league, t: GG.t, hours: GG.hours })
    );
    if (manual) toast('Hourly data updated');
  } catch (e) {
    GG.msg = 'Could not load the GGG hourly data: ' + e.message;
  } finally {
    GG.busy = false;
    renderMM();
  }
}
function ggMaybe() {
  if (SC.mode !== 'app' || !SC.w || !GG.wanted) return;
  ggLoadCache().then(() => {
    if (!GG.t || Date.now() - GG.t > 58 * 60e3) ggUpdate(false);
  });
}
function ggId(name) {
  if (!GG.ids) return null;
  if (!GG.rev) {
    GG.rev = {};
    const seen = new Set();
    for (const rows of Object.values(GG.hours))
      for (const r of rows) {
        seen.add(r[0]);
        seen.add(r[1]);
      }
    for (const id of seen) {
      const n = GG.ids[id];
      if (n && !GG.rev[normName(n)]) GG.rev[normName(n)] = id;
    }
  }
  return GG.rev[normName(name)] || null;
}
/* last 24 h for one pair, as price of X in Q: units of X traded, average, lowest, highest */
function ggStats(xName, qName) {
  const sx = ggId(xName),
    sq = ggId(qName);
  const nH = Object.keys(GG.hours).length;
  if (!sx || !sq || !nH) return null;
  let vX = 0,
    vQ = 0,
    lo = Infinity,
    hi = 0;
  const pts = [];
  for (const [h, rows] of Object.entries(GG.hours))
    for (const r of rows) {
      let f;
      if (r[0] === sx && r[1] === sq) f = 0;
      else if (r[0] === sq && r[1] === sx) f = 1;
      else continue;
      const vx = f ? r[3] : r[2],
        vq = f ? r[2] : r[3];
      const p = (x, q) => (x > 0 && q > 0 ? q / x : NaN);
      const p1 = f ? p(r[5], r[4]) : p(r[4], r[5]),
        p2 = f ? p(r[7], r[6]) : p(r[6], r[7]);
      vX += vx;
      vQ += vq;
      for (const x of [p1, p2])
        if (x > 0) {
          lo = Math.min(lo, x);
          hi = Math.max(hi, x);
        }
      if (vx > 0 && vq > 0) pts.push([+h, vq / vx]);
    }
  return {
    vX,
    vQ,
    perH: vX / nH,
    avg: vX > 0 ? vQ / vX : NaN,
    lo: isFinite(lo) ? lo : NaN,
    hi: hi || NaN,
    pts: pts.sort((a, b) => a[0] - b[0]),
    nH
  };
}
/* value of 1 of something in Exalted */
const valEx = it =>
  BASE[it.id] ? exPer(BASE[it.id], 'sell') : bestSell(it).v > 0 ? bestSell(it).v : refEx(it);
/* both lists of a saved reading, as price of X in Q with how many X */
function bookDepth(e, wantIsX) {
  const ok = r => r && r[0] > 0 && r[1] > 0;
  let asks = [],
    bids = [];
  if (wantIsX) {
    asks = (e.A || []).filter(ok).map(([a, b, s]) => [b / a, s > 0 ? s : Infinity]);
    bids = (e.C || []).filter(ok).map(([a, b, s]) => [b / a, s > 0 ? (s * a) / b : Infinity]);
  } else {
    bids = (e.A || []).filter(ok).map(([a, b, s]) => [a / b, s > 0 ? (s * b) / a : Infinity]);
    asks = (e.C || []).filter(ok).map(([a, b, s]) => [a / b, s > 0 ? s : Infinity]);
  }
  asks.sort((x, y) => x[0] - y[0]);
  bids.sort((x, y) => y[0] - x[0]);
  return { asks, bids };
}
/* one step inside the gap, in the game's own display (two decimals on the side that is not 1) */
function stepIn(p, up) {
  if (p >= 1) return Math.round((p + (up ? 0.01 : -0.01)) * 100) / 100;
  const inv = Math.round((1 / p + (up ? -0.01 : 0.01)) * 100) / 100;
  return inv > 0 ? 1 / inv : p;
}
const stepK = (p, up, k) => {
  for (let i = 0; i < k; i++) p = stepIn(p, up);
  return p;
};
function gapSteps(bid, ask) {
  let n = 0,
    p = bid;
  while (n < 400) {
    p = stepIn(p, true);
    if (!(p < ask - 1e-9)) break;
    n++;
  }
  return n;
}
function mmCalc(o) {
  const { X, Q, e } = o;
  const d = bookDepth(e, o.wantIsX);
  const r = { X, Q, t: e.t, d };
  if (!d.asks.length || !d.bids.length) {
    r.need =
      !d.asks.length && !d.bids.length
        ? 'both lists'
        : !d.asks.length
          ? 'the Available list'
          : 'the Competing list';
    return r;
  }
  const bid = d.bids[0][0],
    ask = d.asks[0][0];
  Object.assign(r, { bid, ask, gap: ask / bid - 1 });
  if (!(ask > bid)) {
    r.crossed = true;
    return r;
  }
  r.steps = gapSteps(bid, ask);
  r.si = Math.min(st.mmSteps || 1, Math.floor(r.steps / 2));
  if (r.si < 1) {
    r.tight = true;
    return r;
  }
  const buy = stepK(bid, true, r.si),
    sell = stepK(ask, false, r.si);
  if (!(buy < sell)) {
    r.tight = true;
    return r;
  }
  const vq = valEx(Q);
  const budgetQ = vq > 0 ? bankEx() / vq : NaN;
  const n0 = Math.max(1, Math.floor((budgetQ > 0 ? budgetQ : buy) / buy + 1e-9));
  const want = sell / buy - 1;
  /* whole units whose ratio shows exactly the target price in the game (2 decimals); the biggest that fits your trade size, else the smallest */
  const disp = p => (p >= 1 ? p : 1 / p);
  const hits = tol => {
    const c = [];
    for (let n = 1; n <= 500; n++) {
      const k = Math.ceil(n * buy - 1e-9),
        m = Math.floor(n * sell + 1e-9);
      if (m <= k || k / n >= ask || m / n <= bid) continue;
      if (Math.abs(disp(k / n) - disp(buy)) < tol && Math.abs(disp(m / n) - disp(sell)) < tol)
        c.push({ n, k, m });
    }
    return c;
  };
  const cap = Math.max(n0, 20);
  let c = hits(0.00501);
  r.exact = true;
  if (!c.some(x => x.n <= cap)) {
    const c2 = hits(0.01501).filter(x => x.n <= cap);
    if (c2.length || !c.length) {
      c = c2.length ? c2 : hits(0.01501);
      r.exact = false;
    }
  }
  if (!c.length) {
    let best = null;
    for (let n = 1; n <= 500; n++) {
      const k = Math.ceil(n * buy - 1e-9),
        m = Math.floor(n * sell + 1e-9);
      if (m <= k || k / n >= ask || m / n <= bid) continue;
      const loss = (k / n - buy) / buy + (sell - m / n) / sell;
      if (loss <= want * 0.25) {
        best = { n, k, m };
        break;
      }
    }
    if (best) c = [best];
  }
  let o2 = c.filter(x => x.n <= n0).pop() || c[0];
  if (budgetQ > 0 && (!o2 || o2.k > budgetQ * 1.05)) {
    let best = null;
    for (let n = 1; n <= Math.min(n0, 500); n++) {
      const k = Math.ceil(n * buy - 1e-9),
        m = Math.floor(n * sell + 1e-9);
      if (m <= k || k > budgetQ * 1.05 || k / n >= ask || m / n <= bid) continue;
      const loss = (k / n - buy) / buy + (sell - m / n) / sell;
      if (loss > want * 0.5) continue;
      if (!best || m - k > best.m - best.k) best = { n, k, m };
    }
    if (best) {
      o2 = best;
      r.exact = false;
    }
  }
  {
    const ok = n => {
      const k = Math.ceil(n * buy - 1e-9),
        m = Math.floor(n * sell + 1e-9);
      if (m <= k || k / n >= ask || m / n <= bid) return null;
      const loss = (k / n - buy) / buy + (sell - m / n) / sell;
      return loss > want * 0.5 ? null : { n, k, m };
    };
    const lad = [];
    for (let n = 1; n <= 500; n++) {
      const x = ok(n);
      if (x) {
        const L = lad[lad.length - 1],
          pa = L ? L.m - L.k : 0,
          p = x.m - x.k;
        if (!L || (p > pa && p >= pa * 1.25)) lad.push(x);
      }
    }
    r.lad = lad;
    r.key = X.id + '|' + Q.id;
    const want_n = st.mmN && st.mmN[r.key];
    if (want_n && lad.length) {
      let pick = lad[0];
      for (const x of lad) if (x.n <= want_n) pick = x;
      o2 = pick;
      r.manual = true;
      r.exact = false;
    }
    if (o2 && lad.length) {
      let i = -1;
      for (let j = 0; j < lad.length; j++) if (lad[j].n <= o2.n) i = j;
      r.li = i;
    }
  }
  if (!o2) {
    r.tight = true;
    return r;
  }
  Object.assign(r, {
    n: o2.n,
    k: o2.k,
    m: o2.m,
    buy,
    sell,
    margin: o2.m / o2.k - 1,
    profitEx: (o2.m - o2.k) * vq,
    gold: o2.n * goldOf(X) + o2.m * goldOf(Q),
    overBudget: !r.manual && budgetQ > 0 && o2.k > budgetQ * 1.05,
    cost: o2.k * vq,
    one: buy * vq
  });
  const g = ggStats(X.name, Q.name);
  r.g = g;
  if (g && g.perH > 0) {
    r.tFill = o2.n / (g.perH / 2);
    r.perHour = r.profitEx / Math.max(r.tFill, 0.1);
  }
  r.risky = g && g.lo > 0 && g.hi > 0 && g.hi / g.lo - 1 > Math.max(r.gap, 0.0001) * 1.5;
  {
    const gx = goldK(X),
      gq = goldK(Q);
    r.gold = r.n * gx + r.m * gq;
    r.pg = perK(r.profitEx, r.gold);
  }
  return r;
}
function mmRows() {
  const seen = new Map();
  for (const [key, e] of Object.entries(st.book || {})) {
    const [wa, ha] = key.split('>');
    const W = item(wa),
      H = item(ha);
    if (!W || !H || !e) continue;
    let X, Q;
    if (BASE[ha] && !BASE[wa]) {
      X = W;
      Q = H;
    } else if (BASE[wa] && !BASE[ha]) {
      X = H;
      Q = W;
    } else {
      const a = valEx(W),
        b = valEx(H);
      if (!(a > 0 && b > 0)) continue;
      if (a >= b) {
        X = W;
        Q = H;
      } else {
        X = H;
        Q = W;
      }
    }
    const mk = X.id + '|' + Q.id,
      prev = seen.get(mk);
    if (prev && prev.e.t >= e.t) continue;
    seen.set(mk, { X, Q, e, wantIsX: wa === X.id });
  }
  const rows = [...seen.values()].map(mmCalc);
  const score = r =>
    r.need || r.tight || r.crossed
      ? -2e6
      : r.overBudget
        ? -1e6 + r.margin
        : r.perHour > 0
          ? 1e6 + r.perHour
          : r.margin;
  return rows.sort((a, b) => score(b) - score(a));
}
const dur = h =>
  !(h > 0)
    ? '—'
    : h < 1 / 60
      ? '< 1 min'
      : h < 1
        ? Math.round(h * 60) + ' min'
        : h < 48
          ? (h < 10 ? h.toFixed(1) : Math.round(h)) + ' h'
          : Math.round(h / 24) + ' days';
function mmBar(r) {
  if (!(r.buy > 0)) return '';
  const g = r.g || {};
  const lo = Math.min(r.bid, g.lo > 0 ? g.lo : r.bid),
    hi = Math.max(r.ask, g.hi > 0 ? g.hi : r.ask);
  const W = 420,
    x = p => 50 + ((p - lo) / (hi - lo || 1)) * (W - 100);
  const mk = (p, c, lab, y) =>
    `<line x1="${x(p)}" x2="${x(p)}" y1="10" y2="34" stroke="${c}" stroke-width="2"/><text x="${x(p)}" y="${y}" fill="${c}" font-size="10" text-anchor="middle">${lab}</text>`;
  return `<svg viewBox="0 0 ${W} 58" class="mmbar" role="img" aria-label="Where your orders sit">${g.lo > 0 ? `<rect x="${x(g.lo)}" y="16" width="${Math.max(2, x(g.hi) - x(g.lo))}" height="12" rx="3" fill="var(--rest)"/>` : ''}${g.avg > 0 ? `<circle cx="${x(g.avg)}" cy="22" r="3" fill="var(--ink)"/>` : ''}
  ${mk(r.bid, 'var(--dim)', 'best buyer', 8)}${mk(r.ask, 'var(--dim)', 'best seller', 8)}${mk(r.buy, 'var(--pos)', 'your buy', 48)}${mk(r.sell, 'var(--gold)', 'your sell', 56)}</svg>`;
}
/* hour by hour for one pair, as price of X in Q: [{h, vx, lo, hi, avg}] — hours with no trades have vx 0 */
function ggHourly(xName, qName) {
  const sx = ggId(xName),
    sq = ggId(qName);
  if (!sx || !sq) return [];
  const hs = Object.keys(GG.hours)
    .map(Number)
    .sort((a, b) => a - b)
    .slice(-24);
  return hs.map(h => {
    const o = { h, vx: 0, lo: NaN, hi: NaN, avg: NaN };
    for (const r of GG.hours[h] || []) {
      let f;
      if (r[0] === sx && r[1] === sq) f = 0;
      else if (r[0] === sq && r[1] === sx) f = 1;
      else continue;
      const vx = f ? r[3] : r[2],
        vq = f ? r[2] : r[3];
      const p = (x, q) => (x > 0 && q > 0 ? q / x : NaN);
      const a = f ? p(r[5], r[4]) : p(r[4], r[5]),
        b = f ? p(r[7], r[6]) : p(r[6], r[7]);
      o.vx += vx;
      const ps = [a, b].filter(x => x > 0);
      if (ps.length) {
        o.lo = Math.min(isNaN(o.lo) ? Infinity : o.lo, ...ps);
        o.hi = Math.max(isNaN(o.hi) ? 0 : o.hi, ...ps);
      }
      if (vx > 0 && vq > 0) o.avg = vq / vx;
    }
    return o;
  });
}
/* the last 24 hours: price range and average per hour, your two orders, and the volume underneath */
function mmChart(r) {
  const H = ggHourly(r.X.name, r.Q.name);
  if (!H.length || !H.some(o => o.vx > 0)) return '';
  const W = 480,
    L = 46,
    Rg = 84,
    T = 10,
    PH = 92,
    VT = T + PH + 14,
    VH = 34,
    XL = VT + VH + 14,
    HT = XL + 4,
    n = H.length,
    sw = (W - L - Rg) / n,
    cx = i => L + (i + 0.5) * sw;
  const lows = H.map(o => o.lo)
      .filter(x => x > 0)
      .sort((a, b) => a - b),
    highs = H.map(o => o.hi)
      .filter(x => x > 0)
      .sort((a, b) => a - b);
  const q = (a, f) => (a.length ? a[Math.min(a.length - 1, Math.floor(f * a.length))] : NaN);
  let lo = Math.min(...[q(lows, 0.1), r.buy, r.bid].filter(x => x > 0)),
    hi = Math.max(...[q(highs, 0.9), r.sell, r.ask].filter(x => x > 0));
  const pad = (hi - lo || hi * 0.02 || 1) * 0.1;
  lo -= pad;
  hi += pad;
  const y = p => T + PH - ((Math.min(hi, Math.max(lo, p)) - lo) / (hi - lo)) * PH;
  const vmax = Math.max(...H.map(o => o.vx)) || 1;
  const f = v => fnum(v);
  const tm = h => {
    const d = new Date(h * 1000);
    return String(d.getHours()).padStart(2, '0') + ':00';
  };
  let g = '';
  /* your orders */
  let yb = y(r.buy),
    ys = y(r.sell);
  let lb = yb,
    ls = ys;
  if (lb - ls < 12) {
    const m = (lb + ls) / 2;
    lb = m + 6;
    ls = m - 6;
  }
  g += `<line x1="${L}" x2="${W - Rg + 4}" y1="${ys}" y2="${ys}" stroke="var(--gold)" stroke-dasharray="4 3" stroke-width="1.2"/><line x1="${L}" x2="${W - Rg + 4}" y1="${yb}" y2="${yb}" stroke="var(--pos)" stroke-dasharray="4 3" stroke-width="1.2"/>`;
  g += `<text x="${W - Rg + 8}" y="${ls + 3.5}" fill="var(--gold)" font-size="11">sell ${f(r.sell)}</text><text x="${W - Rg + 8}" y="${lb + 3.5}" fill="var(--pos)" font-size="11">buy ${f(r.buy)}</text>`;
  /* axis: top and bottom price */
  g += `<text x="${L - 6}" y="${T + 4}" fill="var(--dim)" font-size="10" text-anchor="end">${f(hi)}</text><text x="${L - 6}" y="${T + PH}" fill="var(--dim)" font-size="10" text-anchor="end">${f(lo)}</text><line x1="${L}" x2="${W - Rg + 4}" y1="${T + PH + 0.5}" y2="${T + PH + 0.5}" stroke="var(--line2)"/>`;
  /* average trend */
  const pts = H.map((o, i) => (o.avg > 0 ? `${cx(i).toFixed(1)},${y(o.avg).toFixed(1)}` : null));
  let path = '',
    on = false;
  pts.forEach(p => {
    if (p) {
      path += (on ? ' L' : ' M') + p;
      on = true;
    } else on = false;
  });
  if (path) g += `<path d="${path}" fill="none" stroke="var(--ink)" stroke-opacity=".35" stroke-width="1"/>`;
  H.forEach((o, i) => {
    const x = cx(i);
    if (o.lo > 0 && o.hi > 0) {
      const y1 = y(o.hi),
        y2 = y(o.lo);
      g += `<line x1="${x}" x2="${x}" y1="${y1}" y2="${Math.max(y2, y1 + 2)}" stroke="var(--wick)" stroke-width="4" stroke-linecap="round"/>`;
    }
    if (o.avg > 0) g += `<circle cx="${x}" cy="${y(o.avg)}" r="2.3" fill="var(--ink)"/>`;
    if (o.vx > 0) {
      const h = Math.max(1.5, (o.vx / vmax) * VH);
      g += `<rect x="${x - sw * 0.32}" y="${VT + VH - h}" width="${sw * 0.64}" height="${h}" rx="1.5" fill="var(--vbar)"/>`;
    }
    g += `<rect x="${x - sw / 2}" y="${T}" width="${sw}" height="${VT + VH - T}" fill="transparent"><title>${tm(o.h)} — ${o.vx > 0 ? `${fnum(o.vx, 0)} traded · ${o.lo > 0 ? f(o.lo) + (o.hi > o.lo ? ' – ' + f(o.hi) : '') : '—'}${o.avg > 0 ? ' · average ' + f(o.avg) : ''}` : 'no trades'}</title></rect>`;
  });
  /* volume scale and time labels */
  g += `<text x="${L - 6}" y="${VT + 8}" fill="var(--dim)" font-size="10" text-anchor="end">${fnum(vmax, 0)}</text><text x="${W - Rg + 8}" y="${VT + VH - 2}" fill="var(--dim)" font-size="10">traded / h</text>`;
  [0, Math.floor((n - 1) / 2), n - 1].forEach(i => {
    g += `<text x="${cx(i)}" y="${XL}" fill="var(--dim)" font-size="10" text-anchor="middle">${tm(H[i].h)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${HT}" class="mmchart" role="img" aria-label="Price range and volume for each of the last ${n} hours">${g}</svg>
  <p class="small dim" style="margin:2px 0 0">Bars: lowest to highest price each hour, dots: the average, dashed: your buy and sell. Bottom: ${esc(r.X.name)} traded each hour. Hover an hour for its numbers.</p>`;
}

function mmDetail(r) {
  const X = esc(r.X.name),
    Q = esc(r.Q.name),
    g = r.g;
  const ri = p => ratioTxt(1, p),
    ro = p => ratioTxt(p, 1);
  return `<div class="mmd"><div class="rblk"><b>Type these two orders</b><ol class="steps"><li>Buy: I want <b>${fnum(r.n, 0)} ${X}</b> : I have <b>${fnum(r.k, 0)} ${Q}</b> <span class="dim">— ${ri(r.k / r.n)}, ${r.exact ? '' : 'about '}${r.si} step${r.si > 1 ? 's' : ''} above the best buyer (${ri(r.bid)})</span></li><li>Sell: I want <b>${fnum(r.m, 0)} ${Q}</b> : I have <b>${fnum(r.n, 0)} ${X}</b> <span class="dim">— ${ro(r.m / r.n)}, ${r.exact ? '' : 'about '}${r.si} step${r.si > 1 ? 's' : ''} below the best seller (${ro(r.ask)})</span></li></ol>
  <p class="small dim" style="margin:6px 0 0">The gap has ${r.steps} price step${r.steps === 1 ? '' : 's'} between the best buyer and the best seller. If someone steps in front of you, move one more step inside (or cancel when the gap is gone).</p>
  <p class="small" style="margin:6px 0 0">When both fill: <b class="pos">+${fnum(r.m - r.k, 0)} ${Q}</b> (${money(r.profitEx, 1)}) · ${isFinite(r.gold) ? fnum(r.gold, 0) + ' gold (' + money(r.pg, 1) + ' per 1,000 gold)' : 'gold fee missing'} · uses 2 order slots${r.overBudget ? ` · <span style="color:var(--warn)">bigger than your trade size — the smallest clean order</span>` : ''}</p></div>
  <div class="rblk"><b>Last 24 h</b> <span class="small dim">GGG hourly data</span>${g && g.nH ? `<p class="small" style="margin:6px 0">${fnum(g.vX, 0)} ${X} traded (≈ ${fnum(g.perH, g.perH < 10 ? 1 : 0)} an hour) · price ${g.lo > 0 ? fnum(g.lo) + ' – ' + fnum(g.hi) : '—'} ${Q} each · average ${g.avg > 0 ? fnum(g.avg) : '—'} <span class="dim">(prices in ${Q} per ${X})</span></p>${mmChart(r) || mmBar(r)}<p class="small dim" style="margin:4px 0 0">Each order fills in about ${dur(r.tFill)} if trading stays like the last day (you are first in line, about half the trades go your way).${r.risky ? ' <span style="color:var(--warn)">⚠ The price moved more than your gap today — you may end up holding the item while the price falls.</span>' : ''}</p>` : `<p class="small dim">${SC.mode === 'app' ? 'No hourly data for this pair yet.' : 'Hourly data loads in the desktop app.'}</p>${mmBar(r)}`}</div></div>`;
}
function renderMM() {
  const el = $('#liveMM');
  if (!el || st.liveTab !== 'mm') return;
  GG.wanted = true;
  const rows = mmRows();
  const top = rows.filter(r => !r.need && !r.tight && !r.crossed && !r.overBudget).slice(0, 5);
  const S = st.mmSteps || 1;
  const head = `<div class="mmhead"><p class="mute" style="margin:0;max-width:80ch">Place a <b>buy</b> order ${S === 1 ? 'one step' : S + ' steps'} above the best buyer and a <b>sell</b> order ${S === 1 ? 'one step' : S + ' steps'} below the best seller. When both fill you keep the gap. Each market uses 2 of your 10 order slots, so the top 5 fit at once.</p>
  <div class="mmsteps"><span class="small mute">Step inside by</span><div class="seg">${[1, 2, 3].map(k => `<button data-act="mmSteps" data-v="${k}" aria-pressed="${S === k}">${k}</button>`).join('')}</div><span class="small dim">1 keeps the most profit · more steps = ahead of new competitors, fills sooner</span></div>
  <div class="mmsteps"><span class="small mute">Budget per market</span><input data-b="s|bank" value="${esc(st.bank)}" inputmode="decimal" style="width:80px" aria-label="Budget per market"><select data-b="s|bankU" style="width:auto;min-height:36px;padding:4px 6px">${['ex', 'c', 'div'].map(u => `<option value="${u}" ${st.bankU === u ? 'selected' : ''}>${{ ex: 'Exalted', c: 'Chaos', div: 'Divine' }[u]}</option>`).join('')}</select><span class="small dim">the most one buy order may cost · the same as the trade size in Settings</span></div>
  <div class="small dim" style="margin-top:6px">${SC.mode !== 'app' ? 'Fill times need the desktop app (GGG hourly data).' : GG.busy ? esc(GG.msg) : GG.t ? `Hourly data: GGG, ${esc(GG.league || '')}, last ${Object.keys(GG.hours).length} h · updated ${ago(GG.t)} · <button class="linkb" data-act="ggNow">update</button>` : `<button class="linkb" data-act="ggNow">Load GGG hourly data</button> for fill times (about 40 MB the first time)`}${GG.msg && !GG.busy ? ' · <span style="color:var(--warn)">' + esc(GG.msg) + '</span>' : ''}</div></div>`;
  const row = r => {
    const o = !!st.open['M' + r.X.id + r.Q.id],
      slot = top.includes(r);
    const pairI = `<span class="it">${icon(r.X, 24)}<span class="gold">/</span>${icon(r.Q, 24)}<span class="nm">${esc(r.X.name)} <span class="dim">in ${esc(r.Q.name.replace(/ Orb$/, ''))}</span></span></span>`;
    if (r.need)
      return `<tr><td class="first">${pairI}</td><td colspan="5" class="small dim">needs ${r.need} — read it again holding Alt</td></tr>`;
    if (r.crossed)
      return `<tr><td class="first">${pairI}</td><td colspan="5" class="small" style="color:var(--warn)">the two lists overlap — check the numbers in the reading above</td></tr>`;
    if (r.tight)
      return `<tr><td class="first">${pairI}</td><td class="n" data-l="Gap">${pct(1 + r.gap)}</td><td colspan="4" class="small dim">gap too small to step ${S > 1 ? S + ' steps' : ''} inside${r.steps != null ? ` (${r.steps} step${r.steps === 1 ? '' : 's'} in the gap)` : ''}</td></tr>`;
    return `<tr class="lrw" data-act="mmOpen" data-id="${esc(r.X.id + '|' + r.Q.id)}"><td class="first">${pairI}</td><td class="n" data-l="You keep"><span class="margin ${cls(1 + r.margin)}">${pct(1 + r.margin)}</span><div class="small dim">gap ${r.steps} steps</div></td>
   <td data-l="Your orders" class="small"><span class="kind now">buy</span> ${ratioTxt(1, r.k / r.n)} <span class="kind orders" style="margin-left:6px">sell</span> ${ratioTxt(r.m / r.n, 1)}<div class="mmsz${r.overBudget ? ' over' : ''}"><button class="pm" data-act="mmSz" data-id="${esc(r.key)}" data-v="-1" ${r.li > 0 ? '' : 'disabled'} aria-label="Smaller order" title="Next smaller order that still makes money">−</button><span>buy <b>${fnum(r.n, 0)}</b> for ${fnum(r.k, 0)} ${esc(r.Q.name.replace(/ Orb$/, ''))} ≈ ${money(r.cost)}</span><button class="pm" data-act="mmSz" data-id="${esc(r.key)}" data-v="1" ${r.lad && r.li < r.lad.length - 1 ? '' : 'disabled'} aria-label="Bigger order" title="Next bigger order that makes more">+</button>${r.manual ? `<button class="linkb" data-act="mmSz" data-id="${esc(r.key)}" data-v="0" title="Go back to the budget size">auto</button>` : ''}${r.overBudget ? (r.one > bankEx() ? ` · ⚠ even 1 costs ≈ ${money(r.one)}, more than your budget` : ' · ⚠ over your budget — the smallest order that still makes money') : ''}</div></td><td class="n" data-l="Per round"><span class="pos">${money(r.profitEx, 1)}</span><div class="small dim">${isFinite(r.pg) ? money(r.pg, 1) + ' / 1k gold' : 'gold fee?'}</div></td><td class="n" data-l="Fills in">${dur(r.tFill)}</td><td class="n" data-l="Per hour">${r.perHour > 0 ? `<b>${money(r.perHour, 1)}</b>` : '—'}${slot ? ' <span class="chip ok" title="Fits in your 10 order slots">slot</span>' : ''}${r.risky ? ' <span class="tw" title="Price moved more than the gap today">⚠</span>' : ''}</td></tr>${o ? `<tr class="det"><td colspan="6">${mmDetail(r)}</td></tr>` : ''}`;
  };
  const scanned = new Set(rows.map(r => [ggId(r.X.name), ggId(r.Q.name)].sort().join('|')));
  el.innerHTML =
    head +
    (rows.length
      ? `<div class="scroll"><table class="stack lt"><thead><tr><th>Market</th><th class="n">You keep</th><th>Your orders</th><th class="n">Per round</th><th class="n">Fills in</th><th class="n">≈ per hour</th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table></div>`
      : `<p class="mute empty">Read a market with both lists showing (hold Alt with the hotkey) and save it — it appears here with the two orders to place.</p>`) +
    mmDiscover(scanned);
}
/* busy pairs in the last 24 h that you have not read yet */
function mmDiscover(scanned) {
  if (!GG.ids || !Object.keys(GG.hours).length) return '';
  const agg = {};
  const bid = {};
  for (const [id, n] of Object.entries(GG.ids))
    if (['Exalted Orb', 'Chaos Orb', 'Divine Orb'].includes(n))
      bid[id] = n === 'Exalted Orb' ? 'ex' : n === 'Chaos Orb' ? 'c' : 'div';
  for (const rows of Object.values(GG.hours))
    for (const r of rows) {
      const k = [r[0], r[1]].sort().join('|');
      const a = agg[k] || (agg[k] = { A: r[0], B: r[1], vA: 0, vB: 0 });
      if (r[0] === a.A) {
        a.vA += r[2];
        a.vB += r[3];
      } else {
        a.vA += r[3];
        a.vB += r[2];
      }
    }
  const out = [];
  for (const [k, a] of Object.entries(agg)) {
    if (scanned.has(k)) continue;
    let q, x, vq;
    if (bid[a.B] && !bid[a.A]) {
      q = a.B;
      x = a.A;
      vq = a.vB;
    } else if (bid[a.A] && !bid[a.B]) {
      q = a.A;
      x = a.B;
      vq = a.vA;
    } else continue;
    const ex = vq * exPer(bid[q], 'sell');
    const n = GG.ids[x];
    if (!n || !(ex > 0)) continue;
    out.push({ n, q: GG.ids[q], ex });
  }
  out.sort((a, b) => b.ex - a.ex);
  if (!out.length) return '';
  return `<h2 class="lh">Busy markets you have not read</h2><p class="small dim" style="margin:-4px 0 8px">Most traded in the last 24 h — read them next to see their gap.</p><div class="chips">${out
    .slice(0, 10)
    .map(o => {
      const it = st.items.find(i => normName(i.name) === normName(o.n)) || { name: o.n };
      return `<span class="wchip">${icon(it, 20)}${esc(o.n)} <span class="dim">vs ${esc(o.q.replace(/ Orb$/, ''))} · ${money(o.ex / 24, 0)}/h</span></span>`;
    })
    .join('')}</div>`;
}

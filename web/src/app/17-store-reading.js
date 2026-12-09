/* ---------- storing a confirmed reading ---------- */
const bestOf = (arr, lo) =>
  arr && arr.length
    ? arr.reduce((b, r) => (lo ? (r[0] / r[1] < b[0] / b[1] ? r : b) : r[0] / r[1] > b[0] / b[1] ? r : b))
    : null;
function ratesFromScan(wa, ha, A, C, mr, t, did) {
  const r = st.rates,
    ts = (r.ts = r.ts || {}),
    src = (r.src = r.src || {});
  const q = x => (x ? x[0] / x[1] : NaN);
  let sellC = NaN,
    buyC = NaN;
  if (wa === EXID && ha === CHID) {
    sellC = A ? q(A) : mr ? q(mr) : NaN;
    buyC = C ? q(C) : NaN;
  } else if (wa === CHID && ha === EXID) {
    buyC = A ? 1 / q(A) : mr ? 1 / q(mr) : NaN;
    sellC = C ? 1 / q(C) : NaN;
  }
  if (sellC > 0 || buyC > 0) {
    if (sellC > 0 && buyC > 0 && Math.abs(buyC / sellC - 1) > 0.003) {
      r.linked = false;
      r.c = tidy(sellC);
      r.cBuy = tidy(buyC);
      ts.c = ts.cBuy = t;
      src.c = src.cBuy = 'scan';
    } else {
      r.c = tidy(sellC > 0 ? sellC : buyC);
      ts.c = t;
      src.c = 'scan';
      if (!r.linked && buyC > 0) {
        r.cBuy = tidy(buyC);
        ts.cBuy = t;
        src.cBuy = 'scan';
      }
    }
    did.push('Exalted/Chaos rate');
    return;
  }
  const dv = cur => {
    let b = NaN,
      s = NaN;
    if (wa === DVID && ha === cur) {
      b = A ? 1 / q(A) : mr ? 1 / q(mr) : NaN;
      s = C ? 1 / q(C) : NaN;
    } else if (wa === cur && ha === DVID) {
      s = A ? q(A) : mr ? q(mr) : NaN;
      b = C ? q(C) : NaN;
    }
    return b > 0 && s > 0 ? Math.sqrt(b * s) : b > 0 ? b : s;
  };
  const de = dv(EXID);
  if (de > 0) {
    r.divEx = tidy(de);
    ts.divEx = t;
    src.divEx = 'scan';
    did.push('Divine rate');
    return;
  }
  const dc = dv(CHID);
  if (dc > 0) {
    r.divC = tidy(dc);
    ts.divC = t;
    src.divC = 'scan';
    did.push('Divine rate');
  }
}
/* rows are [I want, I have, stock] as the game shows them */
function baseScan(A, B, bA, bC, mr, t) {
  st.conv = st.conv || {};
  const set = (k, v, src) => {
    if (v > 0) st.conv[k] = { v, t, src };
  };
  if (bA) set(B + '>' + A, bA[0] / bA[1], 'scan');
  else if (mr) set(B + '>' + A, mr[0] / mr[1], 'market');
  if (bC) set(A + '>' + B, bC[1] / bC[0], 'scan');
  else if (mr) set(A + '>' + B, mr[1] / mr[0], 'market');
}
/* every level of both lists, as [price in the base currency per item, how many items] — Available stock counts what you want, Competing stock what you have */
function depthFromScan(P, wa, ha) {
  const W = BASE[wa],
    H = BASE[ha];
  const ok = r => r && r[0] > 0 && r[1] > 0;
  let asks = [],
    bids = [],
    m;
  if (H && !W) {
    m = H;
    asks = P.A.filter(ok).map(([a, b, s]) => [b / a, s > 0 ? s : 0]);
    bids = P.C.filter(ok).map(([a, b, s]) => [b / a, s > 0 ? (s * a) / b : 0]);
  } else if (W && !H) {
    m = W;
    bids = P.A.filter(ok).map(([a, b, s]) => [a / b, s > 0 ? (s * b) / a : 0]);
    asks = P.C.filter(ok).map(([a, b, s]) => [a / b, s > 0 ? s : 0]);
  } else return null;
  asks.sort((x, y) => x[0] - y[0]);
  bids.sort((x, y) => y[0] - x[0]);
  return { m, asks, bids };
}
function applyScan(P, wa, ha, meta) {
  const t = meta.t || Date.now();
  const W = item(wa),
    H = item(ha);
  const bA = bestOf(P.A),
    bC = bestOf(P.C, true);
  {
    const d = depthFromScan(P, wa, ha),
      X = BASE[ha] ? W : H;
    if (d && X) {
      X.d = X.d || {};
      X.d[d.m] = { asks: d.asks, bids: d.bids, t };
    }
  }
  st.book[wa + '>' + ha] = { t, A: P.A, C: P.C, mr: P.mr || null };
  if (meta.by) st.book[wa + '>' + ha].by = meta.by;
  const M = BASE;
  const did = [];
  const put = (it, m, k, r, src) => {
    it.r[m][k] = [tidy(r[0]), tidy(r[1]), r[2] > 0 ? String(Math.round(r[2])) : ''];
    it.ts = it.ts || {};
    it.src = it.src || {};
    it.ts[m + k] = t;
    it.src[m + k] = src;
    it.example = false;
    it.watch = true;
    did.push(k === 'b' ? 'buy' : 'sell');
    if (k === 's') st.spread = true;
  };
  if (M[ha] && W && !M[wa]) {
    const m = M[ha];
    if (!W.r.div) W.r.div = { b: ['', '1', ''], s: ['', '', ''] };
    if (bA) put(W, m, 'b', bA, 'scan');
    else if (P.mr) put(W, m, 'b', [P.mr[0], P.mr[1], 0], 'market');
    if (bC) put(W, m, 's', [bC[1], bC[0], bC[2]], 'scan');
  } else if (M[wa] && H && !M[ha]) {
    const m = M[wa];
    if (!H.r.div) H.r.div = { b: ['', '1', ''], s: ['', '', ''] };
    if (bA) put(H, m, 's', bA, 'scan');
    else if (P.mr) put(H, m, 's', [P.mr[0], P.mr[1], 0], 'market');
    if (bC) put(H, m, 'b', [bC[1], bC[0], bC[2]], 'scan');
  } else if (M[wa] && M[ha]) {
    baseScan(M[wa], M[ha], bA, bC, P.mr, t);
    ratesFromScan(wa, ha, bA, bC, P.mr, t, did);
    if (!did.length) did.push('rate');
  }
  const e = {
    t,
    want: wa,
    have: ha,
    A: P.A.slice(0, 8),
    C: P.C.slice(0, 8),
    mr: P.mr || null,
    did: did.length ? [...new Set(did)].join(' + ') : 'kept for reference',
    file: meta.file || ''
  };
  if (meta.by) e.by = meta.by;
  st.log.unshift(e);
  if (st.log.length > 100) st.log.length = 100;
  persist();
  try {
    if (!meta.remote && SC.dir && SC.desk && SC.desk.fs && SC.desk.fs.appendFile)
      SC.desk.fs.appendFile(SC.dir + '\\scans.jsonl', JSON.stringify(e) + '\n').catch(() => {});
  } catch (x) {}
  return e;
}
/* what Save will store, in words */
function previewText(p, wa, ha) {
  if (!wa || !ha) return 'Pick both currencies.';
  if (wa === ha) return 'Pick two different currencies.';
  const nm = id => (id.startsWith('new:') ? id.slice(4) : (item(id) || {}).name || id);
  const bA = bestOf(p.A),
    bC = bestOf(p.C, true);
  const M = { [EXID]: 'Exalted', [CHID]: 'Chaos', [DVID]: 'Divine' };
  const out = [];
  const f = fnum;
  if (M[ha] && !M[wa]) {
    const b = bA || p.mr;
    if (b) out.push(`buy ${f(b[0])} ${nm(wa)} for ${f(b[1])} ${M[ha]}`);
    if (bC) out.push(`sell ${f(bC[0])} for ${f(bC[1])} ${M[ha]}`);
  } else if (M[wa] && !M[ha]) {
    const s = bA || p.mr;
    if (s) out.push(`sell ${f(s[1])} ${nm(ha)} for ${f(s[0])} ${M[wa]}`);
    if (bC) out.push(`buy ${f(bC[1])} for ${f(bC[0])} ${M[wa]}`);
  } else if (M[wa] && M[ha]) out.push(`the ${M[wa]}/${M[ha]} rate`);
  else return 'Kept for reference — not a trade against Exalted, Chaos or Divine.';
  return out.length ? 'Saves: ' + out.join(' · ') : 'Nothing to save.';
}
function confirmPending(pid) {
  const p = SC.pending.find(x => x.pid === pid);
  if (!p) return;
  const pick = v => v.id || (v.nw && v.name ? 'new:' + v.name : '');
  let wa = pick(p.want),
    ha = pick(p.have);
  if (!wa || !ha || wa === ha) {
    toast(
      !wa || !ha
        ? 'Pick both currencies first — search for the one that was not recognised'
        : 'Pick two different currencies'
    );
    return;
  }
  const mk = v => {
    if (!v.startsWith('new:')) return v;
    const name = v.slice(4).trim();
    let id = slug(name) || uid();
    if (item(id)) return id;
    st.items.push(blankItem({ id, name, group: 'Custom' }));
    return id;
  };
  wa = mk(wa);
  ha = mk(ha);
  applyScan(effP(p), wa, ha, { t: p.t, file: p.file });
  if (shareOn()) shareWrite([shareRec(effP(p), wa, ha, p.t)]);
  SC.pending = SC.pending.filter(x => x !== p);
  SC.msg = { t: Date.now(), text: 'Saved ' + item(wa).name + ' / ' + item(ha).name + '.' };
  renderRates();
  renderView();
}

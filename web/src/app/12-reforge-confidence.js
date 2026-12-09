/* ---------- how many to buy so a 3-to-1 batch is very likely to end in profit ---------- */
/* Buys one item at a time and plays the bench exactly as the table says: results worth selling are sold, the rest go back in 3 at a time.
   After every purchase the batch is valued (cash from sales + what is still held, at its sell price − what was paid). Thousands of runs
   give the chance of being in profit after any number of items; the answer is the smallest number from which that chance stays above the target. */
const RCONF = {};
const rng32 = a => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
function refRun(c, R, Nmax) {
  const n = c.P.length,
    cum = [];
  let acc = 0;
  for (const x of c.P) {
    acc += x;
    cum.push(acc);
  }
  const win = new Float64Array(Nmax + 1),
    rnd = rng32(0x5eed),
    k = c.k;
  for (let r = 0; r < R; r++) {
    const cnt = new Int32Array(n);
    let bought = 0,
      cash = 0,
      hold = 0;
    const stk = [];
    for (let m = 1; m <= Nmax; m++) {
      bought++;
      hold += c.S[c.bi];
      while (bought >= k) {
        bought -= k;
        hold -= k * c.S[c.bi];
        stk.push(-1);
        while (stk.length) {
          stk.pop();
          const u = rnd() * acc;
          let o = 0;
          while (o < n - 1 && cum[o] < u) o++;
          if (c.keep[o]) cash += c.S[o];
          else {
            cnt[o]++;
            hold += c.S[o];
            if (cnt[o] >= k) {
              cnt[o] -= k;
              hold -= k * c.S[o];
              stk.push(o);
            }
          }
        }
      }
      if (cash + hold - m * c.a > 0) win[m]++;
    }
  }
  for (let m = 0; m <= Nmax; m++) win[m] /= R;
  return win;
}
function refConf(p, c) {
  if (!(c.bi >= 0 && c.a > 0) || c.unpriced) return null;
  const key = [
    p.id,
    c.k,
    c.a.toFixed(6),
    c.bi,
    c.P.map(x => x.toFixed(5)).join(','),
    c.S.map(x => x.toFixed(5)).join(',')
  ].join('|');
  if (RCONF[key]) return RCONF[key];
  const out = { mu: c.Rv - c.a };
  if (!(out.mu > 0)) {
    out.neg = true;
    return (RCONF[key] = out);
  }
  const need = (w, q) => {
    let ok = -1;
    for (let m = w.length - 1; m >= 1; m--) {
      if (w[m] >= q) ok = m;
      else break;
    }
    return ok;
  };
  let Nmax = Math.max(60, c.k * 120),
    R = 2000,
    w = refRun(c, R, Nmax);
  for (let i = 0; i < 3 && need(w, 0.95) < 0; i++) {
    Nmax *= 4;
    R = Math.max(400, Math.floor(R / 2.2));
    w = refRun(c, R, Nmax);
  }
  const up = m => (m < 0 ? -1 : Math.ceil(m / c.k) * c.k);
  Object.assign(out, {
    n90: up(need(w, 0.9)),
    n95: up(need(w, 0.95)),
    Nmax,
    w,
    P: m => w[Math.min(Nmax, Math.max(0, Math.round(m)))]
  });
  return (RCONF[key] = out);
}
/* exchange gold for each item bought: receiving it, the bench, and receiving the currency when results are sold */
function refGold(p, c) {
  if (!(c.bi >= 0)) return NaN;
  const kq = c.k - c.q;
  if (!(kq > 0)) return NaN;
  let G = goldK(c.mem[c.bi].it) + (num(p.gold) || 0) / kq;
  c.mem.forEach((x, j) => {
    if (!c.keep[j] || !(c.P[j] > 0)) return;
    const via = bestSell(x.it).via;
    const cur = ['ex', 'c', 'div'].includes(via) ? via : 'ex';
    const per = cur === 'ex' ? 1 : exPer(cur, 'sell');
    G += (c.P[j] / kq) * (c.S[j] / (per || 1)) * goldK(BI(cur));
  });
  return G;
}
function refConfHTML(p, c) {
  const el = $('#refConf');
  if (!el) return;
  const f = refConf(p, c);
  if (!f) {
    el.innerHTML = '';
    return;
  }
  const inIt = c.mem[c.bi].it,
    nm = esc(inIt.name);
  const kq = c.k - c.q,
    reff = m => m / kq;
  const tops = c.mem
    .map((x, j) => ({ x, j }))
    .filter(o => c.keep[o.j] && o.j !== c.bi && c.P[o.j] > 0)
    .sort((a, b) => c.S[b.j] - c.S[a.j])
    .slice(0, 3);
  const pt = tops.reduce((s, o) => s + c.P[o.j], 0);
  const G = refGold(p, c),
    pg = perK(c.Rv - c.a, G);
  const gold = `<div class="rcl"><b>Gold</b> <span class="small mute">${isFinite(G) ? `about <b>${fnum(G, 0)}</b> gold per ${nm} bought (exchange fees${num(p.gold) ? ' and the bench' : ''}) → <b class="${pg > 0 ? 'pos' : 'neg'}">${money(pg, 1)}</b> per 1,000 gold` : 'a gold fee is missing for one of these items — add it on the Data tab'}</span></div>`;
  if (f.neg) {
    el.innerHTML = `<div class="rcl"><b>How many to buy</b> <span class="small mute">None — on average each ${nm} loses ${money(-f.mu)}, so a bigger batch only makes a loss more certain.</span></div>${gold}`;
    return;
  }
  const N = Math.max(c.k, Math.round(num(p.batch) || 0)),
    pN = N <= f.Nmax ? f.P(N) : NaN;
  const top = m => {
    const r = reff(m);
    return 1 - Math.pow(1 - pt, r);
  };
  const cnt = (m, lab) =>
    m > 0
      ? `<b>${fnum(m, 0)}</b> <span class="dim">(≈ ${fnum(reff(m), 0)} reforges)</span> ${lab}`
      : `more than ${fnum(f.Nmax, 0)} ${lab}`;
  el.innerHTML = `<div class="rcl"><b>How many to buy</b> <span class="small mute">To be <b>90% sure</b> of a profit buy at least ${cnt(f.n90, '')} · <b>95% sure</b>: ${cnt(f.n95, '')}${f.n90 > 0 ? ` <button class="linkb" data-act="refUseN" data-v="${f.n90}">use ${fnum(f.n90, 0)}</button>` : ''}</span></div>
  <div class="rcl"><b>Your batch</b> <span class="small mute">${fnum(N, 0)} ${nm} → ${isFinite(pN) ? `<b class="${pN >= 0.9 ? 'pos' : pN >= 0.7 ? '' : 'neg'}">${Math.round(pN * 100)}%</b> chance to finish in profit` : 'larger than the check covers'}</span></div>
  ${tops.length ? `<div class="rcl"><b>The expensive results</b> <span class="small mute">${tops.map(o => `${icon(o.x.it, 18)} ${esc(o.x.it.name.replace(/^Refined /, 'R. '))} <b>${(c.P[o.j] * 100).toFixed(1)}%</b>`).join(' · ')} — ${(pt * 100).toFixed(1)}% of reforges hit one${f.n90 > 0 ? `; with ${fnum(f.n90, 0)} bought there is a ${Math.round(top(f.n90) * 100)}% chance of at least one` : ''}</span></div>` : ''}${gold}`;
}

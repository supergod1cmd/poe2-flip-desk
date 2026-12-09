/* ---------- hourly prices (poe.ninja, from Currency Exchange trades) ---------- */
async function ninjaGet(url) {
  const d = SC.desk;
  if (d && d.fs && SC.dir && SC.mode === 'app') {
    if (!SC.w) throw new Error('the scanner is not running');
    const tmp = SC.dir + '\\ninja.json';
    await wcmd({ op: 'get', url, file: tmp, ua: NINJA_UA }, 45000);
    return JSON.parse((await d.fs.readFile(tmp, 'utf8')).replace(/^\uFEFF/, ''));
  }
  const res = await fetch(url, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}
async function ninjaUpdate(manual, catOnly) {
  if (SC.ninjaBusy) return;
  SC.ninjaBusy = true;
  SC.ninjaTried = true;
  renderLiveBar();
  const meta = (st.refMeta = st.refMeta || {});
  const cat = [];
  try {
    let lg = st.ninja.league;
    if (!lg || lg === 'auto') {
      const L = await ninjaGet('https://poe.ninja/poe2/api/economy/leagues');
      meta.leagues = (L || []).map(x => x.id);
      lg = meta.leagues[0] || 'Standard';
    }
    let n = 0,
      rates = null;
    const now = Date.now();
    for (const ty of NINJA_TYPES) {
      let j;
      try {
        j = await ninjaGet(
          `https://poe.ninja/poe2/api/economy/exchange/current/overview?league=${encodeURIComponent(lg)}&type=${ty}`
        );
      } catch (e) {
        if (ty === 'Currency') throw e;
        continue;
      }
      const core = (j && j.core) || {},
        R0 = core.rates || {},
        exPer = core.primary === 'exalted' ? 1 : +R0.exalted;
      if (!rates && core.primary === 'divine' && R0.exalted > 0 && R0.chaos > 0) rates = R0;
      const names = Object.fromEntries([...(j.items || []), ...(core.items || [])].map(x => [x.id, x.name]));
      for (const x of j.items || []) if (x && x.name) cat.push({ name: x.name, img: x.image || '', ty });
      for (const x of core.items || [])
        if (x && x.name) cat.push({ name: x.name, img: x.image || '', ty: 'Currency' });
      if (catOnly) {
        await sleep(350);
        continue;
      }
      for (const l of j.lines || []) {
        const nm = names[l.id];
        if (!nm || !(l.primaryValue > 0) || !(exPer > 0)) continue;
        st.ref[slug(nm)] = { ex: l.primaryValue * exPer, t: now, n: nm };
        n++;
      }
      await sleep(350);
    }
    const added = catSync(cat);
    meta.catT = now;
    if (catOnly) {
      persist();
      return;
    }
    if (!n) throw new Error('no prices came back');
    Object.assign(meta, { t: now, league: lg, n, err: '' });
    if (rates) ratesFromNinja(rates, now);
    persist();
    if (manual) toast(`Hourly prices: ${n} items` + (added ? ` · ${added} new currencies added` : ''));
  } catch (e) {
    meta.err =
      SC.mode === 'app'
        ? 'Could not reach poe.ninja: ' + e.message
        : 'Hourly prices load in the desktop app.';
    meta.errT = Date.now();
  } finally {
    SC.ninjaBusy = false;
    renderLiveBar();
    calcView();
  }
}
function ratesFromNinja(R0, now) {
  const r = st.rates,
    ts = r.ts,
    src = r.src;
  const stale = k => !ts[k] || src[k] === 'ninja' || now - ts[k] > 2 * 3600e3;
  const set = (k, v) => {
    if (v > 0 && stale(k)) {
      r[k] = tidy(v);
      ts[k] = now;
      src[k] = 'ninja';
    }
  };
  set('c', R0.exalted / R0.chaos);
  set('divC', R0.chaos);
  set('divEx', R0.exalted);
}
function ninjaMaybe() {
  if (!st.ninja.use) {
    const m = st.refMeta || {};
    if (SC.mode === 'app' && (!m.catT || Date.now() - m.catT > 20 * 3600e3)) ninjaUpdate(false, true);
    return;
  }
  const m = st.refMeta || {};
  if (SC.mode !== 'app' && SC.ninjaTried) return;
  if (SC.mode !== 'app' && m.errT && Date.now() - m.errT < 6 * 3600e3) return;
  if (!m.t || Date.now() - m.t > 58 * 60e3 || (SC.mode === 'app' && !m.catT)) ninjaUpdate(false);
}

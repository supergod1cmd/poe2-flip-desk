// Checks the app's maths against hand-worked numbers, inside the real app (Electron).
//   npm test            (runs this with the other tests)
//   xvfb-run -a node test/maths.test.js   on a Linux machine without a screen
const { _electron: electron } = require('playwright-core');
const fs = require('fs'),
  os = require('os'),
  path = require('path');

(async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pfd-m-'));
  const app = await electron.launch({
    args: [
      '--no-sandbox',
      '--disable-gpu',
      '--user-data-dir=' + path.join(home, 'electron'),
      path.join(__dirname, '..')
    ],
    env: Object.assign({}, process.env, {
      PFD_TEST_PLATFORM: 'win32',
      PFD_TEST_PS: path.join(__dirname, 'mock-scanner.js'),
      PFD_TEST_HOME: home
    })
  });
  const w = await app.firstWindow();
  const pageErrors = [];
  w.on('pageerror', e => pageErrors.push(e.message));
  await w.waitForTimeout(5000);

  const results = await w.evaluate(() => {
    const fd = window.__fd,
      st = fd.st,
      out = [];
    const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
    const test = (name, fn) => {
      try {
        const r = fn();
        out.push({ name, ok: r === true, detail: r === true ? '' : String(r) });
      } catch (e) {
        out.push({ name, ok: false, detail: 'threw: ' + e.message });
      }
    };
    const blank = () => ({
      ex: { b: ['', '1', ''], s: ['', '', ''] },
      c: { b: ['', '1', ''], s: ['', '', ''] },
      div: { b: ['', '1', ''], s: ['', '', ''] }
    });
    // price of one item: "1 item for h" in market m (buy and sell the same)
    const setPrice = (id, m, h) => {
      const it = fd.item(id);
      it.r = it.r || blank();
      it.r[m] = { b: ['1', String(h), '100'], s: ['1', String(h), '100'] };
      return it;
    };
    const reset = () => {
      fd.wipePricing(0);
      st.priceCut = 0;
      st.spread = false;
      Object.assign(st.rates, { c: '30', cBuy: '30', linked: true, divC: '10', divEx: '300' });
      st.bank = '1000';
      st.bankU = 'ex';
      st.mmSteps = 1;
      st.mmN = {};
    };

    test('base currencies: Exalted is worth 1 ex, Chaos 30 ex, Divine 300 ex at the set rates', () => {
      reset();
      const ex = fd.item('exalted-orb'),
        ch = fd.item('chaos-orb'),
        dv = fd.item('divine-orb');
      const a = fd.each(ex, 'ex', 'buy'),
        b = fd.each(ch, 'ex', 'buy'),
        c = fd.each(dv, 'ex', 'buy');
      if (a !== 1) return 'Exalted in ex = ' + a;
      if (!near(b, 30)) return 'Chaos in ex = ' + b;
      if (!near(c, 300)) return 'Divine in ex = ' + c;
      const back = fd.each(ex, 'c', 'sell');
      return near(back * b, 1) || 'Exalted in chaos x Chaos in ex = ' + back * b;
    });

    test('recipe: 3 inputs at 2 ex make 1 output worth 10 ex, so it pays back 10/6', () => {
      reset();
      const rc = st.recipes.find(
        r => r.inputs.length === 1 && r.outputs.length === 1 && r.inputs[0].q === 3 && r.outputs[0].q === 1
      );
      if (!rc) return 'no 3-to-1 recipe in the defaults';
      setPrice(rc.inputs[0].id, 'ex', 2);
      setPrice(rc.outputs[0].id, 'ex', 10);
      const c = fd.recCalc(rc);
      if (c.miss.length) return 'missing prices: ' + c.miss.join(', ');
      return near(c.M.mix, 10 / 6, 1e-3) || 'pays back ' + c.M.mix + ' (expected ' + 10 / 6 + ')';
    });

    test("reforge: catalyst odds are Belton's counts (Flesh 81 of 601) and add up to 100%", () => {
      reset();
      const p = st.pools.find(x => x.id === 'cat'),
        c = fd.poolCalc(p);
      const sum = c.P.reduce((a, b) => a + b, 0);
      if (!near(sum, 1, 1e-9)) return 'odds add up to ' + sum;
      const i = c.mem.findIndex(x => x.it.id === 'flesh-catalyst');
      return near(c.P[i], 81 / 601, 1e-9) || 'Flesh = ' + c.P[i];
    });

    test('reforge: when every result is worth 6 ex, one reforge (3 in) is worth 2 ex per input and all are sold', () => {
      reset();
      const p = st.pools.find(x => x.id === 'cat');
      p.members.forEach(m => setPrice(m.id, 'ex', 6));
      const c = fd.poolCalc(p);
      if (!near(c.Rv, 2, 1e-6)) return 'bench value = ' + c.Rv;
      return c.keep.every(Boolean) || 'some results would be reforged again';
    });

    test('market making: every suggested order size makes money and each step makes at least 25% more', () => {
      reset();
      st.book = { 'orb-of-annulment>chaos-orb': { t: Date.now(), A: [[1, 8, 50]], C: [[1, 5, 50]] } };
      const r = fd.mmRows().find(x => x.X.id === 'orb-of-annulment' && x.Q.id === 'chaos-orb');
      if (!r) return 'no market-making row';
      if (r.need || r.tight || r.crossed)
        return 'row not usable: ' + JSON.stringify({ need: r.need, tight: r.tight, crossed: r.crossed });
      if (!(r.lad && r.lad.length > 1)) return 'too few order sizes: ' + (r.lad || []).length;
      for (let i = 0; i < r.lad.length; i++) {
        const { n, k, m } = r.lad[i];
        if (!(m > k)) return 'step ' + n + ' does not make money';
        if (!(k / n < r.ask && m / n > r.bid)) return 'step ' + n + ' is not inside the gap';
        if (i && !(m - k >= 1.25 * (r.lad[i - 1].m - r.lad[i - 1].k)))
          return 'step ' + n + ' grows less than 25%';
      }
      const budgetChaos = 1000 / 30;
      return r.k <= budgetChaos * 1.05 || 'order costs ' + r.k + ' chaos, budget ' + budgetChaos;
    });

    const gem = margin => {
      // cost 100 per attempt; outcomes worth 300/100/60/20 x scale with 25% each (pays back 1.2 x scale)
      const s = margin / 1.2,
        net = { lvl: 300 * s, sock: 100 * s, q23: 60 * s, q2122: 0, none: 20 * s, brick: 0 };
      const P = { lvl: 0.25, sock: 0.25, q23: 0.25, q2122: 0, none: 0.25, brick: 0 };
      const ev = 120 * s;
      return { P, net, cost: 100, profit: ev - 100, ev, m: ev / 100, miss: [] };
    };
    test('gems: thinner margins need more gems to be safe, and 95% always needs at least as many as 90%', () => {
      const a = fd.gemConf(gem(1.6)),
        b = fd.gemConf(gem(1.15)),
        c = fd.gemConf(gem(1.03));
      for (const [n, f] of [
        ['1.60', a],
        ['1.15', b],
        ['1.03', c]
      ])
        if (!(f.n90 > 0 && f.n95 >= f.n90)) return n + ': n90 ' + f.n90 + ', n95 ' + f.n95;
      return (a.n90 < b.n90 && b.n90 < c.n90) || 'not increasing: ' + [a.n90, b.n90, c.n90].join(', ');
    });

    test('gems: the 90% number really is about 90% (independent simulation)', () => {
      const c = gem(1.3),
        f = fd.gemConf(c),
        keys = ['lvl', 'sock', 'q23', 'none'];
      let ahead = 0;
      const runs = 4000;
      for (let r = 0; r < runs; r++) {
        let s = 0;
        for (let i = 0; i < f.n90; i++) s += c.net[keys[Math.floor(Math.random() * 4)]] - c.cost;
        if (s >= 0) ahead++;
      }
      const share = ahead / runs;
      return (
        (share >= 0.87 && share <= 0.97) || `${f.n90} gems were ahead in ${(share * 100).toFixed(1)}% of runs`
      );
    });

    test('gems: a gem that loses money on average has no safe number', () =>
      fd.gemConf(gem(0.9)).neg === true || 'expected "no safe number"');

    test('clean start: readings older than the cut-off are refused, newer ones kept, newest wins', () => {
      reset();
      const cut = Date.now() - 3600e3;
      fd.wipePricing(cut);
      const rec = (t, h) => ({
        t,
        by: 'friend',
        want: { id: 'orb-of-annulment', name: 'Orb of Annulment' },
        have: { id: 'exalted-orb', name: 'Exalted Orb' },
        A: [[1, h, 10]],
        C: [[h + 5, 1, 10]],
        mr: null
      });
      if (fd.shareApply(rec(cut - 1000, 99)) !== false) return 'accepted a reading from before the cut-off';
      if (fd.shareApply(rec(cut + 60e3, 150)) !== true) return 'refused a reading from after the cut-off';
      if (fd.shareApply(rec(cut + 30e3, 120)) !== false) return 'an older reading replaced a newer one';
      const b = fd.item('orb-of-annulment').r.ex.b;
      return b[1] === '150' || 'price is ' + JSON.stringify(b);
    });

    test('clean start: the built-in cut-off wipes prices once and keeps items and recipes', () => {
      reset();
      setPrice('orb-of-annulment', 'ex', 150);
      const items = st.items.length,
        recipes = st.recipes.length;
      st.priceEpoch = 0;
      if (fd.priceEpochCheck() !== true) return 'did not run';
      if (fd.item('orb-of-annulment').r.ex.b[0] !== '') return 'price survived';
      if (st.priceCut !== fd.PRICE_EPOCH) return 'cut-off is ' + st.priceCut;
      if (st.items.length !== items || st.recipes.length !== recipes) return 'items or recipes changed';
      return fd.priceEpochCheck() === false || 'ran twice';
    });
    return out;
  });

  await app.close();
  let failed = 0;
  for (const r of results) {
    console.log(`${r.ok ? 'ok  ' : 'FAIL'}  ${r.name}${r.ok ? '' : '\n      ' + r.detail}`);
    if (!r.ok) failed++;
  }
  if (pageErrors.length) {
    console.log('page errors:', pageErrors);
    failed++;
  }
  console.log(failed ? `MATHS TESTS FAILED (${failed})` : `MATHS TESTS PASSED (${results.length})`);
  process.exit(failed ? 1 : 0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});

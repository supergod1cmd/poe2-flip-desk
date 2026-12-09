// Item pictures: the page names a picture, the desktop shell fetches it once from the image
// server, caches it, and serves it offline afterwards. A local stand-in plays the image server.
const { _electron: electron } = require('playwright-core');
const http = require('http'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');

// a 1x1 placeholder PNG (not a game picture)
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);
const hits = {};
const server = http.createServer((q, r) => {
  hits[q.url] = (hits[q.url] || 0) + 1;
  if (!/^\/gen\/image\/.+\.png$/.test(q.url) || /missing/.test(q.url)) {
    r.statusCode = 404;
    return r.end();
  }
  r.setHeader('content-type', 'image/png');
  r.end(PNG);
});

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pfd-i-'));
const userData = path.join(home, 'electron');
async function launch(port) {
  const app = await electron.launch({
    args: ['--no-sandbox', '--disable-gpu', '--user-data-dir=' + userData, path.join(__dirname, '..')],
    env: Object.assign({}, process.env, {
      PFD_TEST_PLATFORM: 'win32',
      PFD_TEST_PS: path.join(__dirname, 'mock-scanner.js'),
      PFD_TEST_HOME: home,
      PFD_TEST_ICON_HOST: 'http://127.0.0.1:' + port
    })
  });
  const w = await app.firstWindow();
  w.on('pageerror', e => errs.push(e.message));
  await w.waitForTimeout(3000);
  // prices, so both squares at the top right are drawn
  await w.evaluate(() => {
    const fd = window.__fd,
      st = fd.st;
    Object.assign(st.rates, { c: '30', cBuy: '30', linked: true, divC: '10', divEx: '300' });
    st.ref = st.ref || {};
    for (const id of ['orb-of-annulment', 'fracturing-orb', 'omen-of-whittling']) st.ref[id] = { ex: 50 };
    fd.renderPrices();
  });
  return { app, w };
}
const headerState = w =>
  w.evaluate(() =>
    [...document.querySelectorAll('#px .icw')].map(e => {
      const img = e.querySelector('img');
      return {
        src: img ? img.getAttribute('src') : '',
        loaded: !!(img && !img.hidden && img.complete && img.naturalWidth > 0)
      };
    })
  );
async function waitLoaded(w) {
  let s = [];
  for (let i = 0; i < 30; i++) {
    s = await headerState(w);
    if (s.length && s.every(x => x.loaded)) break;
    await w.waitForTimeout(300);
  }
  return s;
}
const errs = [];
const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`);
  if (!ok) fails.push(what);
};

(async () => {
  await new Promise(res => server.listen(0, '127.0.0.1', res));
  const port = server.address().port;

  // 1. first start: pictures come from the image server and are cached
  let { app, w } = await launch(port);
  let s = await waitLoaded(w);
  check(s.length >= 9, `the price squares at the top right have their icons (${s.length})`);
  check(
    s.every(x => /^pfd-icon:\/\/cdn\/gen\/image\//.test(x.src)),
    'every icon is a picture from the game image server'
  );
  check(
    s.every(x => x.loaded),
    'every icon in the squares loaded'
  );
  const fallback = await w.evaluate(async () => {
    const fd = window.__fd,
      box = document.createElement('div');
    box.innerHTML =
      fd.icon({ id: 'no-such-item', name: 'Zzz' }, 24) +
      fd.icon({ img: '/gen/image/missing.png', name: 'Mmm' }, 24);
    document.body.appendChild(box);
    await new Promise(r => setTimeout(r, 1500));
    const [a, b] = box.querySelectorAll('.icw');
    const shown = e => [...e.children].filter(c => !c.hidden).map(c => c.tagName + ':' + c.textContent);
    return { noAddress: shown(a), failed: shown(b) };
  });
  check(fallback.noAddress.join() === 'SPAN:Z', 'an item without a picture address shows its letter');
  check(fallback.failed.join() === 'SPAN:M', 'a picture the server does not have falls back to the letter');
  const misses = hits['/gen/image/missing.png'] || 0;
  // asked for as pictures (the page itself is not allowed to fetch anything)
  const refused = await w.evaluate(async () => {
    const bad = [
      'pfd-icon://elsewhere/gen/image/a.png',
      'pfd-icon://cdn/etc/passwd',
      'pfd-icon://cdn/gen/image/%2e%2e/%2e%2e/secret.png',
      'pfd-icon://cdn/gen/image/a.exe',
      'pfd-icon://cdn/gen/image/missing.png'
    ];
    const load = u =>
      new Promise(res => {
        const i = new Image();
        i.onload = () => res('loaded');
        i.onerror = () => res('refused');
        i.src = u;
      });
    const out = [];
    for (const u of bad) out.push(await load(u));
    return out;
  });
  check(
    refused.every(x => x === 'refused'),
    `addresses outside the picture folder are refused (${refused.join(', ')})`
  );
  check(
    Object.keys(hits).every(u => /^\/gen\/image\/[^.]+/.test(u)) && hits['/gen/image/missing.png'] === misses,
    'refused addresses and known-missing pictures never reach the network'
  );
  const fetched = Object.entries(hits).filter(([u]) => /\/gen\/image\//.test(u) && !/missing/.test(u));
  check(
    fetched.length > 0 && fetched.every(([, n]) => n === 1),
    `each picture was fetched once (${fetched.length} pictures)`
  );
  const cacheDir = path.join(userData, 'icon-cache');
  const cached = fs.existsSync(cacheDir) ? fs.readdirSync(cacheDir).filter(f => /\.(png|webp)$/.test(f)) : [];
  check(cached.length >= fetched.length, `pictures are saved on disk (${cached.length})`);
  await app.close();

  // 2. second start with the image server gone: everything comes from the cache
  server.close();
  const before = Object.values(hits).reduce((a, b) => a + b, 0);
  ({ app, w } = await launch(port));
  s = await waitLoaded(w);
  check(s.length >= 9 && s.every(x => x.loaded), 'offline, the icons still load from the cache');
  check(
    Object.values(hits).reduce((a, b) => a + b, 0) === before,
    'offline, nothing was asked of the image server'
  );
  await app.close();

  if (errs.length) console.log('page errors:', errs);
  const ok = !fails.length && !errs.length;
  console.log(ok ? 'ICON TEST PASSED' : 'ICON TEST FAILED');
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.error(e);
  process.exit(1);
});

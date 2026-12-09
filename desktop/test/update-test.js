// Exercises the updater against a local stand-in for GitHub (no Windows needed):
//   npm test   (runs this with the other tests)
const { _electron: electron } = require('playwright-core');
const http = require('http'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  crypto = require('crypto');
const payload = crypto.randomBytes(3 * 1024 * 1024); // pretend installer
const goodSum = crypto.createHash('sha256').update(payload).digest('hex');
async function run(label, sum) {
  const srv = http.createServer((q, r) => {
    const base = 'http://127.0.0.1:' + srv.address().port;
    if (q.url === '/latest') {
      r.setHeader('content-type', 'application/json');
      return r.end(
        JSON.stringify({
          tag_name: 'v9.9.9',
          html_url: base + '/rel',
          assets: [
            {
              name: 'PoE2-Flip-Desk-Setup-9.9.9.exe',
              size: payload.length,
              browser_download_url: base + '/exe'
            },
            { name: 'PoE2-Flip-Desk-Setup-9.9.9.exe.sha256', browser_download_url: base + '/sum' }
          ]
        })
      );
    }
    if (q.url === '/exe') {
      r.setHeader('content-length', payload.length);
      return r.end(payload);
    }
    if (q.url === '/sum') return r.end(sum + '  PoE2-Flip-Desk-Setup-9.9.9.exe\n');
    r.statusCode = 404;
    r.end();
  });
  await new Promise(res => srv.listen(0, '127.0.0.1', res));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pfd-u-'));
  const app = await electron.launch({
    args: [
      '--no-sandbox',
      '--disable-gpu',
      '--user-data-dir=' + path.join(home, 'e'),
      path.join(__dirname, '..')
    ],
    env: Object.assign({}, process.env, {
      PFD_TEST_PLATFORM: 'win32',
      PFD_TEST_PS: path.join(__dirname, 'mock-scanner.js'),
      PFD_TEST_HOME: home,
      TMPDIR: home,
      PFD_UPDATE_API: 'http://127.0.0.1:' + srv.address().port + '/latest'
    })
  });
  const w = await app.firstWindow();
  const errs = [];
  w.on('pageerror', e => errs.push(e.message));
  await w.waitForTimeout(5000);
  await w.evaluate(
    () => window.__fd && document.querySelector('[data-act=liveSettings],[data-act=settings]') && 0
  );
  const states = [];
  await w.evaluate(() => window.claude.use('desktop').then(d => d.app.update.check()));
  for (let i = 0; i < 40; i++) {
    const s = await w.evaluate(() => window.claude.use('desktop').then(d => d.app.update.state()));
    states.push(s.state);
    if (s.state === 'ready' || s.state === 'error') break;
    await w.waitForTimeout(250);
  }
  const fin = await w.evaluate(() => window.claude.use('desktop').then(d => d.app.update.state()));
  const bar = await w.evaluate(() => {
    const b = document.getElementById('updBar');
    return b && !b.hidden ? b.innerText.replace(/\s+/g, ' ') : '(no banner)';
  });
  console.log(
    `[${label}] states: ${[...new Set(states)].join(' → ')} | final: ${fin.state} ${fin.error || ''} | current ${fin.current} | banner: ${bar}`
  );
  if (fin.state === 'ready') {
    const closed = new Promise(res => app.process().once('exit', () => res(true)));
    await w.click('#updBar [data-act=updInstall]');
    console.log(
      `[${label}] "Restart now" closed the app: ${await Promise.race([closed, new Promise(r => setTimeout(() => r(false), 5000))])}`
    );
  } else await app.close();
  srv.close();
  if (errs.length) console.log('page errors', errs);
  return fin.state;
}
(async () => {
  const a = await run('good release', goodSum);
  const b = await run('tampered download', '0'.repeat(64));
  const ok = a === 'ready' && b === 'error';
  console.log(ok ? 'UPDATE TEST PASSED' : 'UPDATE TEST FAILED');
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.error(e);
  process.exit(1);
});

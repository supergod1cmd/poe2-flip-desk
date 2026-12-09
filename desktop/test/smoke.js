// Smoke test without Windows: runs the app in Electron with a stand-in for the PowerShell helper.
//   npm test   (runs this with the other tests)
const { _electron: electron } = require('playwright-core');
const fs = require('fs'),
  os = require('os'),
  path = require('path');
(async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pfd-'));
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
  const errs = [];
  w.on('pageerror', e => errs.push(e.message));
  await w.waitForTimeout(7000);
  const r = await w.evaluate(() => {
    const S = window.__fd.SC;
    return {
      native: !!window.claude.native,
      mode: S.mode,
      helper: !!S.hello,
      hotkey: S.hot,
      err: S.err || ''
    };
  });
  r.hotkeyRegistered = await app.evaluate(
    ({ globalShortcut }, a) => globalShortcut.isRegistered(a),
    r.hotkey
  );
  r.dataFolder = fs.readdirSync(path.join(home, 'PoE2 Flip Desk'));
  r.supabaseCalls = (
    fs.existsSync(path.join(home, 'PoE2 Flip Desk', 'mock-log.txt'))
      ? fs.readFileSync(path.join(home, 'PoE2 Flip Desk', 'mock-log.txt'), 'utf8')
      : ''
  )
    .split('\n')
    .filter(l => /supabase/.test(l)).length;
  r.online = await w.evaluate(() => JSON.stringify(window.__fd.st.online || {}));
  r.blankIcons = await w.evaluate(() => [...document.querySelectorAll('#px .ic.s')].length);
  console.log(JSON.stringify(r, null, 1));
  await w.screenshot({ path: path.join(os.tmpdir(), 'pfd-smoke.png') });
  await app.close();
  const ok =
    r.native && r.mode === 'app' && r.helper && r.hotkeyRegistered && !r.supabaseCalls && !errs.length;
  console.log(ok ? 'SMOKE TEST PASSED' : 'SMOKE TEST FAILED', errs);
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.error(e);
  process.exit(1);
});

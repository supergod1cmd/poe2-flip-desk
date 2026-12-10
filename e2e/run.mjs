// End-to-end on Linux: the real app (Rust side, IPC, CSP, database, import, picture cache, reader stand-in)
// driven through tauri-driver + WebKitWebDriver. Uses the pretend 1.0.x folder from make-home.ts.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const APP = fileURLToPath(new URL('../src-tauri/target/debug/PoE2 Flip Desk', import.meta.url));
const HOME = process.argv[2];
let failed = 0;
const W = 'http://127.0.0.1:4444';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const td = spawn(process.env.TAURI_DRIVER || 'tauri-driver', [], { stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, PFD_TEST_HOME: HOME, PFD_TEST_CAPTURE: process.argv[3], PFD_TEST_OCR: process.argv[4] } });
await sleep(1500);
const req = async (m, p, b) => {
  const r = await fetch(W + p, { method: m, headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
  const j = await r.json();
  if (j.value && j.value.error) throw new Error(p + ': ' + j.value.message);
  return j.value;
};
let S;
const ok = (c, m) => {
  if (!c) failed++;
  console.log((c ? 'ok   ' : 'FAIL ') + m);
};
try {
  const s = await req('POST', '/session', { capabilities: { alwaysMatch: { 'tauri:options': { application: APP } } } });
  S = '/session/' + s.sessionId;
  const js = (script, args = []) => req('POST', S + '/execute/async', { script: `const done = arguments[arguments.length - 1]; (async () => { ${script} })().then(v => done({ v }), e => done({ e: String(e) }));`, args }).then(r => { if (r && r.e) throw new Error(r.e); return r && r.v; });
  const inv = (cmd, args) => js(`return await window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)}, ${JSON.stringify(args || {})});`);
  for (let i = 0; i < 40; i++) { if (await js('return !!document.querySelector("#v-live")').catch(() => false)) break; await sleep(500); }
  ok(await js('return !!document.querySelector("#v-live #liveOverview")'), 'the app opened on Currency Desk → Overview');
  const info = await inv('app_info');
  ok(info.imported.state && info.imported.readings === 1 && info.imported.removed === 1, `1.0.x folder imported: desk ${info.imported.state}, ${info.imported.readings} readings, trends ${info.imported.trends}, removed ${info.imported.removed} temp files`);
  ok(fs.existsSync(HOME + '/PoE2 Flip Desk/flipdesk.db') && fs.existsSync(HOME + '/PoE2 Flip Desk/state.json'), 'database created, state.json kept');
  // every tab draws
  for (const v of ['reforge', 'gems', 'trends', 'links', 'data', 'live']) {
    await js(`location.hash = '#${v}';`);
    await sleep(700);
    ok(await js(`return !!document.querySelector('#v-${v}') && !/could not start/.test(document.body.innerText)`), 'tab ' + v);
  }
  // the tabs inside Currency Desk (and 1.1.x's addresses)
  for (const [h, id] of [['arbitrage', 'liveMM'], ['flips', 'liveFlips'], ['recipes', 'liveRecipes'], ['overview', 'liveOverview'], ['flip', 'liveFlips'], ['mm', 'liveMM']]) {
    await js(`location.hash = '#${h}';`);
    await sleep(600);
    ok(await js(`return !!document.querySelector('#v-live #${id}') && !/could not start/.test(document.body.innerText)`), 'Currency Desk → ' + h);
  }
  // the page's safety rules (CSP): no outside requests, no eval
  const out = await js(`try { await fetch('https://example.com/'); return 'fetched'; } catch (e) { return 'blocked'; }`);
  ok(out === 'blocked', 'the page cannot contact websites itself');
  const ev = await js(`try { return String(eval('1+1')); } catch (e) { return 'blocked'; }`);
  ok(ev === 'blocked', 'eval is blocked');
  const nav = await js(`try { return typeof window.__TAURI_INTERNALS__.invoke; } catch { return 'none'; }`);
  ok(nav === 'function', 'IPC present');
  const denied = await inv('plugin:fs|read_file', { path: '/etc/passwd' }).then(() => 'allowed', e => 'denied');
  ok(denied === 'denied', 'commands outside the list are refused');
  const bad = await inv('fetch', { source: { kind: 'ninjaOverview', league: 'x', type: '../../evil' } }).then(() => 'allowed', e => String(e));
  ok(/unknown|variant/.test(bad), 'web addresses are built by the app: ' + bad.slice(0, 60));
  // the reader (stand-in on Linux): capture, OCR, pixels, picture, notes
  const cap = await inv('scan_capture');
  ok(cap.w > 200 && cap.h > 200, `captured ${cap.w}x${cap.h} into slot ${cap.n}`);
  const o = await inv('scan_ocr', { n: cap.n, crop: [10.5, 20, 300, 200], scale: 2.5, pre: 'bw' });
  ok(Array.isArray(o.lines) && o.scale === 250, 'OCR answered (scale ' + o.scale + ')');
  const px = await js(`const b = await window.__TAURI_INTERNALS__.invoke('scan_pixels', { n: ${cap.n}, crop: [0, 0, 7, 5] }); const a = new Uint8Array(b); return [a.length, a[0], a[4]];`);
  ok(px[0] === 8 + 7 * 5 * 4 && px[1] === 7 && px[2] === 5, 'raw pixels: ' + px);
  const pic = await js(`const b = await window.__TAURI_INTERNALS__.invoke('scan_png', { n: ${cap.n} }); const u = URL.createObjectURL(new Blob([new Uint8Array(b)], { type: 'image/png' })); const im = new Image(); await new Promise((r, j) => { im.onload = r; im.onerror = j; im.src = u; }); return im.width;`);
  ok(pic === cap.w, 'the capture shows in the page (blob picture allowed): ' + pic);
  ok(await inv('scan_ocr', { n: 99, scale: 1 }).then(() => false, () => true), 'capture numbers outside 0–29 refused');
  // typing a price is saved in the database
  await js(`location.hash = '#data';`);
  await sleep(600);
  await js(`const i = [...document.querySelectorAll('#itemT tr')].find(r => /Orb of Transmutation/.test(r.innerText)).querySelector('.rx input'); i.value = '9'; i.dispatchEvent(new Event('input', { bubbles: true }));`);
  await sleep(900);
  const st = JSON.parse(await inv('state_load'));
  ok(st.items.find(i => i.id === 'orb-of-transmutation').r.ex.b[0] === '9', 'typed price saved in the database');
  // a picture through the app's picture cache (offline here → refused cleanly)
  const ic = await js(`const r = await fetch('pfd-icon://localhost/gen/image/../../etc/passwd.png').then(r => r.status, () => 'blocked'); return r;`);
  ok(ic === 404 || ic === 'blocked', 'picture cache refuses non-picture paths: ' + ic);
  fs.writeFileSync(HOME + '/screenshot.png', Buffer.from(await req('GET', S + '/screenshot'), 'base64'));
} catch (e) {
  failed++;
  console.log('FAIL', e.message);
} finally {
  if (S) await req('DELETE', S).catch(() => {});
  td.kill();
}
console.log(failed ? failed + ' failed' : 'all passed');
process.exit(failed ? 1 : 0);

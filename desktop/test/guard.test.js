// The rules in guard.js, checked without starting the app: which files, websites and
// screen-reader commands the page may use. Windows paths are checked with Windows path rules.
'use strict';
const path = require('path');
const fs = require('fs');
const os = require('os');
const { fileRules, webAddress, linkOk, screenCommand, hotkeyOk } = require('../guard');

let failed = 0,
  n = 0;
const ok = (cond, what) => {
  n++;
  if (!cond) {
    failed++;
    console.log('FAIL  ' + what);
  }
};
const throws = (fn, what) => {
  let threw = false;
  try {
    fn();
  } catch (e) {
    threw = true;
  }
  ok(threw, 'refused: ' + what);
};
const passes = (fn, what) => {
  let r;
  try {
    r = fn();
  } catch (e) {
    ok(false, what + ' (' + e.message + ')');
    return;
  }
  ok(true, what);
  return r;
};

// ---- Windows paths ----
const W = 'C:\\Users\\me\\PoE2 Flip Desk';
const S = 'D:\\OneDrive\\PoE2 shared';
const win = fileRules({ roots: { data: W, share: S }, pathApi: path.win32, realpath: p => p });
const data = (p, o) => win(p, o);
const both = (p, o) => win(p, Object.assign({ kinds: ['data', 'share'] }, o));

passes(() => data(W + '\\state.json'), 'a data file');
passes(() => data(W + '\\captures\\cap-01.png'), 'a capture');
passes(() => data('c:\\users\\ME\\poe2 flip desk\\State.JSON'), 'letter case does not matter on Windows');
passes(() => data(W + '\\captures', { dir: true }), 'a folder inside');
passes(() => data(W, { dir: true }), 'the folder itself');
passes(() => data(W + '\\Țară ș.json'), 'names in other languages');
passes(() => both(S + '\\readings\\me-ab12.jsonl'), 'a file in the shared folder you chose');
throws(() => data(S + '\\readings\\me.jsonl'), 'the shared folder where only the data folder is allowed');
throws(() => data(W + '\\evil.bat'), '.bat');
throws(() => data(W + '\\evil.exe'), '.exe');
throws(() => data(W + '\\evil.ps1'), '.ps1');
throws(() => data(W + '\\evil.lnk'), '.lnk');
throws(() => data(W + '\\evil.html'), '.html');
throws(() => data(W + '\\evil.json.cmd'), 'a second extension');
throws(() => data(W + '\\state.json:Zone.Identifier'), 'an NTFS stream (colon)');
throws(() => data(W + '\\state.json.'), 'a trailing dot');
throws(() => data(W + '\\state.json '), 'a trailing space');
throws(() => data(W + '\\CON.json'), 'a device name');
throws(() => data(W + '\\com1.png'), 'a device name (COM1)');
throws(() => data(W + '\\..\\evil.json'), '..');
throws(() => data(W + '\\.\\state.json'), '.');
throws(() => data(W + '\\captures\\..\\..\\x.json'), '.. deeper down');
throws(() => data(W + '2\\a.json'), 'a folder whose name only starts the same');
throws(
  () => data('C:\\Users\\me\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\Startup\\x.json'),
  'the Startup folder'
);
throws(() => data('C:\\Windows\\System32\\x.json'), 'Windows');
throws(() => data('\\\\server\\share\\x.json'), 'a network path');
throws(() => data('\\\\?\\C:\\Users\\me\\PoE2 Flip Desk\\x.json'), 'a \\\\?\\ path');
throws(() => data('\\\\.\\PhysicalDrive0'), 'a device path');
throws(() => data('C:state.json'), 'a drive-relative path');
throws(() => data('state.json'), 'a relative path');
throws(() => data(W + '\\a\u0000.json'), 'a NUL character');
throws(() => data(W), 'the folder where a file is needed');
throws(() => data(W + '\\x.png', { types: ['json'] }), 'a type not allowed for this request');
throws(() => data(W + '\\cap.png', { under: 'captures' }), 'outside captures where captures is required');
throws(() => data(42), 'not a string');

// ---- links leading outside (real files on this machine) ----
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pfd-guard-'));
const D = path.join(tmp, 'PoE2 Flip Desk'),
  out = path.join(tmp, 'outside');
fs.mkdirSync(D);
fs.mkdirSync(out);
fs.writeFileSync(path.join(out, 'secret.json'), '{}');
let linked = false;
try {
  fs.symlinkSync(out, path.join(D, 'link'), 'junction');
  fs.symlinkSync(path.join(out, 'secret.json'), path.join(D, 'file.json'));
  linked = true;
} catch (e) {}
ok(linked || process.platform === 'win32', 'links could be made for the link checks');
const real = fileRules({ roots: { data: D }, pathApi: path });
passes(() => real(path.join(D, 'new.json')), 'a new file in a real folder');
if (linked) {
  throws(() => real(path.join(D, 'link', 'secret.json')), 'a folder link that leads outside');
  throws(() => real(path.join(D, 'link', 'new.json')), 'a new file behind a folder link that leads outside');
  throws(() => real(path.join(D, 'file.json')), 'a file link that leads outside');
}
fs.rmSync(tmp, { recursive: true, force: true });

// ---- websites ----
passes(() => webAddress('https://poe.ninja/poe2/api/economy/leagues', 'get'), 'poe.ninja');
passes(() => webAddress('https://api.poe2scout.com/poe2/Leagues', 'get'), 'poe2scout');
passes(() => webAddress('https://web.poecdn.com/api/currency-exchange/poe2/1', 'get'), 'GGG');
passes(() => webAddress('https://repoe-fork.github.io/poe2/base_items.min.json', 'get'), 'RePoE');
passes(
  () => webAddress('https://abcdefghijklmnopqrst.supabase.co/rest/v1/readings', 'supabase'),
  'your Supabase project'
);
throws(() => webAddress('http://poe.ninja/x', 'get'), 'plain http');
throws(() => webAddress('https://evil.example/x', 'get'), 'another website');
throws(() => webAddress('https://poe.ninja.evil.example/x', 'get'), 'a look-alike website');
throws(() => webAddress('https://evil.example@poe.ninja/x', 'get'), 'a user name in the address');
throws(() => webAddress('https://poe.ninja:8443/x', 'get'), 'another port');
throws(() => webAddress('file:///C:/Windows/win.ini', 'get'), 'file:');
throws(() => webAddress('https://poe.ninja/x', 'supabase'), 'a price site for sharing');
throws(() => webAddress('https://x.supabase.co.evil.example/x', 'supabase'), 'a Supabase look-alike');
throws(() => webAddress('https://abcdefghijklmnopqrst.supabase.co/x', 'get'), 'Supabase for price data');
ok(linkOk('https://poe2scout.com/') === 'https://poe2scout.com/', 'an https link opens');
for (const u of [
  'file:///C:/Windows/System32/calc.exe',
  'ms-msdt:/id x',
  'search-ms:query=x',
  'javascript:alert(1)',
  'http://x.example',
  'C:\\x.exe'
])
  ok(linkOk(u) === '', 'not opened: ' + u);

// ---- screen-reader commands ----
const sc = o => screenCommand(o, (p, opt) => win(p, Object.assign({ kinds: ['data'] }, opt)));
const cap = passes(
  () => sc({ id: 1, op: 'cap', file: W + '\\captures\\cap-01.png', extra: 'dropped' }),
  'cap'
);
ok(cap && !('extra' in cap), 'unknown fields are dropped');
passes(
  () =>
    sc({ id: 2, op: 'ocr', file: W + '\\captures\\cap-01.png', crop: [1, 2, 300, 40], scale: 3, pre: 'bw' }),
  'ocr'
);
passes(
  () =>
    sc({
      id: 3,
      op: 'crop',
      file: W + '\\captures\\cap-01.png',
      crop: [0, 0, 50, 20],
      out: W + '\\captures\\glyph.png'
    }),
  'crop'
);
passes(
  () => sc({ id: 4, op: 'get', url: 'https://poe.ninja/a', file: W + '\\ninja.json', ua: 'PoE2FlipDesk/1' }),
  'get'
);
const h = passes(
  () =>
    sc({
      id: 5,
      op: 'http',
      method: 'POST',
      url: 'https://abcdefghijklmnopqrst.supabase.co/rest/v1/readings',
      headers: {
        apikey: 'sb_publishable_x',
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: '[]',
      file: W + '\\sb-0.json'
    }),
  'http to Supabase'
);
ok(h && h.method === 'POST' && h.headers.apikey, 'http keeps its allowed parts');
passes(() => sc({ id: 6, op: 'ping' }), 'ping');
throws(
  () => sc({ id: 7, op: 'getb', url: 'https://poe.ninja/a.png', file: W + '\\a.png' }),
  'getb (no longer used)'
);
throws(() => sc({ id: 8, op: 'run', cmd: 'calc.exe' }), 'an unknown command');
throws(() => sc({ id: 9, op: 'quit' }), 'quit from the page');
throws(
  () => sc({ id: 10, op: 'get', url: 'https://evil.example/a', file: W + '\\a.json' }),
  'get from another website'
);
throws(
  () =>
    sc({
      id: 11,
      op: 'get',
      url: 'https://poe.ninja/a',
      file: 'C:\\Users\\me\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\Startup\\a.json'
    }),
  'get into the Startup folder'
);
throws(() => sc({ id: 12, op: 'get', url: 'https://poe.ninja/a', file: W + '\\a.bat' }), 'get into a .bat');
throws(
  () => sc({ id: 13, op: 'get', url: 'https://poe.ninja/a', file: W + '\\captures\\a.png' }),
  'get into a picture'
);
throws(() => sc({ id: 14, op: 'cap', file: W + '\\cap.png' }), 'cap outside captures');
throws(() => sc({ id: 15, op: 'cap', file: 'C:\\Windows\\cap.png' }), 'cap outside the folder');
throws(
  () => sc({ id: 16, op: 'http', method: 'GET', url: 'https://evil.example/x', file: W + '\\a.json' }),
  'http to another website'
);
throws(
  () =>
    sc({
      id: 17,
      op: 'http',
      method: 'CONNECT',
      url: 'https://abcdefghijklmnopqrst.supabase.co/x',
      file: W + '\\a.json'
    }),
  'an odd method'
);
throws(
  () =>
    sc({
      id: 18,
      op: 'http',
      method: 'GET',
      url: 'https://abcdefghijklmnopqrst.supabase.co/x',
      headers: { 'X-Evil': '1' },
      file: W + '\\a.json'
    }),
  'another header'
);
throws(
  () =>
    sc({
      id: 19,
      op: 'http',
      method: 'GET',
      url: 'https://abcdefghijklmnopqrst.supabase.co/x',
      headers: { apikey: 'a\r\nX-Evil: 1' },
      file: W + '\\a.json'
    }),
  'a header with a line break'
);
throws(() => sc({ id: 20, op: 'ocr', file: W + '\\captures\\a.png', crop: [1, 2, 3] }), 'a bad area');
throws(() => sc({ id: 21, op: 'ocr', file: W + '\\captures\\a.png', scale: 1e9 }), 'a bad scale');
throws(
  () => sc({ id: 22, op: 'ocr', file: W + '\\captures\\a.png', pre: "'; Remove-Item C:\\" }),
  'a bad option'
);
throws(() => sc({ id: 'x', op: 'ping' }), 'a bad id');
throws(() => sc(['ping']), 'not a command');

ok(hotkeyOk('Alt+Shift+F9') && hotkeyOk('F9'), 'hotkeys');
ok(!hotkeyOk('Alt+Shift+F9; calc') && !hotkeyOk(''), 'not hotkeys');

console.log(failed ? `GUARD TESTS FAILED (${failed} of ${n})` : `GUARD TESTS PASSED (${n})`);
process.exit(failed ? 1 : 0);

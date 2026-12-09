// PoE2 Flip Desk — desktop shell.
// Shows the app page and does, on its behalf, the few desktop things it needs: files in its own
// folder, the PowerShell screen reader, the global hotkey, item pictures and updates.
// It never sends input to the game.
//
// Security: the page shows text from outside (friends' readings, poe.ninja, poe2scout, GGG), so it
// is treated as untrusted. It runs sandboxed under a strict Content-Security-Policy (no script but
// the app's own can run), cannot navigate away or open windows, and reaches the desktop only through
// the named requests below. Each request is checked by guard.js; nothing lets the page start a
// program, choose a script, write outside its folder, or reach websites other than the app's own.
const {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  shell,
  net,
  protocol,
  session
} = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const url = require('url');
const crypto = require('crypto');
const { spawn } = require('child_process');
const guard = require('./guard');

// Test switches: only honoured when running from source (npm test), never in the installed app.
const DEV = !app.isPackaged;
const T = DEV
  ? {
      platform: process.env.PFD_TEST_PLATFORM,
      ps: process.env.PFD_TEST_PS, // a stand-in for the screen reader
      home: process.env.PFD_TEST_HOME, // a stand-in home folder (Linux paths)
      pick: process.env.PFD_TEST_PICK, // the folder the folder picker "chooses"
      iconHost: process.env.PFD_TEST_ICON_HOST,
      updateApi: process.env.PFD_UPDATE_API
    }
  : {};

// Every page runs sandboxed. (The app window also sets sandbox: true itself; this switch covers any
// other page too. Tests run as root under Linux, where Chromium refuses it, so they rely on the former.)
if (!DEV) app.enableSandbox();

// Item pictures: the page asks for pfd-icon://cdn/gen/image/<...>.png; see iconResponse below.
protocol.registerSchemesAsPrivileged([
  { scheme: 'pfd-icon', privileges: { standard: true, secure: true, supportFetchAPI: true } }
]);

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let win = null;
const INDEX = path.join(__dirname, 'app', 'index.html');
const samePath = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
function isAppPage(u) {
  try {
    const x = new URL(u);
    return x.protocol === 'file:' && samePath(url.fileURLToPath(x), INDEX);
  } catch (e) {
    return false;
  }
}
function openLink(u) {
  const ok = guard.linkOk(u);
  if (ok) shell.openExternal(ok);
  return !!ok;
}

function createWindow() {
  win = new BrowserWindow({
    width: 1480,
    height: 960,
    minWidth: 760,
    minHeight: 560,
    backgroundColor: '#0d0b09',
    title: 'PoE2 Flip Desk',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      navigateOnDragDrop: false,
      backgroundThrottling: false, // keep sharing and timers running while minimised
      spellcheck: false
    }
  });
  Menu.setApplicationMenu(null);
  win.loadFile(INDEX);
  win.once('ready-to-show', () => {
    win.maximize();
    win.show();
  });

  // The window only ever shows the app page. Links to websites open in the normal browser.
  win.webContents.setWindowOpenHandler(({ url: u }) => {
    openLink(u);
    return { action: 'deny' };
  });
  const stay = (e, u) => {
    if (isAppPage(u)) return;
    e.preventDefault();
    openLink(u);
  };
  win.webContents.on('will-navigate', stay);
  win.webContents.on('will-redirect', stay);
  win.webContents.on('will-frame-navigate', e => {
    if (!e.isMainFrame) e.preventDefault();
  });
  // F5 reload, Ctrl+Shift+I developer tools, Ctrl +/- zoom.
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const ctrl = input.control || input.meta;
    if (input.key === 'F5') {
      win.webContents.reload();
      e.preventDefault();
    } else if (ctrl && input.shift && input.key.toLowerCase() === 'i') {
      win.webContents.toggleDevTools();
      e.preventDefault();
    } else if (ctrl && (input.key === '=' || input.key === '+')) {
      win.webContents.setZoomLevel(win.webContents.getZoomLevel() + 0.5);
      e.preventDefault();
    } else if (ctrl && input.key === '-') {
      win.webContents.setZoomLevel(win.webContents.getZoomLevel() - 0.5);
      e.preventDefault();
    } else if (ctrl && input.key === '0') {
      win.webContents.setZoomLevel(0);
      e.preventDefault();
    }
  });
  win.on('closed', () => {
    win = null;
  });
}

// No other windows, no embedded pages, no downloads, and only the clipboard permission
// (for "Copy invite code").
app.on('web-contents-created', (_e, wc) => {
  wc.on('will-attach-webview', e => e.preventDefault());
  wc.setWindowOpenHandler(({ url: u }) => {
    openLink(u);
    return { action: 'deny' };
  });
});
function lockSession(ses) {
  ses.setPermissionRequestHandler((wc, perm, cb, d) =>
    cb(perm === 'clipboard-sanitized-write' && isAppPage((d && d.requestingUrl) || wc.getURL()))
  );
  ses.setPermissionCheckHandler((_wc, perm, _origin, d) => {
    if (perm !== 'clipboard-sanitized-write') return false;
    return isAppPage((d && d.requestingUrl) || '');
  });
  ses.on('will-download', e => e.preventDefault());
}

// ---- requests from the page ----
// Only the app page's own main frame may ask; anything else is refused.
function fromApp(e) {
  return !!(
    win &&
    !win.isDestroyed() &&
    e.sender === win.webContents &&
    e.senderFrame &&
    e.senderFrame === e.sender.mainFrame &&
    isAppPage(e.senderFrame.url)
  );
}
const errText = err => String((err && (err.code ? err.code + ': ' : '') + (err.message || err)) || 'error');
function handle(ch, fn) {
  ipcMain.handle(ch, async (e, ...a) => {
    if (!fromApp(e)) throw new Error('not allowed');
    try {
      return await fn(...a);
    } catch (err) {
      throw new Error(errText(err));
    }
  });
}

// ---- files: the PoE2 Flip Desk folder, and a shared folder you picked ----
const HOME = T.home || os.homedir();
const DATA = path.join(HOME, 'PoE2 Flip Desk');
const grantsFile = () => path.join(app.getPath('userData'), 'grants.json');
let grants = {};
function loadGrants() {
  try {
    grants = JSON.parse(fs.readFileSync(grantsFile(), 'utf8')) || {};
  } catch (e) {
    grants = {};
  }
}
function saveGrants() {
  fs.mkdirSync(path.dirname(grantsFile()), { recursive: true });
  fs.writeFileSync(grantsFile(), JSON.stringify(grants));
}
const pathApi = T.home ? path.posix : path; // path is path.win32 on Windows
const toLocal = T.home ? p => String(p).replace(/\\/g, '/') : p => p;
const confine = (p, o) =>
  guard.fileRules({ roots: { data: DATA, share: grants.share || '' }, pathApi, toLocal })(p, o);
const BOTH = { kinds: ['data', 'share'] };
const MAX_FILE = 64e6;

handle('pfd:fs-read', async (p, enc) => {
  const f = confine(p, BOTH);
  if ((await fs.promises.stat(f)).size > MAX_FILE) throw new Error('file too large');
  const b = await fs.promises.readFile(f);
  if (enc === 'utf8' || enc === 'utf-8') return b.toString('utf8');
  if (enc === 'base64') return b.toString('base64');
  return new Uint8Array(b.buffer, b.byteOffset, b.byteLength).slice();
});
const bytes = (data, enc) => {
  if (typeof data === 'string') return Buffer.from(data, enc === 'base64' ? 'base64' : 'utf8');
  if (data instanceof Uint8Array || data instanceof ArrayBuffer) return Buffer.from(data);
  throw new Error('nothing to write');
};
handle('pfd:fs-write', async (p, data, enc) => {
  const f = confine(p, BOTH),
    b = bytes(data, enc);
  if (b.length > MAX_FILE) throw new Error('file too large');
  await fs.promises.writeFile(f, b);
  return true;
});
handle('pfd:fs-append', async (p, data, enc) => {
  const f = confine(p, Object.assign({ types: ['json', 'jsonl'] }, BOTH)),
    b = bytes(data, enc);
  if (b.length > MAX_FILE) throw new Error('too much to add');
  await fs.promises.appendFile(f, b);
  return true;
});
handle('pfd:fs-exists', async p => {
  let f;
  try {
    f = confine(p, Object.assign({ dir: true }, BOTH));
  } catch (e) {
    try {
      f = confine(p, BOTH);
    } catch (e2) {
      return false;
    }
  }
  try {
    await fs.promises.access(f);
    return true;
  } catch (e) {
    return false;
  }
});
handle('pfd:fs-mkdir', async p => {
  await fs.promises.mkdir(confine(p, Object.assign({ dir: true }, BOTH)), { recursive: true });
  return true;
});
handle('pfd:fs-readdir', async p =>
  (await fs.promises.readdir(confine(p, Object.assign({ dir: true }, BOTH)), { withFileTypes: true })).map(
    d => ({
      name: d.name,
      isFile: d.isFile(),
      isDirectory: d.isDirectory()
    })
  )
);
handle('pfd:fs-stat', async p => {
  let f;
  try {
    f = confine(p, BOTH);
  } catch (e) {
    f = confine(p, Object.assign({ dir: true }, BOTH));
  }
  const s = await fs.promises.stat(f);
  return { size: s.size, mtimeMs: s.mtimeMs, isFile: s.isFile(), isDirectory: s.isDirectory() };
});
handle('pfd:fs-rm', async p => {
  const f = confine(p, BOTH); // files of the allowed types only, never folders
  const s = await fs.promises.lstat(f).catch(() => null);
  if (s && !s.isFile()) throw new Error('only files can be removed');
  await fs.promises.rm(f, { force: true });
  return true;
});

handle('pfd:os-platform', () => T.platform || process.platform);
handle('pfd:os-homedir', () => HOME);
handle('pfd:os-username', () => {
  try {
    return os.userInfo().username;
  } catch (e) {
    return '';
  }
});

handle('pfd:open-folder', async p => {
  const d = confine(p, Object.assign({ dir: true }, BOTH));
  if (!(await fs.promises.stat(d)).isDirectory()) throw new Error('not a folder');
  const m = await shell.openPath(d); // a folder opens in Explorer; files are never opened
  if (m) throw new Error(m);
  return true;
});
handle('pfd:show-item', p => {
  shell.showItemInFolder(confine(p, BOTH));
  return true;
});
handle('pfd:open-link', u => openLink(u));

// The shared folder: chosen in Windows' own folder picker, never typed or set by the page.
handle('pfd:pick-shared', async () => {
  let dir = T.pick || '';
  if (!dir) {
    const r = await dialog.showOpenDialog(win, {
      title: 'Choose the shared folder',
      buttonLabel: 'Use this folder',
      properties: ['openDirectory', 'createDirectory', 'dontAddToRecent']
    });
    if (r.canceled || !r.filePaths || !r.filePaths[0]) return '';
    dir = r.filePaths[0];
  }
  const P = T.home ? path.posix : path;
  if (P.parse(dir).root === dir) throw new Error('Choose a folder, not a whole drive.');
  grants.share = P.resolve(dir);
  saveGrants();
  return grants.share;
});
handle('pfd:forget-shared', () => {
  delete grants.share;
  saveGrants();
  return true;
});

// ---- the screen reader ----
// scanner.ps1 ships with the app (unpacked next to app.asar so PowerShell can read it). Only this
// file starts it, with fixed arguments; the page can only send it the commands guard.js allows.
const SCANNER = path.join(__dirname, 'app', 'scanner.ps1').replace(/app\.asar([\\/])/, 'app.asar.unpacked$1');
const POWERSHELL = path.join(
  process.env.SystemRoot || 'C:\\Windows',
  'System32',
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe'
);
const SC = { proc: null, gen: 0 };
const toPage = (ch, ...a) => {
  if (win && !win.isDestroyed()) win.webContents.send(ch, ...a);
};
function scannerStop() {
  const p = SC.proc;
  SC.proc = null;
  if (p) {
    try {
      p.stdin.end(JSON.stringify({ id: 0, op: 'quit' }) + '\n');
    } catch (e) {}
    setTimeout(() => {
      try {
        p.kill();
      } catch (e) {}
    }, 1500);
  }
}
function scannerStart() {
  if ((T.platform || process.platform) !== 'win32') throw new Error('the screen reader needs Windows');
  scannerStop();
  fs.mkdirSync(path.join(DATA, 'captures'), { recursive: true });
  const gen = ++SC.gen;
  const args = [
    '-NoProfile',
    '-NonInteractive',
    '-WindowStyle',
    'Hidden',
    '-ExecutionPolicy',
    'Bypass',
    '-File',
    SCANNER,
    DATA
  ];
  const p = T.ps
    ? spawn(process.execPath, [T.ps, SCANNER, DATA], {
        windowsHide: true,
        cwd: DATA,
        env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' })
      })
    : spawn(POWERSHELL, args, { windowsHide: true, cwd: DATA });
  SC.proc = p;
  let buf = '',
    errTail = '';
  p.stdout.setEncoding('utf8');
  p.stderr.setEncoding('utf8');
  p.stdin.on('error', () => {});
  p.stdout.on('data', ch => {
    buf += ch;
    if (buf.length > 32e6) buf = '';
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const ln = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (ln.startsWith('@@') && SC.gen === gen) toPage('pfd:scanner-line', gen, ln.slice(2));
    }
  });
  p.stderr.on('data', ch => {
    errTail = (errTail + ch).slice(-3000);
  });
  let done = false;
  const end = (code, err) => {
    if (done) return;
    done = true;
    if (SC.proc === p) SC.proc = null;
    toPage('pfd:scanner-exit', gen, { code: code == null ? null : code, err: err || errTail });
  };
  p.on('error', e => end(null, String((e && e.message) || e)));
  p.on('exit', code => end(code));
  return gen;
}
handle('pfd:scanner-start', () => scannerStart());
handle('pfd:scanner-stop', () => {
  scannerStop();
  return true;
});
handle('pfd:scanner-send', o => {
  if (!SC.proc) throw new Error('the scanner is not running');
  const cmd = guard.screenCommand(o, (p, opt) => confine(p, Object.assign({ kinds: ['data'] }, opt)));
  return new Promise((res, rej) =>
    SC.proc.stdin.write(JSON.stringify(cmd) + '\n', 'utf8', e => (e ? rej(e) : res(true)))
  );
});

// ---- global hotkey: registered here, delivered to the page ----
handle('pfd:shortcut-register', accel => {
  if (!guard.hotkeyOk(accel)) throw new Error('not a hotkey');
  if (globalShortcut.isRegistered(accel)) globalShortcut.unregister(accel);
  return globalShortcut.register(accel, () => toPage('pfd:shortcut', accel));
});
handle('pfd:shortcut-unregister-all', () => {
  globalShortcut.unregisterAll();
  return true;
});
handle('pfd:version', () => app.getVersion());
handle('pfd:focus', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
  return true;
});

// ---- item pictures: a small cache in front of the game's image server ----
// The page only names a picture (its address on web.poecdn.com). Pictures are fetched once,
// checked to be PNG or WebP, saved under a name made from the address (so a changed picture
// gets a new address and is fetched again) and served from disk after that, offline included.
// A picture that can't be had answers 404 and the page shows the item's letter instead.
const ICON_HOST = T.iconHost || 'https://web.poecdn.com'; // test switch: development only
const ICON_PATH = /^\/gen\/image\/[A-Za-z0-9_\-./=]+\.(png|webp)$/;
const iconDir = () => path.join(app.getPath('userData'), 'icon-cache');
const iconJobs = new Map();
const iconMissing = new Map(); // picture -> time it failed; not asked for again for 30 minutes
let iconActive = 0;
const iconWaiting = [];
async function iconSlot(fn) {
  if (iconActive >= 6) await new Promise(res => iconWaiting.push(res));
  iconActive++;
  try {
    return await fn();
  } finally {
    iconActive--;
    const next = iconWaiting.shift();
    if (next) next();
  }
}
const isImage = b =>
  (b.length > 8 && b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG') ||
  (b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP');
async function iconResponse(req) {
  let u, p;
  try {
    u = new URL(req.url);
    p = decodeURIComponent(u.pathname);
  } catch (e) {
    return new Response('', { status: 400 });
  }
  if (u.hostname !== 'cdn' || !ICON_PATH.test(p) || p.includes('..'))
    return new Response('', { status: 400 });
  const ext = p.endsWith('.webp') ? 'webp' : 'png';
  const headers = { 'Content-Type': 'image/' + ext, 'Cache-Control': 'public, max-age=31536000, immutable' };
  const key = crypto.createHash('sha1').update(p).digest('hex');
  const file = path.join(iconDir(), key + '.' + ext);
  try {
    return new Response(await fs.promises.readFile(file), { headers });
  } catch (e) {}
  if (Date.now() - (iconMissing.get(key) || 0) < 30 * 60e3) return new Response('', { status: 404 });
  let job = iconJobs.get(key);
  if (!job) {
    job = iconSlot(async () => {
      const r = await net.fetch(ICON_HOST + p, {
        headers: { 'User-Agent': 'PoE2FlipDesk/' + app.getVersion() }
      });
      if (!r.ok) throw new Error('status ' + r.status);
      const b = Buffer.from(await r.arrayBuffer());
      if (b.length > 2e6 || !isImage(b)) throw new Error('not a picture');
      await fs.promises.mkdir(iconDir(), { recursive: true });
      const part = file + '.' + process.pid + '.part';
      await fs.promises.writeFile(part, b);
      await fs.promises.rename(part, file);
      return b;
    }).finally(() => iconJobs.delete(key));
    iconJobs.set(key, job);
  }
  try {
    return new Response(await job, { headers });
  } catch (e) {
    iconMissing.set(key, Date.now());
    return new Response('', { status: 404 });
  }
}

// ---- automatic updates from the latest GitHub release ----
// Checks releases/latest, downloads PoE2-Flip-Desk-Setup-X.Y.Z.exe, verifies it against the
// release's .sha256 file, and installs it silently: right away on "Restart now", otherwise when
// the app is closed. Releases without a checksum file are never installed.
const REPO = 'supergod1cmd/poe2-flip-desk';
const UPD = { state: 'idle', version: '', progress: 0, error: '', url: '', file: '' };
const updPublic = () => ({
  state: UPD.state,
  version: UPD.version,
  progress: UPD.progress,
  error: UPD.error,
  url: UPD.url,
  current: app.getVersion()
});
function updSend() {
  if (win && !win.isDestroyed()) win.webContents.send('pfd:update', updPublic());
}
function newer(a, b) {
  const x = a.split('.').map(Number),
    y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
}
const sha256 = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const UA = () => ({ 'User-Agent': 'PoE2FlipDesk/' + app.getVersion() });

async function updCheck() {
  if (
    UPD.state === 'checking' ||
    UPD.state === 'downloading' ||
    UPD.state === 'ready' ||
    UPD.state === 'installing'
  )
    return updPublic();
  if (DEV && !T.updateApi) {
    UPD.state = 'dev';
    updSend();
    return updPublic();
  }
  UPD.state = 'checking';
  UPD.error = '';
  updSend();
  try {
    const api = T.updateApi || `https://api.github.com/repos/${REPO}/releases/latest`;
    const r = await net.fetch(api, {
      headers: Object.assign({ Accept: 'application/vnd.github+json' }, UA())
    });
    if (!r.ok) throw new Error('GitHub answered ' + r.status);
    const j = await r.json();
    const v = String(j.tag_name || '').replace(/^v\.?/i, '');
    UPD.url = String(j.html_url || '');
    if (!/^\d+\.\d+\.\d+$/.test(v) || !newer(v, app.getVersion())) {
      UPD.state = 'current';
      UPD.version = v;
      updSend();
      return updPublic();
    }
    const assets = Array.isArray(j.assets) ? j.assets : [];
    const exe = assets.find(a => /^PoE2-Flip-Desk-Setup-[\d.]+\.exe$/.test(a.name));
    const sum = exe && assets.find(a => a.name === exe.name + '.sha256');
    if (!exe) throw new Error('version ' + v + ' has no installer yet');
    if (!sum) throw new Error('version ' + v + ' has no checksum file, so it is not installed automatically');
    UPD.version = v;
    const want = (
      (await (await net.fetch(sum.browser_download_url, { headers: UA() })).text()).trim().split(/\s+/)[0] ||
      ''
    ).toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(want)) throw new Error('the checksum file is not valid');
    const dir = path.join(app.getPath('temp'), 'pfd-update');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, exe.name);
    if (!(fs.existsSync(file) && sha256(file) === want)) {
      UPD.state = 'downloading';
      UPD.progress = 0;
      updSend();
      const d = await net.fetch(exe.browser_download_url, { headers: UA() });
      if (!d.ok) throw new Error('download failed (' + d.status + ')');
      const total = +d.headers.get('content-length') || +exe.size || 0;
      const part = file + '.part',
        out = fs.createWriteStream(part);
      const reader = d.body.getReader();
      let got = 0,
        last = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!out.write(Buffer.from(value))) await new Promise(res => out.once('drain', res));
        got += value.length;
        if (total && Date.now() - last > 400) {
          last = Date.now();
          UPD.progress = Math.min(1, got / total);
          updSend();
        }
      }
      await new Promise((res, rej) => out.end(e => (e ? rej(e) : res())));
      if (sha256(part) !== want) {
        fs.rmSync(part, { force: true });
        throw new Error('the download did not match its checksum and was thrown away');
      }
      fs.renameSync(part, file);
    }
    UPD.file = file;
    UPD.progress = 1;
    UPD.state = 'ready';
    updSend();
  } catch (e) {
    UPD.state = 'error';
    UPD.error = String((e && e.message) || e);
    updSend();
  }
  return updPublic();
}

function updRunInstaller(relaunch) {
  if (UPD.state !== 'ready' || !UPD.file || !fs.existsSync(UPD.file)) return false;
  UPD.state = 'installing';
  if (process.platform === 'win32') {
    const args = ['/S'];
    if (relaunch) args.push('--force-run');
    spawn(UPD.file, args, { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  }
  return true;
}
handle('pfd:update-check', () => updCheck());
handle('pfd:update-state', () => updPublic());
handle('pfd:update-install', () => {
  if (!updRunInstaller(true)) return false;
  setTimeout(() => app.quit(), 300);
  return true;
});
app.on('before-quit', () => {
  if (UPD.state === 'ready') updRunInstaller(false);
}); // install quietly when the app is closed

app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});
app.whenReady().then(() => {
  loadGrants();
  fs.mkdirSync(DATA, { recursive: true });
  fs.rm(path.join(DATA, 'scanner.ps1'), { force: true }, () => {}); // older versions wrote it here
  lockSession(session.defaultSession);
  protocol.handle('pfd-icon', iconResponse);
  createWindow();
});
app.on('before-quit', scannerStop);
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());

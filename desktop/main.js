// PoE2 Flip Desk — desktop shell.
// Loads the same page the Claude artifact used and gives it the desktop features it needs
// (files, the PowerShell screen reader, the global hotkey). It never sends input to the game.
const { app, BrowserWindow, globalShortcut, ipcMain, Menu, shell, net, protocol } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { spawn } = require('child_process');

// Item pictures: the page asks for pfd-icon://cdn/gen/image/<...>.png; see iconResponse below.
protocol.registerSchemesAsPrivileged([
  { scheme: 'pfd-icon', privileges: { standard: true, secure: true, supportFetchAPI: true } }
]);

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let win = null;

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
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false, // keep sharing and timers running while minimised
      spellcheck: false
    }
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.once('ready-to-show', () => {
    win.maximize();
    win.show();
  });

  // Links to websites open in the normal browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file:')) {
      e.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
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

// Global hotkey: registered here (main process), delivered to the page.
ipcMain.handle('pfd:shortcut-register', (_e, accel) => {
  try {
    if (globalShortcut.isRegistered(accel)) globalShortcut.unregister(accel);
    return globalShortcut.register(accel, () => {
      if (win && !win.isDestroyed()) win.webContents.send('pfd:shortcut', accel);
    });
  } catch (err) {
    throw new Error(String((err && err.message) || err));
  }
});
ipcMain.handle('pfd:shortcut-unregister-all', () => {
  globalShortcut.unregisterAll();
  return true;
});
ipcMain.handle('pfd:version', () => app.getVersion());
ipcMain.handle('pfd:focus', () => {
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
const ICON_HOST = process.env.PFD_TEST_ICON_HOST || 'https://web.poecdn.com'; // test switch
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
  if (!app.isPackaged && !process.env.PFD_UPDATE_API) {
    UPD.state = 'dev';
    updSend();
    return updPublic();
  }
  UPD.state = 'checking';
  UPD.error = '';
  updSend();
  try {
    const api = process.env.PFD_UPDATE_API || `https://api.github.com/repos/${REPO}/releases/latest`;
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
ipcMain.handle('pfd:update-check', () => updCheck());
ipcMain.handle('pfd:update-state', () => updPublic());
ipcMain.handle('pfd:update-install', () => {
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
  protocol.handle('pfd-icon', iconResponse);
  createWindow();
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());

// PoE2 Flip Desk — desktop shell.
// Loads the same page the Claude artifact used and gives it the desktop features it needs
// (files, the PowerShell screen reader, the global hotkey). It never sends input to the game.
const { app, BrowserWindow, globalShortcut, ipcMain, Menu, shell } = require('electron');
const path = require('path');

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1480, height: 960, minWidth: 760, minHeight: 560,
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
  win.once('ready-to-show', () => { win.maximize(); win.show(); });

  // Links to websites open in the normal browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file:')) { e.preventDefault(); if (/^https?:\/\//i.test(url)) shell.openExternal(url); }
  });
  // F5 reload, Ctrl+Shift+I developer tools, Ctrl +/- zoom.
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const ctrl = input.control || input.meta;
    if (input.key === 'F5') { win.webContents.reload(); e.preventDefault(); }
    else if (ctrl && input.shift && input.key.toLowerCase() === 'i') { win.webContents.toggleDevTools(); e.preventDefault(); }
    else if (ctrl && (input.key === '=' || input.key === '+')) { win.webContents.setZoomLevel(win.webContents.getZoomLevel() + 0.5); e.preventDefault(); }
    else if (ctrl && input.key === '-') { win.webContents.setZoomLevel(win.webContents.getZoomLevel() - 0.5); e.preventDefault(); }
    else if (ctrl && input.key === '0') { win.webContents.setZoomLevel(0); e.preventDefault(); }
  });
  win.on('closed', () => { win = null; });
}

// Global hotkey: registered here (main process), delivered to the page.
ipcMain.handle('pfd:shortcut-register', (_e, accel) => {
  try {
    if (globalShortcut.isRegistered(accel)) globalShortcut.unregister(accel);
    return globalShortcut.register(accel, () => {
      if (win && !win.isDestroyed()) win.webContents.send('pfd:shortcut', accel);
    });
  } catch (err) { throw new Error(String(err && err.message || err)); }
});
ipcMain.handle('pfd:shortcut-unregister-all', () => { globalShortcut.unregisterAll(); return true; });
ipcMain.handle('pfd:version', () => app.getVersion());
ipcMain.handle('pfd:focus', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } return true; });

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(createWindow);
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());

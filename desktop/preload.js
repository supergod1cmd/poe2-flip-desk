// The page's only way to reach the desktop: window.claude.use('desktop').
// This runs sandboxed (no Node, no files, no programs). Every call below is a named request to
// main.js, which checks it against the rules in guard.js before doing anything.
// Nothing here or in main.js sends input to the game.
const { contextBridge, ipcRenderer } = require('electron');

const clean = e =>
  new Error(String((e && e.message) || e).replace(/^Error invoking remote method '[^']*': (Error: )?/, ''));
const ask =
  ch =>
  (...a) =>
    ipcRenderer.invoke(ch, ...a).catch(e => {
      throw clean(e);
    });

// ---- events from main.js, delivered to whoever subscribed ----
const subs = {};
const on = (ch, cb) => {
  if (typeof cb !== 'function') return false;
  if (!subs[ch]) {
    subs[ch] = new Set();
    ipcRenderer.on(ch, (_e, ...a) => {
      for (const f of subs[ch]) {
        try {
          f(...a);
        } catch (e) {}
      }
    });
  }
  subs[ch].add(cb);
  return true;
};

// ---- global hotkey ----
const hot = new Map();
on('pfd:shortcut', accel => {
  const cb = hot.get(accel);
  if (cb) cb();
});

const desktop = {
  fs: {
    readFile: ask('pfd:fs-read'),
    writeFile: ask('pfd:fs-write'),
    appendFile: ask('pfd:fs-append'),
    exists: ask('pfd:fs-exists'),
    mkdir: ask('pfd:fs-mkdir'),
    readdir: ask('pfd:fs-readdir'),
    stat: ask('pfd:fs-stat'),
    rm: ask('pfd:fs-rm')
  },
  // The screen reader (scanner.ps1, shipped with the app) is started by main.js. The page can
  // only send it the commands guard.js allows; it never chooses the program or the script.
  scanner: {
    start: ask('pfd:scanner-start'),
    send: ask('pfd:scanner-send'),
    stop: ask('pfd:scanner-stop'),
    onLine: cb => on('pfd:scanner-line', cb),
    onExit: cb => on('pfd:scanner-exit', cb)
  },
  os: {
    platform: ask('pfd:os-platform'),
    homedir: ask('pfd:os-homedir'),
    username: ask('pfd:os-username')
  },
  shell: {
    openPath: ask('pfd:open-folder'), // folders only
    showItemInFolder: ask('pfd:show-item'),
    openExternal: ask('pfd:open-link') // https only
  },
  // Shared-folder sharing: Windows' own folder picker; only the folder you pick becomes usable.
  folders: {
    pickShared: ask('pfd:pick-shared'),
    forgetShared: ask('pfd:forget-shared')
  },
  globalShortcut: {
    register: async (accel, cb) => {
      const ok = await ask('pfd:shortcut-register')(String(accel));
      if (ok && typeof cb === 'function') hot.set(String(accel), cb);
      return ok;
    },
    unregisterAll: async () => {
      hot.clear();
      await ask('pfd:shortcut-unregister-all')();
      return true;
    }
  },
  permissions: {
    state: async () => ({ 'full-access': 'granted', shortcuts: 'granted' }),
    request: async () => ({ 'full-access': 'granted', shortcuts: 'granted' })
  },
  app: {
    dock: { setIcon: async () => true },
    version: ask('pfd:version'),
    focus: ask('pfd:focus'),
    update: {
      check: ask('pfd:update-check'),
      state: ask('pfd:update-state'),
      install: ask('pfd:update-install'),
      onChange: cb => on('pfd:update', cb)
    }
  },
  install: { state: async () => 'installed', request: async () => 'installed' }
};

contextBridge.exposeInMainWorld('claude', {
  native: true,
  use: async name => {
    if (name === 'desktop') return desktop;
    throw new Error(name + ' is not available in the desktop app');
  }
});

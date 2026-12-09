// Gives the page the same desktop API it had as an installed Claude artifact:
//   window.claude.use('desktop') -> { fs, childProcess, os, shell, globalShortcut, permissions, app, install }
// Everything stays on this PC. Nothing here sends input to the game.
const { contextBridge, ipcRenderer, shell } = require('electron');
const fs = require('fs');
const fsp = fs.promises;
const cp = require('child_process');
const os = require('os');

// Test-only switches (unused unless the app is started with these environment variables).
const T = {
  platform: process.env.PFD_TEST_PLATFORM,
  ps: process.env.PFD_TEST_PS,
  home: process.env.PFD_TEST_HOME
};
const P = p => (T.home ? String(p).replace(/\\/g, '/') : p); // tests on Linux only
const err = e => new Error(String((e && (e.code ? e.code + ': ' : '') + (e.message || e)) || 'error'));
const wrap =
  fn =>
  async (...a) => {
    try {
      return await fn(...a);
    } catch (e) {
      throw err(e);
    }
  };

// ---- files ----
const fsApi = {
  readFile: wrap(async (p, enc) => {
    const b = await fsp.readFile(P(p));
    if (enc === 'utf8' || enc === 'utf-8') return b.toString('utf8');
    if (enc === 'base64') return b.toString('base64');
    return new Uint8Array(b.buffer, b.byteOffset, b.byteLength).slice();
  }),
  writeFile: wrap(async (p, data, enc) => {
    if (typeof data === 'string')
      await fsp.writeFile(P(p), Buffer.from(data, enc === 'base64' ? 'base64' : 'utf8'));
    else await fsp.writeFile(P(p), Buffer.from(data));
    return true;
  }),
  appendFile: wrap(async (p, data, enc) => {
    if (typeof data === 'string')
      await fsp.appendFile(P(p), Buffer.from(data, enc === 'base64' ? 'base64' : 'utf8'));
    else await fsp.appendFile(P(p), Buffer.from(data));
    return true;
  }),
  exists: async p => {
    try {
      await fsp.access(P(p));
      return true;
    } catch (e) {
      return false;
    }
  },
  mkdir: wrap(async (p, o) => {
    await fsp.mkdir(P(p), { recursive: !!(o && o.recursive) });
    return true;
  }),
  readdir: wrap(async p =>
    (await fsp.readdir(P(p), { withFileTypes: true })).map(d => ({
      name: d.name,
      isFile: d.isFile(),
      isDirectory: d.isDirectory()
    }))
  ),
  stat: wrap(async p => {
    const s = await fsp.stat(P(p));
    return { size: s.size, mtimeMs: s.mtimeMs, isFile: s.isFile(), isDirectory: s.isDirectory() };
  }),
  rm: wrap(async p => {
    await fsp.rm(P(p), { force: true });
    return true;
  }),
  copyFile: wrap(async (a, b) => {
    await fsp.copyFile(P(a), P(b));
    return true;
  })
};

// ---- child processes (the PowerShell screen reader) ----
const kids = new Set();
function spawn(cmd, args) {
  if (T.ps && /powershell/i.test(cmd)) {
    const f = args.indexOf('-File');
    args = [T.ps].concat((f >= 0 ? args.slice(f + 1) : args).map(P));
    cmd = process.execPath;
  }
  const ch = cp.spawn(cmd, args || [], {
    windowsHide: true,
    env: T.ps ? Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }) : process.env
  });
  kids.add(ch);
  ch.on('exit', () => kids.delete(ch));
  ch.stdout.setEncoding('utf8');
  ch.stderr.setEncoding('utf8');
  ch.stdin.on('error', () => {});
  return {
    pid: ch.pid,
    stdout: {
      on: (ev, cb) => {
        ch.stdout.on(ev, d => cb(String(d)));
      }
    },
    stderr: {
      on: (ev, cb) => {
        ch.stderr.on(ev, d => cb(String(d)));
      }
    },
    stdin: {
      write: s =>
        new Promise((res, rej) => {
          try {
            ch.stdin.write(s, 'utf8', e => (e ? rej(err(e)) : res(true)));
          } catch (e) {
            rej(err(e));
          }
        }),
      end: () => {
        try {
          ch.stdin.end();
        } catch (e) {}
        return true;
      }
    },
    on: (ev, cb) => {
      if (ev === 'exit' || ev === 'close') ch.on(ev, (code, sig) => cb(code, sig));
      else if (ev === 'error') ch.on('error', e => cb({ message: String((e && e.message) || e) }));
      else ch.on(ev, (...a) => cb(...a.map(x => (typeof x === 'object' ? String(x) : x))));
    },
    kill: () => {
      try {
        ch.kill();
      } catch (e) {}
      return true;
    }
  };
}
window.addEventListener('beforeunload', () => {
  for (const k of kids) {
    try {
      k.kill();
    } catch (e) {}
  }
});

// ---- global hotkey ----
const hot = new Map();
ipcRenderer.on('pfd:shortcut', (_e, accel) => {
  const cb = hot.get(accel);
  if (cb) {
    try {
      cb();
    } catch (e) {}
  }
});
const globalShortcutApi = {
  register: async (accel, cb) => {
    const ok = await ipcRenderer.invoke('pfd:shortcut-register', String(accel));
    if (ok) hot.set(String(accel), cb);
    return ok;
  },
  unregisterAll: async () => {
    hot.clear();
    await ipcRenderer.invoke('pfd:shortcut-unregister-all');
    return true;
  }
};

// ---- updates (handled in main.js) ----
const updSubs = new Set();
ipcRenderer.on('pfd:update', (_e, s) => {
  for (const cb of updSubs) {
    try {
      cb(s);
    } catch (e) {}
  }
});
const updateApi = {
  check: () => ipcRenderer.invoke('pfd:update-check'),
  state: () => ipcRenderer.invoke('pfd:update-state'),
  install: () => ipcRenderer.invoke('pfd:update-install'),
  onChange: cb => {
    updSubs.add(cb);
    return true;
  }
};

const granted = { 'full-access': 'granted', shortcuts: 'granted' };
const desktop = {
  fs: fsApi,
  childProcess: { spawn },
  os: {
    platform: async () => T.platform || process.platform,
    homedir: async () => T.home || os.homedir(),
    username: async () => {
      try {
        return os.userInfo().username;
      } catch (e) {
        return '';
      }
    }
  },
  shell: {
    openPath: async p => {
      const m = await shell.openPath(P(p));
      if (m) throw new Error(m);
      return true;
    },
    showItemInFolder: async p => {
      shell.showItemInFolder(P(p));
      return true;
    },
    openExternal: async u => {
      if (/^https?:\/\//i.test(u)) await shell.openExternal(u);
      return true;
    }
  },
  globalShortcut: globalShortcutApi,
  permissions: { state: async () => granted, request: async () => granted },
  app: {
    dock: { setIcon: async () => true },
    version: () => ipcRenderer.invoke('pfd:version'),
    focus: () => ipcRenderer.invoke('pfd:focus'),
    update: updateApi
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

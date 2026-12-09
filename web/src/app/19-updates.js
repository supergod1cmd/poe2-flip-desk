/* ---------- updates (desktop app only; the work happens in main.js) ---------- */
const UPDS = { s: null, ver: '' };
const updApi = () => SC.desk && SC.desk.app && SC.desk.app.update;
function updInit() {
  const u = updApi();
  if (!u) return;
  try {
    SC.desk.app.version().then(v => {
      UPDS.ver = String(v || '');
      updRender();
    });
  } catch (e) {}
  u.onChange(s => {
    const was = UPDS.s && UPDS.s.state;
    UPDS.s = s;
    updRender();
    if (UPDS.manual && s.state !== 'checking' && s.state !== was) {
      UPDS.manual = false;
      if (s.state === 'current') toast('You have the newest version (' + (s.current || UPDS.ver) + ')');
      else if (s.state === 'error') toast('Update check: ' + s.error);
    }
  });
  u.state()
    .then(s => {
      UPDS.s = s;
      updRender();
    })
    .catch(() => {});
  const auto = () => {
    if (st.autoUpdate !== false) u.check().catch(() => {});
  };
  setTimeout(auto, 15000);
  setInterval(auto, 6 * 3600e3);
}
function updRender() {
  const root = $('#root');
  if (!root) return;
  let el = $('#updBar');
  if (!el) {
    el = document.createElement('div');
    el.id = 'updBar';
    el.className = 'updbar';
    el.hidden = true;
    root.appendChild(el);
  }
  const s = UPDS.s || {};
  let h = '';
  if (s.state === 'downloading')
    h = `<span class="small">Downloading version <b>${esc(s.version)}</b>… ${Math.round((s.progress || 0) * 100)}%</span>`;
  else if (s.state === 'ready')
    h = `<span>Version <b>${esc(s.version)}</b> is ready.</span><button class="btn sm pri" data-act="updInstall">Restart now</button><span class="small mute">or it installs when you close the app</span>`;
  else if (s.state === 'installing') h = '<span class="small">Installing the update…</span>';
  el.innerHTML = h;
  el.hidden = !h;
  const r = $('#updRow');
  if (r) r.innerHTML = updRowHTML();
}
function updRowHTML() {
  const s = UPDS.s || {},
    v = UPDS.ver || s.current || '';
  const st2 =
    {
      checking: 'checking…',
      current: 'up to date',
      downloading: 'downloading ' + esc(s.version || '') + '…',
      ready: 'version ' + esc(s.version || '') + ' is ready',
      installing: 'installing…',
      error: '<span class="neg">' + esc(s.error || '') + '</span>',
      dev: 'updates are off in a development build'
    }[s.state] || '';
  return `<span class="pl">App version</span><b>${esc(v)}</b>${st2 ? `<span class="small mute">${st2}</span>` : ''}<button class="btn sm" data-act="updCheck">Check for updates</button><label class="small" style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" data-act="updAuto" ${st.autoUpdate !== false ? 'checked' : ''}> Update automatically</label>`;
}
async function deskInit() {
  if (!(window.claude && typeof window.claude.use === 'function')) {
    SC.mode = 'web';
    renderLiveBar();
    ninjaMaybe();
    return;
  }
  let d = null;
  try {
    d = await window.claude.use('desktop');
  } catch (e) {}
  SC.desk = d;
  if (NATIVE && d && d.app && d.app.update) setTimeout(updInit, 0);
  if (!d || !d.fs) {
    SC.mode = 'web';
    try {
      SC.install = d && d.install ? await d.install.state() : 'unavailable';
    } catch (e) {
      SC.install = 'unavailable';
    }
    renderLiveBar();
    ninjaMaybe();
    return;
  }
  SC.mode = 'app';
  try {
    d.app.dock.setIcon(appIcon()).catch(() => {});
  } catch (e) {}
  try {
    SC.perms = await d.permissions.state();
  } catch (e) {
    SC.perms = {};
  }
  if (SC.perms['full-access'] === 'granted') await scannerStart(false);
  else SC.mode = 'needperm';
  renderLiveBar();
}
async function scannerStart(ask) {
  const d = SC.desk;
  if (!d) return;
  if (ask) {
    try {
      SC.perms = await d.permissions.request(['full-access', 'shortcuts']);
    } catch (e) {
      SC.err = 'Could not ask for permission: ' + e.message;
    }
  }
  if (SC.perms['full-access'] !== 'granted') {
    SC.mode = 'needperm';
    renderLiveBar();
    return;
  }
  SC.mode = 'app';
  SC.err = '';
  try {
    const plat = await d.os.platform();
    if (plat !== 'win32') {
      SC.mode = 'nowin';
      renderLiveBar();
      ninjaMaybe();
      return;
    }
    const home = (await d.os.homedir()).replace(/[\\/]+$/, '');
    SC.dir = home + '\\PoE2 Flip Desk';
    await d.fs.mkdir(SC.dir + '\\captures', { recursive: true });
    await d.fs.writeFile(SC.dir + '\\scanner.ps1', PS1.replace(/\r?\n/g, '\r\n'), 'utf8');
    await loadBackup();
    d.fs.rm(SC.dir + '\\icons.json').catch(() => {}); // pictures saved by versions before 1.0.4; the app's own cache replaces them
  } catch (e) {
    SC.err = 'Could not set up the scanner folder: ' + e.message;
    renderLiveBar();
    return;
  }
  startWorker();
  if (SC.perms.shortcuts === 'granted' || ask) await registerHotkey();
  else SC.err = 'Allow the hotkey: Settings → Turn on the hotkey.';
  ninjaMaybe();
  renderLiveBar();
  setTimeout(sharePoll, 1500);
}
function startWorker() {
  const d = SC.desk;
  if (SC.w) {
    const o = SC.w;
    SC.w = null;
    try {
      o.kill();
    } catch (e) {}
  }
  SC.buf = '';
  SC.hello = null;
  SC.errLog = '';
  let w;
  try {
    w = d.childProcess.spawn('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-WindowStyle',
      'Hidden',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      SC.dir + '\\scanner.ps1',
      SC.dir
    ]);
  } catch (e) {
    SC.err = 'Could not start PowerShell: ' + e.message;
    renderLiveBar();
    return;
  }
  SC.w = w;
  w.stdout.on('data', ch => {
    SC.buf += ch;
    let i;
    while ((i = SC.buf.indexOf('\n')) >= 0) {
      const ln = SC.buf.slice(0, i).trim();
      SC.buf = SC.buf.slice(i + 1);
      if (!ln.startsWith('@@')) continue;
      let m;
      try {
        m = JSON.parse(ln.slice(2));
      } catch (e) {
        continue;
      }
      onWorker(m);
    }
  });
  w.stderr.on('data', ch => {
    SC.errLog = (SC.errLog + ch).slice(-3000);
  });
  w.on('error', e => {
    if (SC.w !== w) return;
    SC.err = 'PowerShell would not start: ' + e.message;
    renderLiveBar();
  });
  w.on('exit', code => {
    if (SC.w !== w) return;
    SC.w = null;
    SC.hello = null;
    for (const k in SC.pend) {
      const p = SC.pend[k];
      clearTimeout(p.t);
      p.rej(new Error('the scanner stopped'));
    }
    SC.pend = {};
    SC.err =
      'The scanner stopped' +
      (code != null ? ' (code ' + code + ')' : '') +
      (SC.errLog ? ': ' + SC.errLog.replace(/\s+/g, ' ').slice(-200) : '.');
    renderLiveBar();
    if (++SC.restarts < 4) setTimeout(startWorker, 2500);
  });
}
function onWorker(m) {
  if (m.hello) {
    SC.hello = m;
    SC.restarts = 0;
    if (sbOn()) setTimeout(() => sharePoll(), 800);
    if (!m.ocr)
      SC.err =
        'Windows text recognition is not available (' +
        (m.err || 'unknown') +
        '). Add the English language pack with “Optical character recognition” in Windows Settings → Time & language → Language.';
    else if (/stopped|text recognition/.test(SC.err)) SC.err = '';
    renderLiveBar();
    return;
  }
  const p = SC.pend[m.id];
  if (!p) return;
  delete SC.pend[m.id];
  clearTimeout(p.t);
  m.err ? p.rej(new Error(m.err)) : p.res(m);
}
function wcmd(o, ms = 20000) {
  return new Promise((res, rej) => {
    if (!SC.w) return rej(new Error('the scanner is not running'));
    const id = ++SC.seq;
    o.id = id;
    const t = setTimeout(() => {
      delete SC.pend[id];
      rej(new Error('the scanner took too long'));
    }, ms);
    SC.pend[id] = { res, rej, t };
    SC.w.stdin.write(JSON.stringify(o) + '\n').catch(e => {
      clearTimeout(t);
      delete SC.pend[id];
      rej(e);
    });
  });
}
async function registerHotkey() {
  const d = SC.desk;
  if (!d || !d.globalShortcut) return;
  try {
    await d.globalShortcut.unregisterAll();
  } catch (e) {}
  SC.hot = '';
  try {
    const ok = await d.globalShortcut.register(st.scan.hotkey, () => scanNow());
    if (ok) {
      SC.hot = st.scan.hotkey;
      if (/hotkey/i.test(SC.err)) SC.err = '';
    } else SC.err = 'Another program uses ' + st.scan.hotkey + '. Pick another hotkey in Settings.';
  } catch (e) {
    SC.err = /EPERM/.test(e.message)
      ? 'The hotkey was not allowed. Settings → Turn on the hotkey.'
      : 'Hotkey not available: ' + e.message;
  }
  renderLiveBar();
}
async function loadCap(file) {
  const b = await SC.desk.fs.readFile(file, 'base64');
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('picture did not load'));
    i.src = 'data:image/png;base64,' + b;
  });
}
let AC = null;
function chime(n) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime;
    for (let i = 0; i < n; i++) {
      const o = AC.createOscillator(),
        g = AC.createGain();
      o.frequency.value = n > 1 ? 520 - i * 140 : 880;
      g.gain.setValueAtTime(0.0001, t + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.12, t + i * 0.16 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.16 + 0.14);
      o.connect(g).connect(AC.destination);
      o.start(t + i * 0.16);
      o.stop(t + i * 0.16 + 0.15);
    }
  } catch (e) {}
}
async function loadBackup() {
  try {
    const f = SC.dir + '\\state.json';
    if (!(await SC.desk.fs.exists(f))) return;
    const raw = await SC.desk.fs.readFile(f, 'utf8');
    if (NATIVE) {
      const bk = SC.dir + '\\state.before-desktop-app.json';
      try {
        if (!(await SC.desk.fs.exists(bk))) await SC.desk.fs.writeFile(bk, raw, 'utf8');
      } catch (e) {}
    }
    const o = migrate(JSON.parse(raw.replace(/^\uFEFF/, '')));
    if (
      o &&
      o.v === 2 &&
      o.resetTag === RESET_TAG &&
      (o.savedAt || 0) > (NATIVE ? BOOT_AT : st.savedAt || 0)
    ) {
      st = Object.assign(defaults(), o);
      applyInvite();
      priceEpochCheck();
      liveInit();
      renderAll();
      persist();
    }
  } catch (e) {}
}
function deskBackup() {
  if (!SC.dir || !SC.desk || !SC.desk.fs) return;
  clearTimeout(SC.bk);
  SC.bk = setTimeout(() => {
    SC.desk.fs.writeFile(SC.dir + '\\state.json', JSON.stringify(st)).catch(() => {});
  }, 2500);
}

/* ---------- live: one-hotkey Currency Exchange reader + hourly prices ---------- */
/* Runs in the installed desktop app. One hotkey captures the game window and reads it with Windows' own text recognition
   (PowerShell + Windows.Media.Ocr): the two currency names, the Market Ratio, and the Available / Competing Trades list.
   Every reading waits for you to confirm it before anything is stored. It never sends input to the game. */
const EXID = 'exalted-orb',
  CHID = 'chaos-orb',
  DVID = 'divine-orb';
const HOTKEYS = [
  'Alt+Shift+F9',
  'Ctrl+Shift+F9',
  'Alt+Shift+F10',
  'Alt+Shift+S',
  'Alt+Shift+D',
  'Ctrl+Shift+S'
];
const NINJA_TYPES = [
  'Currency',
  'Fragments',
  'Abyss',
  'UncutGems',
  'LineageSupportGems',
  'Essences',
  'SoulCores',
  'Idols',
  'Runes',
  'Ritual',
  'Expedition',
  'Delirium',
  'Breach',
  'Verisium'
];
const NINJA_GROUP = {
  Currency: 'Orbs',
  Fragments: 'Fragments',
  Abyss: 'Abyss',
  UncutGems: 'Uncut gems',
  LineageSupportGems: 'Lineage gems',
  Essences: 'Essences',
  SoulCores: 'Soul cores',
  Idols: 'Idols',
  Runes: 'Runes',
  Ritual: 'Ritual',
  Expedition: 'Expedition',
  Delirium: 'Delirium',
  Breach: 'Breach',
  Verisium: 'Verisium'
};
const NINJA_UA = 'PoE2FlipDesk/1.0 (personal desktop tool)';
const RESET_TAG = 'blank-2026-12-05';
const PS1 = __PS1__;
const SC = {
  desk: null,
  mode: 'web',
  install: '',
  perms: {},
  dir: '',
  w: null,
  buf: '',
  errLog: '',
  pend: {},
  seq: 0,
  busy: false,
  hello: null,
  hot: '',
  err: '',
  pending: [],
  msg: null,
  ninjaBusy: false,
  ninjaTried: false,
  restarts: 0,
  bk: null
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ago = t => {
  if (!t) return '—';
  const s = Math.max(0, (Date.now() - t) / 1000);
  return s < 60
    ? Math.round(s) + 's ago'
    : s < 3600
      ? Math.round(s / 60) + 'm ago'
      : s < 86400
        ? Math.round(s / 3600) + 'h ago'
        : Math.round(s / 86400) + 'd ago';
};
const age = t => ago(t).replace(' ago', '');
const freshK = t =>
  !t ? 'none' : Date.now() - t < 15 * 60e3 ? 'fresh' : Date.now() - t < 60 * 60e3 ? 'aging' : 'stale';
const kbd = s =>
  esc(s)
    .split('+')
    .map(k => `<kbd>${k}</kbd>`)
    .join('+');
function liveInit() {
  const s = (st.scan = Object.assign({ hotkey: 'Alt+Shift+F9', n: 0 }, st.scan || {}));
  if (!HOTKEYS.includes(s.hotkey)) s.hotkey = 'Alt+Shift+F9';
  st.book = st.book || {};
  st.log = Array.isArray(st.log) ? st.log : [];
  st.ref = st.ref || {};
  st.refMeta = st.refMeta || {};
  st.ninja = Object.assign({ league: 'auto', use: true }, st.ninja || {});
  st.rates.ts = st.rates.ts || {};
  st.rates.src = st.rates.src || {};
  st.conv = st.conv || {};
  st.items.forEach(i => {
    i.ts = i.ts || {};
    i.src = i.src || {};
    i.r = i.r || blankR();
    if (!i.r.div) i.r.div = { b: ['', '1', ''], s: ['', '', ''] };
  });
}
/* one-time wipe to a blank desk; keeps only the hotkey */
function blankReset() {
  const hk = st && st.scan && st.scan.hotkey,
    sh = st && st.share,
    sk = st && st.skin,
    mu = st && st.music,
    ol = st && st.online,
    sv = st && st.shareVia;
  st = defaults();
  if (sk) st.skin = sk;
  if (mu === false) st.music = false;
  if (ol) st.online = ol;
  if (sv) st.shareVia = sv;
  st.resetTag = RESET_TAG;
  st.scan = { hotkey: hk && hk !== 'Alt+Shift+S' ? hk : 'Alt+Shift+F9', n: 0 };
  st.share = Object.assign({ dir: '', me: '', who: {} }, sh || {}, { seen: {} });
}

/* start pricing from scratch: every price, order list, rate and reading goes; anything older than now is refused from then on */
const PRICE_EPOCH = 1796824838280;
function wipePricing(cut) {
  st.items.forEach(i => {
    i.r = blankR();
    i.example = false;
    delete i.ts;
    delete i.src;
    delete i.d;
  });
  st.book = {};
  st.log = [];
  st.rates = { c: '', cBuy: '', linked: true, divC: '', divEx: '' };
  st.ref = {};
  if (st.refMeta) {
    delete st.refMeta.t;
    delete st.refMeta.n;
  }
  st.mmN = {};
  st.example = false;
  st.priceCut = cut;
  if (st.ninja) st.ninja.use = false;
  if (st.gems && Array.isArray(st.gems.list))
    st.gems.list.forEach(g => {
      g.start = '';
      g.vals = { lvl: '', sock: '', q23: '', q2122: '', none: '', brick: '' };
    });
  if (st.online) {
    st.online.out = [];
    st.online.last = 0;
  }
  if (st.share) {
    st.share.seen = {};
    st.share.who = {};
  }
  if (typeof SC !== 'undefined') {
    SC.pending = [];
    SC.msg = null;
  }
}
function priceEpochCheck() {
  if ((st.priceEpoch || 0) >= PRICE_EPOCH) return false;
  wipePricing(Math.max(PRICE_EPOCH, st.priceCut || 0));
  st.priceEpoch = PRICE_EPOCH;
  return true;
}
function clearPricing() {
  wipePricing(Date.now());
  persist();
  liveInit();
  renderAll();
}
function refEx(it) {
  if (!it || !st.ref || (st.ninja && st.ninja.use === false)) return NaN;
  if (it.id === EXID) return 1;
  const r = st.ref[it.id];
  return r && r.ex > 0 ? r.ex : NaN;
}

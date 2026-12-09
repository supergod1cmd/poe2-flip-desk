// What the page may ask of the desktop shell.
//
// The page shows text that comes from outside: friends' readings, poe.ninja, poe2scout, GGG.
// If any of it ever ran as code, it could only do what this file allows: read and write
// .json, .jsonl and .png files inside the PoE2 Flip Desk folder (and a shared folder you picked
// yourself), and ask the screen reader for the six things it does, at the five websites the app
// uses. It cannot start programs, touch any other file, or reach any other website.
//
// Pure functions, so test/guard.test.js can check every rule without starting the app.
'use strict';
const path = require('path');
const fs = require('fs');

const fail = m => {
  throw new Error(m);
};

// ---- files ----
// One folder or file name: letters (any language), digits, space and . _ ( ) ' , + - &.
// No colon (so no hidden "file.json:stream" parts), no slashes, nothing Windows treats specially.
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} ._()',+&-]{0,119}$/u;
const DEVICE = /^(con|prn|aux|nul|clock\$|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])$/i;
const FILE_TYPES = ['json', 'jsonl', 'png'];

function nameOk(s) {
  return NAME.test(s) && !/[. ]$/.test(s) && !DEVICE.test(s.split('.')[0]);
}

// Makes the file rules for one set of folders.
//   roots     { data: 'C:\\Users\\me\\PoE2 Flip Desk', share: 'D:\\OneDrive\\shared' | '' }
//   pathApi   path.win32 on Windows (path.posix in the Linux tests)
//   toLocal   turns the page's Windows-style path into one for pathApi (identity on Windows)
function fileRules({
  roots,
  pathApi = path,
  toLocal = p => p,
  realpath = fs.realpathSync.native || fs.realpathSync
}) {
  const same = pathApi === path.win32 ? (a, b) => a.toLowerCase() === b.toLowerCase() : (a, b) => a === b;
  const inside = (root, p) => {
    const rel = pathApi.relative(root, p);
    return rel === '' || (!rel.startsWith('..') && !pathApi.isAbsolute(rel));
  };
  // the real location of p (or of its nearest existing parent), so a link can't lead outside
  const realOf = p => {
    let cur = p;
    for (;;) {
      try {
        return realpath(cur);
      } catch (e) {
        const up = pathApi.dirname(cur);
        if (same(up, cur)) return cur;
        cur = up;
      }
    }
  };

  // Returns the checked absolute path, or throws.
  //   kinds  which roots may be used: ['data'] or ['data', 'share']
  //   dir    true: p is a folder (the root itself allowed); false: p is a file of an allowed type
  //   types  allowed file types (default .json, .jsonl, .png)
  //   under  for 'data': the first folder inside the root p must be in (e.g. 'captures')
  return function confine(p, { kinds = ['data'], dir = false, types = FILE_TYPES, under = '' } = {}) {
    if (typeof p !== 'string' || !p || p.length > 600) fail('not a file name');
    if (/[\u0000-\u001f\u007f]/.test(p)) fail('not a file name');
    const local = toLocal(p);
    if (/^[\\/]{2}/.test(local)) fail('network and device paths are not allowed'); // \\server, \\?\, \\.\
    if (!pathApi.isAbsolute(local)) fail('not a full path');
    if (local.split(/[\\/]+/).some(s => s === '..' || s === '.')) fail('paths with . or .. are not allowed');
    const abs = pathApi.resolve(local);
    for (const kind of kinds) {
      const root = roots[kind];
      if (!root || !inside(root, abs)) continue;
      const rel = pathApi.relative(root, abs);
      const segs = rel ? rel.split(pathApi.sep) : [];
      if (!segs.every(nameOk)) fail('that file name is not allowed');
      if (under && !(segs.length > 1 && same(segs[0], under))) fail('not allowed there');
      if (!dir) {
        if (!segs.length) fail('not a file');
        const ext = (segs[segs.length - 1].match(/\.([a-z0-9]+)$/i) || [])[1];
        if (!ext || !types.includes(ext.toLowerCase()))
          fail('the app only keeps ' + types.join(', ') + ' files');
      }
      if (!inside(realOf(root), realOf(abs))) fail('that path leads outside the folder');
      return abs;
    }
    fail(
      'the app only uses its own folder' + (kinds.includes('share') ? ' and the shared folder you chose' : '')
    );
  };
}

// ---- websites ----
const GET_HOSTS = ['poe.ninja', 'web.poecdn.com', 'api.poe2scout.com', 'repoe-fork.github.io'];
const SUPABASE = /^[a-z0-9][a-z0-9-]{2,62}\.supabase\.co$/;
// kind 'get': price and item data; kind 'supabase': your group's shared readings
function webAddress(u, kind) {
  let x;
  try {
    x = new URL(String(u));
  } catch (e) {
    fail('not a web address');
  }
  if (x.protocol !== 'https:') fail('only https addresses are allowed');
  if (x.username || x.password || x.port) fail('that web address is not allowed');
  const h = x.hostname.toLowerCase();
  const ok = kind === 'supabase' ? SUPABASE.test(h) : GET_HOSTS.includes(h);
  if (!ok) fail('the app does not talk to ' + h);
  return x.href;
}

// A link the page asks to open in the normal browser.
function linkOk(u) {
  try {
    const x = new URL(String(u));
    return x.protocol === 'https:' && !x.username && !x.password ? x.href : '';
  } catch (e) {
    return '';
  }
}

// ---- screen-reader commands ----
const str = (v, max, re, what) => {
  const s = v == null ? '' : v;
  if (typeof s !== 'string' || s.length > max || (re && !re.test(s))) fail('bad ' + what);
  return s;
};
const num = (v, lo, hi, what) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) fail('bad ' + what);
  return v;
};
const rect = v => {
  if (!Array.isArray(v) || v.length !== 4) fail('bad area');
  return v.map(n => Math.round(num(n, -1e5, 1e5, 'area')));
};
const PRINTABLE = /^[\x20-\x7e]*$/;
const HEADERS = ['apikey', 'Authorization', 'Accept', 'Content-Type', 'Prefer'];
const METHODS = ['GET', 'POST', 'PATCH', 'DELETE'];

// Rebuilds a command from its allowed fields only; anything else is dropped or refused.
function screenCommand(o, confine) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) fail('bad command');
  const id = o.id;
  if (!Number.isInteger(id) || id < 0 || id > 1e12) fail('bad command id');
  const png = (p, under) => confine(p, { types: ['png'], under });
  switch (o.op) {
    case 'ping':
      return { id, op: 'ping' };
    case 'cap':
      return { id, op: 'cap', file: png(o.file, 'captures') };
    case 'ocr': {
      const c = { id, op: 'ocr', file: png(o.file) };
      if (o.crop != null) c.crop = rect(o.crop);
      c.scale = o.scale == null ? 1 : num(o.scale, 0.1, 10, 'scale');
      if (o.pre != null) c.pre = str(o.pre, 10, /^[a-z]*$/, 'option');
      return c;
    }
    case 'crop':
      return { id, op: 'crop', file: png(o.file), crop: rect(o.crop), out: png(o.out, 'captures') };
    case 'get':
      return {
        id,
        op: 'get',
        url: webAddress(o.url, 'get'),
        file: confine(o.file, { types: ['json'] }),
        ua: str(o.ua, 200, PRINTABLE, 'user agent')
      };
    case 'http': {
      const method = str(o.method, 6, /^[A-Z]+$/, 'method');
      if (!METHODS.includes(method)) fail('bad method');
      const headers = {};
      if (o.headers != null) {
        if (typeof o.headers !== 'object' || Array.isArray(o.headers)) fail('bad headers');
        for (const [k, v] of Object.entries(o.headers)) {
          if (!HEADERS.includes(k)) fail('header ' + k + ' is not allowed');
          headers[k] = str(v, 2000, PRINTABLE, 'header');
        }
      }
      return {
        id,
        op: 'http',
        method,
        url: webAddress(o.url, 'supabase'),
        headers,
        body: str(o.body, 5e6, null, 'body'),
        file: confine(o.file, { types: ['json'] })
      };
    }
    default:
      fail('unknown command');
  }
}

// A global hotkey such as "Ctrl+Shift+D" or "F9".
function hotkeyOk(a) {
  return typeof a === 'string' && /^[A-Za-z0-9]+(\+[A-Za-z0-9]+){0,4}$/.test(a) && a.length <= 40;
}

module.exports = { fileRules, webAddress, linkOk, screenCommand, hotkeyOk, nameOk, GET_HOSTS };

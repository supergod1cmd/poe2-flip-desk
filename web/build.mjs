#!/usr/bin/env node
// Builds the single-file app: web/dist/index.html (no dependencies, Node 18+).
//
//   node web/build.mjs            build web/dist/index.html
//   node web/build.mjs --source   also write web/dist/source.html (the assembled page before assets)
//
// The page is assembled from web/src/ in the order listed in web/src/manifest.json:
//   page.html       the outer page; /*@CSS@*/, <!--@TEMPLATE@--> and /*@APP@*/ mark where the parts go
//   css/*.css       the stylesheet
//   template/*.html the screens (one file per tab)
//   app/*.js        the app, one file per feature; they share one block scope, in this order
//   data/icon-urls.json  item id -> picture address on the game's image server (inserted as ICON_URLS;
//                   refreshed by tools/update-icons.mjs). The desktop app fetches and caches the pictures.
//
// Security: the page gets a Content-Security-Policy (see CSP below) that lets only the app's own
// script run, identified by its SHA-256 hash, so text shown on the page can never run as code.
// The Windows screen reader (src/scanner.ps1) is not part of the page; desktop/make-app.mjs ships
// it next to the page and the desktop shell starts it.
//
// Assets:
//   web/assets/hava-nagila.mp3  music for the Jewish look (web/local/song.b64 overrides it)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (...p) => path.join(here, 'src', ...p);
const read = p => fs.readFileSync(p, 'utf8');
const opt = p => (fs.existsSync(p) ? read(p).trim() : '');

export function assemble() {
  const order = JSON.parse(read(src('manifest.json')));
  const part = (dir, list) => list.map(f => read(src(dir, f))).join('');
  let app = part('app', order.app);
  if (app.split('__ICON_URLS__').length !== 2)
    throw new Error('app/*.js must contain __ICON_URLS__ exactly once');
  const icons = JSON.parse(read(src('data', 'icon-urls.json')));
  app = app.replace('__ICON_URLS__', () => JSON.stringify({ icons: icons.icons }).replace(/</g, '\\u003c'));
  const page = read(src('page.html'));
  for (const m of ['/*@CSS@*/', '<!--@TEMPLATE@-->', '/*@APP@*/']) {
    if (page.split(m).length !== 2) throw new Error('page.html must contain ' + m + ' exactly once');
  }
  return page
    .replace('/*@CSS@*/', () => part('css', order.css))
    .replace('<!--@TEMPLATE@-->', () => part('template', order.template))
    .replace('/*@APP@*/', () => app);
}

export function build() {
  const html = assemble();
  let song = opt(path.join(here, 'local', 'song.b64'));
  const mp3 = path.join(here, 'assets', 'hava-nagila.mp3');
  if (!song && fs.existsSync(mp3)) song = fs.readFileSync(mp3).toString('base64');
  const out = withCsp(html.replace('__SONG__', () => song));
  return { html, out, song: !!song };
}

// What the page may load and run. Only the app script (by hash) runs: no inline event handlers,
// no javascript: links, no eval, no frames, no forms, no network access from the page.
// Pictures come from data:/blob: and the desktop app's pfd-icon: cache; styles and fonts are the
// page's own plus the two Google Fonts the design uses.
const policy = hash =>
  [
    "default-src 'none'",
    `script-src '${hash}'`,
    "style-src 'unsafe-inline' https://fonts.googleapis.com",
    'font-src https://fonts.gstatic.com',
    'img-src data: blob: pfd-icon:',
    'media-src data: blob:',
    "connect-src 'none'",
    "object-src 'none'",
    "frame-src 'none'",
    "worker-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "manifest-src 'none'"
  ].join('; ');
export function withCsp(html) {
  html = html.replace(/\r\n?/g, '\n'); // the HTML parser does the same, so the hash matches what runs
  const open = '<script id="app">';
  const a = html.indexOf(open);
  if (a < 0) throw new Error('page.html must have a <script id="app">');
  const b = html.indexOf('</script>', a); // the app code never contains </script> (it would end the page's script)
  const code = html.slice(a + open.length, b);
  const hash = 'sha256-' + crypto.createHash('sha256').update(code, 'utf8').digest('base64');
  const scripts = (html.slice(0, a) + open + html.slice(b)).match(/<script\b[^>]*>/g) || [];
  const runnable = scripts.filter(t => !/type="application\/json"|type="text\/plain"/.test(t));
  if (runnable.length !== 1) throw new Error('only the app script may run; found ' + runnable.join(' '));
  if (html.split('__CSP__').length !== 2) throw new Error('page.html must contain __CSP__ exactly once');
  return html.replace('__CSP__', () => policy(hash));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = build();
  fs.mkdirSync(path.join(here, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(here, 'dist', 'index.html'), r.out);
  if (process.argv.includes('--source')) fs.writeFileSync(path.join(here, 'dist', 'source.html'), r.html);
  console.log(`web/dist/index.html ${r.out.length} bytes${r.song ? ' (with song)' : ''}`);
}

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
//   scanner.ps1     the Windows screen reader the app writes to disk and runs (inserted as PS1)
//   data/icon-urls.json  item id -> picture address on the game's image server (inserted as ICON_URLS;
//                   refreshed by tools/update-icons.mjs). The desktop app fetches and caches the pictures.
//
// Assets:
//   web/assets/hava-nagila.mp3  music for the Jewish look (web/local/song.b64 overrides it)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (...p) => path.join(here, 'src', ...p);
const read = p => fs.readFileSync(p, 'utf8');
const opt = p => (fs.existsSync(p) ? read(p).trim() : '');

export function assemble() {
  const order = JSON.parse(read(src('manifest.json')));
  const part = (dir, list) => list.map(f => read(src(dir, f))).join('');
  let app = part('app', order.app);
  if (fs.existsSync(src('scanner.ps1'))) {
    if (!app.includes('__PS1__')) throw new Error('app/*.js has no __PS1__ placeholder for scanner.ps1');
    app = app.replace('__PS1__', () => JSON.stringify(read(src('scanner.ps1'))));
  }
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
  const out = html.replace('__SONG__', () => song);
  return { html, out, song: !!song };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = build();
  fs.mkdirSync(path.join(here, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(here, 'dist', 'index.html'), r.out);
  if (process.argv.includes('--source')) fs.writeFileSync(path.join(here, 'dist', 'source.html'), r.html);
  console.log(`web/dist/index.html ${r.out.length} bytes${r.song ? ' (with song)' : ''}`);
}

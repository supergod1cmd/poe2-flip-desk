#!/usr/bin/env node
// Refreshes core/src/data/icon-urls.json: item id -> address of its picture on the game's image
// server (web.poecdn.com). Only addresses are stored; the app fetches and caches the pictures.
//
//   node tools/update-icons.mjs                     ask poe2scout and poe.ninja (needs internet)
//   node tools/update-icons.mjs --from-trends FILE  use a Trends file saved by the app (offline)
//
// Existing entries are kept, so items that are not listed this league keep their picture.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, '..', 'core', 'src', 'data', 'icon-urls.json');
const HOST = 'https://web.poecdn.com';
const UA = 'PoE2FlipDesk icon list (https://github.com/supergod1cmd/poe2-flip-desk)';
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

// the app's own slug(), so ids match st.items
const slug = s =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
// '/gen/image/....png' on web.poecdn.com, from a full address or a path
export function iconPath(u) {
  if (!u) return '';
  let p = String(u).trim();
  if (/^https?:\/\//i.test(p)) {
    const url = new URL(p);
    if (url.hostname !== 'web.poecdn.com') return '';
    p = url.pathname;
  }
  p = '/' + p.replace(/^\/+/, '');
  return /^\/gen\/image\/[A-Za-z0-9_\-./=]+\.(png|webp)$/.test(p) && !p.includes('..') ? p : '';
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (!r.ok) throw new Error(`${url} answered ${r.status}`);
  return r.json();
}

async function fromScout(add) {
  const S = 'https://api.poe2scout.com/poe2';
  const leagues = await get(S + '/Leagues');
  const list = (Array.isArray(leagues) ? leagues : leagues.Leagues || [])
    .map(l => l.Value || l.value || l.Name || l.name || l)
    .filter(x => typeof x === 'string');
  const L = list.find(x => !/hardcore|ssf|standard/i.test(x)) || list[0];
  if (!L) throw new Error('poe2scout: no league');
  for (const kind of ['Currencies', 'Uniques']) {
    const cats = await get(`${S}/Leagues/${encodeURIComponent(L)}/Items/Categories`);
    for (const c of (kind === 'Uniques' ? cats.UniqueCategories : cats.CurrencyCategories) || []) {
      let page = 1,
        pages = 1;
      do {
        const j = await get(
          `${S}/Leagues/${encodeURIComponent(L)}/${kind}/ByCategory?category=${encodeURIComponent(c.ApiId)}&page=${page}&perPage=200`
        );
        pages = +j.Pages || 1;
        for (const x of j.Items || [])
          add(kind === 'Uniques' ? x.Name || x.Text : x.Text || x.Name, x.IconUrl, 'poe2scout');
        await sleep(400);
      } while (++page <= pages);
    }
  }
  return L;
}

async function fromNinja(add) {
  const N = 'https://poe.ninja/poe2/api/economy';
  const leagues = await get(N + '/leagues');
  const L =
    (leagues || []).map(x => x.id).find(x => !/hardcore|ssf|standard/i.test(x)) || (leagues[0] || {}).id;
  if (!L) throw new Error('poe.ninja: no league');
  for (const ty of NINJA_TYPES) {
    let j;
    try {
      j = await get(`${N}/exchange/current/overview?league=${encodeURIComponent(L)}&type=${ty}`);
    } catch (e) {
      continue;
    }
    for (const x of [...(j.items || []), ...((j.core && j.core.items) || [])])
      add(x.name, x.image, 'poe.ninja');
    await sleep(350);
  }
  return L;
}

function fromTrends(file, add) {
  const d = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const v of Object.values(d.items || {})) add(v.n, v.i, 'trends file');
  return 'from ' + path.basename(file);
}

async function main() {
  const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { icons: {} };
  const icons = Object.assign({}, old.icons || {});
  let added = 0,
    changed = 0;
  const add = (name, url, src) => {
    const id = slug(name || ''),
      p = iconPath(url);
    if (!id || !p) return;
    if (!icons[id]) added++;
    else if (icons[id] !== p) changed++;
    icons[id] = p;
  };
  const sources = [];
  const ti = process.argv.indexOf('--from-trends');
  if (ti > 0) sources.push(fromTrends(process.argv[ti + 1], add));
  else {
    for (const [name, fn] of [
      ['poe2scout', fromScout],
      ['poe.ninja', fromNinja]
    ]) {
      try {
        sources.push(`${name} (${await fn(add)})`);
      } catch (e) {
        console.error(`${name} failed: ${e.message}`);
      }
    }
    if (!sources.length) throw new Error('no source answered; the icon list was not changed');
  }
  const sorted = Object.fromEntries(
    Object.keys(icons)
      .sort()
      .map(k => [k, icons[k]])
  );
  const out = {
    host: HOST,
    note: 'Item id -> picture address on the game image server. Refreshed by tools/update-icons.mjs.',
    icons: sorted
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(
    `icon-urls.json: ${Object.keys(sorted).length} items (${added} new, ${changed} changed) from ${sources.join(', ')}`
  );
}
if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url))
  main().catch(e => {
    console.error(e.message);
    process.exit(1);
  });

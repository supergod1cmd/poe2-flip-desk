#!/usr/bin/env node
// Builds the web app and copies it into desktop/app/index.html for Electron.
//
// To build an installer that joins your own Supabase group automatically, set
// PFD_SUPABASE_URL and PFD_SUPABASE_KEY (the *publishable* key, never the secret one).
// Don't publish installers built that way: anyone who has one can use your group.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../web/build.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
let { out: html } = build();
const u = (process.env.PFD_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const k = (process.env.PFD_SUPABASE_KEY || '').trim();
if (u || k) {
  if (!u || !k) throw new Error('Set both PFD_SUPABASE_URL and PFD_SUPABASE_KEY, or neither.');
  if (/^sb_secret_/i.test(k))
    throw new Error('That is the secret key. Use the publishable key (sb_publishable_...).');
  const tag = '<script type="application/json" id="invite">null</script>';
  if (html.split(tag).length !== 2) throw new Error('invite placeholder not found');
  html = html.replace(
    tag,
    () =>
      '<script type="application/json" id="invite">' +
      JSON.stringify({ u, k }).replace(/</g, '\\u003c') +
      '</script>'
  );
  console.log('group invite built in:', u);
}
fs.mkdirSync(path.join(here, 'app'), { recursive: true });
fs.writeFileSync(path.join(here, 'app', 'index.html'), html);
// The screen reader ships next to the page (unpacked from app.asar, see package.json); the shell starts it.
const ps1 = fs
  .readFileSync(path.join(here, '..', 'web', 'src', 'scanner.ps1'), 'utf8')
  .replace(/\r?\n/g, '\r\n');
fs.writeFileSync(path.join(here, 'app', 'scanner.ps1'), ps1);
console.log('desktop/app/index.html', html.length, 'bytes');

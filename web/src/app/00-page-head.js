const HEAD =
  '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>PoE2 Flip Desk</title>\n<script type="application/json" id="claude-artifacts-manifest">{"permissions":["full-access","shortcuts"]}</' +
  'script>\n<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Alegreya+SC:wght@500;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">\n';
const root = document.getElementById('root');
root.appendChild(document.getElementById('tpl').content.cloneNode(true));
const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
const slug = s =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const uid = () => Math.random().toString(36).slice(2, 9);
/* Text from outside the app (friends' readings, poe.ninja, poe2scout) is cut down to what item and
   player names need: letters, digits, spaces and a few marks. Ids are lower-case words and dashes. */
const cleanName = (s, max = 80) =>
  String(s ?? '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\p{M} '’,.:()+&-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
const idOk = id => typeof id === 'string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(id);

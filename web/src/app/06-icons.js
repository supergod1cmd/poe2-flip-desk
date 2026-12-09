/* ---------- icons ---------- */
/* Pictures come from the game's image server through the desktop app's cache (pfd-icon://, see
   desktop/main.js). ICON_URLS (web/src/data/icon-urls.json, built in) maps item ids to picture
   addresses; items learned at runtime keep their own address in it.img. A picture that can't be
   loaded is replaced by the item's first letter. Your own uploaded pictures are stored on the item. */
const ICON_URLS = __ICON_URLS__;
const ICON_PATH_RE = /^\/gen\/image\/[A-Za-z0-9_\-./=]+\.(png|webp)$/;
function iconPathOf(u) {
  if (!u) return '';
  let p = String(u).trim();
  if (/^https?:\/\//i.test(p)) {
    try {
      const url = new URL(p);
      if (url.hostname !== 'web.poecdn.com') return '';
      p = url.pathname;
    } catch (e) {
      return '';
    }
  }
  p = '/' + p.replace(/^\/+/, '');
  return ICON_PATH_RE.test(p) && !p.includes('..') ? p : '';
}
const iconAddr = it => {
  if (!it) return '';
  const p = (it.id && ICON_URLS.icons[it.id]) || it.img || '';
  return ICON_PATH_RE.test(p) ? p : '';
};
function icon(it, z = 30) {
  const sz = '--z:' + z + 'px';
  const ic = (it && it.icon) || '';
  const letter = hide =>
    `<span class="ic l" style="${sz}"${hide ? ' hidden' : ''}>${esc(((it && it.name) || '?').replace(/^(Greater|Perfect|Lesser|Refined) /, '')[0] || '?')}</span>`;
  let inner;
  if (/^data:image\/(png|webp|jpeg|gif);base64,[A-Za-z0-9+/=]+$/.test(ic))
    inner = `<img class="ic" style="${sz}" src="${esc(ic)}" alt="">`;
  else {
    const a = NATIVE ? iconAddr(it) : '';
    inner = a
      ? `<img class="ic" style="${sz}" src="pfd-icon://cdn${esc(a)}" alt="" loading="lazy" data-fb>${letter(true)}`
      : letter(false);
  }
  const b = it && it.badge;
  return `<span class="icw" style="${sz}">${inner}${b === 'G' || b === 'P' ? `<b class="bd bd-${b}">${b}</b>` : ''}</span>`;
}
// A picture that fails to load gives way to the letter after it. (One listener for the whole page:
// inline onerror="..." handlers are blocked by the page's security policy.)
document.addEventListener(
  'error',
  e => {
    const t = e.target;
    if (t && t.tagName === 'IMG' && t.hasAttribute('data-fb') && t.nextElementSibling) {
      t.hidden = true;
      t.nextElementSibling.hidden = false;
    }
  },
  true
);
const EXI = { id: 'exalted-orb', name: 'Exalted Orb' },
  CHI = { id: 'chaos-orb', name: 'Chaos Orb' },
  DVI = { id: 'divine-orb', name: 'Divine Orb' };

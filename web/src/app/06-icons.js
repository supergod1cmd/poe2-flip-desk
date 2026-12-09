/* ---------- icons ---------- */
function icon(it, z = 30) {
  const sz = '--z:' + z + 'px';
  let inner = '';
  const ic = (it && it.icon) || '';
  if (ic.startsWith('s:')) {
    const i = KEYS.indexOf(ic.slice(2));
    if (i >= 0 && HAS_SPRITE)
      inner = `<span class="ic s" style="${sz};--i:${i % 12};--j:${Math.floor(i / 12)}"></span>`;
  } else if (/^data:image\/(png|webp|jpeg|gif);base64,[A-Za-z0-9+/=]+$/.test(ic))
    inner = `<img class="ic" style="${sz}" src="${esc(ic)}" alt="">`;
  else if (
    ic.startsWith('n:') &&
    /^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(ICONS[ic.slice(2)] || '')
  )
    inner = `<img class="ic" style="${sz}" src="${ICONS[ic.slice(2)]}" alt="">`;
  if (!inner && it && it.id && /^data:image\/(png|webp|jpeg);base64,/.test(ICONS[it.id] || ''))
    inner = `<img class="ic" style="${sz}" src="${ICONS[it.id]}" alt="">`;
  if (!inner)
    inner = `<span class="ic l" style="${sz}">${esc(((it && it.name) || '?').replace(/^(Greater|Perfect|Lesser|Refined) /, '')[0] || '?')}</span>`;
  const b = it && it.badge;
  return `<span class="icw" style="${sz}">${inner}${b === 'G' || b === 'P' ? `<b class="bd bd-${b}">${b}</b>` : ''}</span>`;
}
const ICONS = {},
  CATIMG = {};
const HAS_SPRITE = __HAS_SPRITE__;
const EXI = { name: 'Exalted Orb', icon: 's:ex' },
  CHI = { name: 'Chaos Orb', icon: 's:chaos' },
  DVI = { name: 'Divine Orb', icon: 's:divine' };

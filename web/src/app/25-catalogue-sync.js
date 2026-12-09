/* ---------- every currency on the exchange (poe.ninja's catalogue) ---------- */
/* New items are added with the address of their picture; see 06-icons.js. */
const catGroup = (ty, name) => (/^Omen of /i.test(name) ? 'Omens' : NINJA_GROUP[ty] || 'Other');
function catSync(cat) {
  let added = 0;
  const seen = new Set();
  for (const c of cat) {
    const name = cleanName(c && c.name);
    const id = slug(name);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const img = iconPathOf(c.img);
    let it = item(id);
    if (!it) {
      it = blankItem({
        id,
        name,
        img,
        group: catGroup(c.ty, name),
        g: GOLD[name] !== undefined ? String(GOLD[name]) : ''
      });
      st.items.push(it);
      added++;
      continue;
    }
    if (img && !ICON_URLS.icons[id]) it.img = img; // a picture the built-in list doesn't know yet
    if (it.group === 'Custom') it.group = catGroup(c.ty, name);
  }
  return added;
}

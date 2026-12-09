/* ---------- every currency on the exchange (poe.ninja's catalogue) and its picture ---------- */
const catGroup = (ty, name) => (/^Omen of /i.test(name) ? 'Omens' : NINJA_GROUP[ty] || 'Other');
function catSync(cat) {
  let added = 0;
  const seen = new Set();
  for (const c of cat) {
    const id = slug(c.name);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    if (c.img) CATIMG[id] = c.img;
    let it = item(id);
    if (!it) {
      it = blankItem({
        id,
        name: c.name,
        icon: 'n:' + id,
        group: catGroup(c.ty, c.name),
        g: GOLD[c.name] !== undefined ? String(GOLD[c.name]) : ''
      });
      st.items.push(it);
      added++;
      continue;
    }
    if (!it.icon || it.icon === 's:-' || it.icon === '-') it.icon = 'n:' + id;
    if (it.group === 'Custom') it.group = catGroup(c.ty, c.name);
  }
  iconsFetch();
  return added;
}
async function iconsLoad() {
  if (SC.iconsLoaded || !SC.desk || !SC.dir) return;
  SC.iconsLoaded = true;
  try {
    const f = SC.dir + '\\icons.json';
    if (await SC.desk.fs.exists(f)) Object.assign(ICONS, JSON.parse(await SC.desk.fs.readFile(f, 'utf8')));
  } catch (e) {}
  renderView();
  pxSoon();
}
async function shrinkIcon(src) {
  const im = new Image();
  im.src = src;
  await im.decode();
  const Z = 48,
    c = document.createElement('canvas');
  c.width = c.height = Z;
  const x = c.getContext('2d');
  const k = Math.min(Z / im.width, Z / im.height),
    w = im.width * k,
    h = im.height * k;
  x.imageSmoothingQuality = 'high';
  x.drawImage(im, (Z - w) / 2, (Z - h) / 2, w, h);
  const d = c.toDataURL('image/webp', 0.86);
  return d.startsWith('data:image/webp') ? d : c.toDataURL('image/png');
}
async function iconsSave() {
  try {
    await SC.desk.fs.writeFile(SC.dir + '\\icons.json', JSON.stringify(ICONS));
  } catch (e) {}
}
const ICON_HOSTS = ['https://web.poecdn.com', 'https://poe.ninja'];
async function iconsFetch() {
  if (SC.iconBusy || SC.mode !== 'app' || !SC.w || !SC.dir || SC.iconHost >= ICON_HOSTS.length) return;
  await iconsLoad();
  SC.iconFail = SC.iconFail || new Set();
  // Downloaded pictures for catalogue items ('n:'), and for the items that use the built-in
  // sprite ('s:') when this build has no sprite (the public build leaves the game's artwork out).
  const wants = id => {
    const ic = String((item(id) || {}).icon || '');
    return ic.startsWith('n:') || (!HAS_SPRITE && ic.startsWith('s:'));
  };
  const todo = Object.keys(CATIMG).filter(id => !ICONS[id] && !SC.iconFail.has(id) && wants(id));
  if (!todo.length) return;
  SC.iconBusy = true;
  SC.iconHost = SC.iconHost || 0;
  let n = 0,
    ok = 0,
    bad = 0;
  try {
    for (const id of todo) {
      const src = CATIMG[id];
      let got = false;
      while (!got && SC.iconHost < ICON_HOSTS.length) {
        const url = /^https?:/.test(src)
          ? src
          : ICON_HOSTS[SC.iconHost] + (src.startsWith('/') ? '' : '/') + src;
        try {
          await wcmd({ op: 'getb', url, file: SC.dir + '\\icon.png', ua: NINJA_UA }, 30000);
          const b64 = await SC.desk.fs.readFile(SC.dir + '\\icon.png', 'base64');
          ICONS[id] = await shrinkIcon('data:image/png;base64,' + b64);
          got = true;
          ok++;
        } catch (e) {
          bad++;
          if (!ok && bad >= 3) {
            SC.iconHost++;
            bad = 0;
            continue;
          }
          break;
        }
      }
      if (!got) SC.iconFail.add(id);
      if (SC.iconHost >= ICON_HOSTS.length) break;
      if (++n % 20 === 0) {
        await iconsSave();
        renderView();
      }
      await sleep(150);
    }
  } finally {
    SC.iconBusy = false;
    await iconsSave();
    renderView();
    pxSoon();
  }
}

/* Without the built-in sprite, make sure its items get downloaded pictures: once the helper is
   ready, fetch poe.ninja's item list (it is not kept between sessions) if any picture is missing. */
async function iconsEnsure() {
  if (HAS_SPRITE || SC.mode !== 'app' || !SC.w) return;
  await iconsLoad();
  const missing = st.items.some(i => String(i.icon || '').startsWith('s:') && !ICONS[i.id]);
  if (!missing) return;
  if (Object.keys(CATIMG).length) return iconsFetch();
  if (SC.iconCatTried) return;
  SC.iconCatTried = true;
  ninjaUpdate(false, true);
}

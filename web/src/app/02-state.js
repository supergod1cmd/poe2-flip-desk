/* ---------- state ---------- */
const LS = 'poe2-flip-desk.v1';
let st = defaults();
try {
  const emb = JSON.parse(document.getElementById('saved').textContent || 'null');
  let loc = null;
  try {
    loc = JSON.parse(localStorage.getItem(LS) || 'null');
  } catch (e) {}
  const pick = [emb, loc]
    .map(migrate)
    .filter(x => x && x.v === 2)
    .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))[0];
  if (pick) {
    st = Object.assign(defaults(), pick, { tpl3: !!pick.tpl3 });
    window.__dirty = pick === loc && (loc.savedAt || 0) > ((emb && emb.savedAt) || 0);
  }
} catch (e) {}
st.open = st.open || {};
{
  const have = new Set(st.items.map(i => i.id));
  CAT.forEach(c => {
    const id = slug(c.name);
    if (!have.has(id))
      st.items.push(
        blankItem({
          id,
          name: c.name,
          badge: c.badge,
          group: c.group,
          g: GOLD[c.name] !== undefined ? String(GOLD[c.name]) : ''
        })
      );
  });
  const ph = new Set(st.pools.map(x => x.id));
  newPools().forEach(x => {
    if (!ph.has(x.id)) st.pools.push(x);
  });
}
// Pictures now come from the game's image server by item id. Older saves named pictures in a
// built-in sprite ('s:ex') or the old download cache ('n:id'); only your own uploaded pictures stay.
st.items.forEach(i => {
  if (i.icon && !/^data:image\//.test(i.icon)) delete i.icon;
});
st.pools = st.pools.filter(x => x.id !== 'gess');
if (st.pool === 'gess') st.pool = 'cat';
if (!st.oddsV3) {
  st.oddsV3 = 1;
  const sp = st.pools.find(x => x.id === 'sc');
  if (sp) {
    sp.src = ODDS.sc.src;
    sp.warn = ODDS.sc.warn;
  }
}
if (!st.oddsV2) {
  st.oddsV2 = 1;
  for (const pl of st.pools) {
    if (pl.id === 'cat') {
      pl.members.forEach(m => {
        const c = CATS.find(c => slug(c[1] + ' Catalyst') === m.id);
        if (c) m.w = BELTON[c[1]];
      });
      pl.src = ODDS.cat.src;
      pl.warn = ODDS.cat.warn;
    }
    if (pl.id === 'rcat') {
      pl.src = ODDS.rcat.src;
    }
    if (pl.id === 'pess') {
      pl.members.forEach(m => {
        const e = ESS.find(e => slug(essName(e, ETIER[3])) === m.id);
        if (e) m.w = ESSW[e[0]] || 1;
      });
      pl.src = ODDS.pess.src;
      pl.warn = ODDS.pess.warn;
    }
  }
}
if (!st.gems || !Array.isArray(st.gems.list)) st.gems = gemDefaults();
st.share = st.share || { dir: '', me: '', seen: {}, who: {} };
st.online = st.online || {};
for (const it of st.items)
  if ((it.g === '' || it.g == null) && GOLD[it.name] !== undefined) it.g = String(GOLD[it.name]);
if (!st.tpl3) {
  st.recipes.push(...tplRecipes(st.recipes));
  st.tpl3 = true;
}
st.recipes.forEach(r => {
  if (r.flip === undefined) r.flip = true;
});
{
  const rp = st.pools.find(x => x.id === 'rcat');
  if (rp && /^Assumption/.test(rp.src || '')) {
    rp.src = BELTON_SRC;
    rp.members.forEach(m => {
      const c = CATS.find(c => slug('Refined ' + c[1] + ' Catalyst') === m.id);
      if (c) m.w = BELTON[c[1]];
    });
  }
}
let saveT,
  dirtyCloud = !!window.__dirty;

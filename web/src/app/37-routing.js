/* ---------- routing & rendering ---------- */
const VIEWS = ['live', 'recipes', 'reforge', 'gems', 'trends', 'links', 'data'];
function view() {
  const h = location.hash.slice(1);
  return VIEWS.includes(h) ? h : 'live';
}
function renderView() {
  const v = view();
  document.body.dataset.view = v;
  VIEWS.forEach(x => {
    $('#v-' + x).hidden = x !== v;
  });
  $$('#tabs a').forEach(a =>
    a.setAttribute('aria-current', a.getAttribute('href') === '#' + v ? 'page' : 'false')
  );
  ({
    live: renderLive,
    recipes: renderRec,
    reforge: renderRef,
    gems: renderGems,
    trends: () => {
      renderTrends();
      trMaybe();
    },
    links: () => {
      renderLinks();
      trLoad().then(() => renderLinks());
    },
    data: renderData
  })[v]();
}
function calcView() {
  calcRates();
  const v = view();
  if (v === 'recipes') calcRec();
  else if (v === 'reforge') calcRef();
  else if (v === 'gems') calcGems();
  else if (v === 'live') calcLive();
}
function renderAll() {
  renderRates();
  renderView();
  saveUI();
  pxSoon();
}

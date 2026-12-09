/* ---------- items & data ---------- */
function renderData() {
  const dq = normName(st.dataQ || '');
  const dIn = $('#dataQ');
  if (dIn && dIn.value !== (st.dataQ || '')) dIn.value = st.dataQ || '';
  const hit = dq ? new Set(itemSearch(dq, 60).map(i => i.id)) : null;
  let h = `<thead><tr><th>Item</th><th>Group</th><th>Exalted market <span class="dim">I want : I have</span></th><th>Chaos market</th><th>Gold fee to receive 1</th><th>On Flip tab</th><th></th></tr></thead><tbody>`;
  for (const g of GROUPS) {
    const list = st.items.filter(
      i => (GROUPS.includes(i.group) ? i.group : 'Custom') === g && (!hit || hit.has(i.id))
    );
    if (!list.length) continue;
    h += `<tr><td colspan="7" class="first" style="color:var(--gold);font-family:'Alegreya SC',serif;font-size:17px;padding-top:16px">${esc(g)}</td></tr>`;
    for (const it of list) {
      const id = esc(it.id);
      h += `<tr><td class="first"><div class="it">${icon(it, 30)}<span class="nm">${esc(it.name)}</span></div></td><td data-l="Group" class="small mute">${esc(it.group)}</td><td data-l="Exalted market">${rbox(it, 'ex', 'b')}</td><td data-l="Chaos market">${rbox(it, 'c', 'b')}</td><td data-l="Gold fee"><input data-b="g|${id}" value="${esc(it.g)}" inputmode="numeric" placeholder="—" style="width:90px;min-height:36px" aria-label="Gold fee"></td><td data-l="On Flip tab"><button class="btn sm" data-act="watchT" data-id="${id}" aria-pressed="${!!it.watch}">${it.watch ? 'Listed' : 'Add'}</button></td><td class="n"><button class="btn sm ghost" data-act="editItem" data-id="${id}">Edit</button></td></tr>`;
    }
  }
  $('#itemT').innerHTML = h + '</tbody>';
}

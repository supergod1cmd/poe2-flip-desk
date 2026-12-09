/* ---------- modal ---------- */
let modalCb = null;
function openModal(html, onClose, wide) {
  $('#dlg').className = 'dlg' + (wide ? ' wide' : '');
  $('#dlg').innerHTML = html;
  $('#modal').hidden = false;
  modalCb = onClose || null;
  const f = $('#dlg input,#dlg select,#dlg button');
  f && f.focus();
}
function closeModal() {
  $('#modal').hidden = true;
  $('#dlg').innerHTML = '';
  const cb = modalCb;
  modalCb = null;
  cb && cb();
}
function itemOptions(sel) {
  return GROUPS.map(g => {
    const l = st.items.filter(i => (GROUPS.includes(i.group) ? i.group : 'Custom') === g);
    return l.length
      ? `<optgroup label="${esc(g)}">${l.map(i => `<option value="${esc(i.id)}" ${i.id === sel ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</optgroup>`
      : '';
  }).join('');
}
function picker() {
  const draw = q => {
    q = (q || '').toLowerCase();
    return st.items
      .filter(i => !q || i.name.toLowerCase().includes(q))
      .map(
        i =>
          `<button data-act="pickW" data-id="${esc(i.id)}" class="${i.watch ? 'on' : ''}">${icon(i, 28)}<span>${esc(i.name)}</span></button>`
      )
      .join('');
  };
  openModal(
    `<div class="hd"><h2>Add a currency to the Flip list</h2><button class="x" data-act="close" aria-label="Close">×</button></div><input id="pq" placeholder="Search, e.g. regal, catalyst, liquid" autocomplete="off"><div class="pick" id="pl">${draw('')}</div><div class="bar"><span class="small mute">Not in the list?</span><button class="btn sm" data-act="newItem">Create a custom item</button></div>`
  );
  $('#pq').addEventListener('input', e => {
    $('#pl').innerHTML = draw(e.target.value);
  });
}
function itemEditor(id) {
  const it = id ? item(id) : blankItem({ id: '', name: '', group: 'Custom', custom: true });
  const tmp = JSON.parse(JSON.stringify(it));
  const iconGrid = () =>
    KEYS.map(
      k =>
        `<button data-act="setIc" data-k="s:${k}" class="${tmp.icon === 's:' + k ? 'on' : ''}" title="${esc(k)}">${icon({ icon: 's:' + k, name: '' }, 34)}</button>`
    ).join('');
  openModal(`<div class="hd"><h2>${id ? 'Edit item' : 'New item'}</h2><button class="x" data-act="close" aria-label="Close">×</button></div>
  <div class="form"><label>Name<input id="eName" value="${esc(tmp.name)}" placeholder="e.g. Greater Essence of Haste"></label><label>Group<select id="eGroup">${GROUPS.map(g => `<option ${tmp.group === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label>
  <label>Gold fee to receive 1<input id="eGold" value="${esc(tmp.g || '')}" inputmode="numeric" placeholder="from poe2db"></label><label>Tier badge<select id="eBadge"><option value="" ${!tmp.badge ? 'selected' : ''}>none</option><option value="G" ${tmp.badge === 'G' ? 'selected' : ''}>G — Greater</option><option value="P" ${tmp.badge === 'P' ? 'selected' : ''}>P — Perfect</option></select></label></div>
  <div style="display:flex;gap:12px;align-items:center;margin:14px 0 6px"><span id="ePrev">${icon(tmp, 44)}</span><span class="small mute">Pick an icon, upload a picture, or paste a screenshot crop (Ctrl+V) into the box.</span></div>
  <div class="icons" id="eIcons">${iconGrid()}</div>
  <div class="drop" id="eDrop" tabindex="0" style="margin-top:8px">Paste or drop an image here, or <label style="color:var(--gold);cursor:pointer;text-decoration:underline">choose a file<input type="file" accept="image/*" id="eFile" hidden></label></div>
  <div class="bar" style="margin-top:16px">${id ? '<button class="btn danger" data-act="delItem">Delete item</button>' : ''}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="saveItem">Save</button></div>`);
  const prev = () => {
    tmp.badge = $('#eBadge').value;
    tmp.name = $('#eName').value;
    $('#ePrev').innerHTML = icon(tmp, 44);
  };
  $('#eBadge').addEventListener('change', prev);
  $('#eName').addEventListener('input', prev);
  const takeFile = f => {
    if (!f || !/^image\//.test(f.type)) return;
    const rd = new FileReader();
    rd.onload = () => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const x = c.getContext('2d');
        const s = Math.min(64 / im.width, 64 / im.height);
        const w = im.width * s,
          h = im.height * s;
        x.drawImage(im, (64 - w) / 2, (64 - h) / 2, w, h);
        let u = c.toDataURL('image/webp', 0.85);
        if (!u.startsWith('data:image/webp')) u = c.toDataURL('image/png');
        tmp.icon = u;
        prev();
        $$('#eIcons button').forEach(b => b.classList.remove('on'));
      };
      im.src = rd.result;
    };
    rd.readAsDataURL(f);
  };
  $('#eFile').addEventListener('change', e => takeFile(e.target.files[0]));
  const dz = $('#eDrop');
  dz.addEventListener('dragover', e => e.preventDefault());
  dz.addEventListener('drop', e => {
    e.preventDefault();
    takeFile(e.dataTransfer.files[0]);
  });
  editCtx = { type: 'item', id, tmp, prev, takeFile };
}
let editCtx = null;
function recEditor(id) {
  const rc = id
    ? st.recipes.find(r => r.id === id)
    : {
        id: '',
        name: '',
        inputs: [{ id: st.items[0].id, q: 3 }],
        outputs: [{ id: st.items[0].id, q: 1 }],
        verified: true,
        flip: true,
        gold: '',
        note: ''
      };
  const tmp = JSON.parse(JSON.stringify(rc));
  editCtx = { type: 'rec', id, tmp };
  drawRecEd();
}
function drawRecEd() {
  const t = editCtx.tmp;
  const lines = (arr, k) =>
    arr
      .map(
        (x, i) =>
          `<div class="line"><select data-e="${k}|${i}|id">${itemOptions(x.id)}</select><input data-e="${k}|${i}|q" value="${esc(x.q)}" inputmode="decimal" aria-label="quantity"><button class="x" data-act="rmLine" data-k="${k}" data-i="${i}" aria-label="Remove">×</button></div>`
      )
      .join('');
  openModal(`<div class="hd"><h2>${editCtx.id ? 'Edit recipe' : 'New recipe'}</h2><button class="x" data-act="close" aria-label="Close">×</button></div>
  <div class="form"><label>Name<input data-e="name" value="${esc(t.name)}" placeholder="e.g. Bench: 3 Essence of Haste → Greater"></label><label>Gold per craft (optional)<input data-e="gold" value="${esc(t.gold)}" inputmode="numeric"></label></div>
  <h3 style="margin-top:14px">You put in</h3>${lines(t.inputs, 'inputs')}<button class="btn sm" data-act="addLine" data-k="inputs" style="margin-top:6px">+ input</button>
  <h3 style="margin-top:14px">You get out</h3>${lines(t.outputs, 'outputs')}<button class="btn sm" data-act="addLine" data-k="outputs" style="margin-top:6px">+ output</button>
  <div class="form" style="margin-top:14px"><label>Note<input data-e="note" value="${esc(t.note)}"></label><label style="flex-direction:row;align-items:center;gap:8px;margin-top:18px"><input type="checkbox" data-e="verified" ${t.verified ? 'checked' : ''} style="width:20px;min-height:20px"> I have confirmed this in game</label></div>
  <div class="bar" style="margin-top:16px">${editCtx.id ? '<button class="btn danger" data-act="delRec">Delete</button>' : ''}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="saveRec">Save</button></div>`);
}
function poolEditor(isNew) {
  const p = isNew
    ? {
        id: uid(),
        name: 'New pool',
        members: [],
        inQty: 3,
        buy: 'auto',
        batch: '90',
        gold: '',
        useTally: false,
        src: 'Weights entered by you.'
      }
    : pool();
  editCtx = { type: 'pool', isNew, tmp: JSON.parse(JSON.stringify(p)) };
  drawPoolEd();
}
function drawPoolEd() {
  const t = editCtx.tmp;
  openModal(`<div class="hd"><h2>${editCtx.isNew ? 'New reforge pool' : 'Edit pool'}</h2><button class="x" data-act="close" aria-label="Close">×</button></div>
  <p class="small mute">A pool is a set of items where N of the same one reforge into a random member. Weights are relative (they don't need to add to 100).</p>
  <div class="form"><label>Name<input data-e="name" value="${esc(t.name)}"></label><label>How many go in<input data-e="inQty" value="${esc(t.inQty)}" inputmode="numeric"></label></div>
  <label class="small mute" style="display:block;margin-top:10px">Where the weights come from<input data-e="src" value="${esc(t.src)}"></label>
  <h3 style="margin-top:14px">Members and weights</h3>${t.members.map((m, i) => `<div class="line"><select data-e="m|${i}|id">${itemOptions(m.id)}</select><input data-e="m|${i}|w" value="${esc(m.w)}" inputmode="decimal" aria-label="weight"><button class="x" data-act="rmMem" data-i="${i}" aria-label="Remove">×</button></div>`).join('')}
  <button class="btn sm" data-act="addMem" style="margin-top:6px">+ member</button>
  <div class="bar" style="margin-top:16px">${editCtx.isNew ? '' : '<button class="btn danger" data-act="delPool">Delete pool</button>'}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="savePool">Save</button></div>`);
}
function readEd() {
  const t = editCtx.tmp;
  $$('#dlg [data-e]').forEach(el => {
    const k = el.dataset.e.split('|');
    const v = el.type === 'checkbox' ? el.checked : el.value;
    if (k.length === 1) t[k[0]] = v;
    else {
      const arr = k[0] === 'm' ? t.members : t[k[0]];
      if (arr[+k[1]]) arr[+k[1]][k[2]] = v;
    }
  });
}

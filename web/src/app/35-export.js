/* ---------- export / cloud ---------- */
function exportD() {
  const j = JSON.stringify(st);
  openModal(
    `<div class="hd"><h2>Export</h2><button class="x" data-act="close" aria-label="Close">×</button></div><p class="small mute">Copy this text somewhere safe. Import it here (or on another device) to restore everything.</p><textarea id="exT" readonly>${esc(j)}</textarea><div class="bar"><span class="sp"></span><button class="btn pri" data-act="copyEx">Copy</button></div>`
  );
}
function importD() {
  openModal(
    `<div class="hd"><h2>Import</h2><button class="x" data-act="close" aria-label="Close">×</button></div><p class="small mute">Paste an export. This replaces your current data.</p><textarea id="imT" placeholder="{&quot;v&quot;:2,…}"></textarea><p id="imErr" class="small neg"></p><div class="bar"><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="doImport">Load</button></div>`
  );
}
let ART = null;

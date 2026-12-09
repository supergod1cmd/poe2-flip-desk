/* ---------- marking the reading areas on a capture ---------- */
let ZC = null;
const ZSTEPS = [
  ['area', 'Drag a box around the <b>Currency Exchange window</b> to zoom in on it.'],
  ['want', 'Drag a box around the <b>I want</b> label and its currency name.'],
  ['have', 'Drag a box around the <b>I have</b> label and its currency name.'],
  [
    'mid',
    'Drag a box around the <b>trades list</b> in the middle — from Available Trades down to the last Competing row. Leave a little room: the list moves slightly with your mouse.'
  ]
];
async function zonesOpen(file) {
  const L = file ? { file } : st.log.find(x => x.file);
  if (!L) {
    toast('Read the exchange once first (with Alt so both lists show), then mark the areas');
    return;
  }
  let img;
  try {
    img = await loadCap(L.file);
  } catch (e) {
    toast('The last capture is gone — read again');
    return;
  }
  ZC = { img, step: 0, area: null, r: {} };
  openModal(
    `<div class="hd"><h2>Mark the reading areas</h2><button class="x" data-act="close" aria-label="Close">×</button></div><p id="zMsg" class="small"></p><canvas id="zC" style="width:100%;border:1px solid var(--line);border-radius:8px;cursor:crosshair;touch-action:none"></canvas><div class="bar"><button class="btn" data-act="zReset">Start over</button><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="zSave" id="zSave" disabled>Save</button></div>`,
    () => {
      ZC = null;
    },
    true
  );
  const c = $('#zC');
  c.addEventListener('pointerdown', e => {
    if (!ZC || ZC.step > 3) return;
    c.setPointerCapture(e.pointerId);
    ZC.p0 = zPt(e);
    ZC.drag = null;
  });
  c.addEventListener('pointermove', e => {
    if (!ZC || !ZC.p0) return;
    const p = zPt(e);
    ZC.drag = {
      x: Math.min(p.x, ZC.p0.x),
      y: Math.min(p.y, ZC.p0.y),
      w: Math.abs(p.x - ZC.p0.x),
      h: Math.abs(p.y - ZC.p0.y)
    };
    zDraw();
  });
  c.addEventListener('pointerup', () => {
    if (!ZC || !ZC.p0) return;
    const r = ZC.drag;
    ZC.p0 = null;
    ZC.drag = null;
    if (r && r.w > 6 && r.h > 6) {
      const k = ZSTEPS[ZC.step][0];
      if (k === 'area') ZC.area = r;
      else ZC.r[k] = r;
      ZC.step++;
    }
    zDraw();
  });
  zDraw();
}
function zView() {
  return ZC.area || { x: 0, y: 0, w: ZC.img.width, h: ZC.img.height };
}
function zPt(e) {
  const c = $('#zC'),
    b = c.getBoundingClientRect(),
    a = zView();
  return { x: a.x + ((e.clientX - b.left) / b.width) * a.w, y: a.y + ((e.clientY - b.top) / b.height) * a.h };
}
function zDraw() {
  if (!ZC) return;
  const c = $('#zC');
  if (!c) return;
  const a = zView();
  const W = Math.min(1100, Math.max(600, a.w * 2));
  c.width = W;
  c.height = (a.h * W) / a.w;
  const k = W / a.w;
  const g = c.getContext('2d');
  g.drawImage(ZC.img, a.x, a.y, a.w, a.h, 0, 0, c.width, c.height);
  const R0 = (r, col) => {
    if (!r) return;
    g.strokeStyle = col;
    g.lineWidth = 3;
    g.strokeRect((r.x - a.x) * k, (r.y - a.y) * k, r.w * k, r.h * k);
  };
  R0(ZC.r.want, '#ec7a63');
  R0(ZC.r.have, '#ec7a63');
  R0(ZC.r.mid, '#86c98f');
  if (ZC.drag) R0(ZC.drag, '#ece4d3');
  $('#zMsg').innerHTML =
    ZC.step < 4
      ? `Step ${ZC.step + 1} of 4 — ${ZSTEPS[ZC.step][1]}`
      : 'Done. Save to read only these areas from now on.';
  $('#zSave').disabled = !ZC.r.mid;
}

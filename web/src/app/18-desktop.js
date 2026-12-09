/* ---------- the desktop app ---------- */
function appIcon() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const rr = (x, y, w, h, r) => {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };
  rr(8, 8, 240, 240, 52);
  const bg = g.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#2a2014');
  bg.addColorStop(1, '#0f0c09');
  g.fillStyle = bg;
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = '#9b7a3c';
  g.stroke();
  const orb = (x, y, r, c1, c2) => {
    const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    gr.addColorStop(0, c1);
    gr.addColorStop(1, c2);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  orb(86, 104, 44, '#ffe3a0', '#9b6a1c');
  orb(170, 152, 44, '#f3b7ff', '#5d2a7a');
  g.strokeStyle = '#ece4d3';
  g.lineWidth = 10;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(140, 62);
  g.lineTo(196, 62);
  g.lineTo(196, 96);
  g.stroke();
  g.beginPath();
  g.moveTo(116, 194);
  g.lineTo(60, 194);
  g.lineTo(60, 160);
  g.stroke();
  return c.toDataURL('image/png');
}

function applyInvite() {
  if (!st.online) st.online = {};
  try {
    const inv = JSON.parse((document.getElementById('invite') || {}).textContent || 'null');
    if (inv && inv.u && inv.k && !sbOn() && !st.online.off) {
      st.online = { url: String(inv.u), key: String(inv.k), last: 0 };
      st.shareVia = 'online';
    }
  } catch (e) {}
}
const NATIVE = !!(window.claude && window.claude.native);

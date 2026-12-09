/* ---------- looks: Dark, Light and the Jewish party theme (with Hava Nagila) ---------- */
/* Fallback only: the tune synthesised live, used if the page's recording is missing. */
const MUS = { ctx: null, iv: null, t: 0, i: 0, bpm: 124 };
const HN = (() => {
  const A = [
    [64, 2],
    [64, 3],
    [68, 1],
    [65, 1],
    [64, 1],
    [68, 2],
    [68, 3],
    [71, 1],
    [69, 1],
    [68, 1],
    [69, 2],
    [69, 3],
    [72, 1],
    [71, 1],
    [69, 1]
  ];
  let p = 0;
  return [...A, [71, 2], [69, 2], [68, 2], [65, 2], ...A, [71, 1], [69, 1], [68, 1], [65, 1], [64, 4]].map(
    ([m, l]) => {
      const o = { p, m, l };
      p += l;
      return o;
    }
  );
})();
const HN_CH = ['E', 'E7', 'Am', 'E', 'E', 'E7', 'Am', 'E'],
  HN_C = {
    E: { b: [40, 47], c: [56, 59, 64] },
    E7: { b: [40, 47], c: [56, 62, 64] },
    Am: { b: [45, 52], c: [57, 60, 64] }
  };
const mhz = m => 440 * Math.pow(2, (m - 69) / 12);
function musNote(t, m, d, kind) {
  const c = MUS.ctx,
    o = MUS.out;
  const g = c.createGain();
  g.connect(o);
  const end = t + d;
  if (kind === 'lead') {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2800;
    f.Q.value = 0.8;
    f.connect(g);
    const lfo = c.createOscillator(),
      lg = c.createGain();
    lfo.frequency.value = 5.8;
    lg.gain.value = mhz(m) * 0.007;
    lfo.connect(lg);
    for (const [ty, det, mul, v] of [
      ['sawtooth', -8, 1, 0.55],
      ['sawtooth', 8, 1, 0.55],
      ['square', 0, 0.5, 0.3]
    ]) {
      const x = c.createOscillator(),
        xg = c.createGain();
      x.type = ty;
      x.frequency.value = mhz(m) * mul;
      x.detune.value = det;
      xg.gain.value = v;
      lg.connect(x.frequency);
      x.connect(xg);
      xg.connect(f);
      x.start(t);
      x.stop(end + 0.1);
    }
    lfo.start(t);
    lfo.stop(end + 0.1);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.15, t + 0.012);
    g.gain.linearRampToValueAtTime(0.1, t + 0.09);
    g.gain.setValueAtTime(0.1, Math.max(t + 0.09, end - 0.05));
    g.gain.linearRampToValueAtTime(0, end);
    return;
  }
  if (kind === 'bass') {
    const x = c.createOscillator();
    x.type = 'triangle';
    x.frequency.value = mhz(m);
    x.connect(g);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + Math.min(d, 0.3));
    x.start(t);
    x.stop(t + 0.35);
    return;
  }
  if (kind === 'chord') {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1700;
    f.connect(g);
    const x = c.createOscillator();
    x.type = 'square';
    x.frequency.value = mhz(m);
    x.connect(f);
    g.gain.setValueAtTime(0.04, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    x.start(t);
    x.stop(t + 0.2);
    return;
  }
  if (kind === 'kick') {
    const x = c.createOscillator();
    x.frequency.setValueAtTime(120, t);
    x.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    x.connect(g);
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    x.start(t);
    x.stop(t + 0.2);
    return;
  }
  if (kind === 'tamb') {
    const n = c.createBufferSource(),
      f = c.createBiquadFilter();
    n.buffer = MUS.noise;
    f.type = 'highpass';
    f.frequency.value = 6500;
    n.connect(f);
    f.connect(g);
    g.gain.setValueAtTime(0.13, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    n.start(t);
    n.stop(t + 0.1);
  }
}
function musStep(t, e, i) {
  const p = i % 64,
    ch = HN_C[HN_CH[p >> 3]],
    q = p % 8;
  for (const n of HN) if (n.p === p) musNote(t, n.m + 12, n.l * e, 'lead');
  if (q === 0 || q === 4) {
    musNote(t, ch.b[q ? 1 : 0], e * 1.8, 'bass');
    musNote(t, 0, 0, 'kick');
  }
  if (q === 2 || q === 6) {
    for (const m of ch.c) musNote(t, m, e, 'chord');
    musNote(t, 0, 0, 'tamb');
  }
}
function musTick() {
  const c = MUS.ctx;
  if (!c || c.state !== 'running') return;
  if (MUS.t < c.currentTime) MUS.t = c.currentTime + 0.05;
  const ahead = document.hidden ? 1.5 : 0.25;
  while (MUS.t < c.currentTime + ahead) {
    const e = 60 / MUS.bpm / 2;
    musStep(MUS.t, e, MUS.i);
    MUS.t += e;
    MUS.i++;
    if (MUS.i % 64 === 0) MUS.bpm = MUS.bpm >= 205 ? 124 : Math.round(MUS.bpm * 1.1);
  }
}
function synthStart() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!MUS.ctx) {
      const c = (MUS.ctx = new AC());
      const comp = c.createDynamicsCompressor();
      MUS.out = c.createGain();
      MUS.out.gain.value = 0.5;
      MUS.out.connect(comp);
      comp.connect(c.destination);
      const nb = c.createBuffer(1, Math.floor(c.sampleRate * 0.2), c.sampleRate),
        d = nb.getChannelData(0);
      for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
      MUS.noise = nb;
      MUS.unlock = () => {
        if (MUS.iv && MUS.ctx.state !== 'running') MUS.ctx.resume().catch(() => {});
      };
      addEventListener('pointerdown', MUS.unlock, true);
      addEventListener('keydown', MUS.unlock, true);
    }
    if (MUS.ctx.state !== 'running') MUS.ctx.resume().catch(() => {});
    if (!MUS.iv) {
      MUS.i = 0;
      MUS.bpm = 124;
      MUS.t = MUS.ctx.currentTime + 0.1;
      MUS.iv = setInterval(musTick, 40);
    }
  } catch (e) {}
}
function synthStop() {
  if (MUS.iv) {
    clearInterval(MUS.iv);
    MUS.iv = null;
  }
  if (MUS.ctx && MUS.ctx.state === 'running') MUS.ctx.suspend().catch(() => {});
}
/* the recording: Hava Nagila (the early recording you supplied), kept inside this page as an MP3 */
const SONG = { url: null, audio: null };
const musWanted = () => st.skin === 'jew' && st.music !== false;
function songURL() {
  if (SONG.url) return SONG.url;
  const el = document.getElementById('hnsong'),
    t = el && el.textContent.trim();
  if (!t) return null;
  try {
    const bin = atob(t),
      u = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    SONG.url = URL.createObjectURL(new Blob([u], { type: 'audio/mpeg' }));
  } catch (e) {
    SONG.url = null;
  }
  return SONG.url;
}
function songPlay() {
  const u = songURL();
  if (!u) return false;
  if (!SONG.audio) {
    SONG.audio = new Audio();
    SONG.audio.loop = true;
    SONG.audio.volume = 0.85;
    const retry = () => {
      if (musWanted() && SONG.audio.paused) SONG.audio.play().catch(() => {});
    };
    addEventListener('pointerdown', retry, true);
    addEventListener('keydown', retry, true);
  }
  if (SONG.audio.src !== u) SONG.audio.src = u;
  const pr = SONG.audio.play();
  if (pr) pr.catch(() => {});
  return true;
}
/* the recording when the page has it; the synthesised tune only if it is missing */
function musStart() {
  if (songPlay()) synthStop();
  else synthStart();
}
function musStop() {
  synthStop();
  if (SONG.audio) SONG.audio.pause();
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.className = 'jconf';
  box.setAttribute('aria-hidden', 'true');
  const sy = ['✡', '✡', '✡', '🕎', '✨', '✡', '🎉'];
  for (let k = 0; k < 70; k++) {
    const x = document.createElement('i');
    x.textContent = sy[k % sy.length];
    x.style.left = Math.random() * 100 + 'vw';
    x.style.color = k % 2 ? '#0038b8' : '#e2b313';
    x.style.fontSize = 14 + Math.random() * 24 + 'px';
    x.style.animationDelay = Math.random() * 1.4 + 's';
    x.style.animationDuration = 2.6 + Math.random() * 2.6 + 's';
    box.appendChild(x);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 7000);
}
function applySkin(fx) {
  const k = ['dark', 'light', 'jew'].includes(st.skin) ? st.skin : 'dark';
  document.documentElement.dataset.skin = k;
  $$('#skinSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === k)));
  const mb = $('#musicBtn');
  if (mb) {
    mb.hidden = k !== 'jew';
    const on = st.music !== false;
    mb.textContent = on ? '🔊 Music on' : '🔇 Music off';
    mb.setAttribute('aria-pressed', String(on));
    mb.title = on ? 'Stop Hava Nagila' : 'Play Hava Nagila';
  }
  if (st.song) delete st.song;
  if (k === 'jew' && st.music !== false) musStart();
  else musStop();
  if (fx && k === 'jew') confetti();
}
function saveUI() {
  const s = $('#saveState'),
    b = $('#cloudBtn');
  if (ART) {
    b.hidden = false;
    b.className = 'btn sm' + (dirtyCloud ? ' pri' : '');
    s.textContent = dirtyCloud
      ? 'Changes kept in this browser — save to the page to keep them everywhere'
      : 'Saved to the page';
  } else s.textContent = 'Saved in this browser';
}
function buildDoc(opt) {
  const css = document.getElementById('css').textContent,
    tpl = document.getElementById('tpl').innerHTML,
    app = document.getElementById('app').textContent;
  const data =
    opt && opt.friend
      ? 'null'
      : JSON.stringify(Object.assign({}, st, { savedAt: Date.now() })).replace(/</g, '\\u003c');
  const inv =
    opt && opt.friend
      ? JSON.stringify(opt.friend).replace(/</g, '\\u003c')
      : ((document.getElementById('invite') || {}).textContent || '').trim() || 'null';
  return (
    HEAD +
    '<style id="css">' +
    css +
    '</style>\n</head>\n<body>\n<template id="tpl">' +
    tpl +
    '</template>\n<div id="root"></div>\n<script type="application/json" id="saved">' +
    data +
    '</' +
    'script>\n<script type="text/plain" id="hnsong">' +
    ((document.getElementById('hnsong') || {}).textContent || '').trim() +
    '</' +
    'script>\n<script type="application/json" id="invite">' +
    inv +
    '</' +
    'script>\n<script id="app">' +
    app +
    '</' +
    'script>\n</body>\n</html>\n'
  );
}
async function cloudSave() {
  if (!ART) return;
  const b = $('#cloudBtn');
  b.disabled = true;
  b.textContent = 'Saving…';
  try {
    try {
      localStorage.setItem(LS, JSON.stringify(st));
    } catch (e) {}
    await ART.publish(buildDoc());
    dirtyCloud = false;
    toast('Saved to the page');
  } catch (e) {
    const m = String((e && (e.code || e.message)) || e);
    toast(
      /conflict/.test(m)
        ? 'Someone saved first — reloaded'
        : /not_(granted|writer)/.test(m)
          ? 'This copy is read-only'
          : 'Save failed: ' + m
    );
  } finally {
    b.disabled = false;
    b.textContent = 'Save to page';
    saveUI();
  }
}
function toast(t) {
  const e = $('#toast');
  e.textContent = t;
  e.classList.add('on');
  clearTimeout(e._t);
  e._t = setTimeout(() => e.classList.remove('on'), 2600);
}

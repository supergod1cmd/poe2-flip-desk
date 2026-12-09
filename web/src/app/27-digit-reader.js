/* ---------- digit reader trained on the game's font (Fontin SmallCaps) ---------- */
const GLYPH_T = {
  gw: 16,
  gh: 24,
  t: {
    0: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADZLU+dBvAAAAAAAAAAAAMNr2v+H//6cAAAAAAAAADeH8LwAHyP//awAAAAAAAJD/mgAAABHy/+kAAAAAAAbz/0gAAAAAmP//NAAAAABB//gLAAAAAEr//2cAAAAAdf/OAAAAAAAU/v+AAAAAAID/wgAAAAAAANv/gAAAAACA/9AAAAAAAADD/4AAAAAAgP/2BAAAAAAAy/+AAAAAAHv//zUAAAAABvP/UwAAAABH//9qAAAAADz//xwAAAAAE/7/vgAAAACJ/8UAAAAAAACz//8yAAAN5f82AAAAAAAAFPH/7z4cwf+CAAAAAAAAAAA32P///+peAAAAAAAAAAAAABBVeVEQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    1: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOq38RgAAAAAAAAAAAA9nz////4AAAAAAAAAAAHD1//7a//+AAAAAAAAAAAB+qlcQCP//gAAAAAAAAAAAAAAAAAD//4AAAAAAAAAAAAAAAAAA//+AAAAAAAAAAAAAAAAAAP//gAAAAAAAAAAAAAAAAAD//4AAAAAAAAAAAAAAAAAA//+AAAAAAAAAAAAAAAAAAP//gAAAAAAAAAAAAAAAAAD//4AAAAAAAAAAAAAAAAAA//+AAAAAAAAAAAAAAAAAAP//gAAAAAAAAAAAAAAAAAD//4AAAAAAAAAAAAAAAAAA//+KAAAAAAAAAAAAAAAAAP//tgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    2: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB01P///8NPAAAAAAAAAACY/95kWND//1QAAAAAAAAA7v8qAAAP8v/yAgAAAAAAAD9sAAAAAK///zcAAAAAAAAAAAAAAACF//8lAAAAAAAAAAAAAAAApP/xAAAAAAAAAAAAAAAAAOH/fAAAAAAAAAAAAAAAAE7/8hcAAAAAAAAAAAAAAADW/3cAAAAAAAAAAAAAAABo/60AAAAAAAAAAAAAAAA3/NAQAAAAAAAAAAAAAAAW6+cQAAAAAAAAAAAAAAAQ088dAAAAAAAAAAAAAAAQvrsVAAAAAAAMAAAAAAAAx////////////wAAAAAAAP//////////6YgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    3: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAknNX76btXAAAAAAAAAAAp7/+sgKL//6EAAAAAAAAAk/+oAAAAmf//PAAAAAAAAB6JPQAAAED//3kAAAAAAAAAAAAAAABE//9DAAAAAAAAAAAAAAAAtf/LAAAAAAAAAAAAAAAAbf+tEAAAAAAAAAAAAAALrf+5HQAAAAAAAAAAAAAAIJ3o//+SAAAAAAAAAAAAAAAADsj//4UAAAAAAAAAAAAAAAAd///oAAAAAAAAAAAAAAAAAOL//wAAAAAAAAAAAAAAAADG//8AAAAAAAAAAAAAAAAA8P/aAAAAAAAAAAAAAAAAWf//XQAAAAAAAAAAAAAAPvH/qQAAAAAAAAAAAAA1lvT/jA8AAAAAAAAAstL6/+6eHwAAAAAAAAAAABVAQCoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    4: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGuf/QAAAAAAAAAAAAAAAC77//0AAAAAAAAAAAAAAAILv//9AAAAAAAAAAAAAACb9ev//QAAAAAAAAAAAAAPVoD7//0AAAAAAAAAAAABo/B9A//9AAAAAAAAAAAAe64MAQP//QAAAAAAAAAAAl+0PAED//0AAAAAAAAAAGv6MAABA//9AAAAAAAAAAKzwGgAAQP//QAAAAAAAACb/mQAAAED//0AAAAAAAACT/9O/v7/P///Pv8wAAAAA6v/////////////MAAAAADpAQEBAQHD//3BADQAAAAAAAAAAAABA//9AAAAAAAAAAAAAAAAAQP//QAAAAAAAAAAAAAAAAED//0QAAAAAAAAAAAAAAABA//9pAAAAAAAAAAAAAAAAEEBAIAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    5: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABcv7+/v7+/v3wAAAAAAAAAtf////////hAAAAAAAAAAL/PQEBAQDoLAAAAAAAAAADAvwAAAAAAAAAAAAAAAAAA178AAAAAAAAAAAAAAAAAAPa7AAAAAAAAAAAAAAAAAAD/+uPDo04AAAAAAAAAAAAAeICZ5f//vyEAAAAAAAAAAAAAAAmk///LAAAAAAAAAAAAAAAAAtv//z8AAAAAAAAAAAAAAABp//+UAAAAAAAAAAAAAAAAQP//uwAAAAAAAAAAAAAAAED//50AAAAAAAAAAAAAAABY//9RAAAAAAAAAAAAAAAA0v/tBAAAAAAAAAAAAAAAgP/6WAAAAAAAAAAAAAA1rv/zXQAAAAAAAAAAWsn0//KaEwAAAAAAAAAAAAA9QDUBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    6: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQx/7//chCAAAAAAAAAABt//+0gICr6gAAAAAAAABw//9MAAAAADgAAAAAAAAS7/+KAAAAAAAAAAAAAAAAdv/8EAAAAAAAAAAAAAAAANv/wAAAAAAAAAAAAAAAABD//4gADj9AJwAAAAAAAABA//+Fgfv///+zDQAAAAAAVP//yGBAQ7P//74AAAAAAHP//0EAAAABzP//KAAAAAB9//9IAAAAAHD//1gAAAAAcP//XgAAAABA//98AAAAAEr//30AAAAAQP//bAAAAAAt//+cAAAAAED//0IAAAAAAOb/2AAAAABM//cJAAAAAACB//8zAAAAkP+TAAAAAAAAB+T/7SUAO/TVCAAAAAAAAAAswf////+hFAAAAAAAAAAAAAJEd2gyAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    7: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAbb+/v7+/v7+/v79eAAAAAEj+////////////YgAAAAAAMJ6/v7+/qb3/9AgAAAAAAAAAAAAAAADI/4gAAAAAAAAAAAAAAAAn//wZAAAAAAAAAAAAAAAAo/+rAAAAAAAAAAAAAAAAFvz/TQAAAAAAAAAAAAAAAG7/xQAAAAAAAAAAAAAAAAPV/2IAAAAAAAAAAAAAAABb//AHAAAAAAAAAAAAAAAAtv+FAAAAAAAAAAAAAAAAHf/9EQAAAAAAAAAAAAAAAJX/pAAAAAAAAAAAAAAAAAzy/0cAAAAAAAAAAAAAAABk/74AAAAAAAAAAAAAAAAByP9YAAAAAAAAAAAAAAAATv/sCAAAAAAAAAAAAAAAEuH/WQAAAAAAAAAAAAAAAAAzLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    8: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHZbo///znB4AAAAAAAAAEtb/mk9buP/RCAAAAAAAAK3/nQAAAAC8/1YAAAAAAAD7/4AAAAAAgP92AAAAAAAA//+nAAAAAID/PQAAAAAAAN3//2wAAADK1gAAAAAAAABJ/v//hAmG3C8AAAAAAAAAAHH+///5yB0AAAAAAAAAAAAASf////BJAAAAAAAAAAAAMMvAz///+WYAAAAAAAAAHuu2AAqn////VwAAAAAAANfrFwAAAIr///UVAAAAADH/rQAAAAAAtP//XQAAAABr/4MAAAAAAET//3UAAAAAdf+rAAAAAABF//9AAAAAAED/7y0AAAAArP/jBAAAAAAAz//qSgstvP/wKgAAAAAAABCi+v////+rKgAAAAAAAAAAACdee1wtAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    9: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOLLo9sRTAAAAAAAAAAAAdvy4gJn//5QAAAAAAAAAN//FAAAAgv//NAAAAAAAANr/ZQAAAAPu/8YAAAAAACb//0AAAAAAsf//FAAAAABP//9AAAAAAID//0EAAAAAef//QAAAAABp//9kAAAAAHL//1MAAAAAS///ewAAAABF//+aAAAAAEL//3kAAAAACfP//VoAAAKM//9iAAAAAABW+P//3sviu///QwAAAAAAACKLv6BLAIL//ykAAAAAAAAAAAAAAAC4//EAAAAAAAAAAAAAAAAB7P+tAAAAAAAAAAAAAAAAUP//NQAAAAAAGwkAAAAAE+j/tgAAAAAAADy/QAEAOcn/1iMAAAAAAAAAtP//////zBMAAAAAAAAAAAA+e4B+RQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    '\u2039':
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsCAAAAAAAAAAAAAAAACrn/bwAAAAAAAAAAAAAAC7D/fQAAAAAAAAAAAAAAAJz/ywAAAAAAAAAAAAAAAG//5hEAAAAAAAAAAAAAAEf++k0AAAAAAAAAAAAAAC/r/34AAAAAAAAAAAAAAACR/+0cAAAAAAAAAAAAAAAACKz/yA8AAAAAAAAAAAAAAAAN3v+eAAAAAAAAAAAAAAAAABfn/10AAAAAAAAAAAAAAAAARvLxKAAAAAAAAAAAAAAAAABS/84RAAAAAAAAAAAAAAAAADqQVwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    '\u203a':
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEKAAAAAAAAAAAAAAAAAABi/7ECAAAAAAAAAAAAAAAAAI//vgIAAAAAAAAAAAAAAAAAxv+MAAAAAAAAAAAAAAAAABnx/28AAAAAAAAAAAAAAAAAQP/4SwAAAAAAAAAAAAAAAACF//MnAAAAAAAAAAAAAAAAH+X/fwAAAAAAAAAAAAAACtL/vAEAAAAAAAAAAAAAAJf/ywQAAAAAAAAAAAAAAGX/4yEAAAAAAAAAAAAAACrv9zQAAAAAAAAAAAAAABDi/VsAAAAAAAAAAAAAAABQjjcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
  }
};
/* Digit reader trained on the game's font (Fontin SmallCaps).
   Reads the Ratio and Stock columns of the Currency Exchange lists from the pixels themselves,
   so lone digits ("2 : 1"), small numbers and thousands separators are read the same way every time. */
const GLYPH = (() => {
  let TPL = null;
  function loadTemplates(T) {
    const gw = T.gw,
      gh = T.gh,
      out = [];
    for (const [ch, b64] of Object.entries(T.t)) {
      const s = atob(b64);
      const g = new Float32Array(gw * gh);
      let m = 0;
      for (let i = 0; i < s.length; i++) {
        g[i] = s.charCodeAt(i) / 255;
        m += g[i];
      }
      m /= g.length;
      let n = 0;
      for (let i = 0; i < g.length; i++) {
        g[i] -= m;
        n += g[i] * g[i];
      }
      n = Math.sqrt(n) || 1;
      for (let i = 0; i < g.length; i++) g[i] /= n;
      out.push({ ch, g });
    }
    TPL = { gw, gh, list: out };
  }
  /* ink: how much a pixel looks like the cream text (0..1) */
  function inkMap(img) {
    const { w, h, data } = img;
    const ink = new Float32Array(w * h);
    for (let i = 0, p = 0; i < w * h; i++, p += 4) {
      const r = data[p],
        g = data[p + 1],
        b = data[p + 2];
      const L = 0.299 * r + 0.587 * g + 0.114 * b;
      let v = (L - 118) / 82;
      if (r < g - 6 || b > r + 6) v *= 0.4;
      ink[i] = v < 0 ? 0 : v > 1 ? 1 : v;
    }
    return ink;
  }
  function components(ink, w, x0, x1, y0, y1, thr) {
    const seen = new Uint8Array((x1 - x0) * (y1 - y0));
    const W = x1 - x0;
    const comps = [];
    const st = [];
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const k = (y - y0) * W + (x - x0);
        if (seen[k] || ink[y * w + x] < thr) continue;
        seen[k] = 1;
        st.push(x, y);
        const c = { x0: x, x1: x + 1, y0: y, y1: y + 1, n: 0 };
        while (st.length) {
          const yy = st.pop(),
            xx = st.pop();
          c.n++;
          if (xx < c.x0) c.x0 = xx;
          if (xx + 1 > c.x1) c.x1 = xx + 1;
          if (yy < c.y0) c.y0 = yy;
          if (yy + 1 > c.y1) c.y1 = yy + 1;
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const nx = xx + dx,
                ny = yy + dy;
              if (nx < x0 || nx >= x1 || ny < y0 || ny >= y1) continue;
              const kk = (ny - y0) * W + (nx - x0);
              if (seen[kk] || ink[ny * w + nx] < thr) continue;
              seen[kk] = 1;
              st.push(nx, ny);
            }
        }
        if (c.n >= 2) comps.push(c);
      }
    return comps;
  }
  function rowBands(ink, w, x0, x1, y0, y1, thr) {
    const pr = [];
    for (let y = y0; y < y1; y++) {
      let n = 0;
      for (let x = x0; x < x1; x++) if (ink[y * w + x] >= thr) n++;
      pr.push(n);
    }
    const bands = [];
    let s = -1;
    for (let i = 0; i <= pr.length; i++) {
      const on = i < pr.length && pr[i] >= 2;
      if (on && s < 0) s = i;
      if (!on && s >= 0) {
        bands.push([y0 + s, y0 + i]);
        s = -1;
      }
    }
    const m = [];
    for (const b of bands) {
      const l = m[m.length - 1];
      if (l && b[0] - l[1] <= 2) l[1] = b[1];
      else m.push(b.slice());
    }
    return m.filter(b => b[1] - b[0] >= 5);
  }
  function clusters(comps, capH, opt_join) {
    comps.sort((a, b) => a.x0 - b.x0);
    const out = [];
    for (const c of comps) {
      const l = out[out.length - 1];
      if (l) {
        const ov = Math.min(l.x1, c.x1) - Math.max(l.x0, c.x0),
          wN = Math.min(l.x1 - l.x0, c.x1 - c.x0),
          wM = Math.max(l.x1, c.x1) - Math.min(l.x0, c.x0);
        /* pieces of one glyph: overlapping, or touching pieces of a thin stroke (the tail of a 3, 5, 7 or 9) */
        const hN = Math.min(l.y1 - l.y0, c.y1 - c.y0);
        const colon = q => q.parts && q.parts.length >= 2 && q.x1 - q.x0 < 0.3 * capH;
        /* a thin stroke that broke at small sizes (a 6 or a 3 in two pieces): close together, both tall, and together no wider than one digit */
        const join =
          ov >= 0.5 * wN ||
          (capH && -ov <= Math.max(1.5, 0.15 * capH) && wM <= 0.75 * capH && hN >= 0.45 * capH && !colon(l));
        if (join) {
          l.parts.push(c);
          l.x0 = Math.min(l.x0, c.x0);
          l.x1 = Math.max(l.x1, c.x1);
          l.y0 = Math.min(l.y0, c.y0);
          l.y1 = Math.max(l.y1, c.y1);
          l.n += c.n;
          continue;
        }
      }
      out.push({ x0: c.x0, x1: c.x1, y0: c.y0, y1: c.y1, n: c.n, parts: [c] });
    }
    return out;
  }
  function sample(ink, w, h, fx0, fy0, cell) {
    const { gw, gh } = TPL;
    const g = new Float32Array(gw * gh);
    const S = 3;
    for (let i = 0; i < gh; i++)
      for (let j = 0; j < gw; j++) {
        let s = 0;
        for (let u = 0; u < S; u++)
          for (let v = 0; v < S; v++) {
            const y = fy0 + (i + (u + 0.5) / S) * cell,
              x = fx0 + (j + (v + 0.5) / S) * cell;
            const xi = Math.floor(x - 0.5),
              yi = Math.floor(y - 0.5),
              ax = x - 0.5 - xi,
              ay = y - 0.5 - yi;
            const P = (X, Y) => (X < 0 || Y < 0 || X >= w || Y >= h ? 0 : ink[Y * w + X]);
            s +=
              (P(xi, yi) * (1 - ax) + P(xi + 1, yi) * ax) * (1 - ay) +
              (P(xi, yi + 1) * (1 - ax) + P(xi + 1, yi + 1) * ax) * ay;
          }
        g[i * gw + j] = s / S / S;
      }
    let m = 0;
    for (const v of g) m += v;
    m /= g.length;
    let n = 0;
    for (let i = 0; i < g.length; i++) {
      g[i] -= m;
      n += g[i] * g[i];
    }
    n = Math.sqrt(n) || 1;
    for (let i = 0; i < g.length; i++) g[i] /= n;
    return g;
  }
  /* best digit for one glyph box; capTop/capH from its row */
  function classify(ink, w, h, c, capTop, capH) {
    const cell = capH / 16;
    const xc = (c.x0 + c.x1) / 2;
    let best = [];
    for (const dy of [-0.6, -0.3, 0, 0.3, 0.6])
      for (const dx of [-0.6, -0.3, 0, 0.3, 0.6]) {
        const g = sample(ink, w, h, xc - 0.5 * capH + dx * cell, capTop - 0.25 * capH + dy * cell, cell);
        for (const t of TPL.list) {
          let s = 0;
          for (let i = 0; i < g.length; i++) s += g[i] * t.g[i];
          const b = best.find(x => x.ch === t.ch);
          if (!b) best.push({ ch: t.ch, s });
          else if (s > b.s) b.s = s;
        }
      }
    best.sort((a, b) => b.s - a.s);
    return { ch: best[0].ch, s: best[0].s, m: best[0].s - best[1].s, alt: best[1].ch };
  }
  function modeTop(tops, tol) {
    let bv = tops[0],
      bn = -1;
    for (const t of tops) {
      const n = tops.filter(u => Math.abs(u - t) <= tol).length;
      if (n > bn || (n === bn && t > bv)) {
        bn = n;
        bv = t;
      }
    }
    return bv;
  }
  /* split a glyph box that holds touching digits */
  function splitWide(ink, w, c, capH) {
    const k = Math.round((c.x1 - c.x0) / (0.68 * capH));
    if (k < 2) return [c];
    const out = [];
    let a = c.x0;
    for (let p = 1; p < k; p++) {
      const want = c.x0 + ((c.x1 - c.x0) * p) / k;
      let bx = Math.round(want),
        bv = Infinity;
      for (let x = Math.round(want - 0.15 * capH); x <= want + 0.15 * capH; x++) {
        let s = 0;
        for (let y = c.y0; y < c.y1; y++) s += ink[y * w + x];
        if (s < bv) {
          bv = s;
          bx = x;
        }
      }
      out.push({ x0: a, x1: bx, y0: c.y0, y1: c.y1, n: 0, parts: [] });
      a = bx;
    }
    out.push({ x0: a, x1: c.x1, y0: c.y0, y1: c.y1, n: 0, parts: [] });
    return out;
  }
  /* read every row in [y0,y1) between x0 and x1. Returns rows with the text of each and a confidence. */
  function upInk(ink, w, h, f) {
    const W = w * f,
      H = h * f,
      o = new Float32Array(W * H);
    for (let Y = 0; Y < H; Y++) {
      const y = (Y + 0.5) / f - 0.5,
        yi = Math.max(0, Math.min(h - 2, Math.floor(y))),
        ay = Math.min(1, Math.max(0, y - yi));
      for (let X = 0; X < W; X++) {
        const x = (X + 0.5) / f - 0.5,
          xi = Math.max(0, Math.min(w - 2, Math.floor(x))),
          ax = Math.min(1, Math.max(0, x - xi));
        const p = yi * w + xi;
        o[Y * W + X] =
          (ink[p] * (1 - ax) + ink[p + 1] * ax) * (1 - ay) +
          (ink[p + w] * (1 - ax) + ink[p + w + 1] * ax) * ay;
      }
    }
    return o;
  }
  function readRows(img, box, opt) {
    if (!TPL) throw new Error('templates not loaded');
    opt = opt || {};
    const { w, h } = img;
    const ink = opt.ink || inkMap(img);
    /* small text (1080p and below): read it at twice the size */
    if (!opt.up) {
      const first = readRows1(img, box, Object.assign({}, opt, { ink }));
      if (!(first.capH > 0 && first.capH < 13)) return first;
      const x0 = Math.max(0, box.x0 | 0),
        x1 = Math.min(w, box.x1 | 0),
        y0 = Math.max(0, box.y0 | 0),
        y1 = Math.min(h, box.y1 | 0),
        cw = x1 - x0,
        ch = y1 - y0;
      const sub = new Float32Array(cw * ch);
      for (let y = 0; y < ch; y++) sub.set(ink.subarray((y0 + y) * w + x0, (y0 + y) * w + x1), y * cw);
      const f = 2,
        R = readRows1(
          { w: cw * f, h: ch * f },
          { x0: 0, x1: cw * f, y0: 0, y1: ch * f },
          { ink: upInk(sub, cw, ch, f), up: true }
        );
      const mx = v => v / f + x0,
        my = v => v / f + y0;
      for (const r of R.rows) {
        r.y = my(r.y);
        r.yb = my(r.yb);
        for (const t of r.toks) {
          t.x0 = mx(t.x0);
          t.x1 = mx(t.x1);
        }
        if (r.x) {
          r.x.ratio = r.x.ratio.map(mx);
          if (r.x.stock) r.x.stock = r.x.stock.map(mx);
        }
      }
      R.capH /= f;
      R.up = f;
      return R.rows.length >= first.rows.length ? R : first;
    }
    return readRows1(img, box, opt);
  }
  function readRows1(img, box, opt) {
    const { w, h } = img;
    const ink = opt.ink;
    const thr = opt.thr || 0.5,
      cthr = opt.cthr || 0.3;
    const x0 = Math.max(0, box.x0 | 0),
      x1 = Math.min(w, box.x1 | 0),
      y0 = Math.max(0, box.y0 | 0),
      y1 = Math.min(h, box.y1 | 0);
    const med = a => {
      a = a.slice().sort((x, y) => x - y);
      return a[Math.floor(a.length / 2)];
    };
    const raw = [];
    for (const [b0, b1] of rowBands(ink, w, x0, x1, y0, y1, thr)) {
      const comps = components(ink, w, x0, x1, b0, b1, cthr);
      if (!comps.length) continue;
      const maxH = Math.max(...comps.map(c => c.y1 - c.y0));
      if (maxH < 6) continue;
      raw.push({ b0, b1, comps, maxH });
    }
    if (!raw.length) return { rows: [], capH: 0 };
    const cap1 = opt.capH || med(raw.map(r => r.maxH)) / 1.15;
    const rows = raw.map(r => {
      const cl = clusters(r.comps, cap1);
      const maxH = Math.max(...cl.map(c => c.y1 - c.y0));
      const hs = cl
        .filter(c => c.y1 - c.y0 >= 0.75 * maxH && !(c.parts.length >= 2 && c.x1 - c.x0 < 0.3 * maxH))
        .map(c => c.y1 - c.y0)
        .sort((a, b) => a - b);
      return { b0: r.b0, b1: r.b1, cl, capH: hs[0] };
    });
    const capH = opt.capH || med(rows.map(r => r.capH)) || 0;
    if (!capH) return { rows: [], capH: 0 };
    const out = [];
    for (const r of rows) {
      const big = r.cl.filter(c => c.y1 - c.y0 >= 0.75 * capH);
      if (!big.length) continue;
      const capTop = modeTop(
        big.map(c => c.y0),
        Math.max(1, 0.07 * capH)
      );
      const base = capTop + capH;
      const toks = [];
      for (const c of r.cl) {
        const ch = c.y1 - c.y0,
          cw = c.x1 - c.x0;
        if (ch >= 0.75 * capH) {
          for (const p of cw > 1.05 * capH ? splitWide(ink, w, c, capH) : [c]) {
            const k = classify(ink, w, h, p, capTop, capH);
            if (k.ch === '\u2039' || k.ch === '\u203a') toks.push({ t: 'm', x0: p.x0, x1: p.x1 });
            else toks.push({ t: 'd', v: k.ch, s: k.s, m: k.m, alt: k.alt, x0: p.x0, x1: p.x1 });
          }
        } else if (c.parts.length >= 2 && ch >= 0.35 * capH && ch < 0.85 * capH && cw < 0.4 * capH)
          toks.push({ t: ':', x0: c.x0, x1: c.x1 });
        else if (ch < 0.34 * capH && cw < 0.34 * capH) {
          if (c.y1 < base - 0.3 * capH) toks.push({ t: '•', x0: c.x0, x1: c.x1 });
          else toks.push({ t: c.y1 > base + 0.12 * capH ? ',' : '.', x0: c.x0, x1: c.x1 });
        } else toks.push({ t: 'm', x0: c.x0, x1: c.x1 });
      }
      toks.sort((a, b) => a.x0 - b.x0);
      /* a colon can come out as two dots when its halves do not overlap enough */
      for (let i = 0; i < toks.length - 1; i++)
        if (
          toks[i].t === '•' &&
          (toks[i + 1].t === '.' || toks[i + 1].t === '•') &&
          Math.abs(toks[i].x0 - toks[i + 1].x0) < 0.2 * capH
        ) {
          toks.splice(i, 2, { t: ':', x0: toks[i].x0, x1: Math.max(toks[i].x1, toks[i + 1].x1) });
        }
      const ci = toks.findIndex(t => t.t === ':');
      const txt = toks.map(t => (t.t === 'd' ? t.v : t.t === 'm' ? '‹' : t.t)).join('');
      const row = { y: capTop, yb: base, txt, toks };
      out.push(row);
      if (ci < 0) continue;
      const gap = 1.3 * capH;
      const take = (from, dir) => {
        const g = [];
        let last = toks[ci];
        for (let i = from; i >= 0 && i < toks.length; i += dir) {
          const t = toks[i];
          const d = dir > 0 ? t.x0 - last.x1 : last.x0 - t.x1;
          if (d > gap) break;
          g.push(t);
          last = t;
        }
        return dir > 0 ? g : g.reverse();
      };
      const L = take(ci - 1, -1),
        R = take(ci + 1, 1);
      const rest = toks.slice(ci + 1 + R.length);
      const S = [];
      if (rest.length) {
        let last = null;
        for (const t of rest) {
          if (last && t.x0 - last.x1 > gap) break;
          S.push(t);
          last = t;
        }
      }
      const num = (g, dec) => {
        const ds = g.filter(t => t.t === 'd' || t.t === '.' || t.t === ',');
        let s = '';
        for (const t of ds) s += t.t === 'd' ? t.v : t.t === '.' ? (dec ? '.' : '') : '';
        if (!/\d/.test(s)) return NaN;
        if (dec && (s.match(/\./g) || []).length > 1) return NaN;
        return +s;
      };
      const conf = g => {
        let m = 1,
          s = 1;
        for (const t of g)
          if (t.t === 'd') {
            m = Math.min(m, t.m);
            s = Math.min(s, t.s);
          }
        return { m, s };
      };
      /* a ‹ › marker can only stand before the ratio; anything else unknown inside a number makes it unreadable */
      const bad = g => g.some(t => t.t === 'm' || t.t === '•');
      const L2 = L[0] && L[0].t === 'm' ? L.slice(1) : L;
      row.a = bad(L2) ? NaN : num(L2, true);
      row.b = bad(R) ? NaN : num(R, true);
      row.stock = bad(S) ? NaN : num(S, false);
      row.marker = L2 !== L;
      const cR = conf([...L, ...R]),
        cS = conf(S);
      row.cRatio = cR;
      row.cStock = cS;
      row.x = {
        ratio: [L[0] ? L[0].x0 : toks[ci].x0, R.length ? R[R.length - 1].x1 : toks[ci].x1],
        stock: S.length ? [S[0].x0, S[S.length - 1].x1] : null
      };
    }
    return { rows: out, capH };
  }
  return {
    loadTemplates,
    inkMap,
    readRows,
    get ready() {
      return !!TPL;
    }
  };
})();
async function pngPixels(bytes) {
  const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none'
  });
  const c = document.createElement('canvas');
  c.width = bmp.width;
  c.height = bmp.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(bmp, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height);
  if (bmp.close) bmp.close();
  return { w: c.width, h: c.height, data: d.data };
}
/* read the Ratio and Stock columns from the pixels; an = section headers found by Windows OCR, Z = reading areas */
async function glyphRead(file, an, Z, W, H) {
  if (!GLYPH.ready) GLYPH.loadTemplates(GLYPH_T);
  const AV = an && an.AV,
    CO = an && an.CO,
    ref = AV || CO;
  let x0, x1, y0, y1;
  if (ref) {
    const h = ref.h;
    x0 = ref.x - 0.2 * ref.w;
    x1 = ref.x + 1.15 * ref.w;
    y0 = AV ? AV.y : CO.y - 15 * h;
    y1 = CO ? CO.y + (AV ? CO.y - AV.y : 15 * h) : AV.y + 30 * h;
  } else if (Z && Z.mid) {
    x0 = Z.mid[0];
    y0 = Z.mid[1];
    x1 = x0 + Z.mid[2];
    y1 = y0 + Z.mid[3];
  } else return null;
  x0 = Math.max(0, Math.floor(x0));
  y0 = Math.max(0, Math.floor(y0));
  x1 = Math.min(W || 1e5, Math.ceil(x1));
  y1 = Math.min(H || 1e5, Math.ceil(y1));
  if (x1 - x0 < 40 || y1 - y0 < 40) return null;
  const out = SC.dir + '\\captures\\glyph.png';
  await wcmd({ op: 'crop', file, crop: [x0, y0, x1 - x0, y1 - y0], out }, 20000);
  const img = await pngPixels(await SC.desk.fs.readFile(out));
  const ink = GLYPH.inkMap(img);
  const rd = (a, b) => {
    const R = GLYPH.readRows(
      img,
      { x0: 0, x1: img.w, y0: Math.max(0, a - y0), y1: Math.min(img.h, b - y0) },
      { ink }
    );
    return R.rows.filter(r => r.a !== undefined).map(r => Object.assign(r, { Y: r.y + y0, capH: R.capH }));
  };
  let A = [],
    C = [];
  if (AV && CO) {
    A = rd(AV.y + AV.h + 2, CO.y - 2);
    C = rd(CO.y + CO.h + 2, y1);
  } else {
    const all = rd(y0, y1);
    if (CO && !AV) {
      A = all.filter(r => r.Y < CO.y);
      C = all.filter(r => r.Y > CO.y);
    } else {
      let cut = all.length,
        big = 0;
      const d = all.slice(1).map((r, i) => r.Y - all[i].Y),
        pt = d.slice().sort((a, b) => a - b)[d.length >> 1] || 0;
      d.forEach((g, i) => {
        if (g > big) {
          big = g;
          cut = i + 1;
        }
      });
      if (!(big > 1.8 * pt)) cut = all.length;
      A = all.slice(0, cut);
      C = all.slice(cut);
    }
  }
  const conv = r => {
    const okR = r.a > 0 && r.b > 0 && (r.a === 1 || r.b === 1) && r.cRatio.m >= 0.08 && r.cRatio.s >= 0.45,
      okS = r.stock > 0 && r.cStock.m >= 0.08 && r.cStock.s >= 0.45;
    return { a: r.a, b: r.b, stock: r.stock, okR, okS, yc: r.Y + r.capH / 2, capH: r.capH, txt: r.txt };
  };
  return { A: A.map(conv), C: C.map(conv), crop: [x0, y0, x1 - x0, y1 - y0] };
}
/* glyph rows first; Windows OCR fills what the glyph reader was unsure of */
function mergeRows(ocr, gl) {
  if (!gl || !gl.length) return ocr;
  const yc = r => (r.box ? r.box[1] + r.box[3] / 2 : NaN);
  const used = new Set();
  const out = gl.map(g => {
    const o = ocr.find(r => !used.has(r) && Math.abs(yc(r) - g.yc) < g.capH * 0.9);
    if (o) used.add(o);
    const row = [g.okR ? g.a : NaN, g.okR ? g.b : NaN, g.okS ? g.stock : NaN];
    if (!g.okR && o && o[0] > 0) {
      row[0] = o[0];
      row[1] = o[1];
    }
    if (!g.okS && o && o[2] > 0) row[2] = o[2];
    row.yc = g.yc;
    if (o) {
      row.box = o.box;
      row.left = o.left;
    }
    return row;
  });
  for (const o of ocr)
    if (!used.has(o) && o[0] > 0) {
      const r = o.slice();
      r.yc = yc(o);
      r.box = o.box;
      out.push(r);
    }
  return out.sort((a, b) => (a.yc || 0) - (b.yc || 0));
}

/* ---------- Trends: every league day of earlier leagues against this one (poe2scout daily history) ---------- */
/* poe2scout keeps a daily price (in Exalted) for every currency and unique, for every league since Early Access,
   and item ids stay the same across leagues. Earlier leagues are downloaded once; this league is refreshed daily. */
const SCOUT = 'https://api.poe2scout.com/poe2';
const TR_DV = '291',
  TR_CH = '287';
const TR = { db: null, busy: false, msg: '', open: {}, q: '', shown: 40, links: null };
const trNow = () => Date.now();
const scoutUA = () =>
  'PoE2FlipDesk/1.0 (personal desktop tool' +
  (st.scoutContact
    ? '; contact: ' +
      String(st.scoutContact)
        .replace(/[^\w@.+\- #:]/g, '')
        .slice(0, 60)
    : '') +
  ')';
async function scoutGet(path) {
  const f = SC.dir + '\\scout.json';
  await wcmd({ op: 'get', url: SCOUT + path, file: f, ua: scoutUA() }, 60000);
  return JSON.parse((await SC.desk.fs.readFile(f, 'utf8')).replace(/^﻿/, ''));
}
async function trLoad() {
  if (TR.db || !SC.desk || !SC.dir) return;
  TR.db = { v: 3, leagues: {}, items: {}, hist: {}, sel: { c: [], u: [] } };
  try {
    const f = SC.dir + '\\trends.json';
    if (await SC.desk.fs.exists(f)) {
      const o = JSON.parse(await SC.desk.fs.readFile(f, 'utf8'));
      if (o && o.v === 3) TR.db = o;
    }
  } catch (e) {}
}
async function trSave() {
  try {
    await SC.desk.fs.writeFile(SC.dir + '\\trends.json', JSON.stringify(TR.db));
  } catch (e) {}
}
const dayOf = (time, start) =>
  Math.round(
    (Date.parse(String(time).slice(0, 10) + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z')) / 864e5
  );
function trSoft(n) {
  return n && !/^(Standard|Hardcore|Early Access)$|^HC |Hardcore|SSF|Ruthless/i.test(n);
}
function trCurrent() {
  const db = TR.db;
  const want = (st.refMeta || {}).league || GG.league || '';
  const L = Object.keys(db.leagues);
  if (want && db.leagues[want]) return want;
  const cur = L.filter(n => db.leagues[n].isCur && db.leagues[n].start).sort((a, b) =>
    db.leagues[b].start.localeCompare(db.leagues[a].start)
  );
  return cur[0] || '';
}
async function trHist(L, id, force) {
  const db = TR.db;
  const H = (db.hist[L] = db.hist[L] || {});
  const lg = db.leagues[L];
  const h = H[id];
  if (h && !force && (!lg.isCur || trNow() - h.t < 20 * 3600e3)) return h;
  let j = null;
  try {
    j = await scoutGet(`/Leagues/${encodeURIComponent(L)}/Items/${id}/DailyStatsHistory?dayCount=500`);
  } catch (e) {
    if (!/404|400/.test(e.message)) throw e;
  }
  const ds = (j && j.DailyStats) || [];
  const r6 = v => +(+v).toPrecision(5);
  const s = [];
  if (lg.start)
    for (const x of ds) {
      const a = +x.Average || +x.Close;
      if (a > 0) s.push([dayOf(x.Time, lg.start), r6(a), Math.round(+x.Volume || 0)]);
    }
  return (H[id] = { t: trNow(), s: s.sort((a, b) => a[0] - b[0]) });
}
/* the item list of one league: currencies or uniques, with how much traded last week */
async function trList(L, kind) {
  const cats = await scoutGet(`/Leagues/${encodeURIComponent(L)}/Items/Categories`);
  const list = kind === 'u' ? cats.UniqueCategories || [] : cats.CurrencyCategories || [];
  const out = [];
  for (const c of list) {
    let page = 1,
      pages = 1;
    do {
      TR.msg = `Listing ${kind === 'u' ? 'uniques' : 'currencies'}: ${c.Label || c.ApiId}…`;
      renderTrends();
      const j = await scoutGet(
        `/Leagues/${encodeURIComponent(L)}/${kind === 'u' ? 'Uniques' : 'Currencies'}/ByCategory?category=${encodeURIComponent(c.ApiId)}&page=${page}&perPage=200`
      );
      pages = +j.Pages || 1;
      for (const x of j.Items || []) {
        const logs = (x.PriceLogs || []).filter(Boolean);
        out.push({
          id: String(x.ItemId),
          n: kind === 'u' ? x.Name || x.Text : x.Text || x.Name,
          b: kind === 'u' ? x.Type || '' : '',
          i: x.IconUrl || '',
          cat: c.Label || c.ApiId,
          q: logs.reduce((s, l) => s + (+l.Quantity || 0), 0),
          days: logs.length
        });
      }
      await sleep(TR.delay != null ? TR.delay : 400);
    } while (++page <= pages);
  }
  return out;
}
async function trUpdate(kind, manual) {
  if (TR.busy || SC.mode !== 'app' || !SC.w) return;
  TR.busy = true;
  TR.msg = 'Getting ready…';
  renderTrends();
  try {
    await trLoad();
    const db = TR.db;
    /* leagues and when each started (the first day poe2scout has a Divine price) */
    const Ls = await scoutGet('/Leagues');
    for (const l of Ls) {
      const n = l.Value || l.value;
      if (!trSoft(n)) continue;
      const o = (db.leagues[n] = db.leagues[n] || {});
      o.isCur = !!l.IsCurrent;
      o.divEx = +l.DivinePrice || o.divEx;
    }
    for (const n of Object.keys(db.leagues)) {
      const o = db.leagues[n];
      if (o.start && !o.isCur && db.hist[n] && db.hist[n][TR_DV]) continue;
      TR.msg = 'Finding when ' + n + ' started…';
      renderTrends();
      const j = await scoutGet(
        `/Leagues/${encodeURIComponent(n)}/Items/${TR_DV}/DailyStatsHistory?dayCount=500`
      );
      const ds = (j.DailyStats || []).map(x => String(x.Time).slice(0, 10)).sort();
      if (!ds.length) {
        delete db.leagues[n];
        continue;
      }
      o.start = ds[0];
      const H = (db.hist[n] = db.hist[n] || {});
      H[TR_DV] = {
        t: trNow(),
        s: (j.DailyStats || [])
          .map(x => [
            dayOf(x.Time, o.start),
            +(+(x.Average || x.Close)).toPrecision(5),
            Math.round(+x.Volume || 0)
          ])
          .filter(x => x[1] > 0)
          .sort((a, b) => a[0] - b[0])
      };
      await sleep(TR.delay != null ? TR.delay : 400);
    }
    const cur = trCurrent();
    if (!cur) throw new Error('could not tell which league you play — read a market on Live first');
    db.cur = cur;
    const prev = Object.keys(db.leagues)
      .filter(n => n !== cur && db.leagues[n].start && db.leagues[n].start < db.leagues[cur].start)
      .sort((a, b) => db.leagues[b].start.localeCompare(db.leagues[a].start));
    db.prev = prev;
    /* which items: the most traded of this league last week */
    const lst = await trList(cur, kind);
    for (const x of lst) {
      db.items[x.id] = Object.assign(db.items[x.id] || {}, {
        n: x.n,
        b: x.b,
        i: x.i,
        k: kind,
        cat: x.cat,
        q: x.q,
        days: x.days
      });
    }
    const cap = kind === 'u' ? 150 : 250;
    let pick = lst.filter(x => x.days >= (kind === 'u' ? 3 : 4) && x.q >= (kind === 'u' ? 4 : 15));
    if (pick.length < 60) pick = lst.filter(x => x.days >= 1);
    pick = pick
      .sort((a, b) => b.q - a.q)
      .slice(0, cap)
      .map(x => x.id);
    db.sel[kind] = [...new Set([...(db.sel[kind] || []).filter(id => db.pin && db.pin[id]), ...pick])];
    db.listT = db.listT || {};
    db.listT[kind] = trNow();
    const ids = [...new Set([TR_DV, TR_CH, ...db.sel[kind]])];
    const order = [cur, ...prev];
    let n = 0;
    const tot = ids.length * order.length;
    for (const L of order)
      for (const id of ids) {
        n++;
        const H = db.hist[L] && db.hist[L][id];
        if (H && (!db.leagues[L].isCur || trNow() - H.t < 20 * 3600e3)) continue;
        TR.msg = `Loading price history: ${L}, ${n} of ${tot}…`;
        if (n % 10 === 0) renderTrends();
        await trHist(L, id);
        if (n % 40 === 0) {
          await trSave();
          TR.cache = null;
        }
        await sleep(TR.delay != null ? TR.delay : 400);
      }
    db.t = trNow();
    await trSave();
    TR.msg = '';
    TR.cache = null;
    TR.links = null;
    if (manual) toast('History updated');
  } catch (e) {
    TR.msg = 'Could not load the history: ' + e.message;
  } finally {
    TR.busy = false;
    renderTrends();
    if (view() === 'links') renderLinks();
  }
}
/* add any single item on request */
async function trAnalyseOne(id) {
  if (TR.busy || SC.mode !== 'app') return;
  TR.busy = true;
  const db = TR.db;
  const it = db.items[id];
  TR.msg = 'Loading ' + (it ? it.n : id) + '…';
  renderTrends();
  try {
    for (const L of [db.cur, ...(db.prev || [])]) {
      await trHist(L, id);
      await sleep(TR.delay != null ? TR.delay : 400);
    }
    db.pin = db.pin || {};
    db.pin[id] = 1;
    const k = (it && it.k) || 'c';
    if (!db.sel[k].includes(id)) db.sel[k].push(id);
    await trSave();
    TR.cache = null;
    TR.links = null;
    TR.open[id] = true;
    TR.msg = '';
  } catch (e) {
    TR.msg = 'Could not load it: ' + e.message;
  } finally {
    TR.busy = false;
    renderTrends();
  }
}
function trMaybe() {
  if (SC.mode !== 'app' || !SC.w) return;
  trLoad().then(() => {
    const k = st.trK || 'c',
      db = TR.db;
    const t = db.listT && db.listT[k];
    if (!t) return renderTrends();
    if (trNow() - t > 20 * 3600e3) trUpdate(k, false);
    else renderTrends();
  });
}

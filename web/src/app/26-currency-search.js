/* ---------- finding a currency by name (when the reading did not recognise it) ---------- */
function itemSearch(q, lim) {
  const n = normName(q);
  if (!n) return [];
  const words = n.split(' ').filter(w => w.length > 0 && !['of', 'the'].includes(w));
  const out = [];
  for (const it of st.items) {
    const nn = normName(it.name),
      tw = nn.split(' ');
    let s;
    if (nn === n) s = 1;
    else if (nn.startsWith(n)) s = 0.97;
    else if (words.length && words.every(w => tw.some(x => x.startsWith(w)))) s = 0.93;
    else if (nn.includes(n)) s = 0.9;
    else {
      s = (1 - lev(n, nn) / Math.max(n.length, nn.length)) * 0.85;
      if (words.length) {
        let m = 0;
        for (const w of words) {
          let b = 0;
          for (const x of tw) {
            const t = 1 - lev(w, x) / Math.max(w.length, x.length);
            if (t > b) b = t;
          }
          m += b;
        }
        s = Math.max(s, (m / words.length) * 0.82);
      }
    }
    if (s >= 0.55) out.push({ it, s });
  }
  return out
    .sort((a, b) => b.s - a.s || a.it.name.length - b.it.name.length)
    .slice(0, lim || 8)
    .map(x => x.it);
}
function nsList(p, k, q) {
  const res = itemSearch(q, 7);
  const other = k === 'want' ? p.have.id : p.want.id;
  const exact = res.some(it => normName(it.name) === normName(q));
  return (
    res
      .filter(it => it.id !== other)
      .map(
        (it, i) =>
          `<button class="nsr${i === 0 ? ' first' : ''}" data-act="nsPick" data-k="${p.pid}|${k}" data-id="${esc(it.id)}">${icon(it, 26)}<span>${esc(it.name)}</span><span class="small dim">${esc(it.group)}</span></button>`
      )
      .join('') +
    (q.trim() && !exact
      ? `<button class="nsr nsnew" data-act="nsNew" data-k="${p.pid}|${k}">+ Add “${esc(q.trim())}” as a new currency</button>`
      : '') +
    (!res.length && !q.trim()
      ? '<div class="small dim" style="padding:6px 8px">Type part of the name — “dex ann” finds Omen of Dextral Annulment.</div>'
      : '')
  );
}

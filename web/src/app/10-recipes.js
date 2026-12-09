/* ---------- recipes ---------- */
function recCalc(rc) {
  const r = R();
  let iE = 0,
    iC = 0,
    oE = 0,
    oC = 0,
    iM = 0,
    oM = 0,
    miss = [];
  for (const x of rc.inputs) {
    const it = item(x.id);
    if (!it) {
      miss.push('?');
      continue;
    }
    const q = num(x.q) || 0,
      a = each(it, 'ex', 'buy'),
      c = each(it, 'c', 'buy'),
      bb = bestBuy(it);
    iE += q * a;
    iC += q * c;
    iM += q * bb.v;
    if (!(bb.v > 0)) miss.push(it.name);
  }
  for (const x of rc.outputs) {
    const it = item(x.id);
    if (!it) {
      miss.push('?');
      continue;
    }
    const q = num(x.q) || 0,
      a = each(it, 'ex', 'sell'),
      c = each(it, 'c', 'sell'),
      bs = bestSell(it);
    oE += q * a;
    oC += q * c;
    oM += q * bs.v;
    if (!(bs.v > 0)) miss.push(it.name);
  }
  const M = { ee: oE / iE, ec: (oC * r.s) / iE, cc: oC / iC, ce: oE / r.b / iC, mix: oM / iM };
  const P = { ee: oE - iE, ec: oC * r.s - iE, cc: (oC - iC) * r.s, ce: (oE / r.b - iC) * r.s, mix: oM - iM };
  return { M, P, cost: iM, val: oM, miss: [...new Set(miss)], iE, iC, oE, oC };
}
const side = arr =>
  arr
    .map(x => {
      const it = item(x.id);
      return `<span class="it" style="gap:4px">${icon(it || { name: '?' }, 26)}<span class="small">×${esc(x.q)}</span></span>`;
    })
    .join('<span class="dim">+</span>');
/* gold per craft: buy fees on the inputs + the bench cost + the fee on the currency received for the outputs */
function recPG(rc) {
  try {
    const P = rfBest(rfAll(rc));
    if (P && !P.err && P.n > 0 && isFinite(perK(P.profitEx, P.gold)))
      return { pg: perK(P.profitEx, P.gold), gold: P.gold / P.n, per: 'craft' };
    const c = recCalc(rc);
    if (c.miss.length || !isFinite(c.P.mix)) return null;
    let g = num(rc.gold) || 0;
    for (const x of rc.inputs) {
      const it = item(x.id),
        k = goldK(it);
      if (!isFinite(k)) return null;
      g += (num(x.q) || 0) * k;
    }
    const kx = goldK(CURI('ex'));
    if (!isFinite(kx)) return null;
    g += c.val * kx;
    const pg = perK(c.P.mix, g);
    return isFinite(pg) ? { pg, gold: g, per: 'craft' } : null;
  } catch (e) {
    return null;
  }
}
function renderRec() {
  const rs = $('#recSort');
  if (rs) rs.value = st.recSort || 'm';
  const srt = st.recSort || 'm';
  const list = st.recipes.slice();
  const mOf = rc => {
    const c = recCalc(rc);
    return c.miss.length ? -1e9 : c.M.mix;
  };
  const gOf = rc => {
    const x = recPG(rc);
    return x ? x.pg : -1e9;
  };
  if (srt === 'm') list.sort((a, b) => mOf(b) - mOf(a));
  else if (srt === 'g') list.sort((a, b) => gOf(b) - gOf(a));
  else list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  let h = `<thead><tr><th>Recipe</th><th class="n">Cost (best mix)</th><th class="n">Value (best mix)</th><th class="n">Margin</th><th class="n">Profit / craft</th><th class="n">Crafts per trade</th><th></th></tr></thead><tbody>`;
  if (!st.recipes.length) h += `<tr><td colspan="7" class="mute">No recipes. Add one.</td></tr>`;
  for (const rc of list) {
    const id = esc(rc.id),
      o = st.open['r' + rc.id];
    h += `<tr data-rec="${id}"><td class="first"><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">${side(rc.inputs)}<span class="gold">→</span>${side(rc.outputs)}</div><div class="nm small" style="margin-top:4px">${esc(rc.name)} ${rc.verified ? '' : '<span class="chip warn">unverified</span>'}</div></td>
  <td class="n" data-l="Cost" data-c="cost"></td><td class="n" data-l="Value" data-c="val"></td><td class="n" data-l="Margin" data-c="m"></td><td class="n" data-l="Profit / craft" data-c="p"></td><td class="n" data-l="Per trade" data-c="b"></td>
  <td class="n"><button class="tog" data-act="openRec" data-id="${id}" aria-expanded="${!!o}">${o ? '▴' : '▾'}</button><button class="btn sm ghost" data-act="editRec" data-id="${id}">Edit</button></td></tr>`;
    if (o) {
      const ids = [...new Set([...rc.inputs, ...rc.outputs].map(x => x.id))].map(item).filter(Boolean);
      h += `<tr class="det" data-rdet="${id}"><td colspan="7"><div class="hero" style="margin:0"><div><div class="small mute" style="margin-bottom:6px">Every route (margin, profit per craft)</div><div data-c="mx"></div></div><div><div class="small mute">Prices this recipe needs</div><div class="prices">${ids.map(it => `<div class="pi">${icon(it, 28)}<div><div class="small" style="font-weight:600">${esc(it.name)}</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">${rbox(it, 'ex', 'b')}${rbox(it, 'c', 'b')}</div></div></div>`).join('')}</div>${rc.note ? `<p class="small mute" style="margin-top:10px">${esc(rc.note)}</p>` : ''}${num(rc.gold) > 0 ? `<p class="small dim">Gold per craft: ${fnum(num(rc.gold))}</p>` : ''}</div></div></td></tr>`;
    }
  }
  $('#recT').innerHTML = h + '</tbody>';
  calcRec();
}
function calcRec() {
  const B = bankEx();
  for (const tr of $$('#recT tr[data-rec]')) {
    const rc = st.recipes.find(x => x.id === tr.dataset.rec);
    if (!rc) continue;
    const c = recCalc(rc);
    const set = (k, v) => {
      const e = tr.querySelector(`[data-c="${k}"]`);
      if (e) e.innerHTML = v;
    };
    if (c.miss.length) {
      set('cost', '');
      set('val', '');
      set(
        'm',
        `<span class="small dim">needs prices: ${esc(c.miss.slice(0, 3).join(', '))}${c.miss.length > 3 ? '…' : ''}</span>`
      );
      set('p', '');
      set('b', '');
    } else {
      set('cost', money(c.cost));
      set('val', money(c.val));
      set('m', `<span class="margin ${cls(c.M.mix)}">${pct(c.M.mix)}</span>`);
      {
        const g = recPG(rc);
        set(
          'p',
          `<span class="${cls(c.M.mix)}">${money(c.P.mix, 1)}</span>${g ? `<div class="small dim" title="Gold per craft: buying the inputs, the bench and selling the outputs">${fnum(g.gold, 0)} gold · ${money(g.pg, 1)} / 1k</div>` : '<div class="small dim">gold fee unknown</div>'}`
        );
      }
      const n = Math.floor(B / c.cost);
      set('b', n > 0 ? `${fnum(n, 0)} → <span class="${cls(c.M.mix)}">${money(n * c.P.mix, 1)}</span>` : '—');
    }
    const d = $(`#recT tr[data-rdet="${CSS.escape(rc.id)}"] [data-c=mx]`);
    if (d) {
      const keys = [
        ['ee', 'ec'],
        ['ce', 'cc']
      ];
      const all = ['ee', 'ec', 'ce', 'cc', 'mix'].filter(k => isFinite(c.M[k]));
      const top = all.sort((a, b) => c.M[b] - c.M[a])[0];
      const cell = k =>
        `<div class="${k === top ? 'best' : ''}">${isFinite(c.M[k]) ? `<span class="margin ${cls(c.M[k])}">${pct(c.M[k])}</span><br><span class="small mute">${money(c.P[k], 1)}</span>` : '<span class="dim small">no price</span>'}</div>`;
      d.innerHTML = `<div class="matrix"><div class="h"></div><div class="h">Sell outputs for Ex</div><div class="h">Sell outputs for Chaos</div><div class="h">Buy inputs with Ex</div>${cell('ee')}${cell('ec')}<div class="h">Buy inputs with Chaos</div>${cell('ce')}${cell('cc')}</div><p class="small mute" style="margin-top:8px">Best mix (cheapest market per input, best market per output): ${isFinite(c.M.mix) ? `<b class="${cls(c.M.mix)}">${pct(c.M.mix)}</b>` : '—'}</p>`;
    }
  }
}

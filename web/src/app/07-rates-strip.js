/* ---------- rates strip ---------- */
function renderRates() {
  const r = st.rates;
  $('#rates').innerHTML = `
 <label class="rate">${icon(CHI, 24)} 1 Chaos = <input data-b="r|c" value="${esc(r.c)}" inputmode="decimal" aria-label="Exalted per Chaos"> ${icon(EXI, 24)} Ex</label>
 <button class="btn sm ghost" data-act="link" aria-pressed="${!r.linked}" title="Use a different rate when buying Chaos">${r.linked ? 'Same rate both ways' : 'Buy/sell rates differ'}</button>
 ${r.linked ? '' : `<label class="rate">Buying 1 Chaos costs <input data-b="r|cBuy" value="${esc(r.cBuy)}" placeholder="${esc(r.c)}" inputmode="decimal"> Ex</label>`}
 <label class="rate">${icon(DVI, 24)} 1 Divine = <input data-b="r|divC" value="${esc(r.divC)}" inputmode="decimal" aria-label="Chaos per Divine"> Chaos = <input data-b="r|divEx" value="${esc(r.divEx)}" placeholder="opt." inputmode="decimal" aria-label="Exalted per Divine (optional)"> Ex</label>
 <span class="tri" id="tri"></span>
 <span class="rate">Show in <span class="seg">${['ex', 'c', 'div'].map(u => `<button data-act="unit" data-u="${u}" aria-pressed="${st.unit === u}">${u === 'ex' ? 'Exalted' : u === 'c' ? 'Chaos' : 'Divine'}</button>`).join('')}</span></span>
 <label class="rate">Trade size <input data-b="s|bank" value="${esc(st.bank)}" inputmode="decimal" style="width:70px"><select data-b="s|bankU" style="width:auto;min-height:36px;padding:4px 6px">${['ex', 'c', 'div'].map(u => `<option value="${u}" ${st.bankU === u ? 'selected' : ''}>${u}</option>`).join('')}</select></label>`;
  calcRates();
}
function calcRates() {
  const r = R(),
    dc = num(st.rates.divC),
    de = num(st.rates.divEx),
    t = $('#tri');
  if (dc > 0 && de > 0 && r.s > 0) {
    const a = (dc * r.s) / de,
      b = de / (r.b * dc);
    const m = Math.max(a, b);
    t.innerHTML = `Triangle Ex→Div→Chaos→Ex <b class="${cls(a)}">${pct(a)}</b> · reverse <b class="${cls(b)}">${pct(b)}</b>`;
    t.style.borderColor = m > 1.002 ? 'var(--okb)' : '';
  } else t.innerHTML = 'Add Divine in Ex to check the Ex/Chaos/Div triangle';
}

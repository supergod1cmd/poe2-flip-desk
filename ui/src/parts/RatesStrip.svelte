<!-- Rates strip: Chaos and Divine rates, the Ex/Chaos/Div triangle, display unit and trade size. -->
<script lang="ts">
  import { CHI, DVI, EXI, cls, num, pct } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { bnd, bsel } from '../lib/bind';
  import Icon from './Icon.svelte';

  const r = $derived((void app.ver, app.st.rates));
  const tri = $derived.by(() => {
    void app.ver;
    const R = app.desk.R(),
      dc = num(app.st.rates.divC),
      de = num(app.st.rates.divEx);
    if (dc > 0 && de > 0 && R.s > 0) {
      const a = (dc * R.s) / de,
        b = de / (R.b * dc);
      return { a, b, hot: Math.max(a, b) > 1.002 };
    }
    return null;
  });
  const UNITS: [string, string][] = [
    ['ex', 'Exalted'],
    ['c', 'Chaos'],
    ['div', 'Divine']
  ];
  function link() {
    app.st.rates.linked = !app.st.rates.linked;
    app.changed();
  }
  function unit(u: any) {
    app.st.unit = u;
    app.changed();
  }
</script>

<div class="rates">
  <div class="in" id="rates">
    <label class="rate"
      ><Icon it={CHI} z={24} /> 1 Chaos = <input {...bnd('r|c')} inputmode="decimal" aria-label="Exalted per Chaos" />
      <Icon it={EXI} z={24} /> Ex</label
    >
    <button class="btn sm ghost" aria-pressed={!r.linked} title="Use a different rate when buying Chaos" onclick={link}
      >{r.linked ? 'Same rate both ways' : 'Buy/sell rates differ'}</button
    >
    {#if !r.linked}<label class="rate"
        >Buying 1 Chaos costs <input {...bnd('r|cBuy')} placeholder={String(r.c ?? '')} inputmode="decimal" /> Ex</label
      >{/if}
    <label class="rate"
      ><Icon it={DVI} z={24} /> 1 Divine = <input {...bnd('r|divC')} inputmode="decimal" aria-label="Chaos per Divine" /> Chaos =
      <input {...bnd('r|divEx')} placeholder="opt." inputmode="decimal" aria-label="Exalted per Divine (optional)" /> Ex</label
    >
    <span class="tri" id="tri" style:border-color={tri?.hot ? 'var(--okb)' : null}
      >{#if tri}Triangle Ex→Div→Chaos→Ex <b class={cls(tri.a)}>{pct(tri.a)}</b> · reverse
        <b class={cls(tri.b)}>{pct(tri.b)}</b>{:else}Add Divine in Ex to check the Ex/Chaos/Div triangle{/if}</span
    >
    <span class="rate"
      >Show in <span class="seg"
        >{#each UNITS as [u, l] (u)}<button aria-pressed={app.st.unit === u} onclick={() => unit(u)}>{l}</button>{/each}</span
      ></span
    >
    <label class="rate"
      >Trade size <input {...bnd('s|bank')} inputmode="decimal" style="width:70px" /><select
        {...bsel('s|bankU')}
        style="width:auto;min-height:36px;padding:4px 6px"
        >{#each ['ex', 'c', 'div'] as u (u)}<option value={u} selected={app.st.bankU === u}>{u}</option>{/each}</select
      ></label
    >
  </div>
</div>

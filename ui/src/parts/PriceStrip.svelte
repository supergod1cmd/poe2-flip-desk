<!-- Price strip (every tab): Divine/Chaos/Exalted rates, and three items priced in each. -->
<script lang="ts">
  import { CHI, DVI, EXI, num, pxPf } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import Icon from './Icon.svelte';

  const T: [string, string][] = [
    ['orb-of-annulment', 'Orb of Annulment'],
    ['fracturing-orb', 'Fracturing Orb'],
    ['omen-of-whittling', 'Omen of Whittling']
  ];
  const P = $derived.by(() => {
    void app.ver;
    const d = app.desk;
    const dEx = d.divEx(),
      cEx = d.R().s,
      dC = num(app.st.rates.divC) > 0 ? num(app.st.rates.divC) : dEx / cEx;
    const U: [any, number][] = [
      [DVI, dEx > 0 ? dEx : NaN],
      [CHI, cEx > 0 ? cEx : NaN],
      [EXI, 1]
    ];
    const a = (
      [
        [DVI, CHI, dC],
        [DVI, EXI, dEx],
        [CHI, EXI, cEx]
      ] as [any, any, number][]
    ).filter(r => r[2] > 0);
    const b = T.map(([id, n]) => ({ id, n, e: d.pxEx(id), it: d.item(id) || { id, name: n } })).filter(x => x.e > 0);
    return { U, a, b };
  });
</script>

{#if P.a.length}<div class="pxc a">
    {#each P.a as [f, t, v]}<div class="pxr">
        <span><Icon it={f} z={26} /><b>1</b></span><span class="ar">→</span><span class="v"><b>{pxPf(v)}</b><Icon it={t} z={26} /></span>
      </div>{/each}
  </div>{/if}{#if P.b.length}<div class="pxc b">
    {#each P.b as x (x.id)}<div class="pxr" title={x.n}>
        <span><Icon it={x.it} z={26} /></span>{#each P.U as [ic, per]}{#if per > 0}<span class="v"><b>{pxPf(x.e / per)}</b><Icon it={ic} z={26} /></span
            >{:else}<span></span>{/if}{/each}
      </div>{/each}
  </div>{/if}

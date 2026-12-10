<!-- Where the Arbitrage, Flip and "To check" lists come from: GGG's hourly trades, how old, and a button to update. -->
<script lang="ts">
  import { ago } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { gg } from '../lib/gg.svelte';
  const G = $derived((void gg.ver, { t: gg.data.t, league: gg.data.league, nH: Object.keys(gg.data.hours).length }));
  const win = $derived(app.info?.platform === 'windows');
  function now() {
    gg.wanted = true;
    gg.update(true);
  }
</script>

<div class="small dim ggline">
  {#if gg.busy}{gg.msg}{:else if G.nH}GGG hourly trades, {G.league || ''}, last {G.nH} h · updated {ago(G.t, Math.max(app.clock, Date.now()))}{#if win}{' · '}<button
        class="linkb"
        onclick={now}>update</button
      >{/if}{:else if win}<button class="linkb" onclick={now}>Load GGG hourly data</button> (about 40 MB the first time){:else}GGG's hourly data loads in
    the desktop app on Windows.{/if}{#if gg.msg && !gg.busy}{' · '}<span style="color:var(--warn)">{gg.msg}</span>{/if}
</div>

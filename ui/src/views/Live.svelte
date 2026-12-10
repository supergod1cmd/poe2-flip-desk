<!-- Currency Desk: read the Currency Exchange with one hotkey and confirm each reading, then
     Overview (what to check, and the best from your readings) · Arbitrage · Flips · Recipes. -->
<script lang="ts">
  import { app, type Sub } from '../lib/app.svelte';
  import { live } from '../lib/live.svelte';
  import LiveBar from '../parts/LiveBar.svelte';
  import Proposal from '../parts/Proposal.svelte';
  import Overview from '../parts/Overview.svelte';
  import Boards from '../parts/Boards.svelte';
  import MarketMaking from '../parts/MarketMaking.svelte';
  import Recipes from '../parts/Recipes.svelte';

  const TABS: [Sub, string][] = [
    ['overview', 'Overview'],
    ['arbitrage', 'Arbitrage'],
    ['flips', 'Flips'],
    ['recipes', 'Recipes']
  ];
</script>

<section class="view" id="v-live">
  <LiveBar />
  <div id="liveProps">{#each live.pending as p (p.pid)}<Proposal {p} />{/each}</div>
  <div class="ltabs seg" id="liveTabs">
    {#each TABS as [k, l] (k)}<button aria-pressed={app.sub === k} onclick={() => app.goSub(k)}>{l}</button>{/each}
  </div>
  {#if app.sub === 'overview'}<div id="liveOverview"><Overview /></div>{:else if app.sub === 'arbitrage'}<div id="liveMM"><MarketMaking /></div>{:else if app.sub === 'flips'}<div
      id="liveFlips"
    >
      <Boards />
    </div>{:else}<Recipes />{/if}
</section>

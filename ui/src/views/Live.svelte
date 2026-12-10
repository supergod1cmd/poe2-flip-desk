<!-- Live: read the Currency Exchange with one hotkey, confirm each reading, and see the best flips and market making. -->
<script lang="ts">
  import { app } from '../lib/app.svelte';
  import { live } from '../lib/live.svelte';
  import LiveBar from '../parts/LiveBar.svelte';
  import Proposal from '../parts/Proposal.svelte';
  import Boards from '../parts/Boards.svelte';
  import MarketMaking from '../parts/MarketMaking.svelte';

  const tab = $derived((void app.ver, app.st.liveTab === 'mm' ? 'mm' : 'flips'));
  function setTab(v: string) {
    app.st.liveTab = v;
    app.changed();
  }
</script>

<section class="view" id="v-live">
  <LiveBar />
  <div id="liveProps">{#each live.pending as p (p.pid)}<Proposal {p} />{/each}</div>
  <div class="ltabs seg" id="liveTabs">
    <button aria-pressed={tab === 'flips'} onclick={() => setTab('flips')}>Flips</button><button aria-pressed={tab === 'mm'} onclick={() => setTab('mm')}
      >Market making</button
    >
  </div>
  <div id="liveFlips" hidden={tab !== 'flips'}>{#if tab === 'flips'}<Boards />{/if}</div>
  <div id="liveMM" hidden={tab !== 'mm'}>{#if tab === 'mm'}<MarketMaking />{/if}</div>
</section>

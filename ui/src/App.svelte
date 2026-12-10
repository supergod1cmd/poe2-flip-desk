<!-- The window: header, rates strip, the current tab, the dialog and toasts. -->
<script lang="ts">
  import { app } from './lib/app.svelte';
  import { applySkin } from './lib/looks.svelte';
  import Header from './parts/Header.svelte';
  import RatesStrip from './parts/RatesStrip.svelte';
  import Modal from './parts/Modal.svelte';
  import Toast from './parts/Toast.svelte';
  import Data from './views/Data.svelte';
  import Recipes from './views/Recipes.svelte';
  import Reforge from './views/Reforge.svelte';
  import Gems from './views/Gems.svelte';
  import Trends from './views/Trends.svelte';
  import Links from './views/Links.svelte';
  import Live from './views/Live.svelte';
  import Arbitrage from './views/Arbitrage.svelte';
  import Flip from './views/Flip.svelte';
  import { live } from './lib/live.svelte';
  import { updates, closeHandshake } from './lib/updates.svelte';
  import UpdateBar from './parts/UpdateBar.svelte';

  let err = $state('');
  app
    .boot()
    .then(() => {
      applySkin(false);
      live.start();
      updates.start();
      closeHandshake();
    })
    .catch(e => (err = String(e)));
  $effect(() => {
    document.body.dataset.view = app.view;
  });
</script>

<div id="root">
  {#if err}<main><p class="neg">PoE2 Flip Desk could not start: {err}</p></main>
  {:else if app.ready}
    <Header />
    <RatesStrip />
    <main>
      {#if app.view === 'live'}<Live />{:else if app.view === 'arbitrage'}<Arbitrage />{:else if app.view === 'flip'}<Flip />{:else if app.view === 'data'}<Data />{:else if app.view === 'recipes'}<Recipes />{:else if app.view === 'reforge'}<Reforge />{:else if app.view === 'gems'}<Gems />{:else if app.view === 'trends'}<Trends />{:else if app.view === 'links'}<Links />{/if}
    </main>
    <UpdateBar />
    <Modal />
    <Toast />
  {/if}
</div>

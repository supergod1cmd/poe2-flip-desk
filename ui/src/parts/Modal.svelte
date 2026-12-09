<!-- The dialog frame: one dialog at a time; Escape or a click outside closes it. -->
<script lang="ts">
  import { app } from '../lib/app.svelte';
  let dlg: HTMLDivElement | undefined = $state();
  $effect(() => {
    if (app.modal && dlg) {
      const f = dlg.querySelector<HTMLElement>('input,select,button');
      f?.focus();
    }
  });
</script>

<svelte:window onkeydown={e => e.key === 'Escape' && app.modal && app.close()} />
<div class="modal" id="modal" hidden={!app.modal} role="presentation" onclick={e => e.target === e.currentTarget && app.close()}>
  <div class={'dlg' + (app.modal?.wide ? ' wide' : '')} id="dlg" role="dialog" aria-modal="true" bind:this={dlg}>
    {#if app.modal}{@const C = app.modal.comp}<C {...app.modal.props ?? {}} />{/if}
  </div>
</div>

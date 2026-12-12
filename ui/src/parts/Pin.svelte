<!-- ★ Pins a market, a flip or a recipe: it stays at the top of its tab (even when it doesn't pay) and is listed on
     Overview. -->
<script lang="ts">
  import { isPinned, togglePin } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  let { k, name }: { k: string; name: string } = $props();
  const on = $derived((void app.ver, isPinned(app.desk, k)));
  function click(e: Event) {
    e.stopPropagation();
    togglePin(app.desk, k);
    app.changed();
  }
</script>

<button
  class={'pin' + (on ? ' on' : '')}
  aria-pressed={on}
  aria-label={(on ? 'Unpin ' : 'Pin ') + name}
  title={on ? 'Pinned: at the top of this list and on Overview. Click to unpin.' : 'Pin: keep it at the top of this list and on Overview'}
  onclick={click}>{on ? '★' : '☆'}</button
>

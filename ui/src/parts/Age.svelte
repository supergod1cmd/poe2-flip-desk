<!-- How old a price is: fresh (< 15 min), aging (< 1 h), stale, or "typed". -->
<script lang="ts">
  import { age } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  let { t, typed = false }: { t: number | undefined; typed?: boolean } = $props();
  const k = $derived(!t ? 'none' : app.clock - t < 15 * 60e3 ? 'fresh' : app.clock - t < 60 * 60e3 ? 'aging' : 'stale');
</script>

{#if typed && !t}<span class="age none">typed</span>{:else}<span class="age {k}">{t ? age(t, Math.max(app.clock, Date.now())) : '—'}</span>{/if}

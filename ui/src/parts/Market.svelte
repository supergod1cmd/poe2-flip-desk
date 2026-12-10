<!-- One market's ratio box(es): buy only, or buy and sell when "spread" is on. -->
<script lang="ts">
  import { app } from '../lib/app.svelte';
  import RatioBox from './RatioBox.svelte';
  let { it, m }: { it: any; m: 'ex' | 'c' | 'div' } = $props();
  const spread = $derived((void app.ver, !!app.st.spread));
</script>

{#if spread}<RatioBox {it} {m} k="b" lab="buy" /><RatioBox {it} {m} k="s" lab="sell" />{:else}<RatioBox {it} {m} k="b" />{/if}

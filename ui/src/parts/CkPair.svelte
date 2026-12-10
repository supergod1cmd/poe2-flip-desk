<!-- One market of the Arbitrage list: the item, priced in Exalted, Chaos or Divine. -->
<script lang="ts">
  import type { ArbIdea } from '@pfd/core';
  import Icon from './Icon.svelte';
  let { a, z = 24 }: { a: ArbIdea; z?: number } = $props();
</script>

<span class="it"
  ><Icon it={a.X.it || a.X} {z} /><span class="gold">/</span><Icon it={a.Q.it || a.Q} {z} /><span class="nm"
    >{a.X.name} <span class="dim">in {a.Q.name.replace(/ Orb$/, '')}</span></span
  ></span
>

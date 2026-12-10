<!-- One chain of the Flip list: the currencies in order, back to the one it starts with. -->
<script lang="ts">
  import type { FlipIdea } from '@pfd/core';
  import Icon from './Icon.svelte';
  let { f, z = 22, names = true }: { f: FlipIdea; z?: number; names?: boolean } = $props();
</script>

<span class="ckchain"
  >{#each f.path as c, i (i)}{#if i}<span class="gold">→</span>{/if}<span class="ckc" title={c.name}
      ><Icon it={c.it || c} {z} />{#if names && i > 0 && i < f.path.length - 1}<span class="small">{c.name}</span>{/if}</span
    >{/each}</span
>

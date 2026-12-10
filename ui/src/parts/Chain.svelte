<!-- A route drawn as amounts and arrows: 30 Ex → buy → 12 X → sell → 4 Chaos → swap → 32 Ex. -->
<script lang="ts">
  import { BI, fnum } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import Icon from './Icon.svelte';
  let { r, it, z = 18 }: { r: any; it: any; z?: number } = $props();
  const vb = $derived(r.kind === 'now' ? ['buy', 'sell'] : ['order', 'order']);
  const c = $derived(r.ch);
  const bi = (m: any) => BI(app.desk, m);
</script>

{#snippet pill(q: number, ic: any)}<span class="cq" title={ic.name}><Icon it={ic} {z} /><b>{fnum(q, 0)}</b></span>{/snippet}
{#snippet ar(v: string)}<span class="ca"><i>{v}</i></span>{/snippet}
<span class="chain"
  >{@render pill(c.k, bi(r.A))}{@render ar(vb[0])}{@render pill(c.n, it)}{@render ar(vb[1])}{@render pill(c.m, bi(r.B))}{#if r.A !== r.B}{#if r.cv.via}{@render ar(
        'swap'
      )}{@render pill(c.v, bi(r.cv.via))}{/if}{@render ar('swap')}{@render pill(c.q, bi(r.A))}{/if}</span
>

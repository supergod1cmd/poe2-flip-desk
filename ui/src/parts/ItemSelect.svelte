<!-- Every item, grouped, as a <select>. -->
<script lang="ts">
  import { GROUPS } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  let { value = $bindable(), ...rest }: { value: string; [k: string]: unknown } = $props();
  const groups = $derived(
    (void app.ver,
    GROUPS.map(g => ({ g, l: app.st.items.filter((i: any) => (GROUPS.includes(i.group) ? i.group : 'Custom') === g) })).filter(x => x.l.length))
  );
</script>

<select bind:value {...rest}
  >{#each groups as { g, l } (g)}<optgroup label={g}>{#each l as i (i.id)}<option value={i.id}>{i.name}</option>{/each}</optgroup>{/each}</select
>

<!-- An item picture (from the app's picture cache), your own uploaded picture, or the item's first letter. -->
<script lang="ts">
  import { iconAddr, iconLetter, ownPicture } from '@pfd/core';
  import { iconSrc } from '../lib/api';
  let { it, z = 30 }: { it: any; z?: number } = $props();
  const own = $derived(ownPicture(it?.icon));
  const addr = $derived(own ? '' : iconAddr(it));
  let failed = $state(false);
  $effect(() => {
    void addr;
    failed = false;
  });
  const sz = $derived('--z:' + z + 'px');
  const b = $derived(it?.badge);
</script>

<span class="icw" style={sz}
  >{#if own}<img class="ic" style={sz} src={own} alt="" />{:else if addr}<img
      class="ic"
      style={sz}
      src={iconSrc(addr)}
      alt=""
      loading="lazy"
      hidden={failed}
      onerror={() => (failed = true)}
    /><span class="ic l" style={sz} hidden={!failed}>{iconLetter(it?.name)}</span>{:else}<span class="ic l" style={sz}
      >{iconLetter(it?.name)}</span
    >{/if}{#if b === 'G' || b === 'P'}<b class="bd bd-{b}">{b}</b>{/if}</span
>

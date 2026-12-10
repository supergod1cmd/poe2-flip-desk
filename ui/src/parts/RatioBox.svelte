<!-- One exchange ratio box: [picture] I want : I have [picture], exactly like the game's Market Ratio.
     m = the market (ex, c, div), k = b (what you pay buying) or s (what you get selling). -->
<script lang="ts">
  import { CHID, DVID, EXID, ago, buyPair, curItem, num, sellPair, tidy } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { bnd } from '../lib/bind';
  import Icon from './Icon.svelte';

  let { it, m, k, lab = '' }: { it: any; m: 'ex' | 'c' | 'div'; k: 'b' | 's'; lab?: string } = $props();

  const v = $derived.by(() => {
    void app.ver;
    void app.clock;
    const d = app.desk;
    const a = (it.r && it.r[m] && it.r[m][k]) || ['', '', ''];
    const cur = curItem(d, m),
      buy = k === 'b';
    const L = buy ? it : cur,
      Rr = buy ? cur : it;
    const rf = d.refEx(it),
      rfP = rf > 0 ? (m === 'ex' ? rf : m === 'div' ? rf / d.divEx() : rf / d.R().m) : NaN;
    const ph =
      k === 's'
        ? (() => {
            const b = d.pair(it, m, 'b');
            return b ? [tidy(b.h), tidy(b.w)] : rfP > 0 ? sellPair(rfP).slice(0, 2) : ['', ''];
          })()
        : rfP > 0 && it.id !== (m === 'ex' ? EXID : m === 'div' ? DVID : CHID)
          ? buyPair(rfP).slice(0, 2)
          : ['', ''];
    const tsv = it.ts && it.ts[m + k],
      srcv = it.src && it.src[m + k];
    const tip =
      `I want ${L.name} : I have ${Rr.name}` +
      (tsv
        ? ` · ${srcv === 'typed' ? 'typed' : srcv === 'market' ? 'Market Ratio read' : 'read from the exchange'} ${ago(tsv)}`
        : rfP > 0 && !(num(a[0]) > 0)
          ? ' · grey = hourly price (poe.ninja)'
          : '');
    return { L, Rr, ph, tip, scanned: !!tsv && srcv !== 'typed' };
  });
  const key = $derived(`x|${it.id}|${m}|${k}|`);
</script>

<div class={'rx' + (v.scanned ? ' scanned' : '')} title={v.tip}>
  {#if lab}<span class="rl">{lab}</span>{/if}<Icon it={v.L} z={22} /><input
    {...bnd(key + '0')}
    placeholder={v.ph[0]}
    inputmode="decimal"
    aria-label={'I want ' + v.L.name}
  /><span class="co">:</span><input {...bnd(key + '1')} placeholder={v.ph[1]} inputmode="decimal" aria-label={'I have ' + v.Rr.name} /><Icon
    it={v.Rr}
    z={22}
  />
</div>

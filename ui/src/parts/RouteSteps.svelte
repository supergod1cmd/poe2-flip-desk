<!-- The exact trades of a route, in whole items, within your trade size (or the size you set) and the listed stock. -->
<script lang="ts">
  import { BNAME, cls, fnum, pct, rIn, rOut, thinL, walkTxt } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  let { r, it }: { r: any; it: any } = $props();
  const c = $derived(r.ch);
  const A = $derived(BNAME[r.A as 'ex']),
    B = $derived(BNAME[r.B as 'ex']);
  const n0 = (v: number) => fnum(v, 0);
  const money = (v: number, s?: boolean) => app.desk.money(v, s);
</script>

<ol class="steps">
  {#if r.kind === 'now'}
    <li>
      Buy <b>{n0(c.n)} {it.name}</b> for <b>{n0(c.k)} {A}</b>
      <span class="dim"
        >— at {walkTxt(r.buyL, c.n, false)}{#if c.ai > 0}{' '}· set your ratio to {rIn(r.buyL[c.ai][0])} to fill all{/if}</span
      >{#if isFinite(r.buyL[0][1])}<div class="small dim">{n0(r.buyL[0][1])} listed at the best price</div>{/if}
    </li>
    <li>
      Sell the <b>{n0(c.n)}</b> for <b>{n0(c.m)} {B}</b> <span class="dim">— at {walkTxt(r.sellL, c.n, true)}</span>{#if c.bi > 0}<div class="tline">
          ⚠ The best sell price only takes {n0(r.sellL[0][1])} — the rest goes at a lower price.
        </div>{:else if thinL(r.sellL)}<div class="tline">
          ⚠ Only {n0(r.sellL[0][1])} wanted at {rOut(r.sellL[0][0])}; next is {rOut(r.sellL[1][0])}. It can vanish before you sell.
        </div>{/if}
    </li>
  {:else}
    <li>
      Place a buy order: <b>{n0(c.n)} {it.name}</b> for <b>{n0(c.k)} {A}</b> <span class="dim">— at {rIn(r.pb)}, then wait</span>
      <div class="small dim">
        {isFinite(r.aheadB) ? n0(r.aheadB) + ' already wanted at this price — you queue behind them' : 'stock at this price not read'}
      </div>
      {#if r.thinB}<div class="tline">⚠ Thin: next price is {rIn(r.nextB[0])} — this one may not last.</div>{/if}
    </li>
    <li>
      Place a sell order: the <b>{n0(c.n)}</b> for <b>{n0(c.m)} {B}</b> <span class="dim">— at {rOut(r.ps)}, then wait</span>
      <div class="small dim">
        {isFinite(r.aheadS) ? n0(r.aheadS) + ' already for sale at this price — you queue behind them' : 'stock at this price not read'}
      </div>
      {#if r.thinS}<div class="tline">⚠ Thin: next price is {rOut(r.nextS[0])} — this one may not last.</div>{/if}
    </li>
  {/if}
  {#if r.A !== r.B}<li>
      {#if r.cv.via}Swap <b>{n0(c.m)} {B}</b> for <b>{n0(c.v)} {BNAME[r.cv.via as 'ex']}</b>, then those for <b>{n0(c.q)} {A}</b>
        <span class="dim">(better than swapping directly)</span>{:else}Swap <b>{n0(c.m)} {B}</b> for <b>{n0(c.q)} {A}</b>{/if}
    </li>{/if}
</ol>
<p class="small" style="margin:6px 0 0">
  {n0(c.k)}
  {A} in, {n0(c.q)}
  {A} out: <b class={cls(c.g)}>{c.q - c.k >= 0 ? '+' : ''}{n0(c.q - c.k)} {A}</b> — whole items, {r.manual ? (r.capped ? 'all the listed stock (less than the size you set)' : 'at the size you set') : 'within your trade size and the listed stock'}{#if r.mx && Math.abs(
      r.mx - c.g
    ) > 0.0005}{' '}<span class="dim">({pct(r.mx)} at the best prices alone)</span>{/if}.
</p>
<p class="small mute" style="margin:4px 0 0">
  Gold: {#if isFinite(r.gold)}<b>{fnum(r.gold, 0)}</b> in exchange fees → <b class={r.pg > 0 ? 'pos' : 'neg'}>{money(r.pg, true)}</b> per 1,000 gold{:else}a
    fee is missing for one of these items — add it on the Data tab{/if}
</p>

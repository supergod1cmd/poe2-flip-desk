<!-- Currency Desk → Flips: every currency you have read with the best way to flip it, at your trade size or the size
     you set for that flip with − / +. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { BASES, BNAME, cls, flipLadder, fnum, liveRows, pct, routeLine, type Chain as Size } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { live } from '../lib/live.svelte';
  import Icon from './Icon.svelte';
  import Age from './Age.svelte';
  import Kbd from './Kbd.svelte';
  import Chain from './Chain.svelte';
  import RouteSteps from './RouteSteps.svelte';
  import RatioBox from './RatioBox.svelte';
  import Pin from './Pin.svelte';

  // The table does not redraw while you type in it (as 1.0.x): it catches up when you leave the box. Buttons
  // (sort, − / +) redraw at once.
  let box: HTMLDivElement | undefined = $state();
  let typing = $state(false);
  let ver = $state(0);
  $effect(() => {
    void app.ver;
    void app.clock;
    if (!typing) untrack(() => ver++);
  });
  const D = $derived.by(() => {
    void ver;
    const d = app.desk;
    // each flip's − / + steps (sizes that pay after rounding, each at least 25% more profit)
    return { rows: liveRows(d).map(x => ({ ...x, lad: x.br.pick ? flipLadder(d, x.br.pick) : [] })), bank: d.bankEx() };
  });
  const money = (v: number, s?: boolean) => app.desk.money(v, s);
  /** − / + : the next smaller or bigger size on the steps; 0 goes back to your trade size */
  function size(id: string, lad: Size[], n: number, dl: number) {
    app.st.flipN = app.st.flipN || {};
    const x = dl < 0 ? lad.filter(c => c.n < n).pop() : dl > 0 ? lad.find(c => c.n > n) : null;
    if (x) app.st.flipN[id] = x.n;
    else if (!dl) delete app.st.flipN[id];
    else return;
    app.changed();
  }
  const costEx = (p: any) => (p.ch ? p.ch.k * (p.A === 'ex' ? 1 : app.desk.exPer(p.A, 'sell')) : NaN);
  function toggle(id: string) {
    app.st.open['L' + id] = !app.st.open['L' + id];
    app.changed(false);
  }
  function set(k: string, v: any) {
    app.st[k] = v;
    app.changed();
  }
</script>

{#snippet sz(p: any, it: any, lad: Size[])}{@const c = p.ch}{@const cost = costEx(p)}{@const over = cost > D.bank * 1.05}<div
    class={'mmsz' + (over ? ' over' : '')}
  >
    <button
      class="pm"
      disabled={!lad.some(x => x.n < c.n)}
      aria-label="Smaller flip"
      title="Next smaller size that still makes money"
      onclick={e => {
        e.stopPropagation();
        size(it.id, lad, c.n, -1);
      }}>−</button
    ><span
      >buy <b>{fnum(c.n, 0)}</b> for {fnum(c.k, 0)}
      {BNAME[p.A as keyof typeof BNAME]}{#if p.A !== 'ex'}{' '}≈ {money(cost)}{/if}</span
    ><button
      class="pm"
      disabled={!lad.some(x => x.n > c.n)}
      aria-label="Bigger flip"
      title="Next bigger size that makes more"
      onclick={e => {
        e.stopPropagation();
        size(it.id, lad, c.n, 1);
      }}>+</button
    >{#if p.manual}<button
        class="linkb"
        title="Go back to your trade size"
        onclick={e => {
          e.stopPropagation();
          size(it.id, lad, c.n, 0);
        }}>auto</button
      >{/if}{#if p.capped}<span title="The listed stock runs out before the size you set"> · all the listed stock</span>{/if}{#if over}<span>
        · over your trade size</span
      >{/if}
  </div>{/snippet}
{#snippet blk(r: any, it: any, lab: string)}<div class="rblk">
    <div class="rh">
      <b>{lab}</b>{#if r}{' '}<span class="margin {cls(r.m)}">{pct(r.m)}</span>{:else}{' '}<span class="small dim">needs more prices</span>{/if}
    </div>
    {#if r}<div class="small mute">{routeLine(r)}</div>
      <div style="margin:8px 0 4px"><Chain {r} {it} z={24} /></div>
      <RouteSteps {r} {it} />{/if}
  </div>{/snippet}

<div
  bind:this={box}
  onfocusin={e => (typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement)}
  onfocusout={e => {
    if (!(e.relatedTarget instanceof Node && box?.contains(e.relatedTarget))) setTimeout(() => (typing = false), 0);
  }}
>
  <div class="lhrow">
    <h2 class="lh">Currencies</h2>
    <span class="sp"></span><span class="small mute">Sort by</span><span class="seg"
      ><button aria-pressed={app.st.liveSort !== 'g'} onclick={() => set('liveSort', 'm')}>Margin</button><button
        aria-pressed={app.st.liveSort === 'g'}
        onclick={() => set('liveSort', 'g')}>Per gold</button
      ></span
    ><button class="btn sm" aria-pressed={!!app.st.onlyPos} style="margin-left:6px" onclick={() => set('onlyPos', !app.st.onlyPos)}
      >Only profitable</button
    >
  </div>
  {#if D.rows.length}
    <div class="scroll">
      <table class="stack lt">
        <thead
          ><tr
            ><th>Currency</th><th>Best way</th><th class="n">Margin</th><th class="n" title="Profit for every 1,000 gold of exchange fees"
              >Per 1k gold</th
            ><th class="n">Updated</th><th></th></tr
          ></thead
        >
        <tbody>
          {#each D.rows as { it, br, lad } (it.id)}
            {@const p = br.pick as any}
            {@const o = !!app.st.open['L' + it.id]}
            <tr class="lrw" onclick={() => toggle(it.id)}
              ><td class="first"
                ><div class="pinrow"><Pin k={'F:' + it.id} name={it.name} /><div class="it"><Icon {it} z={26} /><div class="nm">{it.name}</div></div></div></td
              ><td data-l="Best way" class="small"
                >{#if p}<div class="bw"><span class="kind {p.kind}">{p.kind === 'now' ? 'now' : 'orders'}</span><Chain r={p} {it} z={18} /></div
                  >{#if p.ch}{@render sz(p, it, lad)}{/if}{:else}<span class="dim">needs a buy and a sell price</span>{/if}</td
              ><td class="n" data-l="Margin"
                >{#if p}<span class="margin {cls(p.m)}">{pct(p.m)}</span>{#if p.warn}{' '}<span
                      class="tw"
                      title="Little stock at the best price — open for details">⚠</span
                    >{/if}{/if}</td
              ><td class="n" data-l="Per 1k gold"
                >{#if p}{#if isFinite(p.pg)}<span class={p.pg > 0 ? 'pos' : 'neg'}>{money(p.pg, true)}</span>{:else}<span class="small dim"
                      >fee?</span
                    >{/if}{/if}</td
              ><td class="n" data-l="Updated">{#if p}<Age t={p.t} typed={!p.t} />{/if}</td><td class="n"
                ><span class="tog" aria-hidden="true">{o ? '▴' : '▾'}</span></td
              ></tr
            >
            {#if o}<tr class="det"
                ><td colspan="6"
                  ><div class="rgrid">{@render blk(br.now, it, 'Right now')}{@render blk(br.ord, it, 'With orders')}</div>
                  <div class="small mute" style="margin-top:14px">
                    Saved prices, I want : I have — “buy” is the best Available, “sell” the best Competing. Change any that are wrong.
                  </div>
                  <div class="emks">
                    {#each BASES as [m, n] (m)}<div class="emk">
                        <div class="small mute">{n}</div>
                        <RatioBox {it} {m} k="b" lab="buy" /><RatioBox {it} {m} k="s" lab="sell" />
                      </div>{/each}
                  </div></td
                ></tr
              >{/if}
          {/each}
        </tbody>
      </table>
    </div>
    <p class="small dim" style="margin-top:6px">
      <b>now</b> fills at once from listed orders · <b>orders</b> means placing a buy and a sell order and waiting · whole items, within your trade
      size and the listed stock · ⚠ little stock at the best price · <b>per 1k gold</b>: profit for every 1,000 gold the exchange charges (fees per
      item received; “fee?” = a fee is missing on the Data tab)
    </p>
  {:else}<p class="mute empty">
      {#if live.mode === 'app'}Nothing yet. In game, put a currency against Exalted, Chaos or Divine, point at the Market Ratio and press <Kbd
          keys={live.hot || app.st.scan.hotkey}
        />.{:else}Currencies you read appear here with the best way to flip each.{/if}
    </p>{/if}
</div>

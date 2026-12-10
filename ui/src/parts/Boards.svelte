<!-- Live → Flips: every currency you have read with the best way to flip it, the recipes that pay, and trade ideas
     to check from GGG's hourly data. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { BASES, cls, liveRecRows, liveRows, pct, routeLine } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { live } from '../lib/live.svelte';
  import Icon from './Icon.svelte';
  import Age from './Age.svelte';
  import Kbd from './Kbd.svelte';
  import Chain from './Chain.svelte';
  import RouteSteps from './RouteSteps.svelte';
  import RatioBox from './RatioBox.svelte';
  import ToCheck from './ToCheck.svelte';

  // The table does not redraw while you type in it (as 1.0.x): it catches up when you leave it.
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
    const rows = liveRows(d);
    const all = liveRecRows(d);
    return { rows, all, good: all.filter(x => x.c.M.mix > 1.0005) };
  });
  const money = (v: number, s?: boolean) => app.desk.money(v, s);
  function toggle(id: string) {
    app.st.open['L' + id] = !app.st.open['L' + id];
    app.changed(false);
  }
  function set(k: string, v: any) {
    app.st[k] = v;
    app.changed();
  }
</script>

{#snippet side(arr: any[])}{#each arr as x, i}{#if i}<span class="dim">+</span>{/if}<span class="it" style="gap:4px"
      ><Icon it={app.desk.item(x.id) || { name: '?' }} z={26} /><span class="small">×{x.q}</span></span
    >{/each}{/snippet}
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
  onfocusin={() => (typing = true)}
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
          {#each D.rows as { it, br } (it.id)}
            {@const p = br.pick as any}
            {@const o = !!app.st.open['L' + it.id]}
            <tr class="lrw" onclick={() => toggle(it.id)}
              ><td class="first"><div class="it"><Icon {it} z={26} /><div class="nm">{it.name}</div></div></td><td data-l="Best way" class="small"
                >{#if p}<div class="bw"><span class="kind {p.kind}">{p.kind === 'now' ? 'now' : 'orders'}</span><Chain r={p} {it} z={18} /></div
                  >{:else}<span class="dim">needs a buy and a sell price</span>{/if}</td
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
  <div class="lhrow" style="margin-top:22px"><h2 class="lh">Recipes</h2><span class="sp"></span><a class="small" href="#recipes">All recipes →</a></div>
  {#if !D.good.length}<p class="small dim" style="margin:6px 0 0">
      {D.all.length
        ? `No recipe is profitable at your current prices (${D.all.length} of ${app.st.recipes.length} have every price).`
        : `No recipe has every price yet. Read the inputs and outputs of a recipe on the exchange and it appears here when it pays.`}
    </p>
  {:else}
    <div class="scroll">
      <table class="stack lt">
        <thead
          ><tr><th>Recipe</th><th class="n">Cost</th><th class="n">Margin</th><th class="n">Per 1k gold</th><th class="n">Profit / craft</th><th></th></tr
          ></thead
        >
        <tbody>
          {#each D.good as { rc, c, g } (rc.id)}<tr
              class="lrw"
              onclick={() => {
                app.st.open['r' + rc.id] = true;
                app.changed();
                app.go('recipes');
              }}
              ><td class="first"
                ><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                  {@render side(rc.inputs)}<span class="gold">→</span>{@render side(rc.outputs)}
                </div>
                <div class="nm small" style="margin-top:3px">{rc.name}</div></td
              ><td class="n" data-l="Cost">{money(c.cost)}</td><td class="n" data-l="Margin"><span class="margin {cls(c.M.mix)}">{pct(c.M.mix)}</span></td><td
                class="n"
                data-l="Per 1k gold"
                >{#if g}<span class={g.pg > 0 ? 'pos' : 'neg'}>{money(g.pg, true)}</span>{:else}<span class="small dim">fee?</span>{/if}</td
              ><td class="n" data-l="Profit / craft"><span class={cls(c.M.mix)}>{money(c.P.mix, true)}</span></td><td class="n"
                ><span class="tog" aria-hidden="true">→</span></td
              ></tr
            >{/each}
        </tbody>
      </table>
    </div>
    <p class="small dim" style="margin-top:6px">Best mix of Exalted and Chaos, from the prices you read · open one for the exact orders</p>
  {/if}
  <ToCheck />
</div>

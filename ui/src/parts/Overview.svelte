<!-- Currency Desk → Overview. GGG suggests, your hotkey confirms.
     To check: flips and recipes that pay on outside prices, each with the markets to read; once all were read in the
     last hour, the exact result from your readings. Best now: the best arbitrage, flips and recipes you read. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import {
    FRESH_MS,
    PAYS,
    addToDesk,
    ago,
    bestNow,
    flipChecks,
    freshDesk,
    ggDesk,
    pct,
    pinRows,
    recipeChecks,
    type CheckMark,
    type FlipCheck,
    type PinRow,
    type RecipeCheck
  } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { gg } from '../lib/gg.svelte';
  import { live } from '../lib/live.svelte';
  import Icon from './Icon.svelte';
  import Kbd from './Kbd.svelte';
  import CkChain from './CkChain.svelte';
  import GGLine from './GGLine.svelte';
  import Pin from './Pin.svelte';

  const PAGE = 5;
  let shownF = $state(PAGE),
    shownR = $state(PAGE);
  gg.loadCache();
  gg.want();
  function work() {
    const d = app.desk,
      now = Date.now();
    const fd = freshDesk(d, now),
      gd = ggDesk(d, gg.data);
    return {
      flips: flipChecks(d, gg.data, { now, fd }),
      recipes: recipeChecks(d, gg.data, { now, fd, gd }),
      best: bestNow(d, gg.data, { now, fd }),
      pins: pinRows(d, gg.data),
      has: Object.keys(gg.data.hours).length > 0
    };
  }
  // worked out again a moment after the desk, the hourly data or the clock changes
  let V = $state.raw(untrack(work));
  $effect(() => {
    void app.ver;
    void gg.ver;
    void app.clock;
    const t = setTimeout(() => (V = work()), 300);
    return () => clearTimeout(t);
  });
  const F = $derived.by(() => {
    void app.ver;
    const main = V.flips.filter(c => !c.idea.wide && !c.idea.overBudget);
    return { rows: app.st.ovAll ? V.flips : main, more: V.flips.length - main.length };
  });
  const money = (v: number, s?: boolean | number) => app.desk.money(v, !!s);
  const short = (n: string) => n.replace(/ Orb$/, '');
  const hot = $derived(live.hot || app.st.scan.hotkey);
  function open(sub: 'arbitrage' | 'flips' | 'recipes', key: string) {
    app.st.open[key] = true;
    app.changed(false);
    app.goSub(sub);
  }
  function openPin(p: PinRow) {
    open(p.sub, p.open);
  }
  const KIND: Record<string, [string, string]> = { arb: ['gap', 'orders'], flip: ['flip', 'now'], recipe: ['recipe', 'orders'] };
  function add(c: FlipCheck) {
    const it = addToDesk(app.desk, c.idea.path[1]);
    app.changed();
    app.toast(`${it.name} is on your desk now: read it with the hotkey`);
  }
  function showAll() {
    app.st.ovAll = !app.st.ovAll;
    app.changed();
  }
</script>

{#snippet mark(m: CheckMark)}<div class={'ckm' + (m.ok ? ' ok' : '')}>
    <span class="ckd" aria-hidden="true">{m.ok ? '✓' : '○'}</span><Icon it={m.a} z={16} /><Icon it={m.b} z={16} /><span
      >{short(m.a.name)} / {short(m.b.name)}{m.rate ? ' rate' : ''}</span
    ><span class="dim">{m.ok ? ago(m.t, Math.max(app.clock, Date.now())) : m.t ? 'last read ' + ago(m.t, Math.max(app.clock, Date.now())) : 'read this'}</span>
  </div>{/snippet}
{#snippet side(arr: any[])}{#each arr as x, i}{#if i}<span class="dim">+</span>{/if}<span class="it" style="gap:4px"
      ><Icon it={app.desk.item(x.id) || { name: '?' }} z={22} /><span class="small">×{x.q}</span></span
    >{/each}{/snippet}
{#snippet pairI(r: any)}<span class="it"
    ><Icon it={r.X} z={22} /><span class="gold">/</span><Icon it={r.Q} z={22} /><span class="nm"
      >{r.X.name} <span class="dim">in {short(r.Q.name)}</span></span
    ></span
  >{/snippet}
{#snippet flipRes(c: FlipCheck)}{#if !c.done}<span class="small dim">read the ○ markets</span
  >{:else if c.exact && (c.exact.m as number) > PAYS}<span class="margin pos">{pct(c.exact.m as number)}</span>
    <span class="kind {c.exact.kind}">{c.exact.kind === 'now' ? 'now' : 'orders'}</span>
    <div class="small"><button class="linkb" onclick={() => open('flips', 'L' + c.idea.path[1].id)}>open in Flips →</button></div>{:else}<span
      class="small"
      style="color:var(--warn)">didn't pay at your prices</span
    >{#if c.exact}<div class="small dim">{pct(c.exact.m as number)}</div>{/if}{/if}{/snippet}
{#snippet recRes(c: RecipeCheck)}{#if !c.done || !c.exact}<span class="small dim">read the ○ items</span>{:else if c.exact.M.mix > PAYS}<span
      class="margin pos">{pct(c.exact.M.mix)}</span
    >
    <div class="small"><button class="linkb" onclick={() => open('recipes', 'r' + c.rc.id)}>open in Recipes →</button></div>{:else}<span
      class="small"
      style="color:var(--warn)">didn't pay at your prices</span
    >
    <div class="small dim">{pct(c.exact.M.mix)}</div>{/if}{/snippet}

{#if V.pins.length}
  <div class="lhrow">
    <h2 class="lh">Pinned</h2>
    <span class="sp"></span><span class="small dim">at your saved prices, with how old they are</span>
  </div>
  <div class="card ovcard" id="ovPins" style="margin-bottom:18px">
    {#each V.pins as p (p.key)}{@const now = Math.max(app.clock, Date.now())}<div class="ovpin">
        <Pin k={p.key} name={p.name} /><button class="ovopen" title="Open it" onclick={() => openPin(p)}
          ><span class="kind {KIND[p.kind][1]}">{KIND[p.kind][0]}</span><span class="it"
            >{#if p.a}<Icon it={p.a} z={22} />{/if}{#if p.b}<Icon it={p.b} z={22} />{/if}<span class="nm">{p.name}</span></span
          ><span class="sp"></span>{#if p.g != null}<span class="margin {p.g > 1 ? 'pos' : 'neg'}">{pct(p.g)}</span>{#if isFinite(p.profitEx)}<span
                class="small {p.profitEx > 0 ? 'pos' : 'neg'}">{money(p.profitEx, 1)}</span
              >{/if}{:else}<span class="small dim">{p.note}</span>{/if}<span
            class="small"
            style={p.t && now - p.t < FRESH_MS ? 'color:var(--mute)' : 'color:var(--warn)'}
            title="When its oldest price was read">{p.t ? (now - p.t < FRESH_MS ? 'read ' : 'read again · ') + ago(p.t, now) : 'not read'}</span
          ></button
        >
      </div>{/each}
  </div>
{/if}

<div class="lhrow">
  <h2 class="lh">To check</h2>
  <span class="sp"></span><span class="small dim">read the markets marked ○ with <Kbd keys={hot} /> and the exact profit appears</span>
</div>
<p class="small mute" style="margin:2px 0 8px;max-width:90ch">
  Flips and recipes that pay on GGG's hourly prices (recipes use poe.ninja where GGG has no price). These are averages of trades that already happened:
  only your readings of the last hour give the real profit.
</p>

<h3 class="ovh">Flips</h3>
{#if F.rows.length}
  <div class="scroll">
    <table class="stack lt" id="ckFlips">
      <thead><tr><th>Flip</th><th class="n">Estimate</th><th>To read</th><th class="n">At your prices</th></tr></thead>
      <tbody>
        {#each F.rows.slice(0, shownF) as c (c.key)}<tr
            ><td class="first"
              ><CkChain f={c.idea} z={20} />{#if c.idea.wide || c.idea.overBudget}<div style="margin-top:4px">
                  {#if c.idea.wide}<span class="chip warn" title="A margin this big usually comes from a few odd trades in one market">very big</span>{/if}
                  {#if c.idea.overBudget}<span class="chip warn" title="Less than this does not pay after rounding to whole items">over trade size</span>{/if}
                </div>{/if}</td
            ><td class="n" data-l="Estimate"
              ><span class="dim">≈</span> <span class="margin pos">{pct(1 + c.idea.margin)}</span>
              <div class="small dim">{c.idea.k} → {c.idea.q} {short(c.idea.path[0].name)}</div></td
            ><td data-l="To read" class="small"
              >{#each c.marks as m, i (i)}{@render mark(m)}{/each}{#if !c.onDesk}<div class="small" style="margin-top:4px">
                  <span class="dim">not on your desk, so the reader doesn't know it ·</span> <button class="linkb" onclick={() => add(c)}>add it</button>
                </div>{/if}</td
            ><td class="n" data-l="At your prices">{@render flipRes(c)}</td></tr
          >{/each}
      </tbody>
    </table>
  </div>
  {#if F.rows.length > shownF}<p class="small"><button class="linkb" onclick={() => (shownF += 10)}>show more flips</button></p>{/if}
{:else}<p class="small dim">
    {V.has ? 'No flip paid on GGG’s prices in most of the last hours.' : 'Flips to check appear here once GGG’s hourly data has loaded.'}
  </p>{/if}
{#if F.more}<p class="small dim">
    {app.st.ovAll ? 'Showing' : ''}
    {F.more} with a very big margin or over your trade size —
    <button class="linkb" onclick={showAll}>{app.st.ovAll ? 'hide them' : 'show them'}</button>
  </p>{/if}

<h3 class="ovh">Recipes</h3>
{#if V.recipes.length}
  <div class="scroll">
    <table class="stack lt" id="ckRecipes">
      <thead><tr><th>Recipe</th><th class="n">Estimate</th><th>To read</th><th class="n">At your prices</th></tr></thead>
      <tbody>
        {#each V.recipes.slice(0, shownR) as c (c.rc.id)}<tr
            ><td class="first"
              ><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                {@render side(c.rc.inputs)}<span class="gold">→</span>{@render side(c.rc.outputs)}
              </div>
              <div class="nm small" style="margin-top:3px">{c.rc.name}</div></td
            ><td class="n" data-l="Estimate"
              ><span class="dim">≈</span> <span class="margin pos">{pct(c.est.M.mix)}</span>
              <div class="small dim">
                {c.src.ninja ? `GGG ${c.src.gg} · poe.ninja ${c.src.ninja}` : 'GGG prices'}
              </div></td
            ><td data-l="To read" class="small">{#each c.marks as m, i (i)}{@render mark(m)}{/each}</td><td class="n" data-l="At your prices"
              >{@render recRes(c)}</td
            ></tr
          >{/each}
      </tbody>
    </table>
  </div>
  {#if V.recipes.length > shownR}<p class="small"><button class="linkb" onclick={() => (shownR += 10)}>show more recipes</button></p>{/if}
{:else}<p class="small dim">
    {V.has ? 'No recipe pays on GGG’s and poe.ninja’s prices.' : 'Recipes to check appear here once GGG’s hourly data has loaded.'}
  </p>{/if}
<GGLine />

<div class="lhrow" style="margin-top:26px">
  <h2 class="lh">Best now</h2>
  <span class="sp"></span><span class="small dim">from your readings of the last hour · ☆ on a row in Arbitrage, Flips or Recipes pins it here</span>
</div>
<div class="ovbest">
  <div class="card ovcard">
    <h3 class="ovh">Arbitrage</h3>
    {#each V.best.arb as r (r.key)}<button class="ovrow" onclick={() => open('arbitrage', 'M' + r.X.id + r.Q.id)}
        >{@render pairI(r)}<span class="sp"></span><span class="margin pos">{pct(1 + (r.margin as number))}</span><span class="small pos"
          >{money(r.profitEx as number, 1)}</span
        ></button
      >{:else}<p class="small dim">Read a market with both lists (hold Alt) to see its gap.</p>{/each}
  </div>
  <div class="card ovcard">
    <h3 class="ovh">Flips</h3>
    {#each V.best.flips as { it, r } (it.id)}<button class="ovrow" onclick={() => open('flips', 'L' + it.id)}
        ><span class="it"><Icon {it} z={22} /><span class="nm">{it.name}</span></span><span class="sp"></span><span class="margin pos">{pct(r.m as number)}</span
        ><span class="small pos">{money(r.pex as number, 1)}</span></button
      >{:else}<p class="small dim">Read a currency against two of Exalted, Chaos and Divine.</p>{/each}
  </div>
  <div class="card ovcard">
    <h3 class="ovh">Recipes</h3>
    {#each V.best.recipes as { rc, c } (rc.id)}<button class="ovrow" onclick={() => open('recipes', 'r' + rc.id)}
        ><span class="nm small">{rc.name}</span><span class="sp"></span><span class="margin pos">{pct(c.M.mix)}</span><span class="small pos"
          >{money(c.P.mix, 1)}</span
        ></button
      >{:else}<p class="small dim">Read every input and output of a recipe.</p>{/each}
  </div>
</div>

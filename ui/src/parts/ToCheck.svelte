<!-- Live → Flips → To check: the best few of the Arbitrage and Flip lists (ordinary gaps and margins, within your
     trade size). Open one to see it on its tab. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { arbIdeas, cls, dur, flipIdeas, mmRows, pct, type ArbIdea, type FlipIdea } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { gg } from '../lib/gg.svelte';
  import CkPair from './CkPair.svelte';
  import CkChain from './CkChain.svelte';
  import GGLine from './GGLine.svelte';

  const N = 3;
  gg.loadCache();
  gg.want();
  function work() {
    const d = app.desk;
    const arb = arbIdeas(d, gg.data, { mm: mmRows(d, gg.data) })
      .filter(a => !a.overBudget && !a.wide)
      .slice(0, N);
    const flip = flipIdeas(d, gg.data)
      .filter(f => !f.wide && !f.overBudget && !f.legs.some(l => l.thin))
      .slice(0, N);
    return { arb, flip, has: Object.keys(gg.data.hours).length > 0 };
  }
  // worked out again a moment after the desk changes, so typing a price on Live stays quick
  let V = $state.raw(untrack(work));
  $effect(() => {
    void app.ver;
    void gg.ver;
    void app.clock;
    const t = setTimeout(() => (V = work()), 400);
    return () => clearTimeout(t);
  });
  const money = (v: number, s?: boolean | number) => app.desk.money(v, !!s);
  function openA(a: ArbIdea) {
    app.st.open['A' + a.key] = true;
    app.changed(false);
    app.go('arbitrage');
  }
  function openF(f: FlipIdea) {
    app.st.open['F' + f.key] = true;
    app.changed(false);
    app.go('flip');
  }
</script>

<div class="lhrow" style="margin-top:22px">
  <h2 class="lh">To check</h2>
  <span class="sp"></span><a class="small" href="#arbitrage">Arbitrage →</a><a class="small" href="#flip" style="margin-left:10px">Flip →</a>
</div>
{#if V.arb.length || V.flip.length}
  <div class="scroll">
    <table class="stack lt" id="toCheck">
      <thead><tr><th>Idea</th><th class="n">Margin</th><th class="n">Profit</th><th class="n">Takes</th><th></th></tr></thead>
      <tbody>
        {#each V.arb as a (a.key)}<tr class="lrw" onclick={() => openA(a)}
            ><td class="first"
              ><div class="ckidea"><span class="kind orders" title="Buy low, sell high in one market">gap</span><CkPair {a} z={22} /></div></td
            ><td class="n" data-l="Margin"
              ><span class="margin {cls(1 + a.margin)}">{pct(1 + a.margin)}</span></td
            ><td class="n" data-l="Profit"><span class="pos">{money(a.profitEx, 1)}</span></td><td class="n" data-l="Takes"
              >{isFinite(a.tFill) ? dur(a.tFill) + ' a side' : '—'}</td
            ><td class="n"><span class="tog" aria-hidden="true">→</span></td></tr
          >{/each}
        {#each V.flip as f (f.key)}<tr class="lrw" onclick={() => openF(f)}
            ><td class="first"
              ><div class="ckidea"><span class="kind now" title="Three exchanges back to where you started">chain</span><CkChain {f} z={20} /></div></td
            ><td
              class="n"
              data-l="Margin"><span class="margin pos">{pct(1 + f.margin)}</span></td
            ><td class="n" data-l="Profit"><span class="pos">{money(f.profitEx, 1)}</span></td><td class="n" data-l="Takes">3 exchanges</td><td class="n"
              ><span class="tog" aria-hidden="true">→</span></td
            ></tr
          >{/each}
      </tbody>
    </table>
  </div>
  <p class="small dim" style="margin-top:6px">
    <b>gap</b>: buy low and sell high in one market · <b>chain</b>: three exchanges back to where you started · from GGG's hourly trades and your readings
    under an hour old — trades that already happened, so check the lists in game first
  </p>
{:else}<p class="small dim" style="margin:6px 0 0">
    {V.has
      ? 'Nothing to check right now: no ordinary gap within your trade size, and no chain that paid in most of the last hours.'
      : 'Trade ideas from GGG’s hourly trades appear here.'}
  </p>{/if}
<GGLine />

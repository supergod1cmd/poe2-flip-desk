<!-- Flip: three exchanges that come back to the currency you started with, with more of it
     (Exalted → X → Chaos → Exalted, Exalted → X → Y → Exalted, …). -->
<script lang="ts">
  import { fnum, flipIdeas, pct, ratioTxt, type FlipIdea } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { gg } from '../lib/gg.svelte';
  import CkChain from '../parts/CkChain.svelte';
  import GGLine from '../parts/GGLine.svelte';

  gg.loadCache();
  gg.want();
  const PAGE = 40;
  let shown = $state(PAGE);
  const STARTS: [string, string][] = [
    ['any', 'Any'],
    ['ex', 'Exalted'],
    ['c', 'Chaos'],
    ['div', 'Divine']
  ];
  const V = $derived.by(() => {
    void app.ver;
    void gg.ver;
    void app.clock;
    const start = ['ex', 'c', 'div'].includes(app.st.flipStart) ? app.st.flipStart : 'any';
    let all = flipIdeas(app.desk, gg.data, { start });
    if (app.st.flipMine) all = all.filter(f => f.path.every(c => c.it));
    const main = all.filter(f => !f.wide);
    return { start, rows: app.st.flipAll ? all : main, more: all.length - main.length, bank: app.desk.bankEx() };
  });
  const money = (v: number, s?: boolean | number) => app.desk.money(v, !!s);
  function set(k: string, v: any) {
    app.st[k] = v;
    app.changed();
  }
  function toggle(f: FlipIdea) {
    app.st.open['F' + f.key] = !app.st.open['F' + f.key];
    app.changed(false);
  }
</script>

<section class="view" id="v-flip">
  <h2>Flip</h2>
  <div class="card">
    <p class="mute" style="margin:0;max-width:90ch">
      Three exchanges that end in the currency you started with, with more of it. Each rate is the average price of the trades in the last 3 hours (GGG's
      hourly record of the Currency Exchange), or your own reading where it is under an hour old. A chain is only listed when it also paid in most of the
      last 6 hours, and when every market in it trades at least your trade size an hour. Prices move: check each step in game before you start.
    </p>
    <div class="bar" style="margin:10px 0 0">
      <span class="small mute">Start with</span><span class="seg"
        >{#each STARTS as [k, l] (k)}<button aria-pressed={V.start === k} onclick={() => set('flipStart', k)}>{l}</button>{/each}</span
      ><button class="btn sm" aria-pressed={!!app.st.flipMine} onclick={() => set('flipMine', !app.st.flipMine)}>Only items on my desk</button><button
        class="btn sm"
        aria-pressed={!!app.st.flipAll}
        onclick={() => set('flipAll', !app.st.flipAll)}>Also very big margins</button
      ><span class="small dim">trade size {money(V.bank)}</span>
    </div>
    <GGLine />
  </div>
  {#if V.rows.length}
    <div class="scroll">
      <table class="stack lt">
        <thead
          ><tr><th>Chain</th><th class="n">Margin</th><th class="n">Start → back</th><th class="n">Profit</th><th class="n">Slowest market</th><th class="n">Paid</th></tr
          ></thead
        >
        <tbody>
          {#each V.rows.slice(0, shown) as f (f.key)}
            {@const o = !!app.st.open['F' + f.key]}
            {@const S = f.path[0].name.replace(/ Orb$/, '')}
            <tr class="lrw" onclick={() => toggle(f)}
              ><td class="first"
                ><CkChain {f} />{#if f.readings || f.wide || f.overBudget || f.legs.some(l => l.thin)}<div style="margin-top:4px">
                    {#if f.readings}<span class="chip ok" title="Steps from your readings in the last hour">{f.readings} from your readings</span>{/if}
                    {#if f.wide}<span class="chip warn" title="A margin this big usually comes from a few odd trades in one market">very big</span>{/if}
                    {#if f.overBudget}<span class="chip warn" title="Less than this does not pay after rounding to whole items">over trade size</span>{/if}
                    {#if f.legs.some(l => l.thin)}<span class="chip warn" title="A step is bigger than an hour of that market's trading">slow step</span>{/if}
                  </div>{/if}</td
              ><td class="n" data-l="Margin"><span class="margin pos">{pct(1 + f.margin)}</span></td><td class="n" data-l="Start → back"
                >{fnum(f.k, 0)} → {fnum(f.q, 0)} {S}</td
              ><td class="n" data-l="Profit"
                ><span class="pos">{money(f.profitEx, 1)}</span>
                <div class="small dim">{isFinite(f.pg) ? money(f.pg, 1) + ' / 1k gold' : 'gold fee?'}</div></td
              ><td class="n" data-l="Slowest market">≈ {money(f.minTradedEx)} / h</td><td class="n" data-l="Paid"
                ><span title="Hours it paid, of the hours all three markets traded">{f.paid} of {f.seen} h</span></td
              ></tr
            >
            {#if o}<tr class="det"
                ><td colspan="6"
                  ><div class="rblk">
                    <b>The three exchanges</b>
                    <ol class="cklegs">
                      {#each f.legs as l, i (i)}<li>
                          Give <b>{fnum(l.give, 0)} {l.from.name}</b>, get <b>{fnum(l.get, 0)} {l.to.name}</b>
                          <span class="dim"
                            >— I want {l.to.name} : I have {l.from.name} = {ratioTxt(l.rate, 1)}, {l.src === 'reading'
                              ? 'your reading'
                              : 'the 3-hour average'} · this market trades ≈ {money(l.tradedEx)} an hour</span
                          >{#if l.thin}{' '}<span style="color:var(--warn)">· ⚠ more than an hour of its trading</span>{/if}
                        </li>{/each}
                    </ol>
                    <p class="small" style="margin:6px 0 0">
                      Back to <b>{fnum(f.q, 0)} {f.path[0].name}</b>: <b class="pos">+{fnum(f.q - f.k, 0)}</b> ({money(f.profitEx, 1)}) · {isFinite(f.gold)
                        ? fnum(f.gold, 0) + ' gold (' + money(f.pg, 1) + ' per 1,000 gold)'
                        : 'gold fee missing'} · paid in {f.paid} of the last {f.seen} hours
                    </p>
                    <p class="small dim" style="margin:6px 0 0">
                      Averages include trades at both ends of each hour. Before each step, check that the listed orders give you at least these amounts; if one
                      does not, stop there.
                    </p>
                    {#if f.overBudget}<p class="small" style="margin:6px 0 0;color:var(--warn)">
                        ⚠ Starts with {money(f.cost)}, more than your trade size: with less, rounding to whole items eats the profit.
                      </p>{/if}
                    {#if f.wide}<p class="small" style="margin:6px 0 0;color:var(--warn)">
                        ⚠ A margin this big usually comes from a few odd trades in one of the markets, not from orders that are still there.
                      </p>{/if}
                  </div></td
                ></tr
              >{/if}
          {/each}
        </tbody>
      </table>
    </div>
    {#if V.rows.length > shown}<p><button class="btn sm" onclick={() => (shown += PAGE)}>Show {Math.min(PAGE, V.rows.length - shown)} more</button></p>{/if}
    {#if !app.st.flipAll && V.more}<p class="small dim">
        {V.more} more with a very big margin — <button class="linkb" onclick={() => set('flipAll', true)}>show them</button>
      </p>{/if}
  {:else}<p class="mute empty">
      {#if !Object.keys(gg.data.hours).length}No hourly data yet.{:else if V.more}Nothing with an ordinary margin. <button
          class="linkb"
          onclick={() => set('flipAll', true)}>Show the {V.more} with very big margins</button
        >{:else}No chain of three exchanges paid in most of the last hours.{/if}
    </p>{/if}
</section>

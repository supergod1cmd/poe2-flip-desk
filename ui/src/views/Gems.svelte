<!-- Gem corrupting: cut a cheap gem, add quality and sockets, corrupt it with a Vaal Orb, sell what comes out. -->
<script lang="ts">
  import {
    GEM_CUR,
    GO,
    GODDS,
    JEW,
    chance21,
    cls,
    compareGems,
    currentGem,
    fnum,
    gemCalc,
    gemConf,
    gemDefaults,
    gemMoney,
    gemProject,
    gemSetCur,
    gemSim,
    gemVerdict,
    num,
    pb,
    secondCorruption,
    uid,
    type GemCur
  } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { bchk, bnd, bsel } from '../lib/bind';
  import Icon from '../parts/Icon.svelte';
  import Market from '../parts/Market.svelte';
  import Sure from '../parts/Sure.svelte';

  // what the typed amounts are in (Exalted only for a gem from before that can't be changed over yet: no Divine rate)
  const CU: Record<string, string> = { div: 'Divine', c: 'Chaos', ex: 'Exalted' };
  // gems set up in Exalted before are changed over to Divine once, keeping what the amounts are worth
  $effect.pre(() => {
    void app.ver;
    const d = app.desk;
    if (!app.st.gems || !app.st.gems.list || !app.st.gems.list.length) return;
    let n = 0;
    for (const g of app.st.gems.list) if (g.cur !== 'div' && g.cur !== 'c' && gemSetCur(d, g, 'div')) n++;
    if (n) app.changed();
  });
  const V = $derived.by(() => {
    void app.ver;
    const d = app.desk;
    if (!app.st.gems || !app.st.gems.list || !app.st.gems.list.length) app.st.gems = gemDefaults();
    const pr: any = currentGem(d);
    const c = gemCalc(d, pr);
    const ok = !c.miss.length && c.cost > 0;
    const N = Math.max(1, Math.floor(num(pr.batch) || 0));
    return {
      pr,
      c,
      ok,
      N,
      tl: pr.tally || {},
      lvl: gemVerdict(c.m),
      cc: secondCorruption(d, pr, c),
      cmp: compareGems(d),
      conf: ok ? gemConf(c) : null
    };
  });
  // amounts in the gem's currency (Divine or Chaos)
  const money = (v: number, s?: boolean) => gemMoney(app.desk, currentGem(app.desk), v, s);
  function setCur(to: GemCur) {
    if (gemSetCur(app.desk, currentGem(app.desk), to)) app.changed();
  }
  let sim = $state<any>(null);

  function pick(id: string) {
    app.st.gems.cur = id;
    sim = null;
    app.changed();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function gemNew() {
    const g = gemProject({ name: 'Gem ' + (app.st.gems.list.length + 1) });
    app.st.gems.list.push(g);
    app.st.gems.cur = g.id;
    sim = null;
    app.changed();
  }
  function gemCopy() {
    const g = JSON.parse(JSON.stringify(currentGem(app.desk)));
    g.id = uid();
    g.name = (g.name || 'Gem') + ' copy';
    g.tally = {};
    g.example = false;
    app.st.gems.list.push(g);
    app.st.gems.cur = g.id;
    sim = null;
    app.changed();
  }
  function gemDel() {
    const cur = currentGem(app.desk);
    app.st.gems.list = app.st.gems.list.filter((g: any) => g.id !== cur.id);
    if (!app.st.gems.list.length) app.st.gems = gemDefaults();
    app.st.gems.cur = app.st.gems.list[0].id;
    sim = null;
    app.changed();
  }
  function gtl(k: string, dl: number) {
    const g: any = currentGem(app.desk);
    g.tally = g.tally || {};
    g.tally[k] = Math.max(0, (g.tally[k] || 0) + dl);
    app.changed();
  }
  function useT(on: boolean) {
    (currentGem(app.desk) as any).useTally = on;
    app.changed();
  }
  function tlReset() {
    (currentGem(app.desk) as any).tally = {};
    app.changed();
  }
  function useN(n: number) {
    (currentGem(app.desk) as any).batch = String(n);
    app.changed();
  }
  function simulate() {
    if (!V) return;
    sim = V.c.miss.length ? { none: true } : gemSim(V.c, V.N);
  }
</script>

{#snippet sel(b: string, opts: [string, string][], val: string)}<select {...bsel(b)} style="width:auto;min-height:38px"
    >{#each opts as [v, l] (v)}<option value={v} selected={v === val}>{l}</option>{/each}</select
  >{/snippet}
{#snippet priceRow(id: string, label: string | null, qty: unknown)}{@const it = app.desk.item(id)}{#if it}<div class="pi">
      <Icon {it} z={28} />
      <div>
        <div class="small" style="font-weight:600">{qty ? qty + ' × ' : ''}{label || it.name}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px"><div><Market {it} m="div" /></div><div><Market {it} m="c" /></div></div>
      </div>
    </div>{/if}{/snippet}

<section class="view" id="v-gems">
  <h2>Gem corrupting</h2>
  <p class="mute" style="max-width:85ch">
    Cut a cheap gem, add quality and sockets, corrupt it with a Vaal Orb and sell what comes out. Set up one gem at a time, then compare them to
    find the gem worth crafting.
  </p>
  {#if V}
    {@const { pr, c, ok, N, tl, lvl } = V}
    <div class="bar" id="gemChips">
      {#each app.st.gems.list as g (g.id)}<button class="btn sm" aria-pressed={g.id === pr.id} onclick={() => pick(g.id)}>{g.name || 'Gem'}</button
        >{/each}<button class="btn sm ghost" onclick={gemNew}>+ New gem</button><button class="btn sm ghost" onclick={gemCopy}>Duplicate</button><Sure
        cls="btn sm ghost danger"
        label="Delete"
        sure="Click again to delete"
        onyes={gemDel}
      />
    </div>
    <div class="card meter" id="gemHero">
      <div class="mt">
        <div>
          <div class="small mute">Pays back per attempt · {pr.name}</div>
          {#if ok}
            <div class="verdict {lvl[0]}">
              <span class="big">{(c.m * 100).toFixed(0)}%</span><span
                ><b>{lvl[1]}</b><br /><span class="small"
                  >{c.m >= 1 ? 'On average the results are worth more than the attempt costs.' : 'On average you get back less than each attempt costs.'}</span
                ></span
              >
            </div>
            <p class="small mute" style="margin:6px 0 0">
              Each attempt costs <b>{money(c.cost)}</b> and is worth <b>{money(c.ev)}</b> on average → <b class={cls(c.m)}>{money(c.profit, true)}</b> per
              attempt.
            </p>
          {:else}<p class="mute" style="margin-top:8px">Fill in the missing prices: <b>{c.miss.join(', ')}</b>.</p>{/if}
          {#if c.vmiss.length}<p class="small" style="color:var(--warn);margin-top:6px">No sale price yet for: {c.vmiss.join(', ')} (counted as 0).</p>{/if}
        </div>
        {#if ok}
          <div>
            <dl class="kv">
              <dt>Cost per attempt</dt>
              <dd>{money(c.cost)}</dd>
              <dt>Chance of level 21</dt>
              <dd>{(c.P.lvl * 100).toFixed(1)}% · 1 in {fnum(1 / c.P.lvl, 1)}</dd>
              <dt>Average cost of one level-21 gem</dt>
              <dd>{money(c.per21)}</dd>
              <dt>Level-21 gem must sell for at least</dt>
              <dd>{money(c.be21)}</dd>
              <dt>Gold per attempt (buying the currency)</dt>
              <dd>{fnum(c.gold, 0)}</dd>
            </dl>
            <p class="small dim" style="margin-top:6px">
              “Average cost of one level-21 gem” counts every attempt as spent on chasing level 21; “must sell for at least” also credits what the other
              results sell for.
            </p>
          </div>
        {/if}
      </div>
    </div>
    <div class="card" id="gemSetup">
      <h3>1 · Your gem and what each attempt costs</h3>
      <div class="form" style="margin-top:10px">
        <label>Gem name<input {...bnd('gm|name')} placeholder="e.g. Spark" /></label><label
          >Gem type{@render sel('gm|type', [['skill', 'Skill gem'], ['spirit', 'Spirit gem']], pr.type)}</label
        ><div class="flab" role="group" aria-label="Amounts in">
          Amounts in<span class="seg" id="gemCur"
            >{#each GEM_CUR as [k, l] (k)}<button aria-pressed={pr.cur === k} onclick={() => setCur(k)}>{l}</button>{/each}</span
          >
        </div>
        <label>Starting gem costs ({CU[pr.cur]})<input {...bnd('gm|start')} inputmode="decimal" placeholder="e.g. 0.05" /></label>
        <label
          >Starting gem level{@render sel(
            'gm|startLow',
            [
              ['1', 'Low — level to 20 later'],
              ['0', 'Already level 20']
            ],
            pr.startLow ? '1' : '0'
          )}</label
        >
        <label>Gemcutter’s Prisms (+5% quality each)<input {...bnd('gm|prisms')} inputmode="numeric" /></label>
        <label
          >Sockets before corrupting{@render sel(
            'gm|jew',
            Object.entries(JEW).map(([k, v]) => [k, v[0]] as [string, string]),
            pr.jew
          )}</label
        >
        {#if pr.jew !== 'none'}<label>How many Jeweller’s Orbs<input {...bnd('gm|jewN')} inputmode="numeric" /></label>{/if}

      </div>
      <div class="small mute" style="margin-top:14px">Currency prices (I want : I have), shared with the other tabs</div>
      <div class="prices">
        {@render priceRow('vaal-orb', 'Vaal Orb', 1)}{#if num(pr.prisms) > 0}{@render priceRow('gemcutter-s-prism', null, pr.prisms)}{/if}{#if pr.jew !== 'none'}{@render priceRow(
            (JEW as any)[pr.jew][1],
            null,
            pr.jewN
          )}{/if}{#if pr.startLow}{@render priceRow(
            pr.type === 'spirit' ? 'uncut-spirit-gem-level-20' : 'uncut-skill-gem-level-20',
            'Level-20 uncut gem (only for gems you level up and sell)',
            null
          )}{/if}
      </div>
      {#if pr.example}<p class="small" style="color:var(--warn);margin-top:10px">
          The example gem’s prices are made up — rename it and type your own, or delete it.
        </p>{/if}
    </div>
    <div class="card" id="gemOut" style="margin-top:14px">
      <h3>2 · What each outcome sells for</h3>
      <p class="small mute" style="margin:4px 0 10px">
        Type what each result sells for on the trade site ({CU[pr.cur]}). {pr.startLow
          ? 'Tick “level to 20” for results you would upgrade with a level-20 uncut gem before selling; that gem’s cost is taken off.'
          : ''}
      </p>
      <div class="scroll">
        <table class="stack">
          <thead
            ><tr
              ><th>Outcome</th><th class="n">Chance</th><th>Sells for ({CU[pr.cur]})</th>{#if pr.startLow}<th>Level to 20</th>{/if}<th class="n"
                >Worth after costs</th
              ><th>Tally</th></tr
            ></thead
          >
          <tbody>
            {#each GO as [k, lab, sub] (k)}<tr data-go={k}
                ><td class="first"><div class="nm">{lab}</div>{#if sub}<div class="small dim">{sub}</div>{/if}</td><td class="n" data-l="Chance"
                  >{(c.P[k] * 100).toFixed(1)}%</td
                ><td data-l="Sells for"><input {...bnd('gv|' + k)} inputmode="decimal" placeholder="0" style="width:110px;text-align:right" /></td
                >{#if pr.startLow}<td data-l="Level to 20"
                    ><input type="checkbox" {...bchk('gs|' + k)} style="width:22px;min-height:22px" aria-label={'Level ' + lab + ' to 20 before selling'} /></td
                  >{/if}<td class="n" data-l="Worth"><span class={c.net[k] < 0 ? 'neg' : ''}>{money(c.net[k])}</span></td><td data-l="Tally"
                  ><div class="tally">
                    <button aria-label="minus one" onclick={() => gtl(k, -1)}>−</button><span>{tl[k] || 0}</span><button
                      aria-label="plus one"
                      onclick={() => gtl(k, 1)}>+</button
                    >
                  </div></td
                ></tr
              >{/each}
          </tbody>
        </table>
      </div>
      <div class="bar" style="margin:10px 0 0">
        <span class="rate"
          >Odds from <span class="seg"
            ><button aria-pressed={!pr.useTally} onclick={() => useT(false)}>The game’s odds</button><button
              aria-pressed={!!pr.useTally}
              onclick={() => useT(true)}>My tally (<span>{c.n}</span>)</button
            ></span
          ></span
        ><Sure cls="btn sm ghost" label="Clear tally" sure="Click again to clear" onyes={tlReset} />
      </div>
    </div>
    <div class="card" id="gemConf" style="margin-top:14px">
      <h3>How many gems to be safe</h3>
      {#if !V.conf}<p class="small dim">Needs every price first.</p>
      {:else if V.conf.neg}<p class="neg" style="margin:6px 0 0">
          <b>No number is safe</b> — on average each gem loses {money(-c.profit)}, so more gems only lose more.
        </p>
      {:else}
        {@const f = V.conf}
        {#snippet box(q: number, n: number)}<div class="gcbox">
            <div class="small mute">{q}% sure to end in profit</div>
            {#if n > 0}<div class="gcn">{fnum(n, 0)} <span class="small mute">gems</span></div>
              <div class="small mute">costs ≈ {money(n * c.cost)} · <button class="linkb" onclick={() => useN(n)}>use {fnum(n, 0)}</button></div>
            {:else}<div class="gcn small">more than {fnum(f.N!, 0)}</div>{/if}
          </div>{/snippet}
        <div class="gcrow">{@render box(90, f.n90!)}{@render box(95, f.n95!)}</div>
        <p class="small dim" style="margin-top:8px">
          Simulated with the chances and prices above. Below this many, a run of bad luck can leave you behind even though the gem pays on average{c.P
            .lvl > 0 && c.P.lvl < 0.05
            ? ' — most of the profit comes from the rare level 21'
            : ''}.
        </p>
      {/if}
    </div>
    <div class="card" style="margin-top:14px">
      <h3>3 · A batch of attempts</h3>
      <div id="gemBatchCtl">
        <div class="bar" style="margin:8px 0">
          <label class="rate">Attempts <input {...bnd('gm|batch')} inputmode="numeric" style="width:80px" /></label><button class="btn" onclick={simulate}
            >Simulate this batch</button
          >
        </div>
      </div>
      <div id="gemBatch">
        {#if ok}<dl class="kv">
            <dt>Spend</dt>
            <dd>{money(c.cost * N)}</dd>
            <dt>Expected results worth</dt>
            <dd>{money(c.ev * N)}</dd>
            <dt>Expected profit</dt>
            <dd class={cls(c.m)}>{money(c.profit * N, true)}</dd>
            <dt>Expected level-21 gems</dt>
            <dd>{fnum(c.P.lvl * N, 1)}</dd>
            <dt>Chance of at least one level 21</dt>
            <dd>{(chance21(c, N) * 100).toFixed(0)}%</dd>
            <dt>Gold</dt>
            <dd>{fnum(c.gold * N, 0)}</dd>
          </dl>{:else}<p class="small dim">Needs every price above.</p>{/if}
        {#if c.n}<p class="small mute" style="margin-top:10px">
            Your tally: {c.n} attempts, {tl.lvl || 0} level 21 (expected {fnum(GODDS.lvl * c.n, 1)}). Worth so far {money(
              GO.reduce((a, [k]) => a + (tl[k] || 0) * c.net[k], 0)
            )} vs {money(c.cost * c.n)} spent.
          </p>{/if}
      </div>
      <div id="gemSimOut">
        {#if sim}{#if sim.none}<p class="small dim">Needs every price first.</p>{:else}<dl class="kv" style="margin-top:10px">
              <dt>Unlucky (5th pct)</dt>
              <dd class={sim.p5 >= 0 ? 'pos' : 'neg'}>{money(sim.p5, true)}</dd>
              <dt>Typical (median)</dt>
              <dd class={sim.p50 >= 0 ? 'pos' : 'neg'}>{money(sim.p50, true)}</dd>
              <dt>Lucky (95th pct)</dt>
              <dd class="pos">{money(sim.p95, true)}</dd>
              <dt>Chance you end up ahead</dt>
              <dd class={sim.loss < 0.1 ? 'pos' : sim.loss < 0.4 ? '' : 'neg'}>{((1 - sim.loss) * 100).toFixed(0)}%</dd>
            </dl>
            <p class="small dim">{sim.runs.toLocaleString()} simulated batches of {sim.N}.</p>{/if}{/if}
      </div>
    </div>
    <div class="card" id="gemCC" style="margin-top:14px">
      <h3>Optional · Second corruption with Crystallised Corruption</h3>
      <p class="small mute" style="margin:4px 0 10px;max-width:90ch">
        Crystallised Corruption corrupts a gem a second time — or destroys it. Use it on a level-21 gem hoping for 23% quality, or on a 23% gem hoping
        for +1 level, to make a 21/23 gem.
      </p>
      <div class="form">
        <label
          >Gem you gamble{@render sel(
            'gm|ccFrom',
            [
              ['lvl', 'Level 21 gem (want 23%)'],
              ['q23', '23% quality gem (want level 21)']
            ],
            pr.ccFrom
          )}</label
        ><label>21/23 gem sells for ({CU[pr.cur]})<input {...bnd('gm|cc2123')} inputmode="decimal" /></label><label
          >Chance it is destroyed (%)<input {...bnd('gm|ccDestroy')} inputmode="decimal" /></label
        ><label>Chance you hit 21/23 (%)<input {...bnd('gm|ccWin')} placeholder={pr.ccFrom === 'lvl' ? '8.3' : '25'} inputmode="decimal" /></label>
      </div>
      <div class="prices">{@render priceRow('crystallised-corruption', null, null)}</div>
      <div style="margin-top:10px">
        {#if !V.cc.ready}<p class="small dim">
            Enter the Crystallised Corruption price, the 21/23 price, and the price of the gem you gamble (in the outcomes table).
          </p>
        {:else}
          {@const x = V.cc}
          <dl class="kv">
            <dt>Sell the gem now</dt>
            <dd>{money(x.holdV)}</dd>
            <dt>Gamble it (average)</dt>
            <dd class={x.gamble ? 'pos' : 'neg'}>{money(x.evG)}</dd>
            <dt>Verdict</dt>
            <dd class={x.gamble ? 'pos' : 'neg'}>{x.gamble ? 'Gamble — it pays on average' : 'Sell — gambling loses on average'}</dd>
            <dt>21/23 must sell for at least</dt>
            <dd>{money(x.be)}</dd>
          </dl>
          <p class="small dim" style="margin-top:6px">
            {(x.dst * 100).toFixed(0)}% destroyed, {(x.win * 100).toFixed(1)}% hit, {(x.lose * 100).toFixed(1)}% survive without the hit (valued as
            “Bricked”). Destruction and hit chances are community estimates — edit them if you know better.
          </p>
        {/if}
      </div>
    </div>
    <div class="card" id="gemCmp" style="margin-top:14px">
      <h3>Which gem is the best niche?</h3>
      <p class="small mute" style="margin:4px 0 10px">Every gem you have set up, best first. Add a gem for each one you’re considering and compare.</p>
      <div class="scroll">
        <table class="stack">
          <thead
            ><tr
              ><th>Gem</th><th class="n">Cost / attempt</th><th class="n">Worth / attempt</th><th class="n">Profit / attempt</th><th class="n"
                >Pays back</th
              ><th class="n">Cost of one level 21</th></tr
            ></thead
          >
          <tbody>
            {#each V.cmp as { g, c: x } (g.id)}<tr
                ><td class="first"><button class="btn sm ghost" onclick={() => pick(g.id)}>{g.name || 'Gem'}</button></td>{#if x.miss.length}<td
                    colspan="5"
                    class="small dim">needs prices: {x.miss.slice(0, 3).join(', ')}</td
                  >{:else}<td class="n" data-l="Cost">{money(x.cost)}</td><td class="n" data-l="Worth">{money(x.ev)}</td><td
                    class="n {cls(x.m)}"
                    data-l="Profit">{money(x.profit, true)}</td
                  ><td class="n {cls(x.m)}" data-l="Pays back">{pb(x.m)}</td><td class="n" data-l="Level 21">{money(x.per21)}</td>{/if}</tr
              >{/each}
          </tbody>
        </table>
      </div>
    </div>
    <div class="note">
      <b>How the odds work.</b> A Vaal Orb on a skill gem picks one of four equally likely results: no change, level +1 or −1, socket +1 or −1, or
      quality −3 to +3, so +1 level is 1 in 8. Gemcutter’s Prisms add 5% quality each;
      Lesser, Greater and Perfect Jeweller’s Orbs set 3, 4 and 5 sockets. A corrupted gem can still be levelled with an uncut gem and keeps its +1
      level, so starting low and levelling only the winners saves money. The quality steps are assumed equally likely (community estimate) — use the
      tally to check against your own results.
    </div>
  {/if}
</section>

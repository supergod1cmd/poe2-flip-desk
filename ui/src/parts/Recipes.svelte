<!-- Currency Desk → Recipes: buy inputs, convert, sell outputs. Every route is checked (Ex/Chaos in, Ex/Chaos out,
     best mix), with the prices you read in the last hour. Recipes that pay on outside prices are on Overview. -->
<script lang="ts">
  import { cls, fnum, freshDesk, num, pct, pinKey, pinnedFirst, recCalc, recPG, sortRecipes, tplRecipes } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import Icon from './Icon.svelte';
  import RatioBox from './RatioBox.svelte';
  import Pin from './Pin.svelte';
  import RecipeEditor from '../dialogs/RecipeEditor.svelte';

  const rows = $derived.by(() => {
    void app.ver;
    void app.clock;
    // numbers from your readings of the last hour; the price boxes edit your desk
    const D = app.desk,
      d = freshDesk(D),
      B = D.bankEx();
    // pinned recipes first, in the order you pinned them
    return pinnedFirst(D, sortRecipes(d, app.st.recipes, app.st.recSort || 'm'), (rc: any) => pinKey.recipe(rc.id)).map((rc: any) => {
      const c = recCalc(d, rc);
      const open = !!app.st.open['r' + rc.id];
      const ids = open ? [...new Set([...rc.inputs, ...rc.outputs].map((x: any) => x.id))].map(id => D.item(id)).filter(Boolean) : [];
      const all = (['ee', 'ec', 'ce', 'cc', 'mix'] as const).filter(k => isFinite(c.M[k]));
      const top = all.sort((a, b) => c.M[b] - c.M[a])[0];
      return { rc, c, open, ids, top, g: c.miss.length ? null : recPG(d, rc), n: Math.floor(B / c.cost) };
    });
  });
  const money = (v: number, s?: boolean) => app.desk.money(v, s);
  function toggle(id: string) {
    app.st.open['r' + id] = !app.st.open['r' + id];
    app.changed();
  }
  function tplAdd() {
    const t = tplRecipes(app.st.recipes);
    app.st.recipes.push(...t);
    app.changed();
    app.toast(t.length ? `Added ${t.length} template recipe${t.length > 1 ? 's' : ''}` : 'All templates are already there');
  }
</script>

{#snippet side(arr: any[])}{#each arr as x, i}{#if i}<span class="dim">+</span>{/if}<span class="it" style="gap:4px"
      ><Icon it={app.desk.item(x.id) || { name: '?' }} z={26} /><span class="small">×{x.q}</span></span
    >{/each}{/snippet}
{#snippet cell(c: any, k: 'ee' | 'ec' | 'ce' | 'cc', top: string)}<div class={k === top ? 'best' : ''}>
    {#if isFinite(c.M[k])}<span class="margin {cls(c.M[k])}">{pct(c.M[k])}</span><br /><span class="small mute">{money(c.P[k], true)}</span
      >{:else}<span class="dim small">no price</span>{/if}
  </div>{/snippet}

<div id="liveRecipes">
  <p class="mute" style="max-width:90ch">
    Buy inputs, convert, sell outputs. Every route is checked: inputs bought with Exalted or Chaos, outputs sold for Exalted or Chaos, plus the best
    mix. The numbers use the prices you read in the last hour; recipes that pay on GGG's prices are on <a href="#overview">Overview → To check</a>.
    Open a row to see or type the prices it needs.
  </p>
  <div class="bar">
    <button class="btn pri" onclick={() => app.open(RecipeEditor, { id: null })}>+ New recipe</button><button class="btn" onclick={tplAdd}
      >Add Greater / Perfect templates</button
    >
  </div>
  <div class="bar" style="margin:0 0 6px">
    <span class="sp"></span><label class="rate small"
      >Sort <select
        id="recSort"
        style="min-height:36px;width:auto"
        onchange={e => {
          app.st.recSort = e.currentTarget.value;
          app.changed();
        }}
        >{#each [['m', 'Best margin'], ['g', 'Per 1k gold'], ['n', 'Name']] as [v, l] (v)}<option value={v} selected={(app.st.recSort || 'm') === v}
            >{l}</option
          >{/each}</select
      ></label
    >
  </div>
  <div class="scroll">
    <table class="stack" id="recT">
      <thead
        ><tr
          ><th>Recipe</th><th class="n">Cost (best mix)</th><th class="n">Value (best mix)</th><th class="n">Margin</th><th class="n"
            >Profit / craft</th
          ><th class="n">Crafts per trade</th><th></th></tr
        ></thead
      >
      <tbody>
        {#if !app.st.recipes.length}<tr><td colspan="7" class="mute">No recipes. Add one.</td></tr>{/if}
        {#each rows as { rc, c, open, ids, top, g, n } (rc.id)}
          <tr data-rec={rc.id}>
            <td class="first"
              ><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                {@render side(rc.inputs)}<span class="gold">→</span>{@render side(rc.outputs)}
              </div>
              <div class="pinrow" style="margin-top:4px">
                <Pin k={pinKey.recipe(rc.id)} name={rc.name} /><span class="nm small">{rc.name}</span>{#if !rc.verified}<span class="chip warn">unverified</span>{/if}
              </div></td
            >
            {#if c.miss.length}
              <td class="n" data-l="Cost"></td><td class="n" data-l="Value"></td><td class="n" data-l="Margin"
                ><span class="small dim">not read in the last hour: {c.miss.slice(0, 3).join(', ')}{c.miss.length > 3 ? '…' : ''}</span></td
              ><td class="n" data-l="Profit / craft"></td><td class="n" data-l="Per trade"></td>
            {:else}
              <td class="n" data-l="Cost">{money(c.cost)}</td><td class="n" data-l="Value">{money(c.val)}</td><td class="n" data-l="Margin"
                ><span class="margin {cls(c.M.mix)}">{pct(c.M.mix)}</span></td
              ><td class="n" data-l="Profit / craft"
                ><span class={cls(c.M.mix)}>{money(c.P.mix, true)}</span>{#if g}<div
                    class="small dim"
                    title="Gold per craft: buying the inputs, the bench and selling the outputs"
                  >
                    {fnum(g.gold, 0)} gold · {money(g.pg, true)} / 1k
                  </div>{:else}<div class="small dim">gold fee unknown</div>{/if}</td
              ><td class="n" data-l="Per trade"
                >{#if n > 0}{fnum(n, 0)} → <span class={cls(c.M.mix)}>{money(n * c.P.mix, true)}</span>{:else}—{/if}</td
              >
            {/if}
            <td class="n"
              ><button class="tog" aria-expanded={open} onclick={() => toggle(rc.id)}>{open ? '▴' : '▾'}</button><button
                class="btn sm ghost"
                onclick={() => app.open(RecipeEditor, { id: rc.id })}>Edit</button
              ></td
            >
          </tr>
          {#if open}
            <tr class="det"
              ><td colspan="7"
                ><div class="hero" style="margin:0">
                  <div>
                    <div class="small mute" style="margin-bottom:6px">Every route (margin, profit per craft)</div>
                    <div>
                      <div class="matrix">
                        <div class="h"></div>
                        <div class="h">Sell outputs for Ex</div>
                        <div class="h">Sell outputs for Chaos</div>
                        <div class="h">Buy inputs with Ex</div>
                        {@render cell(c, 'ee', top)}{@render cell(c, 'ec', top)}
                        <div class="h">Buy inputs with Chaos</div>
                        {@render cell(c, 'ce', top)}{@render cell(c, 'cc', top)}
                      </div>
                      <p class="small mute" style="margin-top:8px">
                        Best mix (cheapest market per input, best market per output): {#if isFinite(c.M.mix)}<b class={cls(c.M.mix)}
                            >{pct(c.M.mix)}</b
                          >{:else}—{/if}
                      </p>
                    </div>
                  </div>
                  <div>
                    <div class="small mute">Prices this recipe needs</div>
                    <div class="prices">
                      {#each ids as it (it!.id)}<div class="pi">
                          <Icon {it} z={28} />
                          <div>
                            <div class="small" style="font-weight:600">{it!.name}</div>
                            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px"><RatioBox {it} m="ex" k="b" /><RatioBox {it} m="c" k="b" /></div>
                          </div>
                        </div>{/each}
                    </div>
                    {#if rc.note}<p class="small mute" style="margin-top:10px">{rc.note}</p>{/if}{#if num(rc.gold) > 0}<p class="small dim">
                        Gold per craft: {fnum(num(rc.gold))}
                      </p>{/if}
                  </div>
                </div></td
              ></tr
            >
          {/if}
        {/each}
      </tbody>
    </table>
  </div>
</div>

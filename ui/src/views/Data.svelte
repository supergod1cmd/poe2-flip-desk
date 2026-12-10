<!-- Items & data: every item with its Exalted and Chaos ratios and gold fee; add, edit, export, import. -->
<script lang="ts">
  import { GROUPS, defaults, itemSearch, liveInit, normName, wipePricing } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { live } from '../lib/live.svelte';
  import { bnd } from '../lib/bind';
  import Icon from '../parts/Icon.svelte';
  import RatioBox from '../parts/RatioBox.svelte';
  import Sure from '../parts/Sure.svelte';
  import ItemEditor from '../dialogs/ItemEditor.svelte';
  import Export from '../dialogs/Export.svelte';
  import Import from '../dialogs/Import.svelte';

  const groups = $derived.by(() => {
    void app.ver;
    const dq = normName(app.st.dataQ || '');
    const hit = dq ? new Set(itemSearch(app.desk, dq, 60).map(i => i.id)) : null;
    return GROUPS.map(g => ({
      g,
      list: app.st.items.filter((i: any) => (GROUPS.includes(i.group) ? i.group : 'Custom') === g && (!hit || hit.has(i.id)))
    })).filter(x => x.list.length);
  });
  function watch(it: any) {
    it.watch = !it.watch;
    app.changed();
  }
  function clearPrices() {
    wipePricing(app.st, Date.now());
    liveInit(app.st);
    live.pending = [];
    live.msg = null;
    app.changed();
    app.toast('Pricing cleared — only readings from now on are used');
  }
  function reset() {
    const st = defaults();
    st.priceCut = Date.now();
    app.replace(liveInit(st));
  }
</script>

<section class="view" id="v-data">
  <h2>Items &amp; data</h2>
  <div class="bar">
    <button class="btn pri" onclick={() => app.open(ItemEditor, { id: null })}>+ Add item</button><span class="sp"></span><button
      class="btn"
      onclick={() => app.open(Export)}>Export</button
    ><button class="btn" onclick={() => app.open(Import)}>Import</button><Sure
      id="clearBtn"
      label="Clear all prices"
      sure="Click again — clears every price, order list, rate and reading"
      onyes={clearPrices}
    /><Sure id="resetBtn" cls="btn danger" label="Reset everything" sure="Click again — this wipes everything" onyes={reset} />
  </div>
  <input
    id="dataQ"
    class="dataq"
    placeholder="Search items…"
    autocomplete="off"
    aria-label="Search items"
    value={app.st.dataQ || ''}
    oninput={e => {
      app.st.dataQ = e.currentTarget.value;
      app.changed();
    }}
  />
  <div class="scroll">
    <table class="stack" id="itemT">
      <thead
        ><tr
          ><th>Item</th><th>Group</th><th>Exalted market <span class="dim">I want : I have</span></th><th>Chaos market</th><th
            >Gold fee to receive 1</th
          ><th>On Flip tab</th><th></th></tr
        ></thead
      >
      <tbody>
        {#each groups as { g, list } (g)}
          <tr
            ><td colspan="7" class="first" style="color:var(--gold);font-family:'Alegreya SC',serif;font-size:17px;padding-top:16px"
              >{g}</td
            ></tr
          >
          {#each list as it (it.id)}
            <tr>
              <td class="first"><div class="it"><Icon {it} z={30} /><span class="nm">{it.name}</span></div></td>
              <td data-l="Group" class="small mute">{it.group}</td>
              <td data-l="Exalted market"><RatioBox {it} m="ex" k="b" /></td>
              <td data-l="Chaos market"><RatioBox {it} m="c" k="b" /></td>
              <td data-l="Gold fee"
                ><input {...bnd('g|' + it.id)} inputmode="numeric" placeholder="—" style="width:90px;min-height:36px" aria-label="Gold fee" /></td
              >
              <td data-l="On Flip tab"
                ><button class="btn sm" aria-pressed={!!it.watch} onclick={() => watch(it)}>{it.watch ? 'Listed' : 'Add'}</button></td
              >
              <td class="n"><button class="btn sm ghost" onclick={() => app.open(ItemEditor, { id: it.id })}>Edit</button></td>
            </tr>
          {/each}
        {/each}
      </tbody>
    </table>
  </div>
</section>

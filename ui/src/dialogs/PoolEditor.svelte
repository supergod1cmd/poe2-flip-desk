<!-- Edit or create a reforge pool: members and their relative weights. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { currentPool, uid } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import ItemSelect from '../parts/ItemSelect.svelte';

  let { isNew }: { isNew: boolean } = $props();
  const t = $state(
    untrack(() =>
      JSON.parse(
        JSON.stringify(
          isNew
            ? { id: uid(), name: 'New pool', members: [], inQty: 3, buy: 'auto', batch: '90', gold: '', useTally: false, src: 'Weights entered by you.' }
            : currentPool(app.desk)
        )
      )
    )
  );
  function save() {
    if (t.members.length < 2) {
      app.toast('A pool needs at least two members');
      return;
    }
    const p = JSON.parse(JSON.stringify(t));
    if (isNew) {
      app.st.pools.push(p);
      app.st.pool = p.id;
    } else {
      const i = app.st.pools.findIndex((x: any) => x.id === p.id);
      app.st.pools[i] = p;
    }
    app.changed();
    app.close();
  }
  function del() {
    if (app.st.pools.length < 2) {
      app.toast('Keep at least one pool');
      return;
    }
    app.st.pools = app.st.pools.filter((x: any) => x.id !== t.id);
    app.st.pool = app.st.pools[0].id;
    app.changed();
    app.close();
  }
</script>

<div class="hd"><h2>{isNew ? 'New reforge pool' : 'Edit pool'}</h2><button class="x" aria-label="Close" onclick={() => app.close()}>×</button></div>
<p class="small mute">A pool is a set of items where N of the same one reforge into a random member. Weights are relative (they don't need to add to 100).</p>
<div class="form"><label>Name<input bind:value={t.name} /></label><label>How many go in<input bind:value={t.inQty} inputmode="numeric" /></label></div>
<label class="small mute" style="display:block;margin-top:10px">Where the weights come from<input bind:value={t.src} /></label>
<h3 style="margin-top:14px">Members and weights</h3>
{#each t.members as m, i}<div class="line">
    <ItemSelect bind:value={m.id} /><input bind:value={m.w} inputmode="decimal" aria-label="weight" /><button
      class="x"
      aria-label="Remove"
      onclick={() => t.members.splice(i, 1)}>×</button
    >
  </div>{/each}
<button class="btn sm" style="margin-top:6px" onclick={() => t.members.push({ id: app.st.items[0].id, w: 1 })}>+ member</button>
<div class="bar" style="margin-top:16px">
  {#if !isNew}<button class="btn danger" onclick={del}>Delete pool</button>{/if}<span class="sp"></span><button class="btn" onclick={() => app.close()}
    >Cancel</button
  ><button class="btn pri" onclick={save}>Save</button>
</div>

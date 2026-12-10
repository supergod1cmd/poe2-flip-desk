<!-- Edit or create a recipe: what goes in, what comes out, gold per craft, a note. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { uid } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import ItemSelect from '../parts/ItemSelect.svelte';

  let { id }: { id: string | null } = $props();
  const first = app.st.items[0].id;
  const t = $state(
    untrack(() =>
      JSON.parse(
        JSON.stringify(
          (id && app.st.recipes.find((r: any) => r.id === id)) || {
            id: '',
            name: '',
            inputs: [{ id: first, q: 3 }],
            outputs: [{ id: first, q: 1 }],
            verified: true,
            flip: true,
            gold: '',
            note: ''
          }
        )
      )
    )
  );
  function save() {
    if (!String(t.name).trim()) t.name = 'Recipe';
    if (!t.inputs.length || !t.outputs.length) {
      app.toast('Needs at least one input and one output');
      return;
    }
    const rc = JSON.parse(JSON.stringify(t));
    if (id) {
      const i = app.st.recipes.findIndex((r: any) => r.id === id);
      app.st.recipes[i] = rc;
    } else {
      rc.id = uid();
      app.st.recipes.push(rc);
      app.st.open['r' + rc.id] = true;
      app.st.open['q' + rc.id] = true;
    }
    app.changed();
    app.close();
  }
  function del() {
    app.st.recipes = app.st.recipes.filter((r: any) => r.id !== id);
    app.changed();
    app.close();
  }
</script>

{#snippet lines(k: 'inputs' | 'outputs')}{#each t[k] as x, i}<div class="line">
      <ItemSelect bind:value={x.id} /><input bind:value={x.q} inputmode="decimal" aria-label="quantity" /><button
        class="x"
        aria-label="Remove"
        onclick={() => t[k].splice(i, 1)}>×</button
      >
    </div>{/each}{/snippet}

<div class="hd"><h2>{id ? 'Edit recipe' : 'New recipe'}</h2><button class="x" aria-label="Close" onclick={() => app.close()}>×</button></div>
<div class="form">
  <label>Name<input bind:value={t.name} placeholder="e.g. Bench: 3 Essence of Haste → Greater" /></label><label
    >Gold per craft (optional)<input bind:value={t.gold} inputmode="numeric" /></label
  >
</div>
<h3 style="margin-top:14px">You put in</h3>
{@render lines('inputs')}<button class="btn sm" style="margin-top:6px" onclick={() => t.inputs.push({ id: first, q: 1 })}>+ input</button>
<h3 style="margin-top:14px">You get out</h3>
{@render lines('outputs')}<button class="btn sm" style="margin-top:6px" onclick={() => t.outputs.push({ id: first, q: 1 })}>+ output</button>
<div class="form" style="margin-top:14px">
  <label>Note<input bind:value={t.note} /></label><label style="flex-direction:row;align-items:center;gap:8px;margin-top:18px"
    ><input type="checkbox" bind:checked={t.verified} style="width:20px;min-height:20px" /> I have confirmed this in game</label
  >
</div>
<div class="bar" style="margin-top:16px">
  {#if id}<button class="btn danger" onclick={del}>Delete</button>{/if}<span class="sp"></span><button class="btn" onclick={() => app.close()}
    >Cancel</button
  ><button class="btn pri" onclick={save}>Save</button>
</div>

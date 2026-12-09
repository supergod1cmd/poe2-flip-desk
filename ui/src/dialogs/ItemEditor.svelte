<!-- Edit or create an item: name, group, gold fee, tier badge and (optionally) your own picture. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { GROUPS, blankItem, slug, uid } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import Icon from '../parts/Icon.svelte';

  let { id }: { id: string | null } = $props();
  const orig = untrack(() => (id ? app.desk.item(id) : null));
  const t = $state(JSON.parse(JSON.stringify(orig ?? blankItem({ id: '', name: '', group: 'Custom', custom: true }))));
  let sure = $state(false);

  function takeFile(f: File | null | undefined) {
    if (!f || !/^image\//.test(f.type)) return;
    const rd = new FileReader();
    rd.onload = () => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const x = c.getContext('2d')!;
        const s = Math.min(64 / im.width, 64 / im.height);
        const w = im.width * s,
          h = im.height * s;
        x.drawImage(im, (64 - w) / 2, (64 - h) / 2, w, h);
        let u = c.toDataURL('image/webp', 0.85);
        if (!u.startsWith('data:image/webp')) u = c.toDataURL('image/png');
        t.icon = u;
      };
      im.src = rd.result as string;
    };
    rd.readAsDataURL(f);
  }
  function onpaste(e: ClipboardEvent) {
    const f = [...(e.clipboardData?.items ?? [])].find(i => i.type && i.type.startsWith('image/'));
    if (f) {
      e.preventDefault();
      takeFile(f.getAsFile());
    }
  }
  function save() {
    t.name = String(t.name || '').trim();
    t.g = String(t.g || '').trim();
    if (!t.name) {
      app.toast('Give it a name');
      return;
    }
    if (orig) Object.assign(orig, { name: t.name, group: t.group, badge: t.badge, icon: t.icon, g: t.g });
    else {
      let nid = slug(t.name) || uid();
      if (app.desk.item(nid)) nid += '-' + uid().slice(0, 3);
      app.st.items.push(blankItem({ id: nid, name: t.name, group: t.group, badge: t.badge, icon: t.icon, g: t.g, watch: false }));
    }
    app.changed();
    app.close();
  }
  function del() {
    const used =
      app.st.recipes.some((r: any) => [...r.inputs, ...r.outputs].some((x: any) => x.id === id)) ||
      app.st.pools.some((p: any) => p.members.some((m: any) => m.id === id));
    if (used && !sure) {
      sure = true;
      return;
    }
    app.st.items = app.st.items.filter((i: any) => i.id !== id);
    app.changed();
    app.close();
  }
</script>

<svelte:document {onpaste} />
<div class="hd"><h2>{id ? 'Edit item' : 'New item'}</h2><button class="x" aria-label="Close" onclick={() => app.close()}>×</button></div>
<div class="form">
  <label>Name<input bind:value={t.name} placeholder="e.g. Greater Essence of Haste" /></label><label
    >Group<select bind:value={t.group}>{#each GROUPS as g (g)}<option>{g}</option>{/each}</select></label
  >
  <label>Gold fee to receive 1<input bind:value={t.g} inputmode="numeric" placeholder="from poe2db" /></label><label
    >Tier badge<select bind:value={t.badge}
      ><option value="">none</option><option value="G">G — Greater</option><option value="P">P — Perfect</option></select
    ></label
  >
</div>
<div style="display:flex;gap:12px;align-items:center;margin:14px 0 6px">
  <span id="ePrev"><Icon it={t} z={44} /></span><span class="small mute"
    >Items get their picture from the game automatically. To use your own, upload a picture or paste a screenshot crop (Ctrl+V) into the
    box.</span
  >
</div>
<div
  class="drop"
  id="eDrop"
  tabindex="0"
  role="button"
  style="margin-top:8px"
  ondragover={e => e.preventDefault()}
  ondrop={e => {
    e.preventDefault();
    takeFile(e.dataTransfer?.files[0]);
  }}
>
  Paste or drop an image here, or <label style="color:var(--gold);cursor:pointer;text-decoration:underline"
    >choose a file<input type="file" accept="image/*" hidden onchange={e => takeFile(e.currentTarget.files?.[0])} /></label
  >
</div>
<div class="bar" style="margin-top:16px">
  {#if id}<button class="btn danger" onclick={del}>{sure ? 'Used in a recipe or pool — click again to delete' : 'Delete item'}</button>{/if}<span
    class="sp"
  ></span><button class="btn" onclick={() => app.close()}>Cancel</button><button class="btn pri" onclick={save}>Save</button>
</div>

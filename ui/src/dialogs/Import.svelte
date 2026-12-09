<!-- Import: replaces the desk with an export. -->
<script lang="ts">
  import { loadState } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  let text = $state('');
  let err = $state('');
  function load() {
    try {
      const o = JSON.parse(text);
      if (!o || typeof o !== 'object' || !Array.isArray(o.items)) throw 0;
      const { st } = loadState(o, {});
      app.replace(st);
      app.close();
      app.toast('Imported');
    } catch {
      err = 'That does not look like an export from this desk.';
    }
  }
</script>

<div class="hd"><h2>Import</h2><button class="x" aria-label="Close" onclick={() => app.close()}>×</button></div>
<p class="small mute">Paste an export. This replaces your current data.</p>
<textarea id="imT" placeholder={'{"v":2,…}'} bind:value={text}></textarea>
<p id="imErr" class="small neg">{err}</p>
<div class="bar"><span class="sp"></span><button class="btn" onclick={() => app.close()}>Cancel</button><button class="btn pri" onclick={load}>Load</button></div>

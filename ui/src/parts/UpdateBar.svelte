<!-- The bar at the bottom while an update downloads or waits to be installed. -->
<script lang="ts">
  import { updates } from '../lib/updates.svelte';
  const s = $derived(updates.s);
</script>

<div class="updbar" id="updBar" hidden={!['downloading', 'ready', 'installing'].includes(s.state)}>
  {#if s.state === 'downloading'}<span class="small">Downloading version <b>{s.version}</b>… {Math.round((s.progress || 0) * 100)}%</span>
  {:else if s.state === 'ready'}<span>Version <b>{s.version}</b> is ready.</span><button class="btn sm pri" onclick={() => updates.install()}
      >Restart now</button
    ><span class="small mute">or it installs when you close the app</span>
  {:else if s.state === 'installing'}<span class="small">Installing the update…</span>{/if}
</div>

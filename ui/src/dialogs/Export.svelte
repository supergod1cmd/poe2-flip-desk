<!-- Export: the whole desk as text, to keep or to load on another PC. -->
<script lang="ts">
  import { app } from '../lib/app.svelte';
  const text = JSON.stringify(app.st);
  let ta: HTMLTextAreaElement | undefined = $state();
  function copy() {
    navigator.clipboard?.writeText(text).then(
      () => app.toast('Copied'),
      () => {
        ta?.select();
        app.toast('Select all and copy');
      }
    );
  }
</script>

<div class="hd"><h2>Export</h2><button class="x" aria-label="Close" onclick={() => app.close()}>×</button></div>
<p class="small mute">Copy this text somewhere safe. Import it here (or on another device) to restore everything.</p>
<textarea id="exT" readonly bind:this={ta}>{text}</textarea>
<div class="bar"><span class="sp"></span><button class="btn pri" onclick={copy}>Copy</button></div>

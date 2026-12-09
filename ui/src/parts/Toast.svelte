<script lang="ts">
  import { app } from '../lib/app.svelte';
</script>

<div class={'toast' + (app.toastOn ? ' on' : '')} id="toast" role="status">{app.toastText}</div>

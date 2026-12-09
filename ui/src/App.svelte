<script lang="ts">
  import { appInfo } from './lib/api';
  let info = $state('');
  appInfo().then(i => (info = `PoE2 Flip Desk ${i.version}`));
</script>

<main><h1>{info || 'PoE2 Flip Desk'}</h1></main>

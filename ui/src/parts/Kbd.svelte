<script lang="ts">
  let { keys }: { keys: string } = $props();
</script>

{#each keys.split('+') as k, i}{#if i}+{/if}<kbd>{k}</kbd>{/each}

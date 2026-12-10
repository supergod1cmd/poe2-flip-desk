<!-- A button that asks to be clicked twice: the first click shows `sure`, the second does it. -->
<script lang="ts">
  let { label, sure, cls = 'btn', id, onyes }: { label: string; sure: string; cls?: string; id?: string; onyes: () => void } = $props();
  let armed = $state(false);
</script>

<button
  class={cls}
  {id}
  onclick={() => {
    if (!armed) armed = true;
    else {
      armed = false;
      onyes();
    }
  }}>{armed ? sure : label}</button
>

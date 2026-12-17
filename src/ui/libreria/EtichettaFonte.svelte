<script>
  import {datiFonte} from '../fonte.js';
  let {voce} = $props();
  const d = $derived(datiFonte(voce));
</script>

{#if d}<span class={d.cls} title={d.title}>{d.testo}</span>{/if}

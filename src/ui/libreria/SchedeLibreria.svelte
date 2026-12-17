<script>
  import {vistaSchede as v} from './vista.svelte.js';
</script>

{#each v.schede as k}
  <button type="button" class={'sb' + (k.id === v.attiva ? ' on' : '')} data-act="libCat" data-arg={k.id} role="tab" aria-selected={k.id === v.attiva}>{k.t} <span class="muted">{k.n}</span></button>
{/each}
<button type="button" class={'sb' + (v.attiva === 'import' ? ' on' : '')} data-act="libCat" data-arg="import">Import &amp; offline</button>

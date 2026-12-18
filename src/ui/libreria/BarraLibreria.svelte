<script>
  import {vistaBarra as v} from './vista.svelte.js';
</script>

<label class="sr" for="lib_q">Search</label><input type="search" id="lib_q" value={v.q} placeholder={v.segnaposto}>
{#each v.filtri as f}
  <select id={f.id} data-lib={f.lib} aria-label={f.label}><option value="">{f.vuoto}</option>{#each f.opzioni as o}<option value={o.v} selected={o.sel}>{o.t}</option>{/each}</select>
{/each}

<script>
  import EtichettaFonte from './EtichettaFonte.svelte';
  import {vistaLista as v} from './vista.svelte.js';
</script>

{#each v.righe as e}
  <button type="button" role="option" data-act="libPick" data-arg={e.id} aria-selected={e.id === v.selezionato}><span>{e.n}</span>{' '}{#if e.src !== 'SRD'}<EtichettaFonte voce={e} />{/if}<span class="k">{e.k || ''}</span></button>
{/each}
{#if v.oltre > 0}<p class="muted" style="padding:8px 10px">{v.oltre} more: refine your search.</p>{/if}
{#if v.vuoto}<p class="muted" style="padding:8px 10px">Nothing matches.</p>{/if}

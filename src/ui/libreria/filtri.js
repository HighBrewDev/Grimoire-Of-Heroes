// Quali filtri mostra la barra della Libreria per una categoria e con quali opzioni: dati puri, nessun HTML.
// Chi li disegna (componente Svelte) non conosce le regole; chi li applica (libFiltered in app.js) legge gli stessi valori da G.libF.
const SIGLE_CR = ['0-1', '2-4', '5-10', '11-16', '17-30'];
const RARITA = ['Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary', 'Artifact', 'Varies'];

const filtro = (id, lib, label, vuoto, opzioni, corrente) =>
  ({id, lib, label, vuoto, opzioni:opzioni.map(([v, t]) => ({v:String(v), t:t ?? String(v), sel:String(v) === String(corrente)}))});

// cat: categoria attiva · f: valori scelti (G.libF) · fonti: fonti presenti nella categoria · classiIncantatrici: nomi delle classi SRD con incantesimi
export function filtriLibreria({cat, f, fonti, classiIncantatrici}){
  const out = [];
  if (cat === 'spells'){
    out.push(filtro('lf_lv', 'lv', 'Spell level', 'All levels', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => [n, n ? 'Level ' + n : 'Cantrips']), f.lv));
    out.push(filtro('lf_cls', 'cls', 'Class list', 'All classes', classiIncantatrici.map(n => [n]), f.cls));
  }
  if (cat === 'monsters') out.push(filtro('lf_cr', 'cr', 'Challenge rating', 'Any CR', SIGLE_CR.map(r => [r, 'CR ' + r]), f.cr));
  if (cat === 'items') out.push(filtro('lf_rar', 'rar', 'Rarity', 'Any rarity', RARITA.map(r => [r]), f.rar));
  if (fonti.length > 1) out.push(filtro('lf_src', 'src', 'Source', 'All sources', fonti.map(s => [s, s === 'Quick' ? 'Summaries' : s]), f.src));
  return out;
}

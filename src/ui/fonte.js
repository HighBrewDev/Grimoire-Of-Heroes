// Etichetta della fonte di una voce (SRD, Riassunto, Homebrew, importata): un solo posto che decide classe, tooltip e testo.
// La usano sia il vecchio renderer a stringhe (srcTag in app.js) sia i componenti Svelte, così non si divergono.
export function datiFonte(e){
  if (!e) return null;
  if (e.src === 'Homebrew') return {cls:'src brew', title:'Made by you in Homebrew', testo:'Homebrew'};
  const cls = 'src ' + (e.src === 'SRD' ? 'srd' : e.src === 'Quick' ? 'quick' : '');
  const title = e.src === 'Quick' ? 'Short table summary written for this tool' : e.src === 'SRD' ? 'System Reference Document 5.2.1 (CC-BY-4.0)' : 'Imported by you';
  return {cls, title, testo:e.src === 'Quick' ? 'Summary' : e.src};
}

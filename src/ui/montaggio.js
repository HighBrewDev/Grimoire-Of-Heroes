// Adapter fra l'app a stringhe (app.js, innerHTML + data-act) e i componenti Svelte.
// Un solo compito: montare un componente dentro un elemento che l'app ha già creato, una volta sola per elemento,
// e smontare quelli il cui elemento è sparito dalla pagina (l'app rifà l'HTML del capitolo a ogni render).
// Gli eventi restano quelli delegati dell'app (data-act): i componenti non gestiscono click propri.
import {mount, unmount, flushSync} from 'svelte';

const vivi = new Map();   // elemento -> istanza

export function monta(Componente, bersaglio, props = {}){
  for (const [el, istanza] of vivi) if (!el.isConnected){ unmount(istanza); vivi.delete(el); }
  if (!bersaglio || vivi.has(bersaglio)) return;
  vivi.set(bersaglio, mount(Componente, {target:bersaglio, props}));
}
// Dopo aver cambiato lo stato reattivo, chi legge subito il DOM (altro codice dell'app) lo trova già aggiornato.
export const applica = () => flushSync();

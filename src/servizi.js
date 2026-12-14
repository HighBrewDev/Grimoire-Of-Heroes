// Porta verso servizi che vivono ancora in app.js (Dependency Inversion): i moduli di regole dipendono da questa
// interfaccia stretta e non da app.js. app.js registra le implementazioni all'avvio; di default non c'è nulla.
export const servizi = {
  brewClass: () => undefined,   // (nome classe) -> classe homebrew dell'utente, se esiste
};

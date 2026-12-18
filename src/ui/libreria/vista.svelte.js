// Stato di vista della lista della Libreria (Observer): app.js lo scrive, il componente lo legge e si ridisegna da solo.
// Contiene solo ciò che serve a disegnare, non regole.
export const vistaLista = $state({righe:[], selezionato:null, oltre:0, vuoto:false});

// Schede delle categorie in alto: [{id, t, n}] più quella attiva ('import' è la scheda fissa a destra).
export const vistaSchede = $state({schede:[], attiva:null});

// Barra sopra la lista: testo cercato, segnaposto e filtri (vedi filtri.js). Il testo digitato non passa da qui: l'input è libero.
export const vistaBarra = $state({q:'', segnaposto:'', filtri:[]});

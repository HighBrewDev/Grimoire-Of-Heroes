// Stato di vista della lista della Libreria (Observer): app.js lo scrive, il componente lo legge e si ridisegna da solo.
// Contiene solo ciò che serve a disegnare, non regole.
export const vistaLista = $state({righe:[], selezionato:null, oltre:0, vuoto:false});

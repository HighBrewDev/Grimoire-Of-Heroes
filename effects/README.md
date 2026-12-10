# Livello effetti (porting, fase 6)

Modulo isolato, senza dipendenze e senza build: non conosce la logica dell'app e non la tocca. Si accende solo con `html[data-effects="full|reduced|off"]`
(l'attributo lo possiede il design system / schermata "Aspetto"; se manca vale `off`).

| File | Cosa fa |
|---|---|
| `effects.js` | `init()` (braci e inclinazione sulla copertina `#coverBk`), `transition(fn)` (View Transitions), `measure(ms)` (frame time), `suggest()` (livello iniziale: telefono debole = `off`) |
| `effects.css` | luccichio titolo, pagina che si gira fra capitoli, carte che entrano scorrendo (CSS scroll-driven), stile dado |
| `dice3d.js` | `await createDie(host, {sides:6\|20})` → `{roll(valore?), el, destroy}`: dado WebGL con Three.js, caricato solo alla prima creazione (import dinamico) |
| `vendor/` | Three.js 0.160.1 (MIT) in locale, funziona offline; se `window.THREE` esiste già (HTML singolo) viene usato quello |
| `demo.html` | pagina di prova con interruttore, capitoli finti, dadi e pulsante "Misura frame time" (da usare sul telefono) |
| `bench.js` | `node effects/bench.js [cartella]`: misura e screenshot per livello (1440 e 390 con CPU 4x lenta) |

## Livelli
- **off**: nulla cambia. Default su telefono debole (coarse pointer e ≤4 GB / ≤4 core). `suggest()` lo calcola.
- **reduced**: luccichio sul titolo, dissolvenza breve fra capitoli.
- **full**: in più braci su canvas (con guardia: se il frame time sale sopra 26 ms dimezza le braci, poi le spegne ed emette `fx:degraded`), inclinazione al puntatore, pagina che si gira, carte con scroll-driven animation, dado 3D (WebGL, funziona in tutti i browser con WebGL: Chrome, Firefox, Safari, Opera).

## Aggancio all'app (da fare nel capocantiere, 3 righe)
1. `<link rel="stylesheet" href="effects/effects.css">` e `<script type="module">import Fx from './effects/effects.js'; Fx.init(); window.Fx = Fx</script>` in `index.html`; i due file nel `SHELL` di `sw.js`.
2. Cambio capitolo: `window.Fx ? Fx.transition(render) : render()` al posto di `render()`.
3. Il dado dell'app può chiamare `createDie` e poi usare il valore che l'app ha già tirato: `die.roll(valoreDellApp)` (il dado mostra, non decide).
Con HTML singolo/offline serve inlinare i tre file (build); finché non c'è la build il modulo resta fuori da `index.html`.

## Note
- GSAP non è usato: View Transitions + CSS scroll-driven + Web Animations bastano; si aggiunge solo se serve una timeline vera (level up).
- Il dado in solo CSS 3D è stato scartato: si rompeva a seconda del browser. WebGL (Three.js) è lo standard e rende uguale ovunque; costo ~670 KB solo se si crea un dado.
- I numeri del d20 non seguono la disposizione dei dadi veri (opposti = 21).
- Misure in headless sono software: confrontare i livelli, non leggere i valori assoluti. Quelle vere si fanno sul telefono con la pagina demo.
- **Dadi GLB (`dadi/`)**: con effetti `full` i dadi sono modelli (d4, d6, d8, d10, d12, d20, d100-decine; ~1,3 MB in tutto, caricati alla prima volta e poi in cache dal service worker). Il corpo fisico resta il poliedro ideale: il valore voluto si ottiene ruotando il modello con una simmetria del poliedro (`symmetry()` in `dice3d.js`), il valore e l'orientamento dei numeri di ogni faccia stanno in `scenes[0].extras.dado` del GLB (`vals`, `up`, `vv` per il d4). Se il GLB non si carica (offline alla prima volta, HTML singolo) quel dado torna procedurale. Con `reduced` si usano sempre i dadi procedurali (più leggeri). Credito: byelaman su CGTrader (Royalty Free License), vedi `legal.html`.
- I GLB si rigenerano da un modello grezzo con `scripts/dadi/` (vedi README lì).
- **Vassoio dadi (`vassoio.js`, `moneta.js`, opzionale)**: con il tasto "Hand" nella barra dei dadi (interruttore salvato su questo dispositivo, serve effetti ridotti o pieni) i dadi toccati non si tirano da soli: finiscono sul tavolo con una idle animation, li prendi col mouse o il dito e li lanci (tocco = spinta minima; più li agiti mentre li tieni, più forte parte e più rimbalzano). **Il risultato è la faccia in alto a dado fermo** (fisica cannon-es dal vivo, stesso layer e stessi modelli di `dice3d.js` tramite `kit()`): se un dado resta di taglio o in bilico riceve un colpetto e ricade. Formula e totale in una barra sopra la barra dei dadi; a fine lancio parte `fx:vassoio` e l'app lo scrive in cronologia come ogni altro tiro (un solo d20 mantiene 20/1 naturali ed affaticamento). Max 12 dadi (d100 e d20 con vantaggio contano 2). A telefono/tablet (`pointer:coarse`) il tavolo è un overlay con fondo scuro che prende il tocco, quindi la pagina non scorre mentre lanci; con mouse i dadi galleggiano sulla pagina. Un tiro normale (prova, attacco) ritira il tavolo. Moneta: cilindro generato in codice con UV affini sull'atlante (testa a sinistra, croce a destra), mappe in `moneta/*.webp` (~75 KB), generate da `scripts/moneta/crea.py`.

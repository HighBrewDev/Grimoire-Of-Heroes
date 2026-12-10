# Pipeline dei dadi GLB (scripts di lavoro)

Sorgente: `ImageToStl.com_Dice7_render.glb` (7 mesh, ~175 MB, nessuna texture: numeri e simboli sono geometria, due materiali per dado: `Bright paint procedural` = corpo, `silver` = numeri). Non sta nel repo (è nei file di progetto). Credito: byelaman su CGTrader (Royalty Free License).

Passi (percorsi di lavoro `/tmp/work`, da adattare; servono `@gltf-transform/core|extensions|functions`, `meshoptimizer`):
1. dividere il file in un GLB per dado (nodi d20, d8, d6, d4, d10, d100 e l'ultimo, che è il **d12**);
2. `opt.mjs` (con `FLOAT=1`): semplifica con meshoptimizer (corpo ~4-8k triangoli, numeri ~6-10k) e toglie UV;
3. `geo.mjs` rileva i piani delle facce, `bake.mjs` allinea il modello al poliedro di `effects/dice3d.js` (rotazione + scala sull'incentro) e lo scrive nel sistema di riferimento della fisica;
4. `glyphs.mjs` + `orient.html`: baricentro dei numeri per faccia e orientamento (confronto con testo ruotato); i valori di ogni faccia sono stati letti a occhio e controllati con le facce opposte (d20 somma 21, d12 13, d8 9);
5. `final.mjs`: quantizza (14 bit posizioni, 8 bit normali), scrive `effects/dadi/dado-dN.glb` con `scenes[0].extras.dado = {sides, vals, up | vv}`.

Valori per indice di faccia di `hull()` (stesso ordine di `dice3d.js`): vedi `VALS` in `final.mjs`. d4: `vv` = valore per indice di vertice. d100: le facce sono le decine (1..10, 10 = "00").

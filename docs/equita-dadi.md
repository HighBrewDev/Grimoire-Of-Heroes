# Equità del lancio dal vivo del vassoio dadi

Misura con `node scripts/equita/misura.mjs --n 5000 --seed 11` (115 s). Stessa fisica dell'app (`effects/fisica.js`): 5000 lanci per dado, un terzo con il pulsante Throw, un terzo a tocco, un terzo lanciato col dito, posizione e orientamento di partenza casuali, scala 0,6 su PC e 1 su telefono. Dopo ogni lancio si legge la faccia in alto come fa l'app (con i colpetti ai dadi di taglio).

Chi-quadro sulle facce contro la distribuzione uniforme. **p** è la probabilità di vedere uno scarto così grande o più con un dado perfetto: sotto 0,001 il dado viene segnalato (soglia bassa perché sono 14 prove insieme). "per tipo" è lo stesso p separato per Throw / tocco / dito. "Colpetti" = quanti lanci si sono fermati di taglio e hanno ricevuto un colpetto (tra parentesi quelli rimasti storti dopo 5 colpetti).

| Scena | Dado | Facce | Lanci | χ² | p | p per tipo | Scarto max | Colpetti | Esito |
|---|---|---|---|---|---|---|---|---|---|
| pc | d4 | 4 | 5000 | 6.5 | 0.088 | 0.88 / 0.17 / 0.12 | 5.4% | 324 (0) | ok |
| pc | d6 | 6 | 5000 | 6.5 | 0.257 | 0.65 / 0.20 / 0.29 | 5.9% | 130 (0) | ok |
| pc | d8 | 8 | 5000 | 10.5 | 0.161 | 0.29 / 0.64 / 0.61 | 9.3% | 422 (0) | ok |
| pc | d10 | 10 | 5000 | 21.5 | 0.011 | 0.10 / 0.08 / 0.55 | 11.8% | 396 (0) | ok |
| pc | d12 | 12 | 5000 | 15.4 | 0.164 | 0.33 / 0.18 / 0.66 | 11.8% | 551 (0) | ok |
| pc | d20 | 20 | 5000 | 9.1 | 0.972 | 0.58 / 0.58 / 0.21 | 10.8% | 433 (0) | ok |
| pc | moneta | 2 | 5000 | 0.5 | 0.480 | 0.19 / 0.45 / 0.49 | 1.0% | 1192 (0) | ok |
| telefono | d4 | 4 | 5000 | 1.2 | 0.747 | 0.53 / 0.62 / 0.65 | 2.2% | 461 (0) | ok |
| telefono | d6 | 6 | 5000 | 4.5 | 0.478 | 0.23 / 0.05 / 0.86 | 5.0% | 166 (0) | ok |
| telefono | d8 | 8 | 5000 | 7.5 | 0.383 | 0.28 / 0.29 / 0.35 | 7.4% | 526 (0) | ok |
| telefono | d10 | 10 | 5000 | 9.2 | 0.418 | 0.34 / 0.09 / 0.43 | 10.4% | 772 (0) | ok |
| telefono | d12 | 12 | 5000 | 20.2 | 0.043 | 0.16 / 0.18 / 0.22 | 13.3% | 1006 (0) | ok |
| telefono | d20 | 20 | 5000 | 14.5 | 0.755 | 0.93 / 0.25 / 0.85 | 14.0% | 836 (0) | ok |
| telefono | moneta | 2 | 5000 | 0.0 | 0.932 | 0.25 / 0.12 / 0.81 | 0.1% | 1475 (0) | ok |

Nessun dado segnalato: sono tutti compatibili con un dado equo a questa numerosità. Un test con N lanci non dimostra l'equità, esclude solo scarti più grandi di circa 4-7 punti percentuali per faccia; per scarti più piccoli servono più lanci (`--n 20000`).

## Controllo dei due casi al limite
Nella prima passata (seme 11, 5.000 lanci) due prove sono uscite con p basso ma sopra la soglia: d10 su PC (p = 0,011) e d12 su telefono (p = 0,043). Con 14 prove insieme è normale che una o due cadano sotto 0,05 per puro caso, quindi le ho rifatte con un altro seme e 20.000 lanci: d10 su PC p = 0,85 (scarto massimo 2,6%), d12 su telefono p = 0,74 (scarto massimo 3,1%). Erano rumore.

## Cosa ha trovato la misura (e cosa è stato sistemato)
- **Moneta**: la prima versione ricevette colpetti (conteggiati tutti) pari al 34-43% dei lanci e, dopo 3 colpetti, in circa il 3-5% restava ancora appoggiata di sbieco a un muro; dopo la sistemazione i colpetti sono circa il 24-30% dei lanci (alcuni lanci ne servono più d'uno) e nessuna moneta resta storta. Ora la moneta si addormenta solo quando è davvero ferma (soglia di velocità più bassa), smorza di più la rotazione, il colpetto spinge verso il centro e dal terzo in poi sposta la moneta dal muro. Risultato: nessuna moneta storta dopo i colpetti.
- **Dadi**: dal 2% al 12% dei lanci (d6 il meno, d12 il più) si fermano in bilico e ricevono un colpetto; nessuno resta storto. Le facce in alto sono compatibili con dadi equi.
- La misura gira sullo stesso `effects/fisica.js` dell'app: se cambia attrito, rimbalzo, scala o colpetti, basta rilanciarla (`node scripts/equita/misura.mjs`).

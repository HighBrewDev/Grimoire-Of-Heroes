// Misura d'equità del lancio dal vivo del vassoio dadi, alla Owlbear: N lanci per dado (e per la moneta) con LA STESSA fisica dell'app
// (effects/fisica.js: stessi corpi, stesso attrito, stesso rimbalzo, stessa lettura della faccia in alto, stesso colpetto ai dadi di taglio),
// poi chi-quadro sulle facce. Gira in Node, senza browser.
// Uso: node scripts/equita/misura.mjs [--n 3000] [--seed 1] [--pc | --telefono] [--solo 20,6,coin] [--out docs/equita-dadi.md]
// I tre modi di lanciare (pulsante Throw, tocco, lancio col dito) pesano un terzo ciascuno; posizione di partenza e orientamento sono casuali.
import * as CANNON from '../../effects/vendor/cannon-es.js';
import {kit} from '../../effects/dice3d.js';
import {fisica} from '../../effects/moneta.js';
import {FIS, mondo, corpo, velocitaIniziale, agitazione, rimbalzo, colpetto, faccia} from '../../effects/fisica.js';
import {writeFileSync} from 'node:fs';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const N = +arg('n', 3000), seed0 = +arg('seed', 1), solo = arg('solo', null), out = arg('out', null);
const configs = arg('telefono', false) ? ['telefono'] : arg('pc', false) ? ['pc'] : ['pc', 'telefono'];
// stesse misure dell'app: pxR = 9% del lato corto (34-80 px); W = 0,86 della mezza larghezza, D = 0,84 della mezza altezza; scala dei dadi 0,6 su PC e 1 su telefono
const ARENA = {pc:{W:7.7, D:4.2, S:.6}, telefono:{W:4.8, D:7.7, S:1}};

let st = seed0;   // PRNG con seme (mulberry32): le misure si ripetono identiche
Math.random = () => { st = (st + 0x6D2B79F5) | 0; let t = Math.imul(st ^ (st >>> 15), 1 | st); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = (a, b) => a + Math.random() * (b - a);
const quatCasuale = () => { const u1 = Math.random(), u2 = Math.random() * 2 * Math.PI, u3 = Math.random() * 2 * Math.PI, a = Math.sqrt(1 - u1), b = Math.sqrt(u1); return {x:a * Math.sin(u2), y:a * Math.cos(u2), z:b * Math.sin(u3), w:b * Math.cos(u3)}; };

// chi-quadro: coda superiore P(X ≥ x) con df gradi di libertà (gamma incompleta regolarizzata, Numerical Recipes)
function gammaln(x){ const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, .1208650973866179e-2, -.5395239384953e-5]; let y = x, t = x + 5.5; t -= (x + .5) * Math.log(t); let s = 1.000000000190015; for (const k of c) s += k / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
function gammq(a, x){
  if (x <= 0) return 1;
  if (x < a + 1){ let ap = a, sum = 1 / a, del = sum; for (let n = 0; n < 500; n++){ ap++; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-12) break; } return 1 - sum * Math.exp(-x + a * Math.log(x) - gammaln(a)); }
  let b = x + 1 - a, c = 1 / 1e-300, d = 1 / b, h = d;
  for (let i = 1; i < 500; i++){ const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-12) break; }
  return Math.exp(-x + a * Math.log(x) - gammaln(a)) * h;
}
const pChi = (chi, df) => gammq(df / 2, chi / 2);

const K = kit(), forme = {coin:{sh:fisica(), sides:'coin', n:2}};
for (const s of [4, 6, 8, 10, 12, 20]) forme[s] = {sh:K.shape(s), sides:s, n:s === 4 ? 4 : K.shape(s).F.length};
const lista = (solo ? String(solo).split(',') : ['4', '6', '8', '10', '12', '20', 'coin']);

function lancio(tipo, {W, D}){
  if (tipo === 0){ return {v:[rnd(-4, 4), -rnd(FIS.VMIN, FIS.VMIN + 8)], en:0}; }                       // pulsante Throw
  if (tipo === 1){ const a = rnd(-.3, .3), sp = FIS.VMIN * rnd(1, 1.25); return {v:[Math.sin(a) * sp, -Math.cos(a) * sp], en:0}; }   // tocco
  const a = rnd(-.6, .6), en = rnd(0, 1), sp = Math.min(FIS.VMAX, rnd(FIS.VMIN, FIS.VMAX)) * (1 + .35 * en);   // lancio col dito
  return {v:[Math.sin(a) * sp + rnd(-1.2, 1.2), -Math.cos(a) * sp + rnd(-1.2, 1.2)], en};
}

function misura(forma, cfg, n){
  const {W, D, S} = ARENA[cfg], {world} = mondo(CANNON, {W, D}), conta = new Array(forma.n).fill(0), perTipo = [0, 1, 2].map(() => new Array(forma.n).fill(0));
  let colpetti = 0, storti = 0, tempoMax = 0;
  for (let i = 0; i < n; i++){
    const tipo = i % 3, l = lancio(tipo, {W, D});
    world.defaultContactMaterial.restitution = rimbalzo(l.en);
    const p = {x:rnd(-W * .6, W * .6), y:1.7, z:D * .78}, b = corpo(CANNON, forma.sh, S, p, quatCasuale(), velocitaIniziale(l.v[0], l.v[1]), agitazione(l.en), forma.sides === 'coin');
    world.addBody(b); let nudge = 0, t = 0, tot = 0, f;
    for (;;){
      world.step(1 / 120); t += 1 / 120; tot += 1 / 120;
      if (b.sleepState === 2 || t > 5.5){
        f = faccia(forma.sh, b.quaternion, forma.sides, forma.sides === 'coin');
        if (f.cos < FIS.sogliaCos && nudge < FIS.colpetti){ colpetti++; colpetto(b, nudge++); t = 0; continue; }
        if (f.cos < FIS.sogliaCos) storti++;
        break;
      }
    }
    tempoMax = Math.max(tempoMax, tot);
    conta[f.top]++; perTipo[tipo][f.top]++; world.removeBody(b);
  }
  const att = n / forma.n, chi = conta.reduce((a, o) => a + (o - att) ** 2 / att, 0), p = pChi(chi, forma.n - 1);
  const pt = perTipo.map(c => { const a = c.reduce((x, y) => x + y, 0) / forma.n; return pChi(c.reduce((x, o) => x + (o - a) ** 2 / a, 0), forma.n - 1); });
  return {conta, chi, df:forma.n - 1, p, pt, colpetti, storti, scarto:Math.max(...conta.map(o => Math.abs(o / att - 1))), tempoMax};
}

const righe = []; let bocciati = 0; const t0 = Date.now();
for (const cfg of configs) for (const k of lista){
  const f = forme[k]; if (!f) throw new Error('dado sconosciuto: ' + k);
  const r = misura(f, cfg, N), ok = r.p >= .001 && r.pt.every(x => x >= .001); if (!ok) bocciati++;
  const nome = k === 'coin' ? 'moneta' : 'd' + k, nf = f.n;
  righe.push(`| ${cfg} | ${nome} | ${nf} | ${N} | ${r.chi.toFixed(1)} | ${r.p.toFixed(3)} | ${r.pt.map(x => x.toFixed(2)).join(' / ')} | ${(r.scarto * 100).toFixed(1)}% | ${r.colpetti} (${r.storti}) | ${ok ? 'ok' : '**da guardare**'} |`);
  console.error(`${cfg} ${nome}: chi2=${r.chi.toFixed(1)} p=${r.p.toFixed(3)} scarto max ${(r.scarto * 100).toFixed(1)}% colpetti ${r.colpetti} (${r.storti} storti) conta=${r.conta.join(',')}`);
}
const md = `# Equità del lancio dal vivo del vassoio dadi

Misura con \`node scripts/equita/misura.mjs --n ${N} --seed ${seed0}\` (${((Date.now() - t0) / 1000).toFixed(0)} s). Stessa fisica dell'app (\`effects/fisica.js\`): ${N} lanci per dado, un terzo con il pulsante Throw, un terzo a tocco, un terzo lanciato col dito, posizione e orientamento di partenza casuali, scala 0,6 su PC e 1 su telefono. Dopo ogni lancio si legge la faccia in alto come fa l'app (con i colpetti ai dadi di taglio).

Chi-quadro sulle facce contro la distribuzione uniforme. **p** è la probabilità di vedere uno scarto così grande o più con un dado perfetto: sotto 0,001 il dado viene segnalato (soglia bassa perché sono ${righe.length} prove insieme). "per tipo" è lo stesso p separato per Throw / tocco / dito. "Colpetti" = quanti lanci si sono fermati di taglio e hanno ricevuto un colpetto (tra parentesi quelli rimasti storti dopo ${FIS.colpetti} colpetti).

| Scena | Dado | Facce | Lanci | χ² | p | p per tipo | Scarto max | Colpetti | Esito |
|---|---|---|---|---|---|---|---|---|---|
${righe.join('\n')}

${bocciati ? `**${bocciati} prove da guardare**: vedi le righe segnate.` : 'Nessun dado segnalato: sono tutti compatibili con un dado equo a questa numerosità.'} Un test con N lanci non dimostra l'equità, esclude solo scarti più grandi di circa ${(300 / Math.sqrt(N)).toFixed(0) === '0' ? 1 : (300 / Math.sqrt(N)).toFixed(0)}-${(500 / Math.sqrt(N) | 0) || 1} punti percentuali per faccia; per scarti più piccoli servono più lanci (\`--n 20000\`).
`;
if (out) writeFileSync(out, md); else console.log(md);
process.exit(bocciati ? 1 : 0);

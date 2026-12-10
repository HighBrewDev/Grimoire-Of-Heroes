// Misura d'equità (scripts/equita/misura.mjs): in piccolo, per accorgersi subito se un cambio alla fisica del vassoio rende un dado o la moneta chiaramente sbilanciati.
// La misura grande (5.000 lanci per dado, report in docs/equita-dadi.md) si lancia a mano: node scripts/equita/misura.mjs --n 5000
const {assert} = require('../lib');
const {execFileSync} = require('child_process');
const path = require('path');
module.exports = {sezione:'equita', test:[
  ['equità: 600 lanci fisici per d6, d20 e moneta non scostano dal dado equo (chi-quadro, seme fisso)', async () => {
    const out = execFileSync(process.execPath, [path.join(__dirname, '..', '..', 'scripts', 'equita', 'misura.mjs'), '--n', '600', '--seed', '5', '--solo', '6,20,coin'], {encoding:'utf8', stdio:['ignore', 'pipe', 'pipe'], timeout:25000});
    assert.ok(/\| pc \| d6 \|/.test(out) && /\| telefono \| moneta \|/.test(out), out.slice(0, 400));
    assert.ok(!/da guardare/.test(out), out);
  }],
]};

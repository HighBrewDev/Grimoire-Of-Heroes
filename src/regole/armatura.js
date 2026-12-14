// Classe Armatura: si ricava dall'armatura indossata, dallo scudo, dai bonus magici e dalla difesa senza armatura di classe.
import {mod, clamp, norm} from '../util.js';
import {LIM} from '../stato.js';
import {hasClass} from './classi.js';
import {itemStats, isLive} from './oggetti.js';

export function acParts(c){
  const dex = mod(c.abilities.dex), parts = [];
  let body = null, bodyIt = null, shield = null, bonus = 0;
  for (const it of c.inventory || []){
    if (!isLive(it)) continue;
    const st = itemStats(it);
    if (st.kind === 'shield'){ if (!shield) shield = {it, st}; }
    else if (st.kind === 'armor'){ if (!body || st.ar.acb > body.ar.acb){ body = {it, st}; } }
    else if (st.acm && !/^(ring|cloak) of protection$/.test(norm(it.n)) && norm(it.n) !== 'bracers of defense') parts.push({k:'item', n:it.n, v:st.acm});
  }
  const mag = x => x ? x.st.acm : 0;
  let base;
  if (body) base = {n:body.it.n, v:body.st.ar.acb + (body.st.ar.dexb ? (body.st.ar.dexmax !== undefined ? Math.min(body.st.ar.dexmax, dex) : dex) : 0), sub:`${body.st.ar.acb}${body.st.ar.dexb ? ` + Dex${body.st.ar.dexmax ? ' (max ' + body.st.ar.dexmax + ')' : ''}` : ''}`};
  else if (hasClass(c, 'Barbarian')) base = {n:'Unarmored Defense', v:10 + dex + mod(c.abilities.con), sub:'10 + Dex + Con'};
  else if (hasClass(c, 'Monk') && !shield) base = {n:'Unarmored Defense', v:10 + dex + mod(c.abilities.wis), sub:'10 + Dex + Wis'};
  else base = {n:'No armor', v:10 + dex, sub:'10 + Dex'};
  const out = [{k:'base', n:base.n, v:base.v, sub:base.sub}];
  if (body && mag(body)) out.push({k:'item', n:`${body.it.n}: magic bonus`, v:mag(body)});
  if (shield) out.push({k:'shield', n:shield.it.n, v:(shield.st.ar.acb || 2) + mag(shield)});
  const att = (c.inventory || []).filter(it => it.attuned).map(it => norm(it.n));
  const prot = att.filter(n => /^(ring|cloak) of protection$/.test(n)).length;
  if (prot) out.push({k:'item', n:'Ring / Cloak of Protection', v:prot});
  if (att.includes('bracers of defense') && !body && !shield) out.push({k:'item', n:'Bracers of Defense', v:2});
  out.push(...parts);
  const adj = clamp(+c.acBonus || 0, -LIM.acb, LIM.acb);
  if (adj) out.push({k:'adj', n:'AC adjustment', v:adj});
  return out;
}
export const getAC = c => Math.max(0, acParts(c).reduce((s, p) => s + p.v, 0));

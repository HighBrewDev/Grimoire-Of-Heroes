// Regole di classe e multiclasse: chi è l'eroe, quali classi ha, dadi vita, sottoclasse. Funzioni che leggono solo i dati dell'eroe e la libreria.
import {norm} from '../util.js';
import {SRD, QUICK, EXT, ALL, find} from '../libreria.js';
import {AB_ID, MC_PROF} from '../tabelle-regole.js';
import {servizi} from '../servizi.js';

export const srdClass = c => (SRD.classes || []).find(k => k.n === c.class);
export const clsInfo = c => srdClass(c) || QUICK.classes.find(k => k.n === c.class) || servizi.brewClass(c.class) || {};
export const speciesInfo = c => (find(c.species, 'species') || {}).o || {};
export const bgInfo = c => (find(c.background, 'backgrounds') || {}).o || {};
export const hdSize = c => clsInfo(c).hd || 8;
export const multi = c => c.multi || [];
export function classList(c){
  const rest = multi(c);
  return [{class:c.class, subclass:c.subclass || '', level:Math.max(1, c.level - rest.reduce((t, m) => t + m.level, 0)), main:true}, ...rest.map((m, i) => ({...m, i}))];
}
export const asClass = (c, e) => ({...c, class:e.class, subclass:e.subclass || '', level:e.level, multi:[]});
export const hasClass = (c, n) => classList(c).some(e => e.class === n);
export const classLabel = (c, subs) => multi(c).length ? classList(c).map(e => `${e.class}${subs && e.subclass ? ' (' + e.subclass + ')' : ''} ${e.level}`).join(' / ') : c.class + (subs && c.subclass ? ` (${c.subclass})` : '');
export // subclass picker: every subclass the tome knows for a class (SRD, summaries, imported), stored by its short name
const shortSub = n => String(n).replace(/^(Path|College|Circle|Oath|Warrior) of (the )?/, '').replace(/ (Domain|Patron|Sorcery)$/, '');
export function subsFor(cls){
  const list = [...ALL.filter(e => e.cat === 'subclasses' && (e.o.cls === cls || e.o.className === cls)).map(e => e.n), ...(QUICK.classes.find(k => k.n === cls)?.subsQuick || [])];
  return [...new Map(list.map(n => [norm(shortSub(n)), n])).values()].sort((a, b) => shortSub(a).localeCompare(shortSub(b)));
}
export function mcNeed(cls){ const p = String(clsInfo({class:cls}).prim || ''); return {ids:(p.toLowerCase().match(/[a-z]+/g) || []).map(w => AB_ID[w]).filter(Boolean), any:/ or /i.test(p), text:p}; }
export const mcMeets = (c, cls) => { const r = mcNeed(cls); return !r.ids.length || (r.any ? r.ids.some(a => (c.abilities[a] || 10) >= 13) : r.ids.every(a => (c.abilities[a] || 10) >= 13)); };
export // proficiencies a class grants when it isn't your first one (SRD 5.2.1, Multiclassing)
const mcProf = n => MC_PROF[n] ?? clsInfo({class:n}).mcProf ?? '';
export function hdPools(c){
  const m = {}; classList(c).forEach(e => { const d = hdSize(asClass(c, e)); m[d] = (m[d] || 0) + e.level; });
  return Object.entries(m).map(([d, n]) => ({d:+d, n, used:multi(c).length ? (c.hitDice.by?.[d] || 0) : (c.hitDice.used || 0)})).sort((a, b) => b.d - a.d);
}
export const hdText = c => hdPools(c).map(p => `${Math.max(0, p.n - p.used)} / ${p.n} d${p.d}`).join(' · ');
export function subclassOf(c){
  if (!c.subclass) return null;
  const q = norm(c.subclass);
  const srd = (srdClass(c)?.subs || []).find(s => norm(s.n) === q || norm(s.n).includes(q));
  if (srd) return {...srd, src:'SRD 5.2.1'};
  const quick = QUICK.subclasses.find(s => norm(s.n) === q);
  if (quick) return {...quick, src:quick.srcBook};
  const ext = EXT.find(e => e.cat === 'subclasses' && (norm(e.n) === q || norm(e.o.shortName) === q || norm(shortSub(e.n)) === q));
  if (ext?.src === 'Homebrew') return {...ext.o, src:'Homebrew'};
  if (ext) return {n:ext.n, src:ext.src, ext};
  return null;
}

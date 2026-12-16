// Regole di lancio incantesimi: caselle (anche multiclasse), incantesimi preparati, caratteristica da incantatore.
// Funzioni che leggono solo i dati dell'eroe e la libreria.
import {clamp} from '../util.js';
import {SRD, find} from '../libreria.js';
import {THIRD, FULL_SLOTS, PREP_EXTRA, FIXED_PREP} from '../tabelle-regole.js';
import {SPELL_AB} from '../costanti.js';
import {srdClass, clsInfo, classList, asClass, multi} from './classi.js';

export const isThird = c => (c.class === 'Fighter' && /eldritch knight/i.test(c.subclass || '')) || (c.class === 'Rogue' && /arcane trickster/i.test(c.subclass || ''));
export const padSlots = a => Array.from({length:9}, (_, i) => a[i] || 0);
export const FULL_CASTERS = ['Bard', 'Cleric', 'Druid', 'Sorcerer', 'Wizard'];
export const HALF_CASTERS = ['Paladin', 'Ranger'];
// Multiclass Spellcaster: one shared table for every Spellcasting class, Pact Magic kept apart
export function multiSlots(c){
  const per = classList(c).map(e => ({e, s:slotsFor(asClass(c, e))})).filter(x => x.s.type !== 'none');
  const std = per.filter(x => x.s.type === 'std'), pact = per.find(x => x.s.type === 'pact');
  const sum = k => per.some(x => x.s[k] !== undefined) ? per.reduce((t, x) => t + (x.s[k] || 0), 0) : undefined;
  const pactInfo = pact ? {n:Math.max(...pact.s.slots), lv:pact.s.slots.findIndex(n => n > 0) + 1} : null;
  let slots = padSlots([]);
  if (std.length === 1) slots = std[0].s.slots;
  else if (std.length > 1){
    const lv = std.reduce((t, {e}) => t + (FULL_CASTERS.includes(e.class) || clsInfo(e).caster === 'full' ? e.level : HALF_CASTERS.includes(e.class) || clsInfo(e).caster === 'half' ? Math.ceil(e.level / 2) : Math.floor(e.level / 3)), 0);
    slots = padSlots(FULL_SLOTS[clamp(lv, 1, 20) - 1]);
  }
  const base = {cantrips:sum('cantrips'), prepared:sum('prepared'), per:per.map(x => ({class:x.e.class, cantrips:x.s.cantrips, prepared:x.s.prepared}))};
  if (std.length) return {type:'std', slots, pact:pactInfo, ...base};
  if (pact) return {type:'pact', slots:pact.s.slots, ...base};
  return {type:'none', slots, ...base};
}
// Prepared-spell counts for official 2024 classes that are not in the SRD (they arrive as imported or homebrew classes); any other custom class has no table and stays a soft hint.
export function slotsFor(c){
  if (multi(c).length) return multiSlots(c);
  const pad = padSlots;
  const row = srdClass(c)?.tbl?.[c.level - 1];
  if (row?.sp) return {type:c.class === 'Warlock' ? 'pact' : 'std', slots:pad(Array.from({length:9}, (_, i) => row.sp['spell_slots_level_' + (i + 1)] || 0)), cantrips:row.sp.cantrips_known, prepared:row.sp.prepared_spells};
  if (isThird(c)) return {type:'std', slots:pad(THIRD[c.level] || [])};
  const kind = !srdClass(c) && clsInfo(c).caster;
  if (kind === 'full') return {type:'std', slots:pad(FULL_SLOTS[c.level - 1]), prepared:PREP_EXTRA[c.class]?.[c.level - 1]};
  if (kind === 'half') return {type:'std', slots:pad(FULL_SLOTS[Math.ceil(c.level / 2) - 1]), prepared:PREP_EXTRA[c.class]?.[c.level - 1]};
  if (kind === 'third' && c.level >= 3) return {type:'std', slots:pad(THIRD[c.level] || [])};
  const pact = kind === 'pact' && (SRD.classes || []).find(k => k.n === 'Warlock')?.tbl?.[c.level - 1]?.sp;
  if (pact) return {type:'pact', slots:pad(Array.from({length:9}, (_, i) => pact['spell_slots_level_' + (i + 1)] || 0))};
  return {type:'none', slots:pad([])};
}
export const isCaster = c => slotsFor(c).type !== 'none' || (c.spells?.known || []).length > 0;
/* 2024: Bard, Sorcerer and Warlock (and the Eldritch Knight / Arcane Trickster) only change their prepared list when they level up, so for them every known spell is always prepared.
   Artificer, Cleric, Druid, Paladin, Ranger and Wizard pick the list again after a Long Rest. A mixed multiclass is treated as the daily kind. */
export const fixedPrep = c => { const cs = classList(c).map(e => asClass(c, e)).filter(v => slotsFor(v).type !== 'none'); return cs.length > 0 && cs.every(v => FIXED_PREP.includes(v.class) || isThird(v)); };
export const spellLvOf = n => { const o = find(n, 'spells')?.o; return o ? +(o.lv ?? o.level ?? 0) : 1; };
export const isPrepared = (c, n) => spellLvOf(n) === 0 || fixedPrep(c) || (c.spells.prep || []).includes(n);
/* Prepared list: hard limit from the class table (2024) and a "wall" on spell levels above the highest slot the hero has. Cantrips are exempt.
   No table (homebrew class) or no slots at all: no limit, the count stays a soft hint. Bard, Sorcerer, Warlock never prepare by hand. */
export const maxSpellLv = c => { const i = slotsFor(c); if (i.type === 'none') return undefined; return Math.max(i.slots.reduce((m, n, k) => n > 0 ? k + 1 : m, 0), i.pact?.lv || 0); };
export const prepCount = c => (c.spells.known || []).filter(n => spellLvOf(n) !== 0 && isPrepared(c, n)).length;
export const prepBlock = (c, n) => {
  const lv = spellLvOf(n); if (lv === 0 || fixedPrep(c)) return '';
  const ml = maxSpellLv(c), cap = slotsFor(c).prepared;
  if (ml !== undefined && ml > 0 && lv > ml) return `${n} is level ${lv}, but your highest spell slot is level ${ml}.`;
  if (cap !== undefined && prepCount(c) >= cap) return `Prepared list full (${cap}). Unprepare a spell first.`;
  return '';
};
export const abFor = cls => SPELL_AB[cls] || clsInfo({class:cls}).spellAb || 'int';
export const spellAb = c => c.spellAbility || abFor((classList(c).find(e => slotsFor(asClass(c, e)).type !== 'none') || c).class);

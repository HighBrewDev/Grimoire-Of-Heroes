// Bonus di abilità, tiri salvezza, iniziativa e percezione passiva: Information Expert sui dati dell'eroe.
import {mod, profFor, norm} from '../util.js';
import {DND} from '../libreria.js';

export const SKILLS = DND.SKILLS || [];
export function skillBonus(c, s){ const p = profFor(c.level), lv = c.skills?.[s.id] || 0; return mod(c.abilities[s.ab]) + (lv === 1 ? p : lv === 2 ? 2 * p : 0); }
export function saveBonus(c, ab){ return mod(c.abilities[ab]) + (c.saves?.[ab] ? profFor(c.level) : 0); }
export const hasFeat = (c, n) => (c.feats || []).some(f => norm(f.n) === norm(n));
export const initBonus = c => mod(c.abilities.dex) + (hasFeat(c, 'Alert') ? profFor(c.level) : 0) + (+c.initBonus || 0);
export const passive = (c, id) => 10 + skillBonus(c, SKILLS.find(s => s.id === id));

// Modello degli oggetti: cosa è un oggetto del libro (armatura, arma, magico), da cosa si capisce e se è indossato.
import {norm, clamp, title} from '../util.js';
import {SRD, find} from '../libreria.js';
import {invCat} from '../stato.js';

export const findGear = n => find(n, 'equipment') || find(n, 'items');
/* ---- inventory model: an item keeps its own fields; anything missing is read from the library entry ---- */
/* any category the pack does not know (hand-written files, other tools, old names) lands in a real group, never nowhere */
export function libCat(e){
  if (!e) return '';
  const o = e.o, t = String(o.cat || o.type || '').toLowerCase();
  if (e.src === 'Homebrew' && o.hw) return 'Weapons';
  if (e.cat === 'items' || e.src !== 'SRD' && e.cat !== 'equipment'){
    if (/potion|scroll|^p$|^sc/.test(t) || /^potion|^spell scroll/i.test(e.n)) return 'Potions & Consumables';
    return 'Magic Items';
  }
  if (o.dmg || /weapon/.test(t)) return 'Weapons';
  if (o.acb !== undefined || /armor|shield/.test(t)) return 'Armor & Shields';
  if (/ammunition/.test(t)) return 'Ammunition';
  if (/tool|gaming|instrument/.test(t)) return 'Tools & Kits';
  if (/potion|poison|acid|alchemist|oil|antitoxin|healer/i.test(e.n)) return 'Potions & Consumables';
  return 'Adventuring Gear';
}
export function libRar(e){
  const r = e?.o?.rar || e?.o?.rarity; if (!r || r === 'none') return '';
  return /varies|\(/i.test(r) ? r.replace(/\s*\(.*$/, '').replace(/^Rarity /, '') : title(r);
}
export const libAtt = e => !!(e && (e.o.att || e.o.reqAttune));
export const ARMORS = (SRD.equipment || []).filter(e => e.acb !== undefined);
export const WEAPONS = (SRD.equipment || []).filter(e => e.dmg);
/* a library name is found as whole words ("Ring of Mind Shielding" is not a Shield), longest name wins */
export const hasWords = (hay, needle) => (' ' + hay + ' ').includes(' ' + needle + ' ');
export const wordsOf = s => norm(s).replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
export function baseOf(item, list, shortName){
  const nm = [item.base, item.n].filter(Boolean).map(wordsOf);
  for (const n of nm){
    let best = null;
    for (const a of list){ const an = wordsOf(shortName(a.n)); if (hasWords(n, an) && (!best || an.length > wordsOf(shortName(best.n)).length)) best = a; }
    if (best) return best;
  }
  return null;
}
export const armorOf = item => baseOf(item, ARMORS, n => n.replace(/ armor$/i, ''));
export const weaponOf = item => baseOf(item, WEAPONS, n => n);
/* "+1 Longsword", "Shield +2", "Armor (+1)": the plus is a magic bonus, 1 to 3; nothing else counts */
export const magicPlus = n => { const m = String(n || '').match(/(?:^|[\s(])\+\s?([1-3])(?![\d])/); return m ? +m[1] : 0; };
export const bnd = (v, lo, hi) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? clamp(n, lo, hi) : 0; };
/* Everything an item does when carried on the body, read from the item first, then from its library entry (homebrew too), then from its name. */
export function itemStats(it){
  const info = itemInfo(it), o = info.e?.o || {}, ar = armorOf(it), isSh = !!ar && /shield/i.test(ar.n);
  const hb0 = it.wd || (info.e?.src === 'Homebrew' && o.wd), w = ar || (hb0 && !it.base && !o.base) || (!it.base && !o.base && it.cat && it.cat !== 'Weapons') ? null : weaponOf({n:it.n, base:it.base || (info.e?.src === 'Homebrew' && o.base) || ''}), hb = info.e?.src === 'Homebrew', dm = String(it.wd || (hb && o.wd) || '').trim();
  const plus = magicPlus(it.n);
  const wb = it.wb != null ? bnd(it.wb, -3, 10) : hb && o.wb != null ? bnd(o.wb, -3, 10) : (w || dm) ? plus : 0;
  const acm = it.acm != null ? bnd(it.acm, -5, 10) : hb && o.acm != null ? bnd(o.acm, -5, 10) : ar ? plus : 0;
  const kind = ar ? (isSh ? 'shield' : 'armor') : (w || dm) ? 'weapon' : '';
  const equippable = !!kind || !!acm || !!wb || ['Weapons', 'Armor & Shields', 'Magic Items'].includes(info.cat) || info.att;
  return {info, ar, w, dm, wb, acm, kind, att:info.att, equippable};
}
/* equipped: a stored choice wins; armor from older saves was worn unless marked "carried" (worn:false) */
export function isEq(it){
  if (typeof it.eq === 'boolean') return it.eq;
  return !!armorOf(it) && it.worn !== false;
}
/* equipped and, when the item asks for attunement, attuned: only then does it change anything */
export const isLive = it => isEq(it) && (!itemInfo(it).att || !!it.attuned);
export function itemInfo(it){
  const e = it.custom ? null : findGear(it.n), o = e?.o || {}, a = armorOf(it);
  return {e,
    cat: invCat(it.cat || (a && !e?.cat?.startsWith('item') && e?.cat !== 'items' ? 'Armor & Shields' : !e && !a && weaponOf(it) ? 'Weapons' : libCat(e)) || 'Adventuring Gear'),
    type: it.type || (e ? String(o.cat || title(String(o.type || '').split('|')[0] || '')).replace(/ies$/, 'y').replace(/([^s])s$/, '$1') : ''),
    rar: it.rar ?? libRar(e), att: it.att ?? libAtt(e), wt: it.wt ?? o.wt ?? o.weight ?? 0,
    val: it.val || o.cost || '', armor: !!a};
}

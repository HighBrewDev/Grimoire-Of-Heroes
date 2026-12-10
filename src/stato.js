// Stato dell'app (G), valori limite e pulizia dei salvataggi (fixup). Uscito da app.js; nessun cambio al formato dei dati.
import {uid, clamp, norm, toTxt} from './util.js';
import {INV_CATS} from './tabelle-regole.js';

export const G = {
  chars: [], activeId: null,
  chapter: 'hero', libCat: 'spells', libQ: '', libSel: null, libF: {}, adv: 0, sound: false,
  log: [], showCover: true, turning: null, theme: 'day', coverOnStart: true,
};
export const KEY = 'grimoire-heroes-v1', PREF = 'grimoire-prefs-v1';

export function sampleChars(){
  return [
    {id:uid(), portrait:'⚔️', name:'Valeria Thorne', class:'Fighter', subclass:'Champion', level:3, species:'Human', background:'Soldier', alignment:'Lawful Good', xp:900, inspiration:true,
     abilities:{str:16,dex:14,con:15,int:10,wis:12,cha:11}, hp:{cur:32,max:32,temp:0}, hitDice:{used:0}, death:{s:0,f:0}, exhaustion:0, conditions:[],
     saves:{str:1,con:1}, skills:{athletics:1,intimidation:1,perception:1,survival:0},
     attacks:[{n:'Longsword', bonus:5, dmg:'1d8+3 Slashing', note:'Versatile (1d10) · Mastery: Sap'},{n:'Javelin', bonus:5, dmg:'1d6+3 Piercing', note:'Thrown 30/120 · Mastery: Slow'}],
     feats:[{n:'Savage Attacker', src:'Background (Soldier)'},{n:'Alert', src:'Human (Versatile)'}], classFeats:['Improved Critical (19–20)'],
     spells:{known:[], prep:[], slots:{}}, inventory:[{n:'Chain Mail',q:1,d:'AC 16'},{n:'Shield',q:1,d:'+2 AC'},{n:'Healer’s Kit',q:1,d:'10 uses'},{n:'Potion of Healing',q:2,d:''},{n:'Bedroll',q:1,d:''},{n:'Rope',q:1,d:'50 ft. hempen'},{n:'Silver locket',q:1,d:'Portrait of her sister',custom:true,cat:'Treasure & Valuables',type:'Trinket',val:'25 gp',wt:0}], currency:{cp:12,sp:30,ep:0,gp:45,pp:0},
     notes:{look:'Scarred cheek, braided black hair, crimson cloak.', story:'A city guardsman who took up the adventuring road after defending the bridge at Millford alone.', allies:'Squire Pip; Captain Ossa of the Watch.', extra:'Owes 50 gp to the temple of the Dawnfather.'}},
    {id:uid(), portrait:'🧙', name:'Eldrin Moonwhisper', class:'Wizard', subclass:'Evoker', level:4, species:'Elf', background:'Sage', alignment:'Neutral Good', xp:2700, inspiration:false,
     abilities:{str:8,dex:14,con:13,int:17,wis:12,cha:10}, hp:{cur:24,max:24,temp:0}, hitDice:{used:0}, death:{s:0,f:0}, exhaustion:0, conditions:[],
     saves:{int:1,wis:1}, skills:{arcana:2,history:1,investigation:1,insight:0},
     attacks:[{n:'Fire Bolt', bonus:5, dmg:'1d10 Fire', note:'Spell attack · 120 ft.'},{n:'Quarterstaff', bonus:1, dmg:'1d6-1 Bludgeoning', note:'Versatile (1d8) · Mastery: Topple'}],
     feats:[{n:'Magic Initiate (Wizard)', src:'Background (Sage)'}], classFeats:[],
     spells:{known:['Fire Bolt','Light','Mage Hand','Minor Illusion','Burning Hands','Detect Magic','Mage Armor','Shield','Sleep','Misty Step','Scorching Ray','Shatter','Web'], prep:['Burning Hands','Detect Magic','Shield','Misty Step','Scorching Ray','Shatter','Web'], slots:{}},
     inventory:[{n:'Spellbook',q:1,d:'All known spells'},{n:'Component Pouch',q:1,d:''},{n:'Robe',q:1,d:''},{n:'Ring of Protection',q:1,d:'',attuned:true},{n:'Cloak of Protection',q:1,d:'Found in the Spire vault'},{n:'Wand of Magic Missiles',q:1,d:'7 charges'}], currency:{cp:5,sp:10,ep:2,gp:120,pp:0},
     notes:{look:'Silver hair, violet eyes, ink-stained fingers.', story:'Apprentice of the Spire, seeking the lost pages of the Archmage Vaelin.', allies:'Familiar: owl Archimedes.', extra:'Fear of deep water.'}},
    {id:uid(), portrait:'🏹', name:'Kessa Quickpaw', class:'Rogue', subclass:'Thief', level:2, species:'Halfling', background:'Criminal', alignment:'Chaotic Good', xp:300, inspiration:true,
     abilities:{str:10,dex:16,con:12,int:13,wis:14,cha:14}, hp:{cur:15,max:15,temp:0}, hitDice:{used:0}, death:{s:0,f:0}, exhaustion:0, conditions:[],
     saves:{dex:1,int:1}, skills:{stealth:2,sleight:2,deception:1,acrobatics:1,perception:1},
     attacks:[{n:'Shortsword', bonus:5, dmg:'1d6+3 Piercing', note:'Finesse, Light · Mastery: Vex · Sneak Attack 1d6'},{n:'Shortbow', bonus:5, dmg:'1d6+3 Piercing', note:'80/320 · Mastery: Vex'}],
     feats:[{n:'Alert', src:'Background (Criminal)'}], classFeats:[],
     spells:{known:[], prep:[], slots:{}}, inventory:[{n:'Leather Armor',q:1,d:'AC 11 + Dex'},{n:'Thieves’ Tools',q:1,d:'Expertise'},{n:'Forgery Kit',q:1,d:'False papers as “Lady Vell”'},{n:'Cloak of Elvenkind',q:1,d:'Stolen. Do not wear in Port Merrow.',attuned:true},{n:'Bag of Holding',q:1,d:''}], currency:{cp:20,sp:15,ep:0,gp:28,pp:0},
     notes:{look:'Curly chestnut hair, lucky copper coin behind ear.', story:'Ran a shell game in Port Merrow; now runs from a mark gone wrong.', allies:'Contact: Fen, fence in the Docks.', extra:'Always pays debts.'}},
  ];
}
export const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
export const objOr = (x, d) => isObj(x) ? x : d;
export const toNum = (x, d) => { const v = +x; return Number.isFinite(v) ? v : d; };
// sane ranges for numbers people type or import (B-017, B-018): never negative coins/XP, no 1e308 hit points
export const LIM = {hp:9999, coin:999999999, xp:9999999, acb:20};
export const intIn = (x, d, a, b) => clamp(Math.round(toNum(x, d)), a, b);
export const objList = x => Array.isArray(x) ? x.filter(isObj).map(o => (typeof o.n === 'string' ? o : {...o, n:toTxt(o.n, 120)})) : [];
export const txtList = x => Array.isArray(x) ? x.map(v => toTxt(v, 200)).filter(Boolean) : [];
/* HP max override (temporary max, e.g. necrotic damage or Aid): optional hp.maxOv; empty = off */
export const hpMax = c => { const o = c.hp.maxOv; return Number.isFinite(o) && o >= 1 ? o : c.hp.max; };
export function fixup(c){
  const ab = objOr(c.abilities, {});
  c.abilities = Object.fromEntries(['str','dex','con','int','wis','cha'].map(k => [k, clamp(Math.round(toNum(ab[k], 10)), 1, 30)]));
  const hp = objOr(c.hp, {cur:10, max:10, temp:0}), max = intIn(hp.max, 10, 1, LIM.hp);
  c.hp = {...hp, max, temp:intIn(hp.temp, 0, 0, LIM.hp)};
  if (hp.maxOv === '' || hp.maxOv == null || !Number.isFinite(Number(hp.maxOv)) || Math.trunc(Number(hp.maxOv)) < 1) delete c.hp.maxOv; else c.hp.maxOv = intIn(hp.maxOv, max, 1, LIM.hp);
  c.hp.cur = intIn(hp.cur, hpMax(c), 0, LIM.hp);
  c.hitDice = objOr(c.hitDice, {used:0}); c.death = objOr(c.death, {s:0,f:0});
  c.spells = objOr(c.spells, {}); c.spells.known = txtList(c.spells.known); c.spells.prep = txtList(c.spells.prep); c.spells.slots = objOr(c.spells.slots, {});
  ['attacks','feats','inventory'].forEach(k => c[k] = objList(c[k]));
  c.inventory.forEach(it => { if (it.cat == null || it.cat === '') delete it.cat; else it.cat = invCat(it.cat); });
  ['conditions','classFeats'].forEach(k => c[k] = txtList(c[k]));
  ['saves','skills','res','notes'].forEach(k => c[k] = objOr(c[k], {}));
  /* B-038/B-039: numeric fields end up in HTML and arithmetic; reduce them to bounded integers */
  c.res = Object.fromEntries(Object.entries(c.res).map(([k, v]) => [k, intIn(v, 0, 0, 20)]));
  c.inventory.forEach(it => { if (it.q != null) it.q = intIn(it.q, 1, 1, 9999); });
  if (isObj(c.condDur)) c.condDur = Object.fromEntries(Object.entries(c.condDur).filter(([, v]) => v != null).map(([k, v]) => [k, intIn(v, 1, 1, 999)])); else delete c.condDur;
  c.currency = objOr(c.currency, {cp:0,sp:0,ep:0,gp:0,pp:0});
  ['cp','sp','ep','gp','pp'].forEach(k => { if (c.currency[k] != null) c.currency[k] = intIn(c.currency[k], 0, 0, LIM.coin); });
  if (c.xp != null) c.xp = intIn(c.xp, 0, 0, LIM.xp);
  if (c.acBonus != null) c.acBonus = intIn(c.acBonus, 0, -LIM.acb, LIM.acb);
  c.name = toTxt(c.name, 80).trim() || 'Nameless';
  ['class','subclass','species','background','alignment'].forEach(k => { if (typeof c[k] !== 'string') c[k] = toTxt(c[k], 80); });
  ['player','portrait'].forEach(k => { if (c[k] != null && typeof c[k] !== 'string') c[k] = toTxt(c[k], 80); });
  let room = 19; const multi = [];
  /* a class appears once: a row repeating the first class gives its levels back to it, repeated rows are merged (B-028) */
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  (Array.isArray(c.multi) ? c.multi : []).forEach(m => { if (!isObj(m) || !toTxt(m.class) || room < 1) return; const level = clamp(Math.round(toNum(m.level, 1)) || 1, 1, room); room -= level;
    const cls = toTxt(m.class, 80), twin = multi.find(x => same(x.class, cls)); if (same(cls, c.class)) return;
    if (twin){ twin.level += level; if (!twin.subclass) twin.subclass = toTxt(m.subclass, 80); return; }
    multi.push({class:cls, subclass:toTxt(m.subclass, 80), level}); });
  c.multi = multi;
  c.level = clamp(Math.round(toNum(c.level, 1)) || 1, 1 + c.multi.reduce((t, m) => t + m.level, 0), 20); c.exhaustion = clamp(Math.round(toNum(c.exhaustion, 0)), 0, 6);
  return c;
}
export const INV_CAT_HINTS = [[/weapon/, 'Weapons'], [/armou?r|shield/, 'Armor & Shields'], [/ammo|ammunition|arrow|bolt|bullet/, 'Ammunition'],
  [/potion|consumable|scroll|poison|elixir/, 'Potions & Consumables'], [/magic|wondrous|\bring|\bwand|\bstaff|\brods?\b/, 'Magic Items'],
  [/tool|\bkits?\b|instrument/, 'Tools & Kits'], [/treasure|valuable|\bgems?\b|jewel|\bcoins?\b|\bart\b|trinket/, 'Treasure & Valuables'], [/gear|adventur|equipment/, 'Adventuring Gear']];
export function invCat(x){
  if (INV_CATS.includes(x)) return x;
  const t = norm(toTxt(x, 80));
  return INV_CATS.find(k => norm(k) === t) || INV_CAT_HINTS.find(([re]) => re.test(t))?.[1] || 'Quest & Misc';
}

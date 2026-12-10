// Libreria: dati SRD, voci importate (EXT), riassunti rapidi (QUICK) e l'indice unico ALL con cui si cerca ogni voce. Uscita da app.js.
import {norm, toTxt, txt5} from './util.js';
import {SCHOOL} from './tabelle-regole.js';

export const DND = window.DND || {};
export let SRD = {};
SRD = window.SRD_DATA || {}; if (!window.SRD_DATA) console.warn('SRD data missing');
export const EXT = [];               // entries imported by the user (5etools-format JSON), loaded from IndexedDB

/* Normalise the hand-written quick summaries into the same shapes as the SRD so one renderer serves both. */
export const QUICK = {
  spells: (DND.SPELLS || []).map(s => ({n:s.n, lv:s.lvl, sc:s.school, t:s.time, r:s.range, c:s.comp, d:s.dur, x:s.desc, h:s.up})),
  feats: (DND.FEATS || []).map(f => ({n:f.n, ty:f.t, pre:f.pre, x:f.d})),
  species: (DND.SPECIES || []).map(s => ({n:s.n, speed:parseInt(s.speed) || 30, size:/small/i.test(s.life) ? 'Small' : 'Medium', life:s.life, x:s.desc, tr:(s.traits || []).map(t => { const m = t.match(/^([^:]{2,40}):\s*(.*)$/); return m ? {n:m[1], x:m[2]} : {n:'', x:t}; })})),
  backgrounds: (DND.BACKGROUNDS || []).map(b => ({n:b.n, asi:b.asi, feat:b.feat, skills:b.skills, tools:[b.tool], x:b.desc})),
  classes: (DND.CLASSES || []).map(c => ({n:c.n, hd:parseInt(String(c.hd).replace('d', '')) || 8, prim:c.primary, saves:c.saves.map(s => s.slice(0, 3).toUpperCase()), prof:[c.armor, c.weapons, c.tools].filter(Boolean), x:c.desc, f:(c.feats || []).map(f => ({l:f.l, n:f.n, x:f.d || ''})), subsQuick:c.subs, master:c.master})),
  subclasses: Object.entries(DND.SUBCLASS || {}).map(([n, s]) => ({n, cls:s.cls, x:s.desc, srcBook:s.src, f:s.feats.map(f => ({l:f.l, n:f.n, x:f.d}))})),
  conditions: (DND.CONDITIONS || []).map(c => ({n:c.n, x:c.d})),
  rules: [...(DND.ACTIONS || []).map(a => ({n:a.n, x:a.d, kind:'Action'})), ...(DND.MASTERY || []).map(a => ({n:a.n, x:a.d, kind:'Weapon Mastery'}))],
};

export const CATS = [
  {id:'spells', t:'Spells'}, {id:'classes', t:'Classes'}, {id:'subclasses', t:'Subclasses'}, {id:'species', t:'Species'},
  {id:'backgrounds', t:'Backgrounds'}, {id:'feats', t:'Feats'}, {id:'equipment', t:'Equipment'}, {id:'items', t:'Magic Items'},
  {id:'monsters', t:'Creatures'}, {id:'conditions', t:'Conditions'}, {id:'rules', t:'Rules'}, {id:'features', t:'Class Features'}, {id:'other', t:'Other'}];
export const CAT_NAME = Object.fromEntries(CATS.map(c => [c.id, c.t]));

export function srdEntries(){
  const out = [];
  const push = (cat, o, k) => out.push({cat, n:o.n, o, src:'SRD', k:k || ''});
  (SRD.spells || []).forEach(s => push('spells', s, s.lv ? `Lv ${s.lv} · ${s.sc}` : `Cantrip · ${s.sc}`));
  (SRD.classes || []).forEach(c => {
    push('classes', c, `d${c.hd} · ${c.prim}`);
    (c.subs || []).forEach(s => push('subclasses', {...s, cls:c.n}, c.n));
    (c.f || []).forEach(f => push('features', {...f, cls:c.n}, `${c.n} ${f.l}`));
    (c.subs || []).forEach(s => (s.f || []).forEach(f => push('features', {...f, cls:c.n, sub:s.n}, `${s.n} ${f.l}`)));
  });
  (SRD.species || []).forEach(s => push('species', s, `${s.size} · ${s.speed} ft.`));
  (SRD.backgrounds || []).forEach(b => push('backgrounds', b, b.asi.join('/')));
  (SRD.feats || []).forEach(f => push('feats', f, f.ty));
  (SRD.equipment || []).forEach(e => push('equipment', e, e.cat));
  (SRD.items || []).forEach(i => push('items', i, i.rar));
  (SRD.monsters || []).forEach(m => push('monsters', m, 'CR ' + crStr(m.cr)));
  (SRD.conditions || []).forEach(c => push('conditions', c, 'Condition'));
  (SRD.mastery || []).forEach(c => push('rules', {...c, kind:'Weapon Mastery'}, 'Weapon Mastery'));
  (SRD.wprops || []).forEach(c => push('rules', {...c, kind:'Weapon Property'}, 'Weapon Property'));
  return out;
}
export function quickEntries(have){
  const out = [];
  for (const [cat, arr] of Object.entries(QUICK)) arr.forEach(o => {
    if (have.has(cat + '|' + norm(o.n))) return;
    const k = cat === 'spells' ? (o.lv ? `Lv ${o.lv} · ${o.sc}` : `Cantrip · ${o.sc}`) : cat === 'feats' ? o.ty : cat === 'rules' ? o.kind : cat === 'subclasses' ? o.cls : '';
    out.push({cat, n:o.n, o, src:'Quick', k});
  });
  return out;
}
export let ALL = [];
export function buildIndex(){
  const base = srdEntries().concat(EXT);
  const have = new Set(base.map(e => e.cat + '|' + norm(e.n)));
  ALL = base.concat(quickEntries(have));
  ALL.forEach(e => { if (typeof e.n !== 'string') e.n = toTxt(e.n, 120); e.lc = norm(e.n); e.id = e.id || (e.src + ':' + e.cat + ':' + e.n + ':' + (txt5(e.o.cls) || txt5(e.o.source))); });
  ALL.sort((a, b) => String(a.n).localeCompare(String(b.n)));
}
export const PRI = {SRD:0, Homebrew:1, Quick:2};
export function find(name, cat){
  const q = norm(name); if (!q) return null;
  const hits = ALL.filter(e => e.lc === q && (!cat || e.cat === cat));
  if (!hits.length) return null;
  const order = ['spells','feats','conditions','species','backgrounds','classes','subclasses','rules','items','equipment','monsters','features','other'];
  hits.sort((a, b) => (PRI[a.src] ?? 1) - (PRI[b.src] ?? 1) || order.indexOf(a.cat) - order.indexOf(b.cat));
  return hits[0];
}
export const quickFor = (cat, name) => (QUICK[cat] || []).find(o => norm(o.n) === norm(name));
export const byId = id => ALL.find(e => e.id === id);

export function crStr(cr){ return cr === 0.125 ? '1/8' : cr === 0.25 ? '1/4' : cr === 0.5 ? '1/2' : String(cr); }

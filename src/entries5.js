// Rendering dei testi in formato 5etools ("entries" e tag {@...}), uscito da app.js. Funzioni pure: stringa in, HTML out.
import {esc, fmt, title} from './util.js';

/* 5etools "entries" renderer — handles the common entry types and {@tag ...} markup. */
export function tag5(s){
  let prev;
  do {
    prev = s;
    s = s.replace(/\{@(\w+)\s*([^{}]*?)\}/g, (m, t, body) => {
      const p = body.split('|'), txt = p[0];
      switch (t){
        case 'b': case 'bold': return `<b>${txt}</b>`;
        case 'i': case 'italic': return `<i>${txt}</i>`;
        case 'u': case 'underline': return `<u>${txt}</u>`;
        case 'dice': case 'damage': case 'scaledice': case 'scaledamage': {
          const ex = (t.startsWith('scale') ? p[2] || p[0] : p[0]).replace(/\s/g, '').replace(/×/g, '*');
          const lab = (t.startsWith('scale') ? p[2] : p[1]) || p[0];
          return /^\d*d\d+([+-]\d+)?$/.test(ex) ? `<button type="button" class="dice" data-act="roll" data-arg="${ex}">${lab}</button>` : lab;
        }
        case 'hit': return `<button type="button" class="dice" data-act="roll" data-arg="1d20${fmt(+txt || 0)}">${fmt(+txt || 0)}</button>`;
        case 'd20': return `<button type="button" class="dice" data-act="roll" data-arg="1d20${fmt(+txt || 0)}">${fmt(+txt || 0)}</button>`;
        case 'dc': return `DC ${txt}`;
        case 'chance': return `${txt}%`;
        case 'recharge': return `(Recharge ${txt ? txt + '–6' : '6'})`;
        case 'atk': return '<i>' + txt.split(',').map(a => ({mw:'Melee Weapon', rw:'Ranged Weapon', ms:'Melee Spell', rs:'Ranged Spell', m:'Melee', r:'Ranged'}[a.trim()] || a)).join(' or ') + ' Attack:</i>';
        case 'atkr': return '<i>' + txt.split(',').map(a => ({m:'Melee', r:'Ranged'}[a.trim()] || a)).join(' or ') + ' Attack Roll:</i>';
        case 'h': return '<i>Hit:</i> ';
        case 'm': return '<i>Miss:</i> ';
        case 'hom': return '<i>Hit or Miss:</i> ';
        case 'actSave': return `<i>${title(txt)} Saving Throw:</i>`;
        case 'actSaveFail': return '<i>Failure:</i>';
        case 'actSaveSuccess': return '<i>Success:</i>';
        case 'actTrigger': return '<i>Trigger:</i>';
        case 'actResponse': return '<i>Response:</i>';
        case 'spell': case 'condition': case 'item': case 'creature': case 'feat': case 'race': case 'background': case 'class': case 'status': case 'action': case 'skill': case 'sense': case 'variantrule': case 'disease': case 'optfeature': case 'deity':
          return `<button type="button" class="xref" data-act="detail" data-arg="${p[0]}">${p[2] || p[0]}</button>`;
        default: return p[2] || p[0];
      }
    });
  } while (s !== prev);
  return s;
}
export function r5(e, depth = 0){
  if (e == null) return '';
  if (typeof e === 'string') return `<p>${tag5(esc(e))}</p>`;
  if (typeof e === 'number') return `<p>${e}</p>`;
  if (Array.isArray(e)) return e.map(x => r5(x, depth)).join('');
  const nm = e.name ? `<b>${tag5(esc(e.name))}.</b> ` : '';
  const kids = x => (x || []).map(y => r5(y, depth + 1)).join('');
  switch (e.type){
    case 'list':
      return '<ul>' + (e.items || []).map(it => `<li>${typeof it === 'string' ? tag5(esc(it)) : r5(it, depth + 1).replace(/^<p>|<\/p>$/g, '')}</li>`).join('') + '</ul>';
    case 'item':
      return `<p>${nm}${e.entry ? tag5(esc(e.entry)) : ''}</p>${e.entries ? kids(e.entries) : ''}`;
    case 'table': {
      const cell = c => typeof c === 'object' && c ? (c.roll ? esc(c.roll.exact ?? `${c.roll.min}–${c.roll.max}`) : r5(c.entry || c.entries || '', depth + 1).replace(/^<p>|<\/p>$/g, '')) : tag5(esc(c));
      return (e.caption ? `<h4>${esc(e.caption)}</h4>` : '') + '<div class="tblWrap"><table>' +
        (e.colLabels ? '<thead><tr>' + e.colLabels.map(c => `<th>${tag5(esc(c))}</th>`).join('') + '</tr></thead>' : '') +
        '<tbody>' + (e.rows || []).map(r => '<tr>' + (Array.isArray(r) ? r : r.row || []).map(c => `<td>${cell(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table></div>';
    }
    case 'quote': return `<blockquote>${kids(e.entries)}${e.by ? `<p>— ${esc(e.by)}</p>` : ''}</blockquote>`;
    case 'abilityDc': return `<p><b>${esc(e.name)} save DC</b> = 8 + your Proficiency Bonus + your ${(e.attributes || []).map(a => esc(title(a))).join(' or ')} modifier</p>`;
    case 'abilityAttackMod': return `<p><b>${esc(e.name)} attack modifier</b> = your Proficiency Bonus + your ${(e.attributes || []).map(a => esc(title(a))).join(' or ')} modifier</p>`;
    case 'refClassFeature': case 'refSubclassFeature': case 'refOptionalfeature':
      return `<p><i>${esc(String(e.classFeature || e.subclassFeature || e.optionalfeature || '').split('|')[0])}</i></p>`;
    case 'image': case 'gallery': case 'statblock': case 'hr': return '';
    case 'spellcasting':
      return `<p>${nm}</p>${kids(e.headerEntries)}` +
        (e.will ? `<p>At will: ${tag5(esc(e.will.join(', ')))}</p>` : '') +
        (e.daily ? Object.entries(e.daily).map(([k, v]) => `<p>${esc(k).replace('e', '/day each')}: ${tag5(esc(v.join(', ')))}</p>`).join('') : '') +
        (e.spells ? Object.entries(e.spells).map(([lv, v]) => `<p>${lv === '0' ? 'Cantrips' : 'Level ' + esc(lv)}${v.slots ? ` (${esc(v.slots)} slots)` : ''}: ${tag5(esc((v.spells || []).join(', ')))}</p>`).join('') : '') +
        kids(e.footerEntries);
    default:
      if (e.entries || e.entry) {
        const head = e.name ? (depth < 1 ? `<h4>${tag5(esc(e.name))}</h4>` : '') : '';
        const body = e.entries ? kids(e.entries) : r5(e.entry, depth + 1);
        return depth < 1 ? head + body : body.replace(/^<p>/, `<p>${nm}`);
      }
      return '';
  }
}
export const prose5 = x => `<div class="prose">${r5(x)}</div>`;

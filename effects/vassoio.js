// Vassoio dadi (opzionale): i dadi toccati nella barra non si tirano da soli, finiscono sul tavolo in attesa (idle) e li lanci tu,
// trascinandoli e rilasciandoli. Il risultato è la faccia in alto a dado fermo: niente numero deciso prima, fisica vera (cannon-es).
// Stesso layer, stessi dadi e modelli di dice3d.js (kit()); qui ci sono solo il tavolo vivo, la presa col puntatore e il conteggio.
// API: aggiungi(facce | 'coin', {mod, plus, adv, low}) → Promise<boolean>, lancia(), annulla(), chiudi(), aperto(), stato().
// Quando tutti i dadi sono fermi e nessuno aspetta, parte l'evento window 'fx:vassoio' con {expr, parts, total, mod, nat, coins}.
import {kit} from './dice3d.js';
import {creaMoneta, COIN_UP} from './moneta.js';

const MAXD = 12, HOLD_Y = 2.3, VMIN = 11, VMAX = 30;
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
let K = null, V = null, aprendo = null;

export const aperto = () => !!V;

/* ---------- apertura e chiusura del tavolo ---------- */
function apri(o){
  if (V) return Promise.resolve(V);
  return aprendo || (aprendo = (async () => {
    K = kit(); const L = await K.layer({low:!!o.low}), {THREE, CANNON} = L;
    L.token++; cancelAnimationFrame(L.raf); for (const d of L.dice) L.scene.remove(d.mesh); L.dice = [];   // chiude un eventuale lancio normale in corso
    const world = new CANNON.World({gravity:new CANNON.Vec3(0, -42, 0)});
    world.allowSleep = true; world.defaultContactMaterial.friction = .32; world.defaultContactMaterial.restitution = .38;
    V = {L, THREE, CANNON, world, walls:[], dice:[], items:[], round:0, fired:0, ptr:null, agit:0, raf:0, last:0, mod:{box:0, expr:0}, barH:0, ids:0,
      overlay:matchMedia('(pointer:coarse)').matches, S:matchMedia('(pointer:coarse)').matches ? 1 : .6,   // scala dei dadi: sul PC più piccoli del raggio-1 dei modelli, a telefono come prima (serve al dito)
      still:matchMedia('(prefers-reduced-motion:reduce)').matches, ray:new THREE.Raycaster(), css0:L.canvas.style.cssText};
    dom(); posiziona(); L.active = true;
    V.ev = [[window, 'resize', posiziona], [window, 'orientationchange', posiziona], [window, 'keydown', e => { if (e.key === 'Escape') chiudi(); }]];
    if (V.overlay) V.ev.push([L.canvas, 'pointerdown', giu], [L.canvas, 'pointermove', muovi], [L.canvas, 'pointerup', su], [L.canvas, 'pointercancel', su]);
    else V.ev.push([window, 'pointerdown', giu, true], [window, 'pointermove', muovi], [window, 'pointerup', su], [window, 'pointercancel', su]);
    for (const [t, n, f, c] of V.ev) t.addEventListener(n, f, c ? {capture:true} : false);
    return V;
  })().finally(() => { aprendo = null; }));
}

export function chiudi(){
  if (!V) return; const v = V; V = null;
  cancelAnimationFrame(v.raf);
  for (const [t, n, f, c] of v.ev) t.removeEventListener(n, f, c ? {capture:true} : false);
  v.ro?.disconnect(); v.bar.remove(); v.back?.remove(); document.documentElement.classList.remove('vsGrab');
  for (const d of v.dice) tolgo(d, v);
  v.L.canvas.style.cssText = v.css0; v.L.canvas.style.opacity = '0'; v.L.active = false; v.L.renderer.clear();
}

function tolgo(d, v = V){
  if (d.body) v.world.removeBody(d.body); d.body = null; v.L.scene.remove(d.mesh);
  if (d.coin) d.geo.dispose(); else if (!d.model){ d.mesh.geometry.dispose(); d.tex.dispose(); }
}

/* ---------- interfaccia: barra con formula, totale e pulsanti ---------- */
function dom(){
  const bar = document.createElement('div'); bar.className = 'vsBar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Dice on the table');
  bar.innerHTML = '<div class="vsRead" aria-live="polite"><b class="vsFormula"></b> <span class="vsTotal"></span> <span class="vsParts"></span></div>'
    + '<div class="vsBtns"><button type="button" class="dbtn" data-vs="throw">Throw</button><button type="button" class="dbtn" data-vs="undo" title="Take the last die off the table">Undo</button><button type="button" class="dbtn" data-vs="close" aria-label="Close the dice table" title="Close">✕</button></div>';
  bar.addEventListener('click', e => { const b = e.target.closest('[data-vs]'); if (b) ({throw:() => lancia(), undo:annulla, close:chiudi})[b.dataset.vs](); });
  document.body.appendChild(bar); V.bar = bar;
  if (V.overlay){ const back = document.createElement('div'); back.className = 'vsBack'; document.body.appendChild(back); V.back = back; }   // a telefono il tavolo copre la pagina: il dito lancia, non scorre
  if (window.ResizeObserver){ V.ro = new ResizeObserver(() => { if (V && Math.abs(bar.offsetHeight - V.barH) > 1) posiziona(); }); V.ro.observe(bar); }
}
function testo(){
  if (!V) return;
  const {bar} = V, f = formula(), res = V.risultato;
  bar.querySelector('.vsFormula').textContent = f.expr || 'Tap a die to add it';
  bar.querySelector('.vsTotal').textContent = res ? '= ' + res.total : (V.items.length ? '…' : '');
  bar.querySelector('.vsParts').textContent = res ? res.parts : '';
  bar.querySelector('[data-vs="throw"]').textContent = V.dice.some(d => d.fase === 'attesa') ? 'Throw' : 'Throw again';
  bar.querySelector('[data-vs="throw"]').disabled = !V.dice.length;
}
function posiziona(){
  if (!V) return;
  const {L} = V, tray = document.querySelector('.tray'), th = tray ? tray.offsetHeight : 0;
  V.bar.style.bottom = th + 'px'; V.barH = V.bar.offsetHeight;
  const h = Math.max(140, innerHeight - th - V.barH), c = L.canvas;
  c.style.cssText = `position:fixed;left:0;top:0;width:100vw;height:${h}px;pointer-events:${V.overlay ? 'auto' : 'none'};z-index:70;opacity:1;touch-action:none`;
  if (V.back) V.back.style.bottom = th + 'px';
  K.fit(); muri(); riordina();
  for (const d of V.dice) if (d.body){ const b = d.body, {W, D} = L.arena; b.position.x = clamp(b.position.x, -W + V.S + .2, W - V.S - .2); b.position.z = clamp(b.position.z, -D + V.S + .2, D - V.S - .2); b.wakeUp(); }
  disegna(true);
}
function muri(){
  const {world, CANNON, L} = V, {W, D} = L.arena; for (const b of V.walls) world.removeBody(b); V.walls = [];
  const wall = (n, p) => { const b = new CANNON.Body({mass:0}); b.addShape(new CANNON.Plane()); b.quaternion.setFromVectors(new CANNON.Vec3(0, 0, 1), new CANNON.Vec3(...n)); b.position.set(...p); world.addBody(b); V.walls.push(b); };
  wall([0, 1, 0], [0, 0, 0]); wall([0, -1, 0], [0, 9, 0]); wall([1, 0, 0], [-W, 0, 0]); wall([-1, 0, 0], [W, 0, 0]); wall([0, 0, 1], [0, 0, -D]); wall([0, 0, -1], [0, 0, D]);
}

/* ---------- dadi sul tavolo ---------- */
function crea(sides, tens){
  const {L, THREE} = V;
  if (sides === 'coin') return creaMoneta(THREE, {low:L.low});
  const m = !L.low && K.MREADY[sides === 100 ? (tens ? 100 : 10) : sides], d = m ? K.buildModel(sides, tens) : K.build(sides, tens);
  if (!d.model) K.paint(d); return d;
}
const crea1 = (sides, tens) => { const d = crea(sides, tens); d.mesh.scale.setScalar(V.S); return d; };
export async function aggiungi(sides, o = {}){
  const adv = sides === 20 && o.adv ? Math.sign(o.adv) : 0, n = sides === 100 || adv ? 2 : 1;
  if ((V ? V.dice.length : 0) + n > MAXD) return false;
  await apri(o); if (!V || V.dice.length + n > MAXD) return false;
  const {L, THREE} = V;
  if (!L.low && sides !== 'coin') await Promise.all((sides === 100 ? [100, 10] : [sides]).map(k => K.loadModel(THREE, k)));
  if (!V) return false;
  if (o.mod != null) V.mod.box = o.mod; if (o.plus) V.mod.expr += o.plus;
  const it = {id:++V.ids, sides, adv, dice:[]};
  for (let k = 0; k < n; k++){
    const d = crea1(sides, sides === 100 && k === 0); d.item = it; d.fase = 'attesa'; d.val = null; d.nudge = 0;
    d.mesh.quaternion.setFromEuler(new THREE.Euler(rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28)));
    d.mesh.position.set(rnd(-1, 1), 5, V.L.arena.D * .9);   // entra dall'alto, poi si posa sul suo posto
    L.scene.add(d.mesh); it.dice.push(d); V.dice.push(d);
  }
  V.items.push(it); V.risultato = null; riordina(); testo(); sveglia(); return true;
}
function riordina(){   // posti dei dadi in attesa: file in basso, da sinistra a destra
  const {W, D} = V.L.arena, S = V.S, pitch = 2.3 * S + .5, wait = V.dice.filter(d => d.fase === 'attesa'), per = Math.max(1, Math.floor((2 * (W - S - .2)) / pitch));
  wait.forEach((d, i) => { const r = Math.floor(i / per), c = i % per, inRow = Math.min(per, wait.length - r * per); d.sx = (c - (inRow - 1) / 2) * pitch; d.sz = D * .78 - r * (2.2 * S + .4); });
}
export function annulla(){
  if (!V || !V.items.length) return;
  const it = V.items.pop(); for (const d of it.dice){ tolgo(d); V.dice.splice(V.dice.indexOf(d), 1); }
  if (!V.items.length){ chiudi(); return; }
  V.risultato = null; V.round++; riordina(); testo(); sveglia();   // i dadi rimasti, se erano già fermi, ridanno il risultato
}

/* ---------- lancio ---------- */
function lancio(d, vx, vz, energy){
  const {CANNON, world, L} = V, p = d.mesh.position, q = d.mesh.quaternion, sh = d.sh;
  if (d.body) world.removeBody(d.body);
  const b = new CANNON.Body({mass:1, sleepSpeedLimit:.9, sleepTimeLimit:.25, linearDamping:.04, angularDamping:.12});
  b.addShape(new CANNON.ConvexPolyhedron({vertices:sh.V.map(v => new CANNON.Vec3(v[0] * V.S, v[1] * V.S, v[2] * V.S)), faces:sh.F.map(f => f.idx.slice())}));   // il corpo ha la stessa scala del modello
  b.position.set(p.x, Math.max(p.y, 1.4), p.z); b.quaternion.set(q.x, q.y, q.z, q.w);
  b.velocity.set(vx, rnd(2, 5), vz);
  const k = 7 + 20 * energy;   // più li agiti, più girano
  b.angularVelocity.set(vz * .7 + rnd(-k, k), rnd(-k, k), -vx * .7 + rnd(-k, k));
  world.defaultContactMaterial.restitution = .38 + .22 * energy;
  world.addBody(b); d.body = b; d.fase = 'volo'; d.val = null; d.t0 = performance.now(); d.nudge = 0; d.item.pronto = false;
}
export function lancia(){
  if (!V || !V.dice.length) return;
  let list = V.dice.filter(d => d.fase === 'attesa');
  if (!list.length){   // niente in attesa: si riprende tutto e si rilancia dal basso
    list = V.dice.filter(d => d.fase !== 'mano');
    for (const d of list){ if (d.body){ V.world.removeBody(d.body); d.body = null; } d.fase = 'attesa'; d.val = null; }
    riordina(); for (const d of list){ d.mesh.position.set(d.sx, 1.7, d.sz); }
  }
  list.forEach((d, i) => lancio(d, rnd(-4, 4) - (i - (list.length - 1) / 2) * .6, -rnd(VMIN, VMIN + 8), 0));
  V.round++; V.risultato = null; testo(); sveglia();
}

/* ---------- presa col puntatore ---------- */
function raggio(e){
  const {L, THREE} = V, r = L.canvas.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return null;
  V.ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1)), L.cam); return V.ray.ray;
}
function presa(e){
  const ray = raggio(e); if (!ray) return null;
  const R = (e.pointerType === 'mouse' ? 1.25 : 1.65) * V.S; let best = null, bt = 1e9;
  for (const d of V.dice){
    const p = d.mesh.position, ox = p.x - ray.origin.x, oy = p.y - ray.origin.y, oz = p.z - ray.origin.z, t = ox * ray.direction.x + oy * ray.direction.y + oz * ray.direction.z;
    if (t < 0) continue;
    const dx = ox - ray.direction.x * t, dy = oy - ray.direction.y * t, dz = oz - ray.direction.z * t, rr = R * (d.r || 1);
    if (dx * dx + dy * dy + dz * dz < rr * rr && t < bt){ best = d; bt = t; }
  }
  return best;
}
function punto(e){   // dove sta il puntatore sul piano a mezz'aria in cui si tengono i dadi
  const ray = raggio(e); if (!ray) return null;
  const t = (HOLD_Y - ray.origin.y) / ray.direction.y;
  return {x:ray.origin.x + ray.direction.x * t, z:ray.origin.z + ray.direction.z * t};
}
const fuori = e => !V.overlay && e.target.closest?.('.vsBar, .tray, .modalBk, .coverBk, .toast, #toast');
function giu(e){
  if (!V || V.ptr || (e.pointerType === 'mouse' && e.button !== 0) || fuori(e)) return;
  const d = presa(e); if (!d) return;
  e.preventDefault(); e.stopPropagation();
  if (!V.overlay){ const stop = ev => { ev.stopPropagation(); ev.preventDefault(); }; addEventListener('click', stop, {capture:true, once:true}); setTimeout(() => removeEventListener('click', stop, {capture:true}), 500); }
  // un clic prende tutto il gruppo di dadi che stanno nello stesso posto (tutti quelli in attesa, o tutti quelli fermi): seguono insieme il puntatore, a grappolo.
  // Maiusc (mouse) o un dado ancora in volo prende solo quello.
  const S = V.S, pos = d.mesh.position, grp = e.shiftKey || d.fase === 'volo' ? [d] : [d, ...V.dice.filter(x => x !== d && x.fase === d.fase).sort((a, b) => a.mesh.position.distanceTo(pos) - b.mesh.position.distanceTo(pos))];
  grp.forEach((x, k) => {
    if (x.body){ V.world.removeBody(x.body); x.body = null; }
    const a = k <= 6 ? (k - 1) / 6 * Math.PI * 2 : (k - 7) / 6 * Math.PI * 2 + .5, r = k === 0 ? 0 : k <= 6 ? 2.4 * S : 4.6 * S;
    x.ox = Math.cos(a) * r; x.oz = Math.sin(a) * r; x.fase = 'mano'; x.val = null; x.item.pronto = false;
  });
  V.risultato = null; V.round++; testo();
  const pt = punto(e) || {x:pos.x, z:pos.z};
  V.ptr = {id:e.pointerId, d, x0:e.clientX, y0:e.clientY, t0:performance.now(), moved:false, s:[{t:performance.now(), x:pt.x, z:pt.z}], tx:pt.x, tz:pt.z, px:pt.x, pz:pt.z};
  try { if (V.overlay) V.L.canvas.setPointerCapture(e.pointerId); } catch (err) {}
  sveglia();
}
function muovi(e){
  if (!V) return;
  if (!V.ptr){ if (!V.overlay && e.pointerType === 'mouse') document.documentElement.classList.toggle('vsGrab', !fuori(e) && !!presa(e)); return; }
  if (e.pointerId !== V.ptr.id) return;
  const p = punto(e); if (!p) return; const P = V.ptr, now = performance.now();
  P.tx = p.x; P.tz = p.z; P.s.push({t:now, x:p.x, z:p.z}); while (P.s.length > 2 && now - P.s[0].t > 160) P.s.shift();
  if (Math.hypot(e.clientX - P.x0, e.clientY - P.y0) > 9) P.moved = true;
  e.preventDefault();
}
function su(e){
  if (!V || !V.ptr || e.pointerId !== V.ptr.id) return;
  const P = V.ptr, now = performance.now(); V.ptr = null; document.documentElement.classList.remove('vsGrab');
  const s = P.s.filter(a => now - a.t < 120); let vx = 0, vz = 0;
  if (s.length > 1){ const a = s[0], b = s[s.length - 1], dt = (b.t - a.t) / 1000; if (dt > .02){ vx = (b.x - a.x) / dt; vz = (b.z - a.z) / dt; } }
  const sp = Math.hypot(vx, vz), energy = clamp((V.agit - 5) / 18, 0, 1), tap = !P.moved && now - P.t0 < 350;
  if (tap || sp >= 3){
    let speed, dx, dz;
    if (tap || sp < 1){ const a = rnd(-.3, .3); dx = Math.sin(a); dz = -Math.cos(a); speed = VMIN * rnd(1, 1.25); }   // un tocco: spinta di partenza verso l'alto dello schermo
    else { dx = vx / sp; dz = vz / sp; speed = clamp(sp * .9, VMIN, VMAX); }
    speed *= 1 + .35 * energy;
    for (const x of V.dice.filter(x => x.fase === 'mano')) lancio(x, dx * speed + rnd(-1.2, 1.2), dz * speed + rnd(-1.2, 1.2), energy);   // ognuno con un filo di scarto, come in una manciata
  } else for (const x of V.dice.filter(x => x.fase === 'mano')) lancio(x, 0, 0, 0);   // trascinati piano e lasciati: cadono dov'erano
  V.risultato = null; testo(); sveglia();
}

/* ---------- lettura della faccia in alto ---------- */
function leggi(d){
  const {THREE} = V, b = d.body, q = new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w), sh = d.sh;
  let top = 0, y = -9;
  if (d.sides === 4) sh.V.forEach((v, m) => { const w = new THREE.Vector3(...v).applyQuaternion(q).y; if (w > y){ y = w; top = m; } });
  else sh.F.forEach((f, m) => { if (d.coin && m > 1) return; const w = new THREE.Vector3(...f.n).applyQuaternion(q).y; if (w > y){ y = w; top = m; } });   // moneta: contano solo i due cappelli, di taglio resta storta e si rilancia
  const val = d.coin ? (top === 0 ? 'T' : 'H') : d.sides === 4 ? (d.model ? d.ex.vv[top] : d.vv[top]) : (d.model ? d.ex.vals[top] : d.vals[top]);
  return {top, cos:y, val, q};
}
function ferma(d, now){
  const r = leggi(d);
  if (r.cos < .985 && d.nudge < 3){   // di taglio, appoggiato su un lato o in bilico: un colpetto e ricade
    d.nudge++; const b = d.body; b.velocity.set(rnd(-2, 2), 5, rnd(-2, 2)); b.angularVelocity.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)); b.wakeUp(); d.t0 = now; return;
  }
  d.val = r.val; d.fase = 'fermo'; d.tf = now; d.a = 0;
  if (d.sides !== 4){   // il numero in alto si raddrizza verso lo schermo (rotazione attorno alla verticale: solo estetica)
    const {THREE} = V, up = new THREE.Vector3(...(d.coin ? COIN_UP[r.top] || [0, 0, -1] : d.model ? d.ex.up[r.top] : d.sh.F[r.top].v)).applyQuaternion(r.q); d.a = Math.atan2(up.x, -up.z);
  }
}

/* ---------- risultato ---------- */
const valore = it => {
  const ds = it.dice; if (it.sides === 'coin') return ds[0].val === 'H' ? 'Heads' : 'Tails';
  if (it.sides === 100) return ((ds[0].val % 10) * 10 + (ds[1].val % 10)) || 100;
  if (it.adv) return it.adv > 0 ? Math.max(ds[0].val, ds[1].val) : Math.min(ds[0].val, ds[1].val);
  return ds[0].val;
};
function formula(){
  const g = new Map(); let nCoin = 0;
  for (const it of V.items){ if (it.sides === 'coin'){ nCoin++; continue; } const k = it.sides + ':' + it.adv; g.set(k, (g.get(k) || 0) + 1); }
  const bits = [...g].map(([k, n]) => { const [s, a] = k.split(':'); return a !== '0' ? `d${s} ${a > 0 ? 'adv' : 'dis'}` + (n > 1 ? ` ×${n}` : '') : `${n}d${s}`; });
  if (nCoin) bits.push(nCoin > 1 ? `${nCoin} coins` : 'coin');
  const mod = V.mod.box + V.mod.expr; let expr = bits.join('+'); if (mod) expr += (mod > 0 ? '+' : '−') + Math.abs(mod);
  return {expr, mod};
}
function risultato(){
  V.fired = V.round; const f = formula(), slots = [], coins = []; let tot = 0, nat = null;
  for (const it of V.items){   // le parti seguono l'ordine in cui hai messo i dadi: dadi uguali nella stessa parentesi, d20 con vantaggio e d100 da soli
    const v = valore(it);
    if (it.sides === 'coin'){ coins.push(v); slots.push({t:`[${v}]`}); continue; }
    tot += v;
    if (it.adv) slots.push({t:`[${it.dice.map(d => d.val).join(', ')}] ${it.adv > 0 ? 'adv' : 'dis'}`});
    else if (it.sides === 100) slots.push({t:`[${v}]`});
    else { let g = slots.find(x => x.k === it.sides); if (!g) slots.push(g = {k:it.sides, vs:[]}); g.vs.push(v); }
  }
  const parts = slots.map(x => x.vs ? `[${x.vs.join('+')}]` : x.t);
  const dice = V.items.filter(i => i.sides !== 'coin');
  if (dice.length === 1 && dice[0].sides === 20 && !V.mod.expr && !coins.length) nat = valore(dice[0]);
  const total = dice.length ? tot + f.mod + (coins.length ? ' · ' + coins.join(', ') : '') : coins.join(', ');
  V.risultato = {expr:f.expr, parts:parts.join(' '), total};
  testo();
  dispatchEvent(new CustomEvent('fx:vassoio', {detail:{expr:f.expr, parts:parts.join(' '), total:dice.length && !coins.length ? tot + f.mod : total, mod:f.mod, nat, coins}}));
}

/* ---------- ciclo di disegno ---------- */
const spinY = (THREE, a) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
function sveglia(){ if (V && !V.raf) V.raf = requestAnimationFrame(tick); }
function tick(now){
  if (!V) return; V.raf = 0;
  const {THREE, L, world} = V, dt = clamp((now - (V.last || now)) / 1000, .001, .05); V.last = now; let vivo = !!V.ptr;
  if (V.ptr){ const P = V.ptr; P.vx = (P.tx - P.px) / dt; P.vz = (P.tz - P.pz) / dt; const sp = Math.hypot(P.vx, P.vz); V.agit += (sp - V.agit) * (1 - Math.exp(-dt * 6)); P.px = P.tx; P.pz = P.tz; }
  else V.agit *= Math.exp(-dt * 3);
  world.step(1 / 120, dt, 8);
  const k = 1 - Math.exp(-dt * 9);
  for (const d of V.dice){
    const p = d.mesh.position, q = d.mesh.quaternion;
    if (d.fase === 'attesa'){
      const ty = 1.7 + (V.still ? 0 : .16 * Math.sin(now / 1000 * 1.9 + d.item.id));
      const gx = d.sx - p.x, gz = d.sz - p.z, gy = ty - p.y; p.x += gx * k; p.z += gz * k; p.y += gy * k;
      if (!V.still){ q.premultiply(spinY(THREE, dt * .9)); vivo = true; } else if (Math.abs(gx) + Math.abs(gz) + Math.abs(gy) > .02) vivo = true;
    } else if (d.fase === 'mano'){
      const P = V.ptr; if (!P){ lancio(d, 0, 0, 0); continue; }
      const {W, D} = L.arena, m = V.S + .25, tx = clamp(P.tx + (d.ox || 0), -W + m, W - m), tz = clamp(P.tz + (d.oz || 0), -D + m, D - m);   // la mano non esce dal tavolo
      const kk = 1 - Math.exp(-dt * 18); p.x += (tx - p.x) * kk; p.z += (tz - p.z) * kk; p.y += (HOLD_Y - p.y) * kk;
      const sp = Math.hypot(P.vx || 0, P.vz || 0);   // mentre lo muovi gira nel verso del movimento, più forte se lo agiti
      if (sp > .3) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(P.vz, 0, -P.vx).normalize(), Math.min(sp, 40) * dt * .35));
      q.premultiply(spinY(THREE, dt * 1.2)); vivo = true;
    } else if (d.fase === 'volo'){
      const b = d.body; p.set(b.position.x, b.position.y, b.position.z); q.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w); vivo = true;
      const {W, D} = L.arena; if (Math.abs(p.x) > W + 2 || Math.abs(p.z) > D + 2 || p.y < -2){ b.position.set(0, 3, 0); b.velocity.set(0, 0, 0); b.wakeUp(); }
      if (b.sleepState === 2 || now - d.t0 > 5500) ferma(d, now);
    } else if (d.fase === 'fermo'){
      const b = d.body, e = clamp((now - d.tf) / 350, 0, 1); q.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      if (e) q.premultiply(spinY(THREE, d.a * (1 - Math.pow(1 - e, 3))));
      if (e < 1) vivo = true;
      if (b.sleepState !== 2 && b.velocity.length() > .6){ d.fase = 'volo'; d.val = null; d.t0 = now; vivo = true; if (V.fired === V.round) V.round++; V.risultato = null; testo(); }   // un altro dado l'ha urtato
    }
  }
  disegna();
  if (V.dice.length && V.round > V.fired && V.dice.every(d => d.fase === 'volo' || d.fase === 'fermo')){   // un lancio in corso: si resta svegli finché non parte il risultato
    vivo = true; if (V.dice.every(d => d.fase === 'fermo' && d.val != null) && now - Math.max(...V.dice.map(d => d.tf)) > 380) risultato();
  }
  if (vivo) V.raf = requestAnimationFrame(tick);
}
function disegna(){ if (V) V.L.renderer.render(V.L.scene, V.L.cam); }

/* ---------- stato leggibile, per i test ---------- */
export function stato(){
  if (!V) return {aperto:false, dice:[]};
  const {L, THREE} = V, r = L.canvas.getBoundingClientRect(), f = formula();
  return {aperto:true, overlay:V.overlay, arena:{...L.arena}, formula:f.expr, risultato:V.risultato, canvas:{x:r.left, y:r.top, w:r.width, h:r.height}, round:V.round, fired:V.fired, scala:V.S,
    dice:V.dice.map(d => { const v = d.mesh.position.clone().project(L.cam); return {sides:d.sides, fase:d.fase, val:d.val, model:!!d.model, x:d.mesh.position.x, y:d.mesh.position.y, z:d.mesh.position.z, sx:r.left + (v.x + 1) / 2 * r.width, sy:r.top + (1 - v.y) / 2 * r.height}; })};
}

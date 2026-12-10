// Grimoire of Heroes · d20 naturale: festa al 20 (bagliore dorato + coriandoli su canvas), shake + flash rosso all'1 (la pagina "prende danno").
// Caricato a richiesta da Fx.nat(v). Mai bloccante: strati con pointer-events:none, un solo canvas, ~1,2 s, poi tutto sparisce.
const root = document.documentElement;
const lv = () => ({full:'full', reduced:'reduced'})[root.dataset.effects] || 'off';
const calmo = () => matchMedia('(prefers-reduced-motion:reduce)').matches;   // movimento ridotto: solo un lampo dolce, niente scossa né coriandoli
let attivo = null;   // un solo effetto alla volta: il nuovo prende il posto del vecchio

function strato(cls, css){
  const d = document.createElement('div'); d.className = 'fxNat ' + cls; d.setAttribute('aria-hidden', 'true');
  d.style.cssText = 'position:fixed;inset:0;z-index:90;pointer-events:none;' + css; document.body.appendChild(d); return d;
}
const fine = (...els) => () => els.forEach(e => e?.remove());

function flash(cls, bg, ms){
  const el = strato(cls, `background:${bg};opacity:0`);
  const a = el.animate([{opacity:0}, {opacity:1, offset:.12}, {opacity:.55, offset:.5}, {opacity:0}], {duration:ms, easing:'ease-out'});
  a.onfinish = () => el.remove();
  return fine(el);
}

function fumble(){
  const basso = lv() === 'reduced';
  const stop = flash('fxNatRed', 'radial-gradient(ellipse at center, rgba(220,20,20,.2) 20%, rgba(200,10,10,.72) 100%)', 1000);
  let sc = null;
  if (!calmo()){
    const app = document.getElementById('app');
    if (app){
      const k = basso ? 5 : 9;
      sc = app.animate([{transform:'none'}, {transform:`translate(${-k}px,${k / 3}px) rotate(-.4deg)`, offset:.1}, {transform:`translate(${k}px,${-k / 2}px) rotate(.4deg)`, offset:.25},
        {transform:`translate(${-k * .8}px,${-k / 3}px)`, offset:.4}, {transform:`translate(${k * .6}px,${k / 3}px)`, offset:.55}, {transform:`translate(${-k * .3}px,0)`, offset:.75}, {transform:'none'}], {duration:900, easing:'ease-out'});
    }
  }
  return () => { stop(); sc?.cancel(); };
}

function festa(){
  const stop = flash('fxNatGold', 'radial-gradient(ellipse at center, rgba(255,226,140,.0) 35%, rgba(255,200,80,.42) 100%)', 1200);
  if (calmo()) return stop;
  const cv = document.createElement('canvas'); cv.className = 'fxNat fxNatConfetti'; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:91;pointer-events:none';
  const dpr = Math.min(devicePixelRatio || 1, 1.5), w = innerWidth, h = innerHeight; cv.width = w * dpr; cv.height = h * dpr;
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const n = lv() === 'reduced' || w < 600 ? 34 : 70, col = ['#f0d483', '#ffe9a8', '#c9a227', '#ff8a5c', '#7fdc8f', '#8fc4ff', '#ffffff'];
  // due raffiche dai lati bassi verso il centro, poi gravità
  const ps = Array.from({length:n}, (_, i) => { const l = i % 2 === 0, a = (l ? -1 : 1) * (.25 + Math.random() * .55), v = (.75 + Math.random() * .6) * Math.min(h, 900) * .95;
    return {x:l ? w * .12 : w * .88, y:h * .92, vx:Math.sin(a) * v * -1 * (l ? -1 : 1) * -1, vy:-Math.cos(a) * v, r:Math.random() * 6.28, vr:(Math.random() - .5) * 14, s:4 + Math.random() * 5, c:col[i % col.length]}; });
  ps.forEach(p => { p.vx = Math.abs(p.vx) * (p.x < w / 2 ? 1 : -1) * .7; });
  const T = 1300; let t0 = 0, last = 0, raf = 0, ema = 16;
  const fineAnim = () => { cancelAnimationFrame(raf); cv.remove(); };
  const loop = t => {
    if (!t0) t0 = last = t;
    const dt = Math.min((t - last) / 1000, .05); last = t; ema = ema * .9 + dt * 1000 * .1;
    const k = (t - t0) / T; if (k >= 1 || ema > 40) return fineAnim();   // se il telefono arranca, chiude subito
    ctx.clearRect(0, 0, w, h); ctx.globalAlpha = k < .7 ? 1 : 1 - (k - .7) / .3;
    for (const p of ps){ p.vy += 900 * dt; p.vx *= .992; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => { stop(); fineAnim(); };
}

// v = il d20 naturale usato (20 o 1); qualsiasi altro valore non fa niente.
export function nat(v){
  if (lv() === 'off' || (v !== 20 && v !== 1) || document.hidden) return;
  attivo?.(); attivo = v === 20 ? festa() : fumble();
}

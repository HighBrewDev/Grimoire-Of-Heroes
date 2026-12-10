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

function festa(n){
  // n = quanti d20 hanno fatto 20 nello stesso lancio: più venti, più festa
  const più = Math.min(Math.max(n || 1, 1), 4), calma = calmo();
  const stop = flash('fxNatGold', 'radial-gradient(ellipse at center, rgba(255,226,140,.15) 25%, rgba(255,190,60,.62) 100%)', 1500);
  const scritta = document.createElement('div'); scritta.className = 'fxNat fxNatBanner'; scritta.setAttribute('aria-hidden', 'true'); scritta.textContent = più > 1 ? `NATURAL 20 ×${più}!` : 'NATURAL 20!';
  scritta.style.cssText = 'position:fixed;left:0;right:0;top:34%;z-index:92;pointer-events:none;text-align:center;font:700 clamp(30px,9vw,76px)/1 var(--f-display,Georgia,serif);letter-spacing:.06em;color:#fff3c9;text-shadow:0 0 18px #ffb82e,0 0 42px #ff9d1c,0 3px 0 #6b4a0e;opacity:0';
  document.body.appendChild(scritta);
  const sa = scritta.animate(calma ? [{opacity:0}, {opacity:1, offset:.2}, {opacity:1, offset:.7}, {opacity:0}]
    : [{opacity:0, transform:'scale(.4) rotate(-6deg)'}, {opacity:1, transform:'scale(1.18) rotate(2deg)', offset:.22}, {opacity:1, transform:'scale(1)', offset:.4}, {opacity:1, transform:'scale(1.04)', offset:.75}, {opacity:0, transform:'scale(1.15) translateY(-12px)'}], {duration:1700, easing:'ease-out'});
  sa.onfinish = () => scritta.remove();
  if (calma) return () => { stop(); scritta.remove(); };
  const cv = document.createElement('canvas'); cv.className = 'fxNat fxNatConfetti'; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:91;pointer-events:none';
  const dpr = Math.min(devicePixelRatio || 1, 1.5), w = innerWidth, h = innerHeight; cv.width = w * dpr; cv.height = h * dpr;
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const base = lv() === 'reduced' || w < 600 ? 70 : 140, tot = Math.round(base * (1 + (più - 1) * .5));
  const col = ['#f0d483', '#ffe9a8', '#c9a227', '#ff8a5c', '#ff5d8f', '#7fdc8f', '#8fc4ff', '#c79bff', '#ffffff'], vmax = Math.min(h, 900);
  // tre raffiche: i due angoli bassi verso il centro e una fontana dal centro in alto; poi gravità
  const ps = Array.from({length:tot}, (_, i) => { const g = i % 3, forma = i % 5 === 0 ? 'star' : i % 2 ? 'rect' : 'dot';
    const ang = g === 2 ? (Math.random() - .5) * 1.1 : (g === 0 ? 1 : -1) * (.2 + Math.random() * .6) * -1;
    const v = (g === 2 ? .85 + Math.random() * .5 : .7 + Math.random() * .6) * vmax * 1.05;
    return {x:g === 2 ? w / 2 : g === 0 ? w * .06 : w * .94, y:g === 2 ? h * .55 : h * .96,
      vx:g === 2 ? Math.sin(ang) * v : (g === 0 ? 1 : -1) * Math.abs(Math.sin(ang)) * v * .9 + (g === 0 ? 1 : -1) * 60, vy:-Math.cos(ang) * v * (g === 2 ? 1 : .95),
      r:Math.random() * 6.28, vr:(Math.random() - .5) * 16, s:forma === 'star' ? 9 + Math.random() * 7 : 5 + Math.random() * 6, c:col[i % col.length], f:forma, d:Math.random() * .25}; });
  const T = 2000; let t0 = 0, last = 0, raf = 0, ema = 16;
  const fineAnim = () => { cancelAnimationFrame(raf); cv.remove(); };
  const stella = (s) => { ctx.beginPath(); for (let i = 0; i < 8; i++){ const r = i % 2 ? s * .22 : s * .62, a = i * Math.PI / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); };
  const loop = t => {
    if (!t0) t0 = last = t;
    const dt = Math.min((t - last) / 1000, .05); last = t; ema = ema * .9 + dt * 1000 * .1;
    const k = (t - t0) / T; if (k >= 1 || ema > 40) return fineAnim();   // se il telefono arranca, chiude subito
    ctx.clearRect(0, 0, w, h);
    for (const p of ps){ if (k < p.d) continue; p.vy += 820 * dt; p.vx *= .99; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      ctx.globalAlpha = k < .75 ? 1 : 1 - (k - .75) / .25; ctx.fillStyle = p.c; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      if (p.f === 'rect') ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); else if (p.f === 'dot'){ ctx.beginPath(); ctx.arc(0, 0, p.s / 2.4, 0, 6.283); ctx.fill(); } else stella(p.s);
      ctx.restore(); }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => { stop(); fineAnim(); scritta.remove(); };
}

// v = il d20 naturale usato (20 o 1); qualsiasi altro valore non fa niente.
export function nat(v, n){
  if (lv() === 'off' || (v !== 20 && v !== 1) || document.hidden) return;
  attivo?.(); attivo = v === 20 ? festa(n) : fumble();
}

// Vassoio dadi (effects/vassoio.js): dadi e moneta che si lanciano a mano. Si prova sulla pagina di prova effects/demo.html e una volta dentro l'app.
// Il risultato è sempre la faccia in alto a dado fermo: i test confrontano l'evento con le facce lette da stato().
const {assert} = require('../lib');
const demo = async (ctx, opts = {}) => {
  const c = opts.mobile ? await ctx.browser.newContext({viewport:{width:390, height:800}, isMobile:true, hasTouch:true, deviceScaleFactor:1}) : null;
  const page = await (c || ctx.browser).newPage(opts.mobile ? undefined : {viewport:{width:1100, height:800}});
  page.setDefaultTimeout(8000); page.errs = [];
  page.on('pageerror', e => page.errs.push(e.message));
  await page.goto(`${ctx.base}effects/demo.html?fx=full`);
  await page.waitForFunction(() => window.__fx);
  return page;
};
const vs = (p, fn, ...a) => p.evaluate(async ([f, a]) => (await import('/effects/vassoio.js'))[f](...a), [fn, a]);
const aggiungi = (p, ...a) => p.evaluate(async a => { const out = []; for (const x of a) out.push(await window.__fx.vassoio.add(...x)); return out; }, a);
const attendi = p => p.evaluate(() => { window.__ev = new Promise(res => addEventListener('fx:vassoio', e => res(e.detail), {once:true})); });
const risultato = p => p.evaluate(() => Promise.race([window.__ev, new Promise(r => setTimeout(() => r('TIMEOUT'), 14000))]));
const somma = st => st.dice.reduce((a, d) => a + (typeof d.val === 'number' ? d.val : 0), 0);

module.exports = {sezione:'vassoio', test:[
  ['vassoio: i dadi toccati aspettano sul tavolo, la formula si costruisce e il dodicesimo è l\'ultimo', async ctx => {
    const p = await demo(ctx);
    assert.deepStrictEqual(await aggiungi(p, [4], [6], [6], ['coin']), [true, true, true, true]);
    const st = await vs(p, 'stato');
    assert.deepStrictEqual(st.dice.map(d => d.fase), ['attesa', 'attesa', 'attesa', 'attesa']);
    assert.strictEqual(st.formula, '1d4+2d6+coin'); assert.strictEqual(st.risultato, null);
    assert.strictEqual(await p.locator('.vsFormula').innerText(), '1d4+2d6+coin');
    const piu = await aggiungi(p, ...Array(9).fill([8]));
    assert.deepStrictEqual(piu, [...Array(8).fill(true), false], 'oltre 12 dadi il tavolo dice di no');
    assert.deepStrictEqual(p.errs, []); await p.close();
  }],
  ['vassoio: "Throw" lancia tutti e il totale è la somma delle facce lette a dadi fermi', async ctx => {
    const p = await demo(ctx);
    await aggiungi(p, [20], [6], [6], [10], [12], [8], [4]); await attendi(p);
    await p.click('[data-vs="throw"]');
    const d = await risultato(p); assert.notStrictEqual(d, 'TIMEOUT', 'nessun risultato entro 14 s');
    const st = await vs(p, 'stato');
    assert.ok(st.dice.every(x => x.fase === 'fermo' && Number.isInteger(x.val)), JSON.stringify(st.dice));
    assert.strictEqual(d.total, somma(st)); assert.strictEqual(d.expr, '1d20+2d6+1d10+1d12+1d8+1d4');
    assert.ok(/^\[\d+\]/.test(d.parts), d.parts);
    const [t, ...r] = st.dice.map(x => [x.sides, x.val]); const lim = {20:20, 6:6, 10:10, 12:12, 8:8, 4:4};
    for (const [s, v] of [t, ...r]) assert.ok(v >= 1 && v <= lim[s], `d${s} = ${v}`);
    assert.strictEqual(await p.locator('.vsTotal').innerText(), '= ' + d.total);
    assert.ok(st.dice.every(x => Math.abs(x.x) <= st.arena.W + .01 && Math.abs(x.z) <= st.arena.D + .01), 'i muri tengono i dadi nel tavolo');
    assert.deepStrictEqual(p.errs, []); await p.close();
  }],
  ['vassoio: trascino un dado, lo lancio col mouse, resta nel tavolo; poi lo riprendo e lo rilancio', async ctx => {
    const p = await demo(ctx);
    await aggiungi(p, [20]); await p.waitForTimeout(900);
    for (let giro = 1; giro <= 2; giro++){
      const st0 = await vs(p, 'stato'), d0 = st0.dice[0]; await attendi(p);
      await p.mouse.move(d0.sx, d0.sy); await p.mouse.down();
      for (let k = 1; k <= 7; k++){ await p.mouse.move(d0.sx + k * 6, d0.sy - k * 44); await p.waitForTimeout(16); }
      const mano = (await vs(p, 'stato')).dice[0]; assert.strictEqual(mano.fase, 'mano', 'col mouse premuto il dado è in mano');
      await p.mouse.up();
      const d = await risultato(p); assert.notStrictEqual(d, 'TIMEOUT', `giro ${giro}: nessun risultato`);
      const st = await vs(p, 'stato'), f = st.dice[0];
      assert.strictEqual(f.fase, 'fermo'); assert.strictEqual(d.total, f.val); assert.strictEqual(d.nat, f.val);
      assert.ok(Math.abs(f.x) <= st.arena.W + .01 && Math.abs(f.z) <= st.arena.D + .01, 'dentro i muri');
      assert.strictEqual(st.fired, st.round, 'un solo risultato per lancio');
    }
    assert.deepStrictEqual(p.errs, []); await p.close();
  }],
  ['vassoio: un clic prende tutti i dadi insieme e seguono il mouse a grappolo; Maiusc ne prende uno solo; i dadi sul PC sono piccoli', async ctx => {
    const p = await demo(ctx);
    await aggiungi(p, [20], [6], [6], [8]); await p.waitForTimeout(900); await attendi(p);
    const st = await vs(p, 'stato'); assert.strictEqual(st.scala, .6, 'sul PC i dadi sono più piccoli del modello');
    const d0 = st.dice[1]; await p.mouse.move(d0.sx, d0.sy); await p.mouse.down(); await p.mouse.move(d0.sx + 60, d0.sy - 120, {steps:4}); await p.waitForTimeout(400);
    const m = await vs(p, 'stato'); assert.deepStrictEqual(m.dice.map(d => d.fase), ['mano', 'mano', 'mano', 'mano'], 'tutti in mano insieme');
    const cx = m.dice.reduce((a, d) => a + d.sx, 0) / 4, cy = m.dice.reduce((a, d) => a + d.sy, 0) / 4;
    assert.ok(Math.hypot(cx - (d0.sx + 60), cy - (d0.sy - 120)) < 90, 'il grappolo sta attorno al puntatore');
    await p.mouse.up(); await p.mouse.move(5, 5);
    const d = await risultato(p); assert.notStrictEqual(d, 'TIMEOUT'); const f = await vs(p, 'stato');
    assert.strictEqual(d.total, somma(f)); assert.ok(f.dice.every(x => x.fase === 'fermo')); assert.strictEqual(f.fired, f.round, 'un solo risultato per tutta la manciata');
    // Maiusc: solo il dado preso; gli altri restano fermi
    await attendi(p); const g0 = f.dice[2]; await p.keyboard.down('Shift'); await p.mouse.move(g0.sx, g0.sy); await p.mouse.down();
    await p.mouse.move(g0.sx + 20, g0.sy - 40, {steps:3}); await p.waitForTimeout(200);
    assert.deepStrictEqual((await vs(p, 'stato')).dice.map(x => x.fase), ['fermo', 'fermo', 'mano', 'fermo']);
    await p.mouse.up(); await p.keyboard.up('Shift'); const e = await risultato(p); assert.notStrictEqual(e, 'TIMEOUT');
    assert.deepStrictEqual(p.errs, []); await p.close();
  }],
  ['vassoio: un tocco sul dado in attesa lo lancia con la spinta minima', async ctx => {
    const p = await demo(ctx);
    await aggiungi(p, [6]); await p.waitForTimeout(900); await attendi(p);
    const d0 = (await vs(p, 'stato')).dice[0]; await p.mouse.click(d0.sx, d0.sy);
    const d = await risultato(p); assert.notStrictEqual(d, 'TIMEOUT');
    const f = (await vs(p, 'stato')).dice[0]; assert.strictEqual(d.total, f.val);
    assert.ok(Math.abs(f.z - d0.z) > 3, 'è partito verso l\'alto dello schermo, non è rimasto lì: ' + (f.z - d0.z));
    await p.close();
  }],
  ['vassoio: d20 con vantaggio sono due dadi e vale il maggiore; il d100 è decine più unità', async ctx => {
    const p = await demo(ctx);
    await aggiungi(p, [20, {adv:1}], [100]); await attendi(p);
    const st0 = await vs(p, 'stato'); assert.deepStrictEqual(st0.dice.map(d => d.sides), [20, 20, 100, 100]);
    await p.click('[data-vs="throw"]'); const d = await risultato(p); assert.notStrictEqual(d, 'TIMEOUT');
    const [a, b, t, u] = (await vs(p, 'stato')).dice.map(x => x.val);
    assert.strictEqual(d.total, Math.max(a, b) + (((t % 10) * 10 + (u % 10)) || 100));
    assert.ok(/\[\d+, \d+\] adv/.test(d.parts) && d.expr === 'd20 adv+1d100', d.expr + ' ' + d.parts); await p.close();
  }],
  ['vassoio: la moneta dà Heads o Tails dalla faccia in alto e non entra nel totale numerico', async ctx => {
    const p = await demo(ctx);
    await aggiungi(p, ['coin']); await attendi(p); await p.click('[data-vs="throw"]');
    const d = await risultato(p); assert.notStrictEqual(d, 'TIMEOUT');
    const f = (await vs(p, 'stato')).dice[0];
    assert.strictEqual(f.fase, 'fermo'); assert.ok(['H', 'T'].includes(f.val));
    assert.deepStrictEqual(d.coins, [f.val === 'H' ? 'Heads' : 'Tails']); assert.strictEqual(d.total, d.coins[0]); assert.strictEqual(d.expr, 'coin');
    await p.close();
  }],
  ['vassoio: il modificatore e le costanti dell\'espressione si sommano al totale', async ctx => {
    const p = await demo(ctx);
    await p.evaluate(async () => { const v = window.__fx.vassoio, pr = v.parse('2d6+3'); await v.addExpr(pr, -1); });
    assert.strictEqual(await p.evaluate(() => window.__fx.vassoio.parse('2d6-1d4')), null, 'dadi sottratti: non si mettono sul tavolo');
    assert.strictEqual(await p.evaluate(() => window.__fx.vassoio.parse('1d7')), null);
    await attendi(p); await p.click('[data-vs="throw"]'); const d = await risultato(p); assert.notStrictEqual(d, 'TIMEOUT');
    const st = await vs(p, 'stato'); assert.strictEqual(d.total, somma(st) + 2); assert.strictEqual(d.mod, 2); assert.strictEqual(d.expr, '2d6+2');
    await p.close();
  }],
  ['vassoio: Undo toglie l\'ultimo dado, ✕ chiude e restituisce la tela; un tiro normale ritira il tavolo', async ctx => {
    const p = await demo(ctx);
    await aggiungi(p, [6], [8]); await p.click('[data-vs="undo"]');
    assert.strictEqual((await vs(p, 'stato')).dice.length, 1);
    await p.click('[data-vs="close"]');
    assert.strictEqual((await vs(p, 'stato')).aperto, false); assert.strictEqual(await p.locator('.vsBar').count(), 0);
    assert.strictEqual(await p.evaluate(() => getComputedStyle(document.querySelector('canvas')).pointerEvents), 'none');
    await aggiungi(p, [6]); await p.evaluate(() => window.__fx.rollDice([{s:20, v:5}]));
    assert.strictEqual((await vs(p, 'stato')).aperto, false, 'il tiro normale prende il posto del tavolo');
    await aggiungi(p, [4]); await p.keyboard.press('Escape'); assert.strictEqual((await vs(p, 'stato')).aperto, false, 'Esc chiude');
    assert.deepStrictEqual(p.errs, []); await p.close();
  }],
  ['vassoio: a telefono il tavolo copre la pagina e prende il tocco (niente scroll), con un tocco il dado parte', async ctx => {
    const p = await demo(ctx, {mobile:true});
    await aggiungi(p, [20]); await p.waitForTimeout(900); await attendi(p);
    const st = await vs(p, 'stato'); assert.strictEqual(st.overlay, true);
    const c = await p.evaluate(() => { const s = getComputedStyle(document.querySelector('canvas')); return [s.pointerEvents, s.touchAction, s.position, document.querySelectorAll('.vsBack').length]; });
    assert.deepStrictEqual(c, ['auto', 'none', 'fixed', 1]);
    const y0 = await p.evaluate(() => scrollY); await p.touchscreen.tap(st.dice[0].sx, st.dice[0].sy);
    const d = await risultato(p); assert.notStrictEqual(d, 'TIMEOUT'); assert.strictEqual(await p.evaluate(() => scrollY), y0);
    const f = (await vs(p, 'stato')).dice[0]; assert.strictEqual(d.total, f.val);
    assert.ok(Math.abs(f.x) <= st.arena.W + .01 && Math.abs(f.z) <= st.arena.D + .01);
    assert.ok(st.canvas.y + st.canvas.h <= 800, 'la tela finisce sopra la barra dei dadi');
    assert.deepStrictEqual(p.errs, []); await p.context().close();
  }],
  ['vassoio: nell\'app, con "Hand" i dadi della barra vanno sul tavolo e il totale entra in cronologia; spento tira subito', async ctx => {
    const app = await ctx.open({extra:{'grimoire.vassoio':'1'}}); const p = app.page;
    await p.evaluate(() => { document.documentElement.dataset.effects = 'full'; });
    assert.strictEqual(await p.locator('[data-act="hand"]').getAttribute('aria-pressed'), 'true');
    await p.locator('.tray [data-act="die"][data-arg="6"]').click(); await p.locator('.tray [data-act="die"][data-arg="6"]').click(); await p.locator('.tray [data-act="coin"]').click();
    await p.waitForSelector('.vsBar');
    await p.waitForFunction(() => document.querySelector('.vsFormula')?.textContent === '2d6+coin');
    assert.strictEqual(await p.locator('#diceLast').innerText(), 'Roll for initiative…', 'nulla in cronologia prima del lancio');
    await attendi(p); await p.click('[data-vs="throw"]'); const d = await risultato(p); assert.notStrictEqual(d, 'TIMEOUT');
    await p.waitForFunction(() => /^2d6\+coin:/.test(document.getElementById('diceLast').textContent));
    const t = await p.locator('#diceLast').innerText(); assert.ok(/= \d+ · (Heads|Tails)$/.test(t), t);
    await p.locator('.vsBar [data-vs="close"]').click();
    await p.locator('[data-act="hand"]').click();   // spento: il d6 tira subito
    assert.strictEqual(await p.locator('[data-act="hand"]').getAttribute('aria-pressed'), 'false');
    await p.locator('.tray [data-act="die"][data-arg="6"]').click();
    await p.waitForFunction(() => /^d6:/.test(document.getElementById('diceLast').textContent)); assert.strictEqual(await p.locator('.vsBar').count(), 0);
    await p.locator('.tray [data-act="coin"]').click(); await p.waitForFunction(() => /^Coin:/.test(document.getElementById('diceLast').textContent));
    // Adv / Dis: al click escono subito due d20 e conta il dado tenuto (senza Hand: tiro immediato)
    await p.locator('.tray [data-act="adv"][data-arg="1"]').click();
    await p.waitForFunction(() => /^d20 advantage:/.test(document.getElementById('diceLast').textContent));
    let t2 = await p.locator('#diceLast').innerText(); let m = t2.match(/\[(\d+), (\d+)\] adv/); assert.ok(m, t2);
    await p.locator('.tray [data-act="adv"][data-arg="-1"]').click();
    await p.waitForFunction(() => /^d20 disadvantage:/.test(document.getElementById('diceLast').textContent));
    t2 = await p.locator('#diceLast').innerText(); assert.ok(/\[\d+, \d+\] dis/.test(t2), t2);
    // con Hand: due d20 sul tavolo, un solo elemento adv
    await p.locator('[data-act="hand"]').click();
    await p.locator('.tray [data-act="adv"][data-arg="1"]').click();
    await p.waitForFunction(() => document.querySelector('.vsFormula')?.textContent.includes('d20 adv'));
    await attendi(p); await p.click('[data-vs="throw"]'); const d2 = await risultato(p); assert.notStrictEqual(d2, 'TIMEOUT');
    assert.ok(/\[\d+, \d+\] adv/.test(d2.parts), d2.parts);
  }],
]};

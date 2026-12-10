// Livello effetti (effects/): pagina di prova effects/demo.html, fuori dall'app. Suite breve di proposito.
const {assert} = require('../lib');
const demo = async (ctx, fx, extra = '') => {
  const page = await ctx.browser.newPage({viewport:{width:1100, height:800}});
  page.setDefaultTimeout(8000); page.errs = [];
  page.on('pageerror', e => page.errs.push(e.message));
  await page.goto(`${ctx.base}effects/demo.html?fx=${fx}${extra}`);
  await page.waitForFunction(() => window.__fx);
  return page;
};
module.exports = {sezione:'effetti', test:[
  ['effetti spenti: nessuna brace, nessun nome di transizione, il cambio capitolo funziona', async ctx => {
    const p = await demo(ctx, 'off'); await p.evaluate(() => { document.getElementById('coverBk').hidden = false; }); await p.waitForTimeout(400);
    await p.evaluate(() => { document.getElementById('coverBk').hidden = true; });
    assert.strictEqual(await p.locator('.fxEmbers').count(), 0);
    await p.click('#ch2'); await p.waitForSelector('#page h2:has-text("Capitolo B")');
    assert.strictEqual(await p.evaluate(() => document.documentElement.dataset.fxVt || ''), '');
    assert.deepStrictEqual(p.errs, []); await p.close();
  }],
  ['effetti pieni: le braci compaiono sulla copertina e spariscono passando a spenti', async ctx => {
    const p = await demo(ctx, 'full', '&cover=1');
    await p.waitForSelector('#coverBk .fxEmbers');
    await p.selectOption('#lvl', 'off'); await p.waitForSelector('.fxEmbers', {state:'detached'});
    assert.deepStrictEqual(p.errs, []); await p.close();
  }],
  ['transizione fra capitoli: aggiorna la pagina e pulisce lo stato anche con effetti pieni', async ctx => {
    const p = await demo(ctx, 'full');
    await p.click('#ch2'); await p.waitForSelector('#page h2:has-text("Capitolo B")');
    await p.waitForFunction(() => !document.documentElement.dataset.fxVt);
    assert.deepStrictEqual(p.errs, []); await p.close();
  }],
  ['dadi 3D: il lancio mostra i valori già tirati, anche d100 e più dadi insieme', async ctx => {
    const p = await demo(ctx, 'full');
    const r = await p.evaluate(async () => { await window.__fx.rollDice([{s:20, v:17}, {s:6, v:4}, {s:10, v:10}, {s:100, v:64}]);
      return (await import('/effects/dice3d.js')).shown(); });
    assert.deepStrictEqual(r, [17, 4, 10, 't6', 'u4']); assert.deepStrictEqual(p.errs, []); await p.close();
  }],
  ['dadi 3D modello: con effetti pieni i sette dadi sono GLB e mostrano il valore tirato; se il modello manca torna il dado procedurale', async ctx => {
    const p = await demo(ctx, 'full');
    const lista = [{s:20, v:20}, {s:12, v:9}, {s:10, v:10}, {s:100, v:100}, {s:8, v:1}, {s:6, v:6}, {s:4, v:3}];
    const r = await p.evaluate(async l => { await window.__fx.rollDice(l); const m = await import('/effects/dice3d.js'); return [m.modelli(), m.shown()]; }, lista);
    assert.strictEqual(r[0], 8); assert.deepStrictEqual(r[1], [20, 9, 10, 't10', 'u10', 1, 6, 3]);
    await p.route('**/effects/dadi/*.glb', rt => rt.abort());
    const f = await p.evaluate(async () => { const m = await import('/effects/dice3d.js'); await m.rollDice([{s:20, v:7}], {models:true}); return [m.modelli(), m.shown()]; });
    assert.deepStrictEqual(f, [1, [7]], 'modello già in cache: resta modello'); await p.close();
    const q = await demo(ctx, 'full'); await q.route('**/effects/dadi/*.glb', rt => rt.abort());
    const g = await q.evaluate(async () => { await window.__fx.rollDice([{s:20, v:7}, {s:6, v:2}]); const m = await import('/effects/dice3d.js'); return [m.modelli(), m.shown()]; });
    assert.deepStrictEqual(g, [0, [7, 2]]); assert.deepStrictEqual(q.errs, []); await q.close();
  }],
  ['dadi 3D: con effetti spenti non nasce nessun layer', async ctx => {
    const p = await demo(ctx, 'off');
    await p.evaluate(() => window.__fx.rollDice([{s:20, v:5}]));
    assert.strictEqual(await p.locator('canvas').count(), 0); await p.close();
  }],
  ['d20 naturale: il 20 fa festa (bagliore + coriandoli), l\'1 shake + flash rosso, gli altri valori niente; tutto sparisce da solo', async ctx => {
    const p = await demo(ctx, 'full'); await p.emulateMedia({reducedMotion:'no-preference'});
    await p.evaluate(() => window.__fx.nat(15)); assert.strictEqual(await p.locator('.fxNat').count(), 0);
    await p.evaluate(() => window.__fx.nat(20));
    await p.waitForSelector('.fxNatGold'); await p.waitForSelector('canvas.fxNatConfetti');
    assert.strictEqual(await p.evaluate(() => [...document.querySelectorAll('.fxNat')].every(e => getComputedStyle(e).pointerEvents === 'none')), true, 'non blocca click né scroll');
    await p.waitForSelector('.fxNat', {state:'detached', timeout:3000});
    await p.evaluate(() => window.__fx.nat(1));
    await p.waitForSelector('.fxNatRed');
    assert.ok(await p.evaluate(() => document.getAnimations().length > 1), 'shake e flash in corso');
    await p.waitForSelector('.fxNat', {state:'detached', timeout:3000});
    assert.deepStrictEqual(p.errs, []); await p.close();
  }],
  ['d20 naturale: spenti niente, movimento ridotto solo lampo (niente coriandoli)', async ctx => {
    const o = await demo(ctx, 'off'); await o.evaluate(() => window.__fx.nat(20)); await o.evaluate(() => window.__fx.nat(1));
    assert.strictEqual(await o.locator('.fxNat').count(), 0); await o.close();
    const r = await demo(ctx, 'reduced'); await r.emulateMedia({reducedMotion:'reduce'});
    await r.evaluate(() => window.__fx.nat(20)); await r.waitForSelector('.fxNatGold');
    assert.strictEqual(await r.locator('canvas.fxNatConfetti').count(), 0); await r.close();
  }],
  ['d20 naturale nell\'app: un 1 tirato dalla barra dadi accende il flash rosso, un 20 il bagliore', async ({open}) => {
    const app = await open();
    for (const [rnd, cls] of [[0, '.fxNatRed'], [.99, '.fxNatGold']]){
      await app.page.evaluate(r => { Math.random = () => r; }, rnd);
      await app.page.locator('.tray [data-act="die"][data-arg="20"] >> visible=true').first().click();
      await app.page.waitForSelector(cls); await app.page.waitForSelector('.fxNat', {state:'detached', timeout:3000});
    }
  }],
  ['d20 naturale con più dadi: 2d20 scritto a mano, un 20 qualsiasi fa festa (più 20, più scritta), un 1 senza 20 fa flash rosso, nessun 1/20 niente', async ({open}) => {
    const app = await open(); const pg = app.page;
    const tira = async (rnd, ex) => { await pg.evaluate(r => { let i = 0; Math.random = () => r[i++ % r.length]; }, rnd);
      await pg.fill('#diceExpr', ex); await pg.locator('[data-act="rollExpr"] >> visible=true').first().click(); };
    await tira([.99, .5], '2d20'); await pg.waitForSelector('.fxNatGold'); assert.ok(/NATURAL 20!/.test(await pg.locator('.fxNatBanner').innerText()));
    await pg.waitForSelector('.fxNat', {state:'detached', timeout:4000});
    await tira([.99, .99, .99], '3d20'); await pg.waitForSelector('.fxNatBanner'); assert.ok(/×3/.test(await pg.locator('.fxNatBanner').innerText()));
    await pg.waitForSelector('.fxNat', {state:'detached', timeout:4000});
    await tira([0, .5], '2d20'); await pg.waitForSelector('.fxNatRed'); await pg.waitForSelector('.fxNat', {state:'detached', timeout:4000});
    await tira([0, .99], '2d20'); await pg.waitForSelector('.fxNatGold'); assert.strictEqual(await pg.locator('.fxNatRed').count(), 0, 'un 20 vince sull\'1');
    await pg.waitForSelector('.fxNat', {state:'detached', timeout:4000});
    await tira([.5, .6], '2d20'); await pg.waitForTimeout(400); assert.strictEqual(await pg.locator('.fxNat').count(), 0);
  }],
  ['d20 naturale col vassoio: con più d20 sul tavolo l\'evento porta tutti i valori dei d20 usati', async ctx => {
    const p = await ctx.browser.newPage({viewport:{width:1100, height:800}}); p.setDefaultTimeout(8000);
    await p.goto(`${ctx.base}effects/demo.html?fx=full`); await p.waitForFunction(() => window.__fx);
    await p.evaluate(async () => { await window.__fx.vassoio.add(20); await window.__fx.vassoio.add(20, {adv:1}); await window.__fx.vassoio.add(6); });
    const st = await p.evaluate(async () => (await import('/effects/vassoio.js')).stato());
    assert.strictEqual(st.dice.filter(d => d.sides === 20).length, 3, 'tre dadi d20 sul tavolo (uno singolo + due del vantaggio)');
    await p.close();
  }],
  ['misura frame time: restituisce mediana, p95 e frame lenti', async ctx => {
    const p = await demo(ctx, 'reduced');
    const m = await p.evaluate(() => window.__fx.measure(500));
    assert.ok(m.frames > 5 && m.medianMs > 0 && m.p95Ms >= m.medianMs, JSON.stringify(m)); await p.close();
  }],
]};

// Fisica del vassoio dadi, senza DOM e senza Three.js: la usano sia effects/vassoio.js (nel browser) sia scripts/equita/misura.mjs (in Node),
// così la misura di equità gira esattamente sullo stesso codice che decide i numeri. cannon-es arriva dal chiamante (CANNON).
export const FIS = {gravita:-42, attrito:.32, rimbalzo:.38, sleepVel:.9, sleepTempo:.25, smorzLin:.04, smorzAng:.12, sogliaCos:.985, monetaSleepVel:.2, monetaSleepTempo:.4, monetaSmorzAng:.45, colpetti:5, VMIN:11, VMAX:30};
const rnd = (a, b) => a + Math.random() * (b - a);

/** Mondo vuoto con pavimento, soffitto e quattro muri attorno all'arena {W, D}. */
export function mondo(CANNON, arena){
  const world = new CANNON.World({gravity:new CANNON.Vec3(0, FIS.gravita, 0)});
  world.allowSleep = true; world.defaultContactMaterial.friction = FIS.attrito; world.defaultContactMaterial.restitution = FIS.rimbalzo;
  const m = {world, muri:[]}; muri(CANNON, m, arena); return m;
}
export function muri(CANNON, m, {W, D}){
  for (const b of m.muri) m.world.removeBody(b); m.muri = [];
  const wall = (n, p) => { const b = new CANNON.Body({mass:0}); b.addShape(new CANNON.Plane()); b.quaternion.setFromVectors(new CANNON.Vec3(0, 0, 1), new CANNON.Vec3(...n)); b.position.set(...p); m.world.addBody(b); m.muri.push(b); };
  wall([0, 1, 0], [0, 0, 0]); wall([0, -1, 0], [0, 9, 0]); wall([1, 0, 0], [-W, 0, 0]); wall([-1, 0, 0], [W, 0, 0]); wall([0, 0, 1], [0, 0, -D]); wall([0, 0, -1], [0, 0, D]);
}

/** Corpo rigido di un dado (o della moneta) in scala S, lanciato da p con orientamento q, velocità v = [x, y, z] e "agitazione" k (giri al secondo massimi). */
export function corpo(CANNON, sh, S, p, q, v, k, moneta){
  // la moneta si addormenta solo quando è davvero ferma e smorza di più la rotazione: così una moneta che rotola sul bordo cade piatta invece di fermarsi di taglio
  const b = new CANNON.Body({mass:1, sleepSpeedLimit:moneta ? FIS.monetaSleepVel : FIS.sleepVel, sleepTimeLimit:moneta ? FIS.monetaSleepTempo : FIS.sleepTempo, linearDamping:FIS.smorzLin, angularDamping:moneta ? FIS.monetaSmorzAng : FIS.smorzAng});
  b.addShape(new CANNON.ConvexPolyhedron({vertices:sh.V.map(x => new CANNON.Vec3(x[0] * S, x[1] * S, x[2] * S)), faces:sh.F.map(f => f.idx.slice())}));   // stessa scala del modello
  b.position.set(p.x, Math.max(p.y, 1.4), p.z); b.quaternion.set(q.x, q.y, q.z, q.w);
  b.velocity.set(v[0], v[1], v[2]);
  b.angularVelocity.set(v[2] * .7 + rnd(-k, k), rnd(-k, k), -v[0] * .7 + rnd(-k, k));   // un po' di rotolamento nel verso del moto, più il caos
  return b;
}
export const velocitaIniziale = (vx, vz) => [vx, rnd(2, 5), vz];
export const agitazione = energia => 7 + 20 * energia;
export const rimbalzo = energia => FIS.rimbalzo + .22 * energia;

/** Colpetto a un dado rimasto di taglio o in bilico: spinta in su e verso il centro, così non resta appoggiato a un muro; dal terzo in poi lo sposta anche un po' verso il centro. */
export function colpetto(b, n = 0){
  const f = n >= 2 ? .75 : 1;
  b.position.x *= f; b.position.z *= f;
  b.velocity.set(rnd(-2, 2) - b.position.x * .8, 5, rnd(-2, 2) - b.position.z * .8);
  b.angularVelocity.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)); b.wakeUp();
}

const sopra = (q, v) => {   // componente y del vettore v ruotato dal quaternione q
  const cx = q.y * v[2] - q.z * v[1] + q.w * v[0], cy = q.z * v[0] - q.x * v[2] + q.w * v[1], cz = q.x * v[1] - q.y * v[0] + q.w * v[2];
  return v[1] + 2 * (q.z * cx - q.x * cz);
};
/** Faccia (o vertice del d4) in alto dato il quaternione q del corpo. Moneta: contano solo i due cappelli (facce 0 e 1). cos vicino a 1 = ben appoggiato. */
export function faccia(sh, q, sides, moneta){
  let top = 0, y = -9;
  if (sides === 4) sh.V.forEach((v, m) => { const w = sopra(q, v); if (w > y){ y = w; top = m; } });
  else sh.F.forEach((f, m) => { if (moneta && m > 1) return; const w = sopra(q, f.n); if (w > y){ y = w; top = m; } });
  return {top, cos:y};
}

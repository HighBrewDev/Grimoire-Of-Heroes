// Moneta 3D per il vassoio dadi: cilindro basso (pochi KB di geometria) con le mappe della moneta (effects/moneta/*.webp, ~75 KB).
// L'atlante ha due ovali: la testa di Napoleone (a sinistra) e "1 FRANC 1811" (a destra). Le UV delle due facce sono funzioni affini
// misurate sul modello originale (294.000 vertici): u = a·x + b·z + c, v = d·x + e·z + f, con (x, z) nel disco di raggio 1.
// Faccia 0 = cappello in alto (y+) = croce; faccia 1 = cappello in basso (y-) = testa. Le altre sono il bordo (moneta di taglio: si rilancia).
export const COIN = {R:.8, H:.07, B:.022};
const TOP = {u:[.16997114, .13946015, .76669885], v:[-.2845361, .34029941, .49103171]};
const BOT = {u:[.21500444, .06711705, .23913969], v:[.13196937, -.43525, .50924684]};
const uv = (m, x, z) => [m.u[0] * x + m.u[1] * z + m.u[2], m.v[0] * x + m.v[1] * z + m.v[2]];
// direzione "verso l'alto" della scritta su ciascun cappello, nel sistema della moneta (serve per raddrizzarla a fine lancio)
export const COIN_UP = [[.634, 0, -.773], [-.298, 0, .955]];
const N = 44, M = 20;   // segmenti della grafica; lati del prisma fisico

export function fisica(){
  const {R, H} = COIN, V = [];
  for (const y of [H, -H]) for (let i = 0; i < M; i++){ const a = i / M * Math.PI * 2; V.push([Math.cos(a) * R * .985, y, Math.sin(a) * R * .985]); }
  const F = [{idx:[...Array(M).keys()], n:[0, 1, 0]}, {idx:[...Array(M).keys()].map(i => i + M), n:[0, -1, 0]}];
  for (let i = 0; i < M; i++){
    const j = (i + 1) % M, a = (i + .5) / M * Math.PI * 2;
    F.push({idx:[i, i + M, j + M, j], n:[Math.cos(a), 0, Math.sin(a)]});
  }
  for (const f of F){   // ordine dei vertici antiorario visto da fuori (normale uscente), come le facce dei dadi
    let nx = 0, ny = 0, nz = 0;
    f.idx.forEach((a, k) => { const p = V[a], q = V[f.idx[(k + 1) % f.idx.length]]; nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]); });
    if (nx * f.n[0] + ny * f.n[1] + nz * f.n[2] < 0) f.idx.reverse();
    f.c = f.idx.reduce((s, m) => [s[0] + V[m][0] / f.idx.length, s[1] + V[m][1] / f.idx.length, s[2] + V[m][2] / f.idx.length], [0, 0, 0]);
  }
  return {V, F};
}

function geometria(THREE){
  const {R, H, B} = COIN, P = [], Nn = [], U = [], I = [], capR = R * .93, yE = H - B;
  const push = (x, y, z, nx, ny, nz, m) => { P.push(x, y, z); Nn.push(nx, ny, nz); U.push(...uv(m, x / R, z / R)); return P.length / 3 - 1; };
  for (const s of [1, -1]){   // s = +1 cappello alto, -1 cappello basso
    const m = s > 0 ? TOP : BOT, c = push(0, s * H, 0, 0, s, 0, m), cap = [], edge = [];
    for (let i = 0; i < N; i++){ const a = i / N * Math.PI * 2, co = Math.cos(a), si = Math.sin(a);
      cap.push(push(co * capR, s * H, si * capR, 0, s, 0, m)); edge.push(push(co * R, s * yE, si * R, co * .7, s * .7, si * .7, m)); }
    for (let i = 0; i < N; i++){ const j = (i + 1) % N;
      I.push(c, cap[i], cap[j]); I.push(cap[i], edge[i], edge[j]); I.push(cap[i], edge[j], cap[j]); }
    if (s > 0) var top = edge; else var bot = edge;
  }
  for (let i = 0; i < N; i++){   // fascia del bordo, normali radiali
    const j = (i + 1) % N, a0 = i / N * Math.PI * 2, a1 = j / N * Math.PI * 2, p = [];
    for (const [a, y, m] of [[a0, yE, TOP], [a0, -yE, BOT], [a1, yE, TOP], [a1, -yE, BOT]]) p.push(push(Math.cos(a) * R, y, Math.sin(a) * R, Math.cos(a), 0, Math.sin(a), m));
    I.push(p[0], p[1], p[2]); I.push(p[2], p[1], p[3]);
  }
  for (let t = 0; t < I.length; t += 3){   // ogni triangolo guarda in fuori: se la normale geometrica va contro quelle dei vertici, si inverte
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]], ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
    const nx = Nn[a * 3] + Nn[b * 3] + Nn[c * 3], ny = Nn[a * 3 + 1] + Nn[b * 3 + 1] + Nn[c * 3 + 1], nz = Nn[a * 3 + 2] + Nn[b * 3 + 2] + Nn[c * 3 + 2];
    if (gx * nx + gy * ny + gz * nz < 0) { I[t + 1] = c; I[t + 2] = b; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I); return g;
}

let TEX = null;   // promessa: le mappe si caricano una volta sola e servono a tutte le monete
function mappe(THREE){
  if (TEX) return TEX;
  const load = f => new Promise((ok, no) => new THREE.TextureLoader().load(new URL('./moneta/' + f, import.meta.url).href, ok, undefined, no));
  return TEX = Promise.all([load('moneta-colore.webp'), load('moneta-normale.webp')]).then(([c, n]) => {
    for (const t of [c, n]){ t.flipY = false; t.anisotropy = 4; t.needsUpdate = true; }   // UV come nel glTF: origine in alto a sinistra
    c.colorSpace = THREE.SRGBColorSpace; return {c, n};
  }).catch(() => { TEX = null; return null; });
}

export function creaMoneta(THREE, {low} = {}){
  const mat = new THREE.MeshStandardMaterial({color:0xcaa24c, roughness:.5, metalness:.3}), geo = geometria(THREE), mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = !low;
  mappe(THREE).then(t => { if (!t) return; mat.map = t.c; mat.normalMap = t.n; mat.normalScale.set(.9, .9); mat.color.set(0xffffff); mat.needsUpdate = true; });
  const group = new THREE.Group(); group.add(mesh);
  return {mesh:group, sh:fisica(), sides:'coin', coin:true, r:.9, geo};
}

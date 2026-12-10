const SIDES = [4, 6, 8, 10, 12, 20];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function vertsOf(sides){
  const p = (1 + Math.sqrt(5)) / 2, q = 1 / p;
  let v;
  if (sides === 4) v = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
  else if (sides === 6) v = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x, y, z])));
  else if (sides === 8) v = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  else if (sides === 12){ v = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x, y, z])));
    for (const a of [-1, 1]) for (const b of [-1, 1]) v.push([0, a * q, b * p], [a * q, b * p, 0], [b * p, 0, a * q]); }
  else if (sides === 20){ v = []; for (const a of [-1, 1]) for (const b of [-1, 1]) v.push([0, a, b * p], [a, b * p, 0], [b * p, 0, a]); }
  else { // d10: trapezoedro pentagonale, z dell'anello scelta perché i 10 "aquiloni" siano piani
    const c = Math.cos(Math.PI / 5), z0 = (1 - c) / (1 + c); v = [[0, 0, 1], [0, 0, -1]];
    for (let i = 0; i < 10; i++) v.push([Math.cos(i * Math.PI / 5), Math.sin(i * Math.PI / 5), i % 2 ? z0 : -z0]);
  }
  const R = Math.max(...v.map(len)); return v.map(x => x.map(k => k / R));
}
function hull(V){
  const out = [], seen = new Set(), E = 1e-6, n = V.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++){
    let nn = cross(sub(V[j], V[i]), sub(V[k], V[i])); if (len(nn) < 1e-9) continue; nn = norm(nn);
    let d = dot(nn, V[i]), pos = 0, neg = 0, on = [];
    V.forEach((x, m) => { const s = dot(nn, x) - d; if (s > E) pos++; else if (s < -E) neg++; else on.push(m); });
    if (pos && neg) continue;
    if (pos) { nn = nn.map(x => -x); d = -d; }
    const key = on.join(','); if (seen.has(key)) continue; seen.add(key);
    const c = on.reduce((a, m) => [a[0] + V[m][0] / on.length, a[1] + V[m][1] / on.length, a[2] + V[m][2] / on.length], [0, 0, 0]);
    const u = norm(sub(V[on[0]], c)), w = cross(nn, u);
    on.sort((a, b) => Math.atan2(dot(sub(V[a], c), w), dot(sub(V[a], c), u)) - Math.atan2(dot(sub(V[b], c), w), dot(sub(V[b], c), u)));
    out.push({idx:on, n:nn, c, u, v:w});   // idx antiorario visto da fuori, u destra, v su (n = u × v)
  }
  return out;
}
export {vertsOf,hull,sub,dot,cross,len,norm};

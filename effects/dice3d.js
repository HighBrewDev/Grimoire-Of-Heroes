// Dadi 3D su un layer a tutto schermo sopra l'interfaccia: fisica vera (cannon-es) + rendering WebGL (Three.js), caricati solo al primo tiro.
// Il risultato lo decide l'app (Math.random in dadi.js): qui il lancio viene simulato in anticipo, si guarda quale faccia finisce sopra
// e le etichette si scambiano in modo che quella faccia mostri il valore già tirato. Poi il lancio si riproduce in tempo reale.
// API: rollDice([{s:20, v:14}, {s:6, v:3}, ...], {shadows}) -> Promise<void> alla fine del lancio. Max 12 dadi. d100 = due d10 (decine e unità).
// Con effetti "full" i dadi sono modelli GLB (effects/dadi/, numeri incisi nella geometria); se un modello non si carica (offline alla prima volta, HTML singolo) quel dado torna a quello procedurale con etichette dipinte.
// Fisica identica: il corpo rigido resta il poliedro ideale, il modello è solo la "pelle"; il valore voluto si ottiene ruotando il modello con una simmetria del poliedro.
const libs = () => Promise.all([window.THREE || import('./vendor/three.module.min.js'), window.CANNON || import('./vendor/cannon-es.js')]);
const SIDES = [4, 6, 8, 10, 12, 20];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* ---------- forme: vertici -> facce piane (inviluppo convesso a forza bruta, bastano ≤20 vertici) ---------- */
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
const shapes = {};
function shape(sides){
  if (shapes[sides]) return shapes[sides];
  const V = vertsOf(sides), F = hull(V);
  const vals = new Array(F.length).fill(0); let nx = 1;
  F.forEach((f, i) => { if (vals[i]) return; const j = F.findIndex((g, k) => k !== i && dot(g.n, f.n) < -.999); vals[i] = nx; if (j >= 0) vals[j] = F.length + 1 - nx; nx++; });
  return shapes[sides] = {V, F, vals};
}

/* ---------- etichette (atlante di testo, uno spazio per faccia) ---------- */
const COLORS = {bg0:'#d4513a', bg1:'#7d2012', ink:'#f6dc98', edge:'rgba(246,220,152,.6)'};
function drawAtlas(sh, labels, vertexLabels, cols, cell){
  const rows = Math.ceil(sh.F.length / cols), cv = document.createElement('canvas'); cv.width = cols * cell; cv.height = rows * cell;
  const g = cv.getContext('2d');
  sh.F.forEach((f, i) => {
    const x0 = (i % cols) * cell, y0 = Math.floor(i / cols) * cell, gr = g.createLinearGradient(x0, y0, x0 + cell, y0 + cell);
    gr.addColorStop(0, COLORS.bg0); gr.addColorStop(1, COLORS.bg1); g.fillStyle = gr; g.fillRect(x0, y0, cell, cell);
    const R = sh.R[i], k = cell * .47 / R, cx = x0 + cell / 2, cy = y0 + cell / 2;
    const pt = m => { const d = sub(sh.V[m], f.c); return [cx + dot(d, f.u) * k, cy - dot(d, f.v) * k]; };
    g.strokeStyle = COLORS.edge; g.lineWidth = Math.max(2, cell / 70); g.beginPath();
    f.idx.forEach((m, a) => { const [px, py] = pt(m); a ? g.lineTo(px, py) : g.moveTo(px, py); }); g.closePath(); g.stroke();
    g.fillStyle = COLORS.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (vertexLabels){   // d4: ogni angolo porta il numero del suo vertice
      g.font = `700 ${cell * .2}px Georgia, serif`;
      f.idx.forEach(m => { const [px, py] = pt(m); g.fillText(vertexLabels[m], cx + (px - cx) * .62, cy + (py - cy) * .62); });
    } else { const s = String(labels[i]); g.font = `700 ${cell * (s.length > 1 ? .3 : .38)}px Georgia, serif`; g.fillText(s + (s === '6' || s === '9' ? '.' : ''), cx, cy + cell * .02); }
  });
  return {cv, cols, rows};
}

/* ---------- modelli GLB (effects/dadi/dado-dN.glb: sistema di riferimento = poliedro di shape(), raggio 1) ---------- */
const MODELS = {}, MREADY = {};   // MODELS: promesse, MREADY: modello pronto per numero di facce (4, 6, 8, 10, 12, 20, 100)
const GLB_TYPES = {5120:['getInt8', 1], 5121:['getUint8', 1], 5122:['getInt16', 2], 5123:['getUint16', 2], 5125:['getUint32', 4], 5126:['getFloat32', 4]}, GLB_N = {SCALAR:1, VEC2:2, VEC3:3, VEC4:4};
function parseGlb(THREE, buf){
  const dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('glb');
  let off = 12, json, bin;
  while (off < buf.byteLength){ const n = dv.getUint32(off, true), t = dv.getUint32(off + 4, true), c = buf.slice(off + 8, off + 8 + n);
    if (t === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(c)); else if (t === 0x004E4942) bin = c; off += 8 + n; }
  const bd = new DataView(bin);
  const read = i => {   // accessor -> Float32Array (interi normalizzati riportati a -1..1) o Uint32Array (indici)
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], [get, sz] = GLB_TYPES[a.componentType], n = GLB_N[a.type], stride = v.byteStride || sz * n;
    const idx = a.componentType === 5123 || a.componentType === 5125 || a.componentType === 5121, out = idx && a.type === 'SCALAR' ? new Uint32Array(a.count) : new Float32Array(a.count * n);
    const div = a.normalized ? ({5120:127, 5122:32767, 5121:255, 5123:65535})[a.componentType] : 1;
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = bd[get]((v.byteOffset || 0) + (a.byteOffset || 0) + k * stride + c * sz, true) / div;
    return out;
  };
  const parent = {}; json.nodes.forEach((nd, i) => (nd.children || []).forEach(c => { parent[c] = i; }));
  const world = i => { const nd = json.nodes[i], m = new THREE.Matrix4().compose(new THREE.Vector3(...(nd.translation || [0, 0, 0])), new THREE.Quaternion(...(nd.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(nd.scale || [1, 1, 1])));
    return parent[i] !== undefined ? world(parent[i]).multiply(m) : m; };
  const parts = [];
  json.nodes.forEach((nd, i) => { if (nd.mesh === undefined) return; const M = world(i);
    for (const pr of json.meshes[nd.mesh].primitives){
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(read(pr.attributes.POSITION), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(read(pr.attributes.NORMAL), 3)); g.setIndex(new THREE.BufferAttribute(read(pr.indices), 1));
      g.applyMatrix4(M); const mt = json.materials[pr.material];
      parts.push({geo:g, ink:mt.name === 'ink', color:new THREE.Color(...mt.pbrMetallicRoughness.baseColorFactor.slice(0, 3)), rough:mt.pbrMetallicRoughness.roughnessFactor ?? .5, metal:mt.pbrMetallicRoughness.metallicFactor ?? 0});
    } });
  const ex = json.scenes[0].extras.dado; if (!ex || !parts.length) throw new Error('glb extras');
  parts.forEach(p => { if (!p.ink) p.color.multiplyScalar(.8); p.mat = new THREE.MeshStandardMaterial({color:p.color, roughness:p.rough, metalness:p.metal}); });
  return {parts, ex};
}
function loadModel(THREE, n){
  if (!MODELS[n]) MODELS[n] = fetch(new URL(`./dadi/dado-d${n}.glb`, import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(b => (MREADY[n] = parseGlb(THREE, b))).catch(() => { delete MODELS[n]; return null; });
  return MODELS[n];
}
// rotazione (simmetria del poliedro) che porta la faccia a sulla faccia b: base (normale, direzione verso un vertice) -> base, poi si verifica che i vertici tornino sui vertici
const syms = {};
function symmetry(THREE, sh, a, b){
  const key = sh.F.length + ':' + a + ':' + b; if (syms[key]) return syms[key];
  const V = sh.V.map(v => new THREE.Vector3(...v)), frame = (f, k) => { const n = new THREE.Vector3(...f.n), c = new THREE.Vector3(...f.c), w = V[f.idx[k]].clone().sub(c); w.addScaledVector(n, -w.dot(n)).normalize();
    return new THREE.Matrix4().makeBasis(n, w, n.clone().cross(w)); };
  const Fa = frame(sh.F[a], 0), invA = Fa.clone().invert();
  for (let k = 0; k < sh.F[b].idx.length; k++){
    const R = frame(sh.F[b], k).multiply(invA);
    if (V.every(v => { const w = v.clone().applyMatrix4(R); return V.some(x => x.distanceToSquared(w) < 1e-4); })) return (syms[key] = new THREE.Quaternion().setFromRotationMatrix(R));
  }
  return (syms[key] = new THREE.Quaternion());   // non dovrebbe succedere: nessuna rotazione
}
function buildModel(sides, tens){
  const {THREE} = L, m = MREADY[sides === 100 ? (tens ? 100 : 10) : sides], sh = shape(sides === 100 ? 10 : sides), inner = new THREE.Group(), mesh = new THREE.Group();
  for (const p of m.parts){ const me = new THREE.Mesh(p.geo, p.mat); me.castShadow = !L.low && !p.ink; inner.add(me); }
  mesh.add(inner);
  return {mesh, inner, model:true, ex:m.ex, sh, sides, tens};
}

/* ---------- il layer ---------- */
let L = null;   // {THREE, CANNON, renderer, canvas, ...}
async function layer(opts){
  if (L) return L;
  const [THREE, CANNON] = await libs();
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:99999;opacity:0;transition:opacity .35s';
  document.body.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true}); renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = !opts.low;
  L = {THREE, CANNON, canvas, renderer, low:!!opts.low, scene:new THREE.Scene(), cam:new THREE.PerspectiveCamera(38, 1, .1, 200), raf:0, token:0, dice:[]};
  L.scene.add(new THREE.AmbientLight(0xffffff, 1.35));
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.6); sun.position.set(-5, 12, 6); L.scene.add(sun); L.sun = sun;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({opacity:.38})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; L.scene.add(floor);
  addEventListener('resize', () => { if (L.active) fit(); });
  return L;
}
function fit(){
  const {renderer, cam, canvas} = L, box = canvas.getBoundingClientRect(), w = Math.round(box.width) || innerWidth, h = Math.round(box.height) || innerHeight;   // la tela di solito è a tutto schermo; il vassoio la ferma sopra la barra dei dadi
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, L.low ? 1 : 2)); renderer.setSize(w, h, false);
  const pxR = Math.max(34, Math.min(80, Math.min(w, h) * .09)), halfH = (h / 2) / pxR, halfW = (w / 2) / pxR;
  const H = halfH / Math.tan(cam.fov * Math.PI / 360);
  cam.aspect = w / h; cam.position.set(0, H, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  L.arena = {W:halfW * .86, D:halfH * .84, H};
  const s = L.sun.shadow; s.camera.left = -halfW; s.camera.right = halfW; s.camera.top = halfH; s.camera.bottom = -halfH; s.camera.far = 60; s.camera.updateProjectionMatrix(); s.mapSize.set(1024, 1024);
}

function build(sides, tens){
  const {THREE} = L, sh = shape(sides === 100 ? 10 : sides);
  if (!sh.R) sh.R = sh.F.map(f => Math.max(...f.idx.map(m => len(sub(sh.V[m], f.c)))));
  const geo = new THREE.BufferGeometry(), P = [], N = [], U = [], cols = sides === 4 ? 4 : 5, cell = 192, rows = Math.ceil(sh.F.length / cols);
  sh.F.forEach((f, i) => {
    const cx = (i % cols + .5) / cols, cy = 1 - (Math.floor(i / cols) + .5) / rows, k = .47 / sh.R[i];
    const uv = m => { const d = sub(sh.V[m], f.c); return [cx + dot(d, f.u) * k / cols, cy + dot(d, f.v) * k / rows]; };
    for (let m = 1; m < f.idx.length - 1; m++) for (const a of [f.idx[0], f.idx[m], f.idx[m + 1]]){ P.push(...sh.V[a]); N.push(...f.n); U.push(...uv(a)); }
  });
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  const tex = new THREE.CanvasTexture(document.createElement('canvas')); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({map:tex, roughness:.4, metalness:.12, flatShading:true}));
  mesh.castShadow = !L.low;
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), new THREE.LineBasicMaterial({color:0xe7c878})); mesh.add(e);
  return {mesh, tex, sh, cols, cell, sides, tens, vals:sh.vals.slice(), vv:[1, 2, 3, 4]};
}
const label = (d, v) => d.sides === 100 ? (d.tens ? String((v % 10) * 10).padStart(2, '0') : String(v % 10)) : d.sides === 10 ? String(v % 10) : String(v);
function paint(d){
  const sh = d.sh, A = drawAtlas(sh, d.vals.map(v => label(d, v)), d.sides === 4 ? d.vv : null, d.cols, d.cell);
  d.tex.image = A.cv; d.tex.needsUpdate = true;
}

/* ---------- lancio ---------- */
function simulate(dice){
  const {CANNON} = L, {W, D} = L.arena, world = new CANNON.World({gravity:new CANNON.Vec3(0, -42, 0)});
  world.allowSleep = true; world.defaultContactMaterial.friction = .32; world.defaultContactMaterial.restitution = .38;
  const wall = (n, p) => { const b = new CANNON.Body({mass:0}); b.addShape(new CANNON.Plane()); b.quaternion.setFromVectors(new CANNON.Vec3(0, 0, 1), new CANNON.Vec3(...n)); b.position.set(...p); world.addBody(b); };
  wall([0, 1, 0], [0, 0, 0]); wall([0, -1, 0], [0, 9, 0]); wall([1, 0, 0], [-W, 0, 0]); wall([-1, 0, 0], [W, 0, 0]); wall([0, 0, 1], [0, 0, -D]); wall([0, 0, -1], [0, 0, D]);
  const rnd = (a, b) => a + Math.random() * (b - a), bodies = dice.map((d, i) => {
    const sh = d.sh, b = new CANNON.Body({mass:1, sleepSpeedLimit:.9, sleepTimeLimit:.25, linearDamping:.04, angularDamping:.12});
    b.addShape(new CANNON.ConvexPolyhedron({vertices:sh.V.map(v => new CANNON.Vec3(...v)), faces:sh.F.map(f => f.idx.slice())}));
    const n = dice.length; b.position.set((i - (n - 1) / 2) * Math.min(2.7, (2 * W * .8) / Math.max(1, n)), 3 + (i % 3) * .9, D * .8);
    b.velocity.set(rnd(-4, 4) - (i - (n - 1) / 2) * .6, rnd(-2, 2), -rnd(15, 24));
    b.angularVelocity.set(rnd(-24, 24), rnd(-24, 24), rnd(-24, 24));
    b.quaternion.setFromEuler(rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28)); world.addBody(b); return b;
  });
  const frames = [], step = 1 / 120;
  for (let t = 0; t < 600; t++){
    world.step(step);
    if (t % 2) frames.push(bodies.map(b => [b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w]));
    if (t > 90 && bodies.every(b => b.sleepState === 2)) break;
  }
  frames.push(frames[frames.length - 1]); return frames;
}

// faccia (o vertice del d4) che sta in alto nell'ultimo fotogramma; poi scambia le etichette per mostrare il valore voluto
function settle(dice, last){
  const {THREE} = L;
  dice.forEach((d, i) => {
    const f = last[i], q = new THREE.Quaternion(f[3], f[4], f[5], f[6]), sh = d.sh;
    if (d.model){   // modello: niente etichette da scambiare, si ruota il modello con una simmetria del poliedro
      let top = 0, y = -9, from;
      if (d.sides === 4){
        sh.V.forEach((v, m) => { const w = new THREE.Vector3(...v).applyQuaternion(q).y; if (w > y) { y = w; top = m; } });
        const vf = m => sh.F.findIndex(fc => !fc.idx.includes(m));   // al vertice m si associa la faccia opposta (normale = -vertice): stessa simmetria
        from = vf(d.ex.vv.indexOf(d.want)); top = vf(top); d.topFace = -1;
      } else {
        sh.F.forEach((fc, m) => { const w = new THREE.Vector3(...fc.n).applyQuaternion(q).y; if (w > y) { y = w; top = m; } });
        from = d.ex.vals.indexOf(d.want); if (from < 0) from = top; d.topFace = top;
      }
      d.sym = symmetry(THREE, sh, from, top); d.inner.quaternion.copy(d.sym);
      d.topUp = d.sides === 4 ? null : new THREE.Vector3(...d.ex.up[from]).applyQuaternion(d.sym);
      return;
    }
    if (d.sides === 4){
      let top = 0, y = -9; sh.V.forEach((v, m) => { const w = new THREE.Vector3(...v).applyQuaternion(q).y; if (w > y) { y = w; top = m; } });
      const g = d.vv.indexOf(d.want); [d.vv[top], d.vv[g]] = [d.vv[g], d.vv[top]]; d.topFace = -1;
    } else {
      let top = 0, y = -9; sh.F.forEach((fc, m) => { const w = new THREE.Vector3(...fc.n).applyQuaternion(q).y; if (w > y) { y = w; top = m; } });
      const g = d.vals.indexOf(d.want); [d.vals[top], d.vals[g]] = [d.vals[g], d.vals[top]]; d.topFace = top;
    }
    paint(d);
  });
}

export async function rollDice(list, opts = {}){
  const items = [];
  for (const e of list.slice(0, 12)){
    if (e.s === 100){ const t = e.v === 100 ? 0 : Math.floor(e.v / 10), u = e.v === 100 ? 0 : e.v % 10; items.push({s:100, tens:true, want:t || 10}, {s:100, tens:false, want:u || 10}); }
    else if (SIDES.includes(e.s)) items.push({s:e.s, want:e.v});
  }
  if (!items.length) return;
  await layer(opts);
  const my = ++L.token, {THREE} = L; L.active = true; fit();
  // modelli GLB solo con effetti "full" e se non disattivati: quelli che non arrivano restano dadi procedurali
  if (!L.low && opts.models !== false) await Promise.all([...new Set(items.map(it => it.s === 100 ? (it.tens ? 100 : 10) : it.s))].map(n => loadModel(THREE, n)));
  if (L.token !== my) return;
  for (const d of L.dice) { L.scene.remove(d.mesh); if (!d.model){ d.mesh.geometry.dispose(); d.tex.dispose(); } }
  const useM = it => !L.low && opts.models !== false && MREADY[it.s === 100 ? (it.tens ? 100 : 10) : it.s];
  L.dice = items.map(it => Object.assign(useM(it) ? buildModel(it.s, it.tens) : build(it.s, it.tens), {want:it.want}));
  L.dice.forEach(d => { if (!d.model) paint(d); });
  const frames = simulate(L.dice); settle(L.dice, frames[frames.length - 1]);
  L.dice.forEach(d => L.scene.add(d.mesh)); cancelAnimationFrame(L.raf); L.canvas.style.opacity = '1';
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, t0 = performance.now(), total = frames.length / 60 * 1000;
  // alla fine, il numero sopra si raddrizza (rotazione attorno alla verticale: la fisica non cambia, è solo estetica)
  const last = frames[frames.length - 1], yaw = L.dice.map((d, i) => {
    const q = new THREE.Quaternion(last[i][3], last[i][4], last[i][5], last[i][6]); let a = 0;
    if (d.topFace >= 0){ const up = (d.topUp || new THREE.Vector3(...d.sh.F[d.topFace].v)).clone().applyQuaternion(q); a = Math.atan2(up.x, -up.z); }   // verso l'alto dello schermo = -z
    return a;
  });
  return new Promise(res => {
    const frame = now => {
      if (L.token !== my) return res();
      const el = Math.max(0, now - t0), k = still ? frames.length - 1 : Math.min(frames.length - 1, Math.floor(el / 1000 * 60)), fr = frames[k];
      const ease = Math.max(0, Math.min(1, (el - total) / 350));
      L.dice.forEach((d, i) => {
        const f = fr[i], q = new THREE.Quaternion(f[3], f[4], f[5], f[6]);
        if (ease) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw[i] * ease));
        d.mesh.position.set(f[0], f[1], f[2]); d.mesh.quaternion.copy(q);
      });
      L.renderer.render(L.scene, L.cam);
      if (el < total + 350 || still && el < 50) L.raf = requestAnimationFrame(frame);
      else { res(); setTimeout(() => { if (L.token === my){ L.canvas.style.opacity = '0'; setTimeout(() => { if (L.token === my){ L.active = false; for (const d of L.dice) L.scene.remove(d.mesh); L.renderer.clear(); } }, 400); } }, 1500); }
    };
    L.raf = requestAnimationFrame(frame);
  });
}
// risultato mostrato per ogni dado dell'ultimo lancio, per i test
export const shown = () => L ? L.dice.map(d => d.sides === 4 ? d.want : d.sides === 100 ? (d.tens ? 't' : 'u') + d.want : d.want) : [];

// quanti dadi dell'ultimo lancio sono modelli GLB (il resto è procedurale), per i test
export const modelli = () => L ? L.dice.filter(d => d.model).length : 0;

// Attrezzi interni per il vassoio dadi (effects/vassoio.js): stesso layer, stessi dadi e modelli, nessuna logica duplicata.
export const kit = () => ({layer, build, buildModel, loadModel, paint, shape, fit, MREADY, get L(){ return L; }});

import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS,KHRMeshQuantization} from '@gltf-transform/extensions';
import {prune,dedup,weld,simplify,quantize,reorder,unweld} from '@gltf-transform/functions';
import {MeshoptSimplifier,MeshoptEncoder} from 'meshoptimizer';
import fs from 'fs';
await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [,, inp,out,silverTris,paintTris,W=1]=process.argv;
const doc=await io.read(inp); const root=doc.getRoot();
// scollega i due primitive, una mesh per materiale
const mesh=root.listMeshes()[0];
const node=root.listNodes().find(n=>n.getMesh());
// azzera trasformazione del nodo (traslazione 0.6,0.1,0 ecc.)
node.setTranslation([0,0,0]);
for(const p of mesh.listPrimitives()){ p.setAttribute('TEXCOORD_0',null); p.setAttribute('TEXCOORD_1',null); }
await doc.transform(prune());
for(const p of mesh.listPrimitives()){
  const tris=p.getIndices().getCount()/3, mat=p.getMaterial().getName();
  const target=+(mat==='silver'?silverTris:paintTris);
  console.log(mat,'tris',tris,'->',target);
}
await doc.transform(weld({tolerance:1e-6}));
for(const p of mesh.listPrimitives()){
  const mat=p.getMaterial().getName();
  const target=+(mat==='silver'?silverTris:paintTris);
  const idx=p.getIndices(); const tris=idx.getCount()/3;
  // semplifica primitiva per primitiva
  const pos=p.getAttribute('POSITION');
  const ratio=Math.min(1,target/tris);
  const i32=new Uint32Array(idx.getArray());
  const nrm=p.getAttribute('NORMAL').getArray();
  const [simp,err]=MeshoptSimplifier.simplifyWithAttributes(i32,pos.getArray(),3,nrm,3,[W,W,W],null,Math.max(3,Math.round(i32.length*ratio/3)*3),0.5,[]);
  console.log(mat,'result tris',simp.length/3,'err',err.toFixed(5));
  idx.setArray(simp);
}
await doc.transform(prune());
// ora ri-weld per compattare i vertici inutilizzati: prune sull'accessor non toglie vertici, usa unweld/weld
await doc.transform(unweld(),weld({tolerance:1e-6}));
if(process.env.FLOAT){await io.write(out,doc);process.exit(0);}
await doc.transform(quantize({quantizePosition:14,quantizeNormal:8}));
await io.write(out,doc);
console.log(out,fs.statSync(out).size);

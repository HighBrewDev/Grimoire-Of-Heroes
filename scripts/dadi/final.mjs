import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {prune,quantize} from '@gltf-transform/functions';
import fs from 'fs';
const NAME={0:'d20',1:'d8',2:'d6',3:'d4',4:'d10',5:'d100',6:'d12'};
const VALS={0:[5,13,18,4,11,15,1,7,2,12,19,17,3,20,10,8,14,9,6,16],1:[5,1,6,2,7,3,8,4],2:[3,2,1,6,4,5],3:null,4:[1,7,9,8,5,3,2,4,10,6],5:[2,6,10,4,3,5,1,8,9,7],6:[9,5,3,12,7,11,6,10,2,1,8,4]};
const FLIP={0:[1,11,14,18]};
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
fs.mkdirSync('/tmp/work/out',{recursive:true});
let tot=0;
for(let i=0;i<7;i++){
  const H=JSON.parse(fs.readFileSync(`/tmp/work/hull${i}.json`));
  const r=x=>+x.toFixed(4);
  const dado={sides:NAME[i]==='d100'?100:H.sides,vals:VALS[i]};
  if(i===3) dado.vv=[3,4,1,2];
  else dado.up=H.F.map((f,j)=>{let u=f.gup||f.u; if((FLIP[i]||[]).includes(j))u=u.map(x=>-x); return u.map(r);});
  const doc=await io.read(`/tmp/work/g${i}.glb`);
  const root=doc.getRoot();
  for(const m of root.listMaterials()){for(const e of m.listExtensions())m.setExtension(e.extensionName,null);}
  // materiali: corpo = avorio opaco, numeri = inchiostro scuro
  for(const m of root.listMaterials()){ if(m.getName()==='silver'){m.setName('ink').setBaseColorFactor([.05,.05,.06,1]).setRoughnessFactor(.45).setMetallicFactor(.1);} else {m.setName('body').setBaseColorFactor([.93,.91,.86,1]).setRoughnessFactor(.4).setMetallicFactor(0);} }
  for(const n of root.listNodes()){n.setTranslation([0,0,0]);n.setRotation([0,0,0,1]);n.setScale([1,1,1]);}
  root.listScenes()[0].setExtras({dado});
  await doc.transform(quantize({quantizePosition:14,quantizeNormal:8}),prune());
  const p=`/tmp/work/out/dado-${NAME[i]}.glb`; await io.write(p,doc); const sz=fs.statSync(p).size; tot+=sz; console.log(NAME[i],sz);
}
console.log('tot',tot);

import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import fs from 'fs';
import {dot,cross,sub,norm,len} from './hull.mjs';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
for(let i=0;i<7;i++){
  const H=JSON.parse(fs.readFileSync(`/tmp/work/hull${i}.json`));
  const doc=await io.read(`/tmp/work/g${i}.glb`); const mesh=doc.getRoot().listMeshes()[0];
  const paint=mesh.listPrimitives().find(p=>p.getMaterial().getName()==='silver');
  const pos=paint.getAttribute('POSITION'),idx=paint.getIndices();
  const acc=H.F.map(()=>({a:0,c:[0,0,0],pts:[]}));
  for(let k=0;k<idx.getCount();k+=3){
    const P=[0,1,2].map(q=>pos.getElement(idx.getScalar(k+q),[0,0,0]).slice());
    const nn=cross(sub(P[1],P[0]),sub(P[2],P[0])); const ar=len(nn)/2; if(ar<1e-12)continue; const n=nn.map(x=>x/(2*ar));
    let bi=0,bd=-2; H.F.forEach((f,j)=>{const d=dot(f.n,n);if(d>bd){bd=d;bi=j;}}); if(bd<.9)continue;
    const c=[0,1,2].map(q=>(P[0][q]+P[1][q]+P[2][q])/3);
    // il baricentro deve stare sulla faccia (non sulla faccia opposta/vicina)
    if(dot(H.F[bi].n,c)<.6*dot(H.F[bi].n,H.F[bi].c))continue;
    const A=acc[bi]; A.a+=ar; for(let q=0;q<3;q++)A.c[q]+=c[q]*ar; A.pts.push([c,ar]);
  }
  H.F.forEach((f,j)=>{
    const A=acc[j]; if(!A.a){f.g=null;return;}
    const g=A.c.map(x=>x/A.a); f.g=g;
    // PCA nel piano della faccia
    const u=f.u,v=f.v; let sxx=0,sxy=0,syy=0;
    for(const [c,ar] of A.pts){const d=sub(c,g),x=dot(d,u),y=dot(d,v);sxx+=ar*x*x;sxy+=ar*x*y;syy+=ar*y*y;}
    sxx/=A.a;sxy/=A.a;syy/=A.a; const th=.5*Math.atan2(2*sxy,sxx-syy);  // asse maggiore
    const l1=(sxx+syy)/2+Math.hypot((sxx-syy)/2,sxy), l2=(sxx+syy)/2-Math.hypot((sxx-syy)/2,sxy);
    f.pca={th,ratio:Math.sqrt(l1/Math.max(l2,1e-12))};
    f.area=A.a;
  });
  fs.writeFileSync(`/tmp/work/hull${i}.json`,JSON.stringify(H));
  console.log(i,H.F.map(f=>f.g?f.pca.ratio.toFixed(1):'-').join(' '));
}

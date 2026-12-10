import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import fs from 'fs';
import {geo} from './geo.mjs';
import {vertsOf,hull,dot,cross,sub,norm,len} from './hull.mjs';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const SIDES={0:20,1:8,2:6,3:4,4:10,5:10,6:12};
const mm=(A,B)=>A.map((r,i)=>[0,1,2].map(j=>r[0]*B[0][j]+r[1]*B[1][j]+r[2]*B[2][j]));
const T=A=>[0,1,2].map(i=>[0,1,2].map(j=>A[j][i]));
const mv=(A,v)=>A.map(r=>dot(r,v));
const det=A=>A[0][0]*(A[1][1]*A[2][2]-A[1][2]*A[2][1])-A[0][1]*(A[1][0]*A[2][2]-A[1][2]*A[2][0])+A[0][2]*(A[1][0]*A[2][1]-A[1][1]*A[2][0]);
const inv=A=>{const d=det(A);const c=(i,j)=>{const r=[0,1,2].filter(x=>x!==i),s=[0,1,2].filter(x=>x!==j);return (A[r[0]][s[0]]*A[r[1]][s[1]]-A[r[0]][s[1]]*A[r[1]][s[0]])*((i+j)%2?-1:1)};return [0,1,2].map(i=>[0,1,2].map(j=>c(j,i)/d));};
const frame=(a,b)=>{const e2=norm(sub(b,a.map(x=>x*dot(a,b))));const e3=cross(a,e2);return [a,e2,e3];}; // righe
export function fit(N,H){ // N modello, H hull -> R (3x3) con R n ≈ h
  const k=N.length; let nb=1,ba=-2; for(let i=1;i<k;i++){const d=dot(N[0],N[i]); if(d>ba&&d<.999){ba=d;nb=i;}}
  const ang=Math.acos(ba); let best=null,bs=-1e9;
  for(let j=0;j<H.length;j++)for(let m=0;m<H.length;m++){ if(j===m)continue; if(Math.abs(Math.acos(Math.max(-1,Math.min(1,dot(H[j],H[m]))))-ang)>.1)continue;
    const Fm=frame(N[0],N[nb]),Fh=frame(H[j],H[m]);
    // R = Fh^T Fm  (righe=assi): R v = sum_i (Fm_i . v) Fh_i
    const R=[0,1,2].map(r=>[0,1,2].map(c=>Fh[0][r]*Fm[0][c]+Fh[1][r]*Fm[1][c]+Fh[2][r]*Fm[2][c]));
    let s=0; for(const n of N){const v=mv(R,n); s+=Math.max(...H.map(h=>dot(h,v)));}
    if(s>bs){bs=s;best=R;} }
  // raffina: assegna e Kabsch via ortogonalizzazione polare
  let R=best;
  for(let it=0;it<5;it++){
    const M=[[0,0,0],[0,0,0],[0,0,0]];
    for(const n of N){const v=mv(R,n); const h=H.reduce((a,b)=>dot(b,v)>dot(a,v)?b:a); for(let r=0;r<3;r++)for(let c=0;c<3;c++)M[r][c]+=h[r]*n[c];}
    let Q=M; for(let t=0;t<30;t++){const it_=T(inv(Q)); Q=Q.map((r,i)=>r.map((x,j)=>(x+it_[i][j])/2));}
    R=Q;
  }
  const assign=N.map(n=>{const v=mv(R,n);let bi=0,bd=-2;H.forEach((h,i)=>{const d=dot(h,v);if(d>bd){bd=d;bi=i;}});return {face:bi,err:Math.acos(Math.min(1,bd))*180/Math.PI};});
  return {R,assign};
}
if(process.argv[1].endsWith('bake.mjs')){
 for(let i=0;i<7;i++){
  const sides=SIDES[i], V=vertsOf(sides), F=hull(V), H=F.map(f=>f.n);
  const g=await geo(i), {R,assign}=fit(g.normals,H);
  const faces=new Set(assign.map(a=>a.face));
  console.log(i,'d'+sides,'det',det(R).toFixed(3),'faces',faces.size,'/',F.length,'maxErr',Math.max(...assign.map(a=>a.err)).toFixed(1),'deg');
  // bake
  const doc=await io.read(`/tmp/work/f${i}.glb`); const mesh=doc.getRoot().listMeshes()[0];
  const s=dot(F[0].n,F[0].c)/g.r;
  for(const p of mesh.listPrimitives()){
    const pos=p.getAttribute('POSITION'), nor=p.getAttribute('NORMAL'), P=[0,0,0], Nn=[0,0,0];
    for(let k=0;k<pos.getCount();k++){pos.getElement(k,P); const q=mv(R,sub(P,g.c0)).map(x=>x*s); pos.setElement(k,q); nor.getElement(k,Nn); nor.setElement(k,mv(R,Nn));}
  }
  await io.write(`/tmp/work/g${i}.glb`,doc);
  fs.writeFileSync(`/tmp/work/hull${i}.json`,JSON.stringify({sides,V,F:F.map(f=>({idx:f.idx,n:f.n,c:f.c,u:f.u,v:f.v}))}));
 }
}

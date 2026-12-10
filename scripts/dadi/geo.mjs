import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import fs from 'fs';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const K={0:20,1:8,2:6,3:4,4:10,5:10,6:12};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(...a), norm=a=>{const l=len(a)||1;return a.map(x=>x/l)};
export async function geo(i,path){
  const doc=await io.read(path||`/tmp/work/f${i}.glb`); const mesh=doc.getRoot().listMeshes()[0];
  let silver,paint; for(const p of mesh.listPrimitives()) (p.getMaterial().getName()!=='silver'?silver=p:paint=p);
  const tri=p=>{const pos=p.getAttribute('POSITION'),idx=p.getIndices(),T=[];
    const P=n=>pos.getElement(n,[0,0,0]).slice();
    for(let k=0;k<idx.getCount();k+=3){const a=P(idx.getScalar(k)),b=P(idx.getScalar(k+1)),c=P(idx.getScalar(k+2));
      const nn=cross(sub(b,a),sub(c,a)); const ar=len(nn)/2; if(ar<1e-14)continue; T.push({n:nn.map(x=>x/(2*ar)),a:ar,c:[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3],v:[a,b,c]});}
    return T;};
  const S=tri(silver),Pn=tri(paint);
  const k=K[i]; const cosA=Math.cos(7*Math.PI/180);
  const cand=[...S].sort((x,y)=>y.a-x.a).slice(0,600);
  const normals=[]; const free=S.map(()=>true);
  for(let f=0;f<k;f++){
    let best=null,bs=0;
    for(const c of cand){ if(normals.some(n=>dot(n,c.n)>Math.cos(20*Math.PI/180)))continue;
      let s=0; for(let t=0;t<S.length;t++) if(free[t]&&dot(S[t].n,c.n)>cosA) s+=S[t].a; if(s>bs){bs=s;best=c.n;} }
    let n=best;
    for(let it=0;it<4;it++){ let acc=[0,0,0]; for(const t of S) if(dot(t.n,n)>Math.cos(9*Math.PI/180)) for(let q=0;q<3;q++) acc[q]+=t.n[q]*t.a; n=norm(acc); }
    normals.push(n); for(let t=0;t<S.length;t++) if(dot(S[t].n,n)>Math.cos(18*Math.PI/180)) free[t]=false;
  }
  // offset h_i = support function (percentile alta delle proiezioni dei triangoli piatti vicini a n)
  const h=normals.map(n=>{ let w=0,s=0; for(const t of S) if(dot(t.n,n)>Math.cos(5*Math.PI/180)){w+=t.a;s+=t.a*dot(n,t.c);} return s/w; });
  // incentro: n_i.c + r = h_i
  const A=normals.map(n=>[...n,1]), AtA=Array.from({length:4},()=>[0,0,0,0]), Atb=[0,0,0,0];
  A.forEach((r,q)=>{for(let a=0;a<4;a++){Atb[a]+=r[a]*h[q];for(let b=0;b<4;b++)AtA[a][b]+=r[a]*r[b];}});
  // gauss
  const M=AtA.map((r,a)=>[...r,Atb[a]]);
  for(let c=0;c<4;c++){let p=c;for(let r=c+1;r<4;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];for(let r=0;r<4;r++)if(r!==c){const f=M[r][c]/M[c][c];for(let b=c;b<5;b++)M[r][b]-=f*M[c][b];}}
  const sol=M.map((r,a)=>r[4]/r[a]); const c0=sol.slice(0,3), r=sol[3];
  const hh=h.map((x,q)=>x-dot(normals[q],c0));
  const spread=Math.max(...hh)-Math.min(...hh);
  // angoli
  const angs=new Set(); for(let a=0;a<k;a++)for(let b=a+1;b<k;b++)angs.add((Math.acos(Math.max(-1,Math.min(1,dot(normals[a],normals[b]))))*180/Math.PI).toFixed(0));
  return {S,Pn,normals,h:hh,c0,r,spread,angs:[...angs].sort((a,b)=>a-b).join(',')};
}
if(process.argv[1].endsWith('geo.mjs')){
 for(let i=0;i<7;i++){const g=await geo(i); console.log(i,'K',g.normals.length,'inr',g.r.toFixed(5),'spread',g.spread.toFixed(5),'h',g.h.map(x=>x.toFixed(4)).join(' '),'\n angs',g.angs);}
}

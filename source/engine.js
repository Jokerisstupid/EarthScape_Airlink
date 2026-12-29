// Geometry in local metres. Each roof is an extruded polygon with optional holes.
function opticalEngine(bytes,region){
 const body=new Int16Array(bytes),head=new Int32Array(bytes),roofs=[],grid=new Map();
 const xy=([a,b])=>[(a-67.12)*100900,(24.91-b)*111195],ll=([a,b])=>[67.12+a/100900,24.91-b/111195];
 function cells(l,t,r,b,f){
  for(let x=Math.floor(l/60);x<=Math.floor(r/60);x++)for(let y=Math.floor(t/60);y<=Math.floor(b/60);y++)f(x*100000+y)
 }
 for(let i=0;i<head.length;){
  const [len,n,x,y]=head.subarray(i,i+4);i+=9;let j=i*2;i+=len/2;
  if(region){const [l,t,r,b]=head.subarray(j/2-5,j/2-1),[u,v]=region;if((l-120000)*.1009>u+810||(r-120000)*.1009<u-810||(910000-b)*.111195>v+810||(910000-t)*.111195<v-810){roofs.length+=n;continue}}
  for(let k=0;k<n;k++){
   const h=body[j++]/10,base=body[j++]/10,uid=body[j++],nr=body[j++],nt=body[j++],rings=[];
   let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
   for(let z=0;z<nr;z++){
    const m=body[j++],ring=[];
    for(let u=0;u<m;u++){
     let a=(x+body[j++]-120000)*.1009,c=(910000-y-body[j++])*.111195;
     l=Math.min(l,a);r=Math.max(r,a);t=Math.min(t,c);b=Math.max(b,c);ring.push([a,c])
    }
    rings.push(ring)
   }
   j+=nt;let roof={h,base,id:roofs.length,rings,l,t,r,b};roofs.push(roof);
   cells(l,t,r,b,key=>{if(!grid.has(key))grid.set(key,[]);grid.get(key).push(roof)})
  }
 }
 function query(l,t,r,b){
  const set=new Set();cells(l,t,r,b,k=>{for(let w of grid.get(k)||[])if(w.l<=r&&w.r>=l&&w.t<=b&&w.b>=t)set.add(w)});return set
 }
 function inside([x,y],w){
  let odd=false;
  for(let ring of w.rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   let [a,b]=ring[i],[c,d]=ring[j];if((b>y)!=(d>y)&&x<(c-a)*(y-b)/(d-b)+a)odd=!odd
  }
  return odd
 }
 function site(w){
  if(w.pt)return w.pt;
  const ring=w.rings[0];let sx=0,sy=0;
  for(let p of ring){sx+=p[0];sy+=p[1]}
  let p=[sx/ring.length,sy/ring.length];
  if(!inside(p,w)){
   outer:for(let u of [.5,.25,.75,.1,.9])for(let v of [.5,.25,.75,.1,.9]){
    p=[w.l+(w.r-w.l)*u,w.t+(w.b-w.t)*v];if(inside(p,w))break outer
   }
   if(!inside(p,w))return null
  }
  return w.pt=p
 }
 const node=(id,mast)=>{let w=roofs[id],p=site(w);return {id,p,mast,base:w.h,z:w.h+mast,off:false}};
 function obstruction(a,b){
  let [x,y]=a.p,[u,v]=b.p,dx=u-x,dy=v-y,dz=b.z-a.z,hit=null;
  for(let w of query(Math.min(x,u),Math.min(y,v),Math.max(x,u),Math.max(y,v))){
   if(w.h+.5<Math.min(a.z,b.z)||w.base>Math.max(a.z,b.z))continue;
   let cuts=[0,1];
   for(let ring of w.rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    let [s,t]=ring[i],ex=ring[j][0]-s,ey=ring[j][1]-t,det=dx*ey-dy*ex;
    if(Math.abs(det)<1e-8)continue;
    const k=((s-x)*ey-(t-y)*ex)/det,q=((s-x)*dy-(t-y)*dx)/det;
    if(q>=0&&q<=1&&k>0&&k<1)cuts.push(k)
   }
   cuts.sort((a,b)=>a-b);
   for(let i=1;i<cuts.length;i++){
    let k=cuts[i-1],j=cuts[i],mid=(k+j)/2;
    if(j-k<1e-9||!inside([x+mid*dx,y+mid*dy],w))continue;
    if(dz>0){k=Math.max(k,(w.base-a.z)/dz);j=Math.min(j,(w.h+.5-a.z)/dz)}
    if(dz<0){j=Math.min(j,(w.base-a.z)/dz);k=Math.max(k,(w.h+.5-a.z)/dz)}
    if(k<=j&&(!hit||k<hit.k))hit={k,h:w.h,id:w.id}
   }
  }
  return hit
 }
 const length=(a,b)=>Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1],a.z-b.z);
 function edge(nodes,a,b){const A=nodes[a],B=nodes[b];return {a,b,d:length(A,B),hit:obstruction(A,B),cut:false}}
 function path(ns,es,a,b,ban=null){
  if(ns[a].off||ns[b].off)return [];
  const d=ns.map(()=>Infinity),done=new Set(),prev=[];d[a]=0;
  while(true){
   let i=-1;for(let j=0;j<ns.length;j++)if(!done.has(j)&&d[j]<(i<0?Infinity:d[i]))i=j;
   if(i<0)return [];
   if(i===b)break;done.add(i);
   for(let e of es){
    if(e===ban||e.cut||e.hit)continue;
    let j=e.a===i?e.b:e.b===i?e.a:-1;
    if(j>=0&&!ns[j].off&&d[i]+e.d<d[j]){d[j]=d[i]+e.d;prev[j]=i}
   }
  }
  let p=[b];while(p[0]!==a)p.unshift(prev[p[0]]);return p
 }
 return {xy,ll,roofs,query,site,node,inside,obstruction,edge,path,length}
}
if(typeof module!=='undefined'&&module.exports)module.exports=opticalEngine;

// Integral unit-capacity undirected max flow. A residual reverse arc can
// cancel a previous choice. Decompose the final flow into edge-disjoint paths.
function beams(nodes,edges,s,t){
 if(nodes[s].off||nodes[t].off||s===t)return [];
 const lanes=[],live=edges.filter(e=>!e.cut&&!e.hit&&!nodes[e.a].off&&!nodes[e.b].off);
 const flow=live.map(()=>0);
 function find(residual){
  const d=nodes.map(()=>Infinity),prev=[],used=new Set();d[s]=0;
  for(;;){
   let u=-1;
   for(let j=0;j<d.length;j++)if(!used.has(j)&&d[j]<(u<0?Infinity:d[u]))u=j;
   if(u===-1)return null;
   if(u===t)break;used.add(u);
   for(let i=0;i<live.length;i++){
    const e=live[i],sign=u===e.a?1:u===e.b?-1:0;if(!sign)continue;
    if(residual?sign*flow[i]>=1:sign*flow[i]<=0)continue;
    const v=sign===1?e.b:e.a;
    if(d[u]+e.d<d[v]){d[v]=d[u]+e.d;prev[v]=[u,i,sign]}
   }
  }
  let v=t,path=[v];
  while(v!==s){let [u,i,sign]=prev[v];flow[i]+=residual?sign:-sign;path.unshift(u);v=u}
  return path
 }
 while(find(true)){}
 let path;while((path=find(false)))lanes.push(path);
 return lanes
}
function airTests(eng,nodes,s,t,p,z){
 const drone={p,z,off:false},nds=nodes.concat(drone);
 return [s,t].map(i=>{
  const e=eng.edge(nds,i,nodes.length);
  e.air=true;e.far=e.d>245;e.cut=e.far;
  return e
 })
}
// A row is a real 1,920-byte RGBA payload. Dispatch at a deliberately
// slowed visual clock. Requeue in-flight data if its path disappears.
function linkStream(){
 const tx=new Uint8ClampedArray(480*240*4),rx=new Uint8ClampedArray(tx.length);
 let count=0,queue=[],flying=[],lanes=[],running=false,dropped=0,credit=0;
 function set(bytes){
  tx.set(bytes);rx.fill(0);count=dropped=credit=0;queue=Array.from({length:240},(_,i)=>i);flying=[];running=true;
 }
 function change(paths){
  const ids=paths.map(p=>p.join('.'));
  if(ids.join("|")===lanes.map(p=>p.join(".")).join("|"))return;
  flying=flying.filter(f=>{
    if(ids.includes(f.id))return true;
    queue.push(f.row);dropped++;return false
  });
  queue.sort((a,b)=>a-b);lanes=paths;credit=0
 }
 function tick(dt,meters){
  if(!running||!lanes.length)return;
  flying=flying.filter(f=>{
   f.age+=dt;if(f.age<f.travel)return true;
   rx.set(f.chunk,f.row*1920);count++;return false
  });
  if(count===240){running=false;return}
  credit+=dt*.012;
  while(credit>=1){
   credit--;
   for(const path of lanes){
    if(!queue.length)break;
    const row=queue.shift();
    flying.push({path,id:path.join('.'),row,age:0,travel:Math.min(2900,950+meters(path)*1.4),chunk:tx.slice(row*1920,(row+1)*1920)})
   }
  }
 }
 return {tx,rx,set,change,tick,get count(){return count},get running(){return running},get flying(){return flying},get dropped(){return dropped},get waiting(){return queue.length},match:()=>count===240&&rx.every((v,i)=>tx[i]===v)}
}
if(typeof module!=='undefined'&&module.exports)module.exports={beams,airTests,linkStream};

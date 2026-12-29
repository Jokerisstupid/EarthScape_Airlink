const data=require('./source/atlas.json'),zones=require('./source/zones.json'),bytes=require('zlib').gunzipSync(Buffer.from(data.city,'base64')).buffer,model=require('./source/engine.js'),assert=require('node:assert/strict');
const {beams,airTests,linkStream}=require('./source/flow.js');
const pixels=Uint8ClampedArray.from({length:460800},(_,i)=>((i*17)^i>>10)&255)
let cases=0,single=0,missions=0;
for(let z of zones){
 let [,x,y]=data.shortcuts[z.index],eng=model(bytes,[(x-67.12)*100900,(24.91-y)*111195]);
 let ns=z.ids.map(id=>eng.node(id,z.mast)),es=z.pairs.map(([a,b])=>eng.edge(ns,a,b)),A=0,B=3
 for(let mask=0;mask<256;mask++){
  es.forEach((e,i)=>e.cut=!!(mask&1<<i));
  const good=es.filter(e=>!e.cut&&!e.hit);
  for(let a=0;a<7;a++)for(let b=a+1;b<7;b++){
   let cut=Infinity;
   for(let m=0;m<128;m++)if((m>>a&1)&&!(m>>b&1))cut=Math.min(cut,good.filter(e=>((m>>e.a)^(m>>e.b))&1).length)
   const paths=beams(ns,es,a,b);
   assert.equal(paths.length,cut)
   let used=new Set;
   for(let lane of paths){
    assert(lane[0]===a&&lane.at(-1)===b)
    for(let i=1;i<lane.length;i++){
     let v=lane[i],u=lane[i-1],e=good.find(e=>e.a===u&&e.b===v||e.a===v&&e.b===u)
     assert(e&&!used.has(e));used.add(e)
    }
   }
   if(mask&&!(mask&(mask-1)))assert(paths.length>0);
   cases++
  }
  if(mask&&!(mask&(mask-1)))single++
 }
 es.forEach(e=>e.cut=false)
 let paths=beams(ns,es,A,B);assert.equal(paths.length,2)
 const centre=ns[A].p.map((x,i)=>(x+ns[B].p[i])/2),legs=airTests(eng,ns,A,B,centre,95);
 assert(legs.every(e=>!e.hit&&!e.far))
 const stream=linkStream();stream.set(pixels);stream.change(paths)
 for(let k=0;k<60;k++)stream.tick(60,()=>500);
 assert(stream.count>0&&stream.count<240)
 const held=stream.count;
 stream.change([]);stream.tick(1000,()=>500);assert.equal(stream.count,held);assert(stream.dropped>0)
 stream.change([[A,7,B]]);
 for(let k=0;k<440;k++)stream.tick(60,()=>500);
 assert(stream.match());missions++
}
console.log({cases,single,missions})

// Reproducible tests of transfer reliability during rapid path changes.
const {beams,airTests,linkStream}=require('./source/flow.js');
const data=require('./source/atlas.json'),zones=require('./source/zones.json');
const bytes=require('zlib').gunzipSync(Buffer.from(data.city,'base64')).buffer;
const model=require('./source/engine.js'),assert=require('node:assert/strict');
let state=20261229,rand=()=> (state=(state*16807)%2147483647)/2147483647, completed=0, changes=0, retries=0, tri=0;
const pic=Uint8ClampedArray.from({length:460800},()=>Math.floor(rand()*256));
for(const z of zones){
 const [,x,y]=data.shortcuts[z.index],eng=model(bytes,[(x-67.12)*100900,(24.91-y)*111195]);
 const ns=z.ids.map(id=>eng.node(id,z.mast)),es=z.pairs.map(([a,b])=>eng.edge(ns,a,b));
 const mid=ns[0].p.map((u,i)=>(u+ns[3].p[i])/2);
 const hop=airTests(eng,ns,0,3,mid,95);
 assert(hop.every(e=>!e.far&&!e.hit));
 assert(airTests(eng,ns,0,3,ns[0].p,95).some(e=>e.far));
 const m=eng.length(ns[0],ns[3]);
 assert(m>245);
 if(z.index===0){
  for(const [mast,count] of [[2,0],[3,1],[5,2],[14,2]]){
   ns[3]=eng.node(z.ids[3],mast);assert.equal(beams(ns,z.pairs.map(([a,b])=>eng.edge(ns,a,b)),0,3).length,count)
  }
 }
 for(let i=0;i<12;i++){
  const stream=linkStream();stream.set(pic);
  const time=p=>p.includes(7)?hop[0].d+hop[1].d:p.slice(1).reduce((l,j,k)=>l+eng.length(ns[p[k]],ns[j]),0);
  for(let j=0;j<36;j++){
   for(const e of es)e.cut=rand()<.25;
   const paths=beams(ns,es,0,3);
   if(rand()<.57)paths.push([0,7,3]);
   if(paths.length===3)tri++;
   if(j===9)paths.length=0;
   stream.change(paths);changes++;
   const held=stream.count;
   for(let k=0;k<6;k++){
    stream.tick(15+rand()*110,time);
    assert.equal(stream.waiting+stream.flying.length+stream.count,240);
    assert(stream.count>=held);
    if(!paths.length)assert.equal(stream.count,held);
   }
  }
  stream.change([[0,7,3]]);
  for(let k=0;k<510;k++)stream.tick(50,time);
  assert(stream.match());retries+=stream.dropped;completed++;
  stream.rx[5]^=1;assert(!stream.match());
  stream.set(pic);assert(!stream.count&&!stream.match()&&stream.rx.every(x=>x===0))
 }
}
console.log({completed,changes,retries,threePathStates:tri})

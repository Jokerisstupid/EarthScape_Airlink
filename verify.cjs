const data=require('./source/atlas.json'),zones=require('./source/zones.json'),bytes=require('zlib').gunzipSync(Buffer.from(data.city,'base64')).buffer,model=require('./source/engine.js'),assert=require('node:assert/strict')
let cuts=0,pairs=0,runs=0,low=0;
for(let z of zones){
 const [,x,y]=data.shortcuts[z.index],eng=model(bytes,[(x-67.12)*100900,(24.91-y)*111195]);
 const ns=z.ids.map(id=>eng.node(id,z.mast)),es=z.pairs.map(([a,b])=>eng.edge(ns,a,b))
 assert.equal(new Set(z.ids).size,7)
 for(let e of es){assert(!e.hit);assert(!eng.obstruction(ns[e.b],ns[e.a]))}
 let blocks=[];
 for(let [i,n] of ns.entries()){
  assert(eng.inside(n.p,eng.roofs[n.id]))
  let smaller=eng.node(n.id,2)
  for(let e of es)if(e.a===i||e.b===i){
   let h=eng.obstruction(smaller,ns[e.a===i?e.b:e.a]);if(h){blocks.push(String.fromCharCode(65+i));low++}
  }
 }
 console.log(z.name,'obstructed at 2 m on',blocks.join(' ')||'none')
 for(let m=0;m<256+7;m++){
  ns.forEach((n,i)=>n.off=m===256+i)
  es.forEach((e,i)=>e.cut=m<256&&Boolean(m&(1<<i)))
  let f=ns.map((n,i)=>ns.map((v,j)=>i===j&&!n.off?0:Infinity))
  for(let {a,b,cut,d} of es)if(!cut&&!ns[a].off&&!ns[b].off)f[a][b]=f[b][a]=d
  for(let k=0;k<7;k++)for(let i=0;i<7;i++)for(let j=0;j<7;j++)f[i][j]=Math.min(f[i][j],f[i][k]+f[k][j])
  const single=m>0&&m<256&&!(m&(m-1));if(single)cuts++;
  for(let i=0;i<7;i++)for(let j=0;j<7;j++){
   let r=eng.path(ns,es,i,j),d=0
   if(single||m===0||(m>=256&&!ns[i].off&&!ns[j].off))assert(r.length)
   if(!r.length)assert(!Number.isFinite(f[i][j]))
   else{
    assert(r[0]===i&&r.at(-1)===j)
    for(let k=1;k<r.length;k++){
     let e=es.find(({a,b})=>a===r[k-1]&&b===r[k]||b===r[k-1]&&a===r[k])
     assert(!e.cut&&!ns[r[k]].off);d+=e.d
    }
    assert(Math.abs(d-f[i][j])<1e-6)
   }
   pairs++
  }
  runs++
 }
}
console.log({cuts,runs,pairs,low})

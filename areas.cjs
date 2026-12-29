const {beams,airTests}=require('./source/flow.js'),zlib=require('node:zlib')
const d=require('./source/atlas.json'),zones=require('./source/zones.json')
const bytes=zlib.gunzipSync(Buffer.from(d.city,'base64')).buffer
const eng=require('./source/engine.js')(bytes)
console.log('Area,Starting mast m,Path 1,Path 1 m,Path 2,Path 2 m,Air leg A m,Air leg D m,Lower D to 2 m paths,Survived single cuts')
for(const z of zones){
 const ns=z.ids.map(id=>eng.node(id,z.mast)),es=z.pairs.map(([a,b])=>eng.edge(ns,a,b))
 const paths=beams(ns,es,0,3)
 const mid=ns[0].p.map((u,i)=>(u+ns[3].p[i])/2)
 const legs=airTests(eng,ns,0,3,mid,95)
 const single=es.filter(e=>ns.every((n,i)=>eng.path(ns,es,0,i,e).length)).length
 const line=paths.flatMap(p=>[p.map(i=>String.fromCharCode(65+i)).join(' > '),p.slice(1).reduce((d,v,i)=>d+eng.length(ns[p[i]],ns[v]),0).toFixed(1)])
 ns[3]=eng.node(z.ids[3],2)
 const low=beams(ns,z.pairs.map(([a,b])=>eng.edge(ns,a,b)),0,3).length
 console.log([z.name,z.mast,...line,...legs.map(e=>e.d.toFixed(1)),low,single].join(','))
}

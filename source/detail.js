// ES6 · One close-range mesh per visible surface. Mesh data uses local metres.
// Pretriangulated roofs, interior rings and source IDs are packed in atlas.json.
const indexRoofs=[],estimatedHeights=[];
let roofAtScreen=()=>null;
async function addDetail(){
 const [more,bytes,trees]=await Promise.all([decode(DATA.more),inflate(DATA.city),decode(DATA.trees)]);
 for(const [h,r,model] of more){indexRoofs.push([r.map(([x,y])=>[67+x/1e6,24+y/1e6])]);estimatedHeights.push(model?h:0)}
 const origin=maplibregl.MercatorCoordinate.fromLngLat([67.12,24.91]);
 const scale=origin.meterInMercatorCoordinateUnits(),kx=1/360e6/scale,rad=Math.PI/180;
 function vec([x,y]){
  const lat=(24+y*1e-6)*rad;
  return [(x-120000)*kx,((1-Math.asinh(Math.tan(lat))/Math.PI)*.5-origin.y)/scale]
 }
 const chunks=[],resident=new Set(),step=1800;
 function bounds(x0,y0,x1,y1,z){
  const [l,b]=vec([x0-8,y0-8]),[r,t]=vec([x1+8,y1+8]);
  return {l,b,r,t,z,x:(l+r)*.5,y:(b+t)*.5}
 }
 const body=new Int16Array(bytes),headers=new Int32Array(bytes);
 for(let i=0;i<headers.length;){
  const [len,n,x,y,x0,y0,x1,y1,h]=headers.subarray(i,i+9);i+=9;
  chunks.push({...bounds(x0,y0,x1,y1,h),offset:i*2,n,ox:x,oy:y});i+=len/2
 }
 const grove=new Map();
 for(const p of trees){
  const key=Math.floor(p[0]/step)+','+Math.floor(p[1]/step);
  if(!grove.has(key))grove.set(key,[]);grove.get(key).push(p)
 }
 for(const [key,trees] of grove){
  const [x,y]=key.split(',').map(v=>+v*step);
  chunks.push({...bounds(x-50,y-50,x+step+50,y+step+50,16),trees})
 }
 chunks.push({...bounds(123700,910700,127500,913850,17),bridge:true});
 const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
 let prng=0;
 const rand=()=> (prng=(prng*16807)%2147483647)/2147483647;
 const palette=[[.90,.83,.72],[.84,.87,.84],[.92,.89,.81],[.83,.70,.60],[.80,.77,.71],[.89,.81,.72],[.72,.79,.79],[.86,.76,.68],[.75,.77,.78],[.94,.90,.83]];
 function each(q,fn){
  let i=q.offset;
  for(let k=0;k<q.n;k++){
   let h=body[i++]/10,base=body[i++]/10,uid=body[i++],nr=body[i++],ni=body[i++],rings=[];
   for(let j=0;j<nr;j++){
    const n=body[i++],r=[];
    for(let a=0;a<n;a++)r.push([q.ox+body[i++],q.oy+body[i++]]);
    rings.push(r)
   }
   fn(h,base,uid,rings,body.subarray(i,i+ni));i+=ni
  }
 }
 // Reuse a single staging area, then transfer only the used vertex and index ranges.
 let store=new ArrayBuffer(24*16384),f32=new Float32Array(store),i16=new Int16Array(store),u8=new Uint8Array(store),indices=new Uint32Array(32768),count=0,ni=0;
 function vertex(p,h,u,v,t,light,col,aux=0){
  if(count*24===store.byteLength){
   const old=u8;store=new ArrayBuffer(store.byteLength*2);f32=new Float32Array(store);i16=new Int16Array(store);u8=new Uint8Array(store);u8.set(old)
  }
  const j=count++*24;
  f32[j/4]=p[0];f32[j/4+1]=p[1];f32[j/4+2]=h;
  i16[j/2+6]=Math.round(u*64);i16[j/2+7]=Math.round(v*64);
  u8[j+16]=t;u8[j+17]=Math.round(light*128);u8[j+18]=aux;
  for(let k=0;k<3;k++)u8[j+20+k]=Math.round(col[k]*255);
 }
 function tri(a,b,c){
  if(ni+3>indices.length){let p=indices;indices=new Uint32Array(ni*2);indices.set(p)}
  indices[ni++]=a;indices[ni++]=b;indices[ni++]=c
 }
 const quad=i=>{tri(i,i+1,i+2);tri(i,i+2,i+3)};
 function mesh(r,top,bottom,col,facade,holes=[],ix=null){
  const floors=Math.max(1,Math.round((top-bottom)/3.22)),seed=(prng%199)+1;
  const loops=holes.length?[r,...holes]:[r],w=length(r[0],r[1]),d=length(r[1],r[2]);
  const isQuad=r.length===4&&!holes.length;
  for(const ring of loops)for(let k=0;k<ring.length;k++){
   const a=ring[k],b=ring[(k+1)%ring.length],L=length(a,b);
   if(L<.01)continue;
   const light=.68+.225*((b[0]-a[0])*.86-(b[1]-a[1])*.51)/L;
   const n=Math.max(1,Math.round(L/3.34)),f=facade&&L>1.55?1:0;
   quad(count);
   vertex(a,bottom,0,0,f,light,col,seed);vertex(b,bottom,n,0,f,light,col,seed);
   vertex(b,top,n,floors,f,light,col,seed);vertex(a,top,0,floors,f,light,col,seed)
  }
  const start=count;
  for(const ring of loops)for(let j=0;j<ring.length;j++){
   const a=ring[j],u=isQuad?((j===1||j===2)?w:0):a[0]-r[0][0],v=isQuad?(j>=2?d:0):a[1]-r[0][1];
   vertex(a,top,u,v,facade&&isQuad?4:2,facade?.99:1,col,seed);
   if(isQuad){const addr=(count-1)*24;u8[addr+18]=Math.min(255,Math.round(w*4));u8[addr+19]=Math.min(255,Math.round(d*4))}
  }
  if(ix)for(let j=0;j<ix.length;j+=3)tri(start+ix[j],start+ix[j+2],start+ix[j+1]);
  else for(let j=1;j<r.length-1;j++)tri(start,start+j,start+j+1)
 }
 // OpenStreetMap centreline, averaged across the two mapped carriageways.
 // The gradient, pier spacing and cross-section are illustrative.
 function flyover(){
 const line=[[123887,910889],[124527,911323],[125537,912011],[125687,912123],[125816,912237],[126143,912551],[126775,913177],[127280,913692]].map(vec);
 const at=[0];
 for(let k=1;k<line.length;k++)at.push(at[k-1]+length(line[k-1],line[k]));
 const end=at.at(-1);
 function on(s,d,z){
  let i=1;while(i<line.length-1&&s>at[i])i++;
  const a=line[i-1],b=line[i],k=at[i]-at[i-1],x=(b[0]-a[0])/k,y=(b[1]-a[1])/k;
  const slope=Math.min(1,Math.max(0,Math.min(s,end-s)/101));
  return [a[0]+x*(s-at[i-1])-y*d,a[1]+y*(s-at[i-1])+x*d,.12+6.4*slope*slope*(3-2*slope)+z]
 }
 function face(a,b,c,d,color,light=1,kind=0){
  quad(count);for(const p of [a,b,c,d])vertex(p,p[2],0,0,kind,light,color)
 }
 const cement=[.77,.75,.68],asphalt=[.25,.285,.31],paint=[.97,.94,.76];
 for(let s=0;s<end;s+=4){
  const e=Math.min(end,s+4);
  const deck=(l,r,z,col,h=z)=>face(on(s,l,z),on(s,r,h),on(e,r,h),on(e,l,z),col);
  // Markings share the asphalt triangles. No second strip hovering over the deck.
  quad(count);
  for(const [t,w] of [[s,-8.6],[s,8.6],[e,8.6],[e,-8.6]]){
   const p=on(t,w,0);vertex(p,p[2],t,w,5,1,asphalt)
  }
  deck(-.23,.23,.14,cement);deck(-.23,-.23,0,cement,.14);deck(.23,.23,0,cement,.14);
  for(let side of [-1,1]){
   const x=side*8.6;
   deck(x,x,-1.15,[.42,.44,.45],.68);
   deck(x,x*.952,.68,cement);deck(x*.952,x*.952,0,cement,.68);
  }
  if(s%28===0&&s>58&&s<end-58){
   const column=(x,w,h,c)=>{const p=on(s,x,h);mesh([[-w,-w],[w,-w],[w,w],[-w,w]].map(([u,v])=>[p[0]+u,p[1]+v]),p[2],0,c,false)};
   column(-3.2,1.05,-.55,cement);column(3.2,1.05,-.55,cement);
   column(0,.105,6.6,[.27,.29,.31]);
   for(const dir of [-1,1]){
    face(on(s,0,6.5),on(s,dir*2,7.3),on(s,dir*2,7.46),on(s,0,6.65),cement);
    face(on(s-.22,dir*1.85,7.4),on(s+.22,dir*1.85,7.4),on(s+.22,dir*2.9,7.4),on(s-.22,dir*2.9,7.4),paint,1,3)
   }
  }
 }
 }

 function tree(p){
  prng=Math.abs(p[0]*7853+p[1]*17)%2147483646+1;
  const [x,y]=vec(p),R=1.67+rand()*2.2,H=R*1.85+1;
  const color=[[.28,.48,.31],[.32,.48,.26],[.41,.56,.29],[.31,.55,.34],[.34,.53,.31]][Math.floor(rand()*5)];
  // Shared indexed crown rings with a sun-facing gradient.
  const start=count;
  for(let z=0;z<4;z++)for(let i=0;i<6;i++){
   const a=i*Math.PI/3+.35*z,d=[.11,.62,1,.72][z]*R;
   const c=[.32,.45,.72,.98][z]+.17*Math.sin(a-.5);
   vertex([x+Math.cos(a)*d,y+Math.sin(a)*d],H*[0,.39,.62,.88][z],0,0,0,c,z?color:[.38,.26,.17]);
   let j=start+z*6+i,k=start+z*6+(i+1)%6;
   if(z<3){tri(j,k,j+6);tri(k,k+6,j+6)}else tri(j,k,start+24)
  }
  vertex([x,y],H,0,0,0,1.16,color)
 }
 // Fit schematic access rooms, vents and panels entirely within a roof triangle.
 // Each rectangle's half diagonal is below the inradius. Holes remain empty.
 function fittings(loops,h,ix,col,props){
  const pts=loops.length===1?loops[0]:loops.flat(),large=[];
  let area=0,best=0,ex=1,ey=0;
  const r=loops[0];
  for(let i=0;i<r.length;i++){
   const p=r[i],q=r[(i+1)%r.length],L=length(p,q);
   if(L>best){best=L;ex=(q[0]-p[0])/L;ey=(q[1]-p[1])/L}
  }
  if(best<13)return;
  for(let j=0;j<ix.length;j+=3){
   const a=pts[ix[j]],b=pts[ix[j+1]],c=pts[ix[j+2]];
   const twice=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]));
   area+=twice*.5;if(twice<65)continue;
   const u=length(b,c),v=length(c,a),w=length(a,b),sum=u+v+w,R=twice/sum;
   if(R<2.7)continue;
   large.push({R,x:(a[0]*u+b[0]*v+c[0]*w)/sum,y:(a[1]*u+b[1]*v+c[1]*w)/sum})
  }
  if(area<340||!large.length)return;
  large.sort((a,b)=>b.R-a.R);
  let n=0;
  for(const {x,y,R} of large.slice(0,area>1400?3:area>750?2:1)){
   const box=(width,depth,cx=0,cy=0)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
    const u=cx+width*a,v=cy+depth*b;
    return [x+ex*u-ey*v,y+ey*u+ex*v]
   });
   if(n++===1){
    const unit=Math.min(5.8,R*.76);
    props.push([box(unit,unit*.57),h+.38,h,[.18,.29,.36],false]);
   }else{
    const size=Math.min(2.95,R*.68);
    props.push([box(size,size*.66),h+2.05,h,col,false]);
    props.push([box(size*1.02,size*.69),h+2.28,h+2.05,[.78,.79,.76],false]);
    if(R>4.5){
     const vent=Array.from({length:8},(_,i)=>[x+Math.cos(i*Math.PI/4)*.88,y+Math.sin(i*Math.PI/4)*.88]);
     props.push([vent,h+3.51,h+2.28,[.35,.39,.42],false])
    }
   }
  }
 }
 function build(q){
  count=ni=0;
  if(q.bridge){flyover();return}
  if(q.trees){for(const p of q.trees)tree(p);return}
  const props=[];
  each(q,(h,b,uid,rings,ix)=>{
   const ring=rings[0],r=ring.map(vec);
   prng=(Math.abs(ring[0][0]*7853+ring[0][1]*17)%2147483646)+1;
   const color=palette[Math.floor(rand()*palette.length)];
   const holes=rings.slice(1).map(loop=>loop.map(vec));
   mesh(r,h,b,color,true,holes,ix);
   if(h-b<3.5)return;
   if(r.length!==4||holes.length||length(r[0],r[1])>48||length(r[1],r[2])>48){
    fittings([r,...holes],h,ix,color,props);return
   }
   const w=length(r[0],r[1]),d=length(r[1],r[2]);
   if(Math.min(w,d)<6.6||Math.max(w,d)>48)return;
   // Only put objects on regular convex quads. No footprint inflation.
   for(let i=0;i<4;i++){
    let a=r[i],b=r[(i+1)%4],c=r[(i+2)%4];
    if((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])<.49*w*d)return
   }
   const span=(u,v)=>[0,1].map(i=>r[0][i]*(1-u)*(1-v)+r[1][i]*u*(1-v)+r[2][i]*u*v+r[3][i]*(1-u)*v);
   const inset=(u,v,w,d)=>[span(u,v),span(u+w,v),span(u+w,v+d),span(u,v+d)];
   if(rand()<.55){
    let a=Math.min(.32,3.8/w),l=Math.min(.35,4.6/d);
    props.push([inset(rand()>.5?.07:.93-a,.07,a,l),h+2.12,h,color,false])
   }
   if(rand()<.34)props.push([inset(.24,.55,.44,.30),h+.39,h,[.18,.29,.36],false])
  });
  q.core=ni;for(let p of props)mesh(...p)
 }
 function visible(q,m){
  // Test the most positive corner of an AABB against each clip plane.
  for(let k=0;k<3;k++)for(let s=-1;s<=1;s+=2){
   const x=m[3]+s*m[k],y=m[7]+s*m[4+k],z=m[11]+s*m[8+k];
   if(x*(x>0?q.r:q.l)+y*(y>0?q.b:q.t)+Math.max(0,z*q.z)+m[15]+s*m[12+k]<0)return false
  }
  return true
 }
  const shader=(gl,type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 function discard(gl,q){
  gl.deleteVertexArray(q.vao);gl.deleteBuffer(q.buf);gl.deleteBuffer(q.ibo);
  q.buf=q.vao=q.ibo=null;resident.delete(q);stats.cache-=q.size
 }
 const layer={id:'local-detail',type:'custom',renderingMode:'3d',onAdd(m,gl){
  const p=this.p=gl.createProgram();
  gl.attachShader(p,shader(gl,gl.VERTEX_SHADER,`#version 300 es
  layout(location=0) in vec3 pos;
  layout(location=1) in vec2 uv;
  layout(location=3) in vec4 surface;
  layout(location=2) in vec3 rgb;
  uniform mat4 mat;
  out vec2 xy;
  flat out vec4 surf;
  out vec3 color;out vec3 geo;
  void main(){
    gl_Position=mat*vec4(pos,1.);
    geo=pos;xy=uv/64.;surf=surface;color=rgb*(surface.y/128.);
  }`));
  gl.attachShader(p,shader(gl,gl.FRAGMENT_SHADER,`#version 300 es
  precision highp float;
  in vec3 geo;uniform vec4 ports;uniform float extent;uniform float state;in vec2 xy;flat in vec4 surf;in vec3 color;
  out vec4 outColor;
  uniform float night;
  uniform float details;
  void main(){
   vec3 c=color, lamps=vec3(0.);
   vec2 footprint=fwidth(xy);
   float scale=max(footprint.x,footprint.y);
   if(surf.x==1. && details>0.){
    // At subpixel scales, integrate toward a dim facade instead of sampling a blinking cell.
    float visible=1.-smoothstep(.16,.61,scale);
    float fine=1.-smoothstep(.055,.22,scale);
    vec2 uv=fract(xy),aa=clamp(footprint*.6,.005,.38);
    vec2 glass=1.-smoothstep(vec2(.294,.245)-aa,vec2(.294,.245)+aa,abs(uv-vec2(.5,.53)));
    vec2 cell=floor(xy);
    float seed=fract(52.982*fract(dot(cell,vec2(.06711,.00584))+surf.z*.02983));
    float pane=glass.x*glass.y*(1.-fine*(1.-smoothstep(.0,.05,abs(uv.x-.5))));
    if(night>.5){
     // Street lighting uses its own material. Avoid computing sunlit plaster
     // and reflections for pixels where they have no visible contribution.
     c=mix(c*.9+vec3(.018,.027,.036),mix(c*.965,vec3(.14,.23,.31),pane),visible);
     float lit=smoothstep(.61,.70,seed);
     vec3 bulb=mix(vec3(1.,.58,.27),vec3(1.,.89,.68),fract(seed*8.));
     lamps=mix(vec3(.063,.047,.033),lit*bulb*(.042+pane*(.36+.54*seed)),visible);
    }else{
     float floorLine=1.-smoothstep(.023,.088,abs(uv.y-.84));
     float seam=1.-smoothstep(.014,.09,min(uv.x,1.-uv.x));
     float trim=1.-smoothstep(.004,.064,abs(uv.y-.23));
     vec3 plaster=c*(.94+fine*(.105*floorLine-.135*seam+.12*trim));
     vec3 tint=mix(vec3(.085,.146,.20),vec3(.48,.63,.69),uv.y)*(.54+.45*seed);
     c=mix(.84*c+vec3(.021,.036,.048),mix(plaster,tint,pane),visible);
     c*=.73+.27*smoothstep(.0,.46,xy.y);
    }
   }else if(surf.x==2. && night<.5 && color.b>color.r+.12){
    vec2 grid=abs(fract(xy*vec2(.97,1.46))-.5);
    float line=smoothstep(.425,.498,max(grid.x,grid.y))*(1.-smoothstep(.08,.43,scale));
    c=mix(vec3(.115,.21,.30),vec3(.30,.42,.49),line);
   }else if(surf.x==4. && night<.5 && details>0.){
    // Tile joints and subtle weathering only when they span enough pixels.
    vec2 a=abs(fract(xy*.51)-.5);
    float fine=1.-smoothstep(.12,.54,scale);
    float joint=smoothstep(.46,.5,max(a.x,a.y));
    vec2 margins=min(xy,max(surf.zw*.25-xy,vec2(0.)));
    float edge=min(margins.x,margins.y);
    float rim=1.-smoothstep(.18,.36,edge);
    float ao=1.-smoothstep(.18,1.12,edge);
    c*=.977+fine*(.186*rim-.137*ao-.042*joint);
   }
   vec3 dark=c*vec3(.201,.316,.464)+lamps+vec3(.008,.016,.034);
   if(surf.x==3.)dark=vec3(1.,.88,.61);
   if(surf.x==5.){
    float w=abs(xy.y),aa=clamp(footprint.y*.55,.04,.52);
    float edge=1.-smoothstep(.075-aa,.12+aa,abs(w-7.76));
    float center=1.-smoothstep(.07-aa,.12+aa,abs(w-.72));
    float dashes=1.-smoothstep(.067-aa,.10+aa,abs(w-4.22));
    float line=max(edge,dashes*(1.-smoothstep(.14,.19,abs(fract(xy.x/12.)-.5))));
    float pool=.5+.5*cos(xy.x*.2244);
    c=mix(mix(c,vec3(.93,.92,.81),line),vec3(1.,.79,.27),center);
    dark=mix(vec3(.115,.144,.18),vec3(.53,.32,.14),.24+.64*pool*(1.-w*.07));
    dark+=vec3(.63,.54,.36)*line+vec3(.63,.43,.10)*center;
   }
   if(state>=0. && night>.5){
    // Local illumination doubles as an indicator. Only the two endpoints
    // affect buildings. The outside of the atlas uses its normal materials.
    if(surf.x==4.){
     vec2 edge=min(xy,max(surf.zw*.25-xy,vec2(0.)));
     float rim=1.-smoothstep(.04,.33+scale*.35,min(edge.x,edge.y));
     float vents=1.-smoothstep(.18,.63,scale);
     float grooves=smoothstep(.467,.5,max(abs(fract(xy.x*.37)-.5),abs(fract(xy.y*.37)-.5)));
     dark*=1.+.43*rim-.12*grooves*vents;
    }
    dark=dark*vec3(.73,.79,.93)+lamps*vec3(.41,.21,.13);
    vec2 d=geo.xy-ports.xy,e=geo.xy-ports.zw;
    vec3 tone=state==0.?vec3(1.,.043,.12):state==1.?vec3(1.,.50,.07):state==3.?vec3(.024,1.,.54):vec3(.034,.62,1.);
    dark+=vec3(.002,.79,1.)*.42/(1.+dot(d,d)*.0011)+tone*.49/(1.+dot(e,e)*.0008);
    dark=mix(dark,vec3(.115,.216,.355),.44*smoothstep(1.05,2.,1./(gl_FragCoord.w*max(1.,extent))));
   }
   outColor=vec4(mix(c,dark,night),1.);
  }`));
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  this.pair=gl.getUniformLocation(p,'ports');this.state=gl.getUniformLocation(p,'state');this.extent=gl.getUniformLocation(p,'extent');
  this.u=gl.getUniformLocation(p,'mat');this.n=gl.getUniformLocation(p,'night');this.d=gl.getUniformLocation(p,'details');
  for(const q of resident)q.buf=q.vao=null;
  resident.clear();stats.cache=0
 },render(gl,opts){
  stats.calls=stats.vertices=stats.triangles=stats.buildings=0;
  if(map.getZoom()<16||map.getPitch()<4){
   visibleMeshes=[];
   if(map.getZoom()<13&&resident.size)for(const q of resident)discard(gl,q);
   return
  }
  const v=opts.defaultProjectionData.mainMatrix,m=new Float32Array(16);
  for(let i=0;i<12;i++)m[i]=v[i]*scale;
  for(let i=0;i<4;i++)m[i+12]=v[i]*origin.x+v[i+4]*origin.y+v[i+12];
  gl.useProgram(this.p);gl.uniformMatrix4fv(this.u,false,m);gl.uniform1f(this.n,night?1:0);gl.uniform1f(this.d,art?1:0);
  const light=rescue&&Photon.lighting();
  gl.uniform1f(this.state,light?light[0]:-1);
  if(light){gl.uniform4f(this.pair,...light[1],...light[2]);gl.uniform1f(this.extent,innerHeight*1.5)}
  gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LESS);gl.enable(gl.CULL_FACE);
  gl.cullFace(gl.BACK);gl.frontFace(gl.CW);
  const center=map.getCenter(),[x,y]=vec([(center.lng-67)*1e6,(center.lat-24)*1e6]);
  const near=[];frame++;
  for(const q of chunks){
   if((!art&&!q.n)||!visible(q,m))continue;
   q.d=(q.x-x)**2+(q.y-y)**2;near.push(q)
  }
  near.sort((a,b)=>a.d-b.d);
  for(const q of near){
   if(!q.buf){
    build(q);q.count=ni;q.vertices=count;
    q.vao=gl.createVertexArray();gl.bindVertexArray(q.vao);
    q.buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,q.buf);
    gl.bufferData(gl.ARRAY_BUFFER,u8.subarray(0,count*24),gl.STATIC_DRAW);
    q.ibo=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,q.ibo);
    const packed=count<65536?new Uint16Array(indices.subarray(0,ni)):indices.subarray(0,ni);
    q.type=count<65536?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT;
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,packed,gl.STATIC_DRAW);
    q.size=count*24+packed.byteLength;resident.add(q);stats.cache+=q.size;
    for(const [a,n,type,off] of [[0,3,gl.FLOAT,0],[1,2,gl.SHORT,12],[2,3,gl.UNSIGNED_BYTE,20],[3,4,gl.UNSIGNED_BYTE,16]]){
     gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,n,type,a===2,24,off)
    }
   }else gl.bindVertexArray(q.vao);
   if(q.bridge)gl.disable(gl.CULL_FACE);
   const limit=!art&&q.n?q.core:q.count;
   gl.drawElements(gl.TRIANGLES,limit,q.type,0);
   if(q.bridge)gl.enable(gl.CULL_FACE);
   q.last=frame;stats.calls++;stats.vertices+=q.vertices;stats.triangles+=limit/3;stats.buildings+=q.n||0
  }
  gl.bindVertexArray(null);gl.enable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);gl.depthFunc(gl.LEQUAL);
  // Keep recently seen blocks through a full orbit. Never evict a visible block.
  const cap=(quality==='eco'?18:quality==='ultra'?64:36)*1048576;
  if(stats.cache>cap){
   const old=Array.from(resident).filter(q=>q.last!==frame).sort((a,b)=>a.last-b.last);
   for(const q of old){discard(gl,q);if(stats.cache<=cap*.9)break}
  }
  visibleMeshes=near;camera=m;if(rescue)Photon.render(gl,m,vec)
 },onRemove(m,g){for(const q of resident)discard(g,q);if(this.p)g.deleteProgram(this.p)}};
 let frame=0,visibleMeshes=[],camera;
 // Project the same triangulated roof planes used for drawing. No synchronous GPU readback.
 roofAtScreen=point=>{
  if(!camera||!visibleMeshes.length||map.getPitch()<4||map.getZoom()<16)return null;
  const m=camera,canvas=map.getCanvas(),u=point.x*2/canvas.clientWidth-1,v=1-point.y*2/canvas.clientHeight;
  const a=m[0]-u*m[3],b=m[4]-u*m[7],c=m[1]-v*m[3],d=m[5]-v*m[7],det=a*d-b*c;
  if(Math.abs(det)<1e-13)return null;
  function at(h){
   const s=(u*m[11]-m[8])*h+u*m[15]-m[12],t=(v*m[11]-m[9])*h+v*m[15]-m[13];
   return [(s*d-b*t)/det,(a*t-s*c)/det]
  }
  let best=null,hmax=-1,blocking=-1;const [x,y]=at(0),unit=at(1);
  const dx=unit[0]-x,dy=unit[1]-y;
  for(const q of visibleMeshes){
   if(!q.n)continue;
   const [l,t]=at(q.z);
   if(Math.min(x,l)>q.r||Math.max(x,l)<q.l||Math.min(y,t)>q.b||Math.max(y,t)<q.t)continue;
   each(q,(h,base,uid,rings)=>{
    if(h<hmax||h<blocking)return;
    const pt=at(h),loops=rings.map(r=>r.map(vec));
    // Intersect the screen ray with the vertical faces as well. A taller facade
    // between the camera and the chosen roof must occlude the roof behind it.
    for(const loop of loops)for(let j=0;j<loop.length;j++){
     const a=loop[j],b=loop[(j+1)%loop.length],sx=b[0]-a[0],sy=b[1]-a[1];
     const den=dx*sy-dy*sx;if(Math.abs(den)<1e-8)continue;
     const z=((a[0]-x)*sy-(a[1]-y)*sx)/den;
     if(z<base||z>h||z<=blocking)continue;
     const u=((a[0]-x)*dy-(a[1]-y)*dx)/den;
     if(u>=0&&u<=1)blocking=z
    }
    if(!inside(pt,loops[0])||loops.slice(1).some(r=>inside(pt,r)))return;
    const poly=uid>=0?indexRoofs[uid]:rings.map(r=>[...r,r[0]].map(([x,y])=>[67+x/1e6,24+y/1e6]));
    hmax=h;best={h,uid,poly}
   })
  }
  return blocking>hmax+.01?null:best
 };
 Photon.bytes(bytes);map.addLayer(layer,'highlight');
 for(const k of ['extra-buildings','local-buildings'])map.setLayerZoomRange(k,14,16)
}

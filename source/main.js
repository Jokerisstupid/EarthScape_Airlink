'use strict';
let rescue=false;
let picked=null,returnView=null,spinRate=1,labelsOn=true,test=null;
const $=s=>document.getElementById(s),ctrl=(s,fn)=>$(s).onclick=fn;
let timer,night=false,flightMode=false,roofSource='',saved=null,roofCentre=null,satView=null,rainView=null,trip=null,streetReady=false;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const pose=()=>({zoom:map.getZoom(),center:map.getCenter(),pitch:map.getPitch(),bearing:map.getBearing()});
function msg(s,t=3800){clearTimeout(timer);$('notice').textContent=s;$('notice').hidden=false;timer=setTimeout(()=>$('notice').hidden=true,t)}
function unpack(s){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s);
 const raw=atob(s),a=new Uint8Array(raw.length);for(let i=0;i<a.length;i++)a[i]=raw.charCodeAt(i);return a
}
const inflate=async s=>new Response(new Blob([unpack(s)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
let lookup=[],world=[],site=DATA.site,active,marker,online=false,day=27,playing=false,weather=false,lab=false,draw=false,area=0,points=[],lastError=0;
const mm=() => +$('mm').value,fmt=n=>Math.round(n).toLocaleString('en-US'),litres=n=>fmt(n)+' L';
function report(s){if(Date.now()-lastError>6000){lastError=Date.now();msg(s)}}
const blank={type:'FeatureCollection',features:[]};
const dot=(coords,props={})=>({type:'Feature',geometry:{type:'Point',coordinates:coords},properties:props});
const decode=async v=>JSON.parse(new TextDecoder().decode(await inflate(v)));
let vectorURL;
let art=true;ctrl('fa',()=>{art=!art;$('fa').setAttribute('aria-pressed',art);map.triggerRepaint();msg(art?'Illustrative detail on':'Plain buildings • estimated heights')});
const protocol=maplibregl.addProtocol;
protocol('atlas',async({url},abort)=>{
 const [type,...p]=url.slice(8).split('/'),k=p.join('-');
 if(type==='shadows')return {data:DATA.shadows[k]?await inflate(DATA.shadows[k]):new ArrayBuffer(0)};
 if(type==='roofs')return {data:DATA.roofs[k]?await inflate(DATA.roofs[k]):new ArrayBuffer(0)};
 if(type==='lights')return {data:unpack(DATA.lights[k]||DATA.empty).buffer};
 if(type==='ground')return {data:unpack(DATA.sat[k]||DATA.guard[k]||DATA.empty).buffer};
 if(type==='sat'){
  if(DATA.sat[k])return {data:unpack(DATA.sat[k]).buffer};
  if(DATA.guard[k])return {data:unpack(DATA.guard[k]).buffer};
  if(navigator.onLine&&online)try{
   const r=await fetch('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/'+p[0]+'/'+p[2]+'/'+p[1]+'.jpg',{signal:abort.signal});
   if(r.ok)return {data:await r.arrayBuffer()}
  }catch{}
  return {data:unpack(DATA.empty).buffer}
 }
 if(type==='blue')return {data:unpack(DATA.blue[k]||DATA.empty).buffer};
 if(type==='base')return {data:unpack(DATA.worldTiles[k]||DATA.empty).buffer};
 if(type==='font')return {data:k.startsWith('0-')?unpack(DATA.font).buffer:new ArrayBuffer(0)};
 if(type==='rain')return {data:unpack(DATA.rain[k]||DATA.empty).buffer};
 if(type==='streets'){
 if(DATA.tiles[k])return {data:await inflate(DATA.tiles[k])};
 if(!navigator.onLine)return {data:new ArrayBuffer(0)};
 try{
 if(!vectorURL)vectorURL=fetch('https://tiles.openfreemap.org/planet').then(r=>r.json()).then(d=>d.tiles[0]).catch(()=>{vectorURL=null;throw Error('connection')});
 const u=(await vectorURL).replace('{z}',p[0]).replace('{x}',p[1]).replace('{y}',p[2]);
 const r=await fetch(u,{signal:abort.signal});if(!r.ok)throw Error('map');
 return {data:await r.arrayBuffer()}
 }catch(e){if(!abort.signal.aborted)report('Outside saved tiles • connect to explore further');return {data:new ArrayBuffer(0)}}}
 throw Error('Missing map source')
});
const zoomStops=(...a)=>['interpolate',['linear'],['zoom'],...a];
const classification=['get','class'],inClasses=(...a)=>['in',classification,['literal',a]];
const height=['max',5,['to-number',['get','render_height'],5]];
const base=['max',0,['to-number',['get','render_min_height'],0]];
const vl=(id,type,layer,minzoom,paint,extra={})=>({id,type,source:'streets','source-layer':layer,minzoom,paint,...extra});
const english=['coalesce',['get','name:en'],['get','name_en'],['get','name_int'],['get','name'],''];
function label(id,layer,z,sz,filter,linear=false){
 return vl(id,'symbol',layer,z,{'text-color':'#364756','text-halo-color':'#ffffff','text-halo-width':1.65},
 {filter,layout:{'text-field':english,'text-font':['Noto Sans Regular'],'text-size':sz,'text-max-width':11,'symbol-placement':linear?'line':'point','text-padding':linear?2:6}})}
const streetWidth=zoomStops(8,.4,12,1.1,15,3,16,6,17,12,18,23,19,46,20,92),majorWidth=zoomStops(7,.4,11,1.6,14,4.2,17,13,20,52);
const major=inClasses('motorway','trunk','primary','secondary');
const sources={
 countries:{type:'geojson',data:{type:'FeatureCollection',features:DATA.countries.filter(c=>c[3]<=5&&c[0].length<=20).sort((a,b)=>a[3]-b[3]).map(([n,x,y,rank])=>dot([x,y],{n,rank}))}},
 lights:{type:'raster',tiles:['atlas://lights/{z}/{x}/{y}'],tileSize:256,minzoom:1,maxzoom:3},
 satellite:{type:'raster',tiles:['atlas://sat/{z}/{x}/{y}'],tileSize:256,maxzoom:13},
 blue:{type:'raster',tiles:['atlas://blue/{z}/{x}/{y}'],tileSize:256,minzoom:4,maxzoom:8},
 base:{type:'raster',tiles:['atlas://base/{z}/{x}/{y}'],tileSize:512,maxzoom:3},
 streets:{type:'vector',tiles:['atlas://streets/{z}/{x}/{y}'],minzoom:7,maxzoom:14},
 surface:{type:'raster',tiles:['atlas://ground/{z}/{x}/{y}'],bounds:[66.99,24.82,67.19,24.97],tileSize:256,minzoom:9,maxzoom:13},
 shadows:{type:'vector',tiles:['atlas://shadows/{z}/{x}/{y}'],minzoom:15,maxzoom:15,bounds:[67.012,24.84,67.18,24.96]},
 extra:{type:'vector',tiles:['atlas://roofs/{z}/{x}/{y}'],bounds:[67.012,24.84,67.18,24.96],minzoom:14,maxzoom:16},
 selected:{type:'geojson',data:blank},
 global:{type:'geojson',data:blank}
};
const layers=[
 {id:'ground',type:'background',paint:{'background-color':'#d7dbd7'}},
 {id:'earth',type:'raster',source:'base',maxzoom:10,paint:{'raster-fade-duration':0,'raster-opacity':zoomStops(7.8,1,9.25,0)}},
 {id:'blue',type:'raster',source:'blue',minzoom:3,maxzoom:10,paint:{'raster-fade-duration':170,'raster-opacity':zoomStops(3,0,4.4,1,7.8,1,9.25,0)}},
 {id:'citylights',type:'raster',source:'lights',layout:{visibility:'none'},maxzoom:10,paint:{'raster-opacity':zoomStops(0,.91,6,.92,9,0),'raster-fade-duration':200}},
 vl('landuse','fill','landuse',9,{'fill-color':['match',classification,['park','grass','pitch','cemetery','recreation_ground','garden','village_green'],'#96c497',['hospital','school','university'],'#eedbc2',['industrial','commercial','retail'],'#d9d7d5','#d3d1c6'],'fill-opacity':.88}),
 vl('green','fill','landcover',9,{'fill-color':'#93b997','fill-opacity':.87},{filter:inClasses('grass','wood','forest','farmland')}),
 vl('water','fill','water',7,{'fill-color':'#78bed7','fill-opacity':zoomStops(7,0,9,1)}),
 {id:'texture',type:'raster',source:'surface',minzoom:9,layout:{visibility:'none'},paint:{'raster-opacity':zoomStops(9,0,11,.45,14,.42,17,.23,20,.13),'raster-saturation':-.30,'raster-fade-duration':120}},
 {id:'sentinel',type:'raster',source:'satellite',minzoom:2,layout:{visibility:'none'},paint:{'raster-fade-duration':180,'raster-opacity':zoomStops(2,0,4,.92,14,.92,17,.4)}},
 vl('canals','line','waterway',10,{'line-color':'#67b3cf','line-width':zoomStops(10,.6,18,5)}),
 vl('curbs','line','transportation',15,{'line-color':'#eee7d9','line-width':zoomStops(15,5,17,16,19,60,20,116)},{filter:['!',inClasses('rail','path','service','track')]}),
 vl('ordinary','line','transportation',10,{'line-color':zoomStops(14,'#ffffff',16,'#777f85',18,'#525b64'),'line-width':streetWidth},{filter:['!',inClasses('rail','path','service','track','motorway','trunk','primary','secondary')]}),
 vl('small','line','transportation',14,{'line-color':zoomStops(14,'#f8f7f2',17,'#8d9290'),'line-width':zoomStops(14,.8,17,5,18,11,20,42)},{filter:inClasses('path','service','track')}),
 vl('big','line','transportation',8,{'line-color':zoomStops(14,'#f4b16a',16,'#6b7175'),'line-width':majorWidth},{filter:major}),
 vl('rail','line','transportation',10,{'line-color':'#938d85','line-width':2,'line-dasharray':[1.3,1]},{filter:inClasses('rail')}),
 vl('avenue-light','line','transportation',15,{'line-color':'#ffa448','line-opacity':.34,'line-blur':zoomStops(15,3,18,11,20,38),'line-width':zoomStops(15,6,18,32,20,118)},{filter:major,layout:{visibility:'none'}}),
 vl('lamps','line','transportation',16,{'line-color':'#ffcf83','line-opacity':.91,'line-width':zoomStops(16,.94,18,2.1,20,5.6),'line-offset':zoomStops(16,2.5,18,9,20,36),'line-dasharray':[1.6,26]},{filter:major,layout:{visibility:'none','line-cap':'round'}}),
 vl('median','line','transportation',16,{'line-color':'#e1dbce','line-width':zoomStops(16,.6,19,2.4),'line-offset':zoomStops(16,2.6,17,5.2,19,10.4,20,21)},{filter:major}),
 vl('dashes','line','transportation',16,{'line-color':'#f2e2b3','line-width':zoomStops(16,.7,19,2),'line-dasharray':[5,6]},{filter:inClasses('motorway','primary','secondary','tertiary','trunk')}),
 {id:'extra-shadow',source:'shadows','source-layer':'shade',type:'fill',minzoom:15,paint:{'fill-color':'#0b1d34','fill-antialias':false,'fill-opacity':zoomStops(15,0,16.25,.39)}},
 {id:'extra-hit',source:'extra','source-layer':'roofs',type:'fill',minzoom:14,paint:{'fill-opacity':0}},
 {id:'extra-buildings',source:'extra','source-layer':'roofs',type:'fill-extrusion',minzoom:14,paint:{'fill-extrusion-color':['interpolate',['linear'],['get','render_height'],3,'#dbcfba',9,'#efe5d2',16,'#c1d5d7'],'fill-extrusion-height':['get','render_height']}},
 vl('shade','fill','building',15,{'fill-color':'#1b2a37','fill-opacity':.1,'fill-translate':zoomStops(15,[ 'literal',[1,2]],18,['literal',[13,16]],20,['literal',[34,52]]),'fill-translate-anchor':'map'}),
 vl('hitbox','fill','building',13,{'fill-opacity':0,'fill-color':'#624638'}),
 vl('buildings','fill-extrusion','building',13,{'fill-extrusion-color':['interpolate',['linear'],height,5,'#f1eee6',18,'#d5e4e4',45,'#a8cbdb',110,'#6893ab'],'fill-extrusion-height':zoomStops(13,0,14.5,height),'fill-extrusion-base':zoomStops(13,0,14.5,base),'fill-extrusion-opacity':1},{filter:['!=',['get','hide_3d'],true]}),
 {id:'highlight',type:'fill-extrusion',source:'selected',paint:{'fill-extrusion-color':'#00a894','fill-extrusion-height':['get','h'],'fill-extrusion-opacity':.88},filter:['==',['geometry-type'],'Polygon']},
 {id:'trace',type:'line',source:'selected',paint:{'line-color':'#006d7b','line-width':3},filter:['!=',['geometry-type'],'Point']},
 {id:'corners',type:'circle',source:'selected',paint:{'circle-color':'#00c499','circle-radius':5,'circle-stroke-color':'white','circle-stroke-width':2},filter:['==',['geometry-type'],'Point']},
 {id:'countryNames',source:'countries',type:'symbol',maxzoom:7,layout:{'text-field':['get','n'],'text-font':['Noto Sans Regular'],'text-size':zoomStops(0,10,5,14),'text-letter-spacing':.16,'text-padding':20,'symbol-sort-key':['get','rank']},paint:{'text-color':'#ffebbf','text-halo-color':'#1b2638','text-halo-width':1.6}},
 {id:'worldlabels',source:'global',type:'symbol',minzoom:2.6,maxzoom:9,layout:{'text-field':['get','n'],'text-font':['Noto Sans Regular'],'text-size':zoomStops(1,12,6,15),'text-padding':15,'symbol-sort-key':['get','rank']},paint:{'text-color':'#fff','text-halo-color':'#193048','text-halo-width':1.7}},
 label('towns','place',8.6,zoomStops(9,15,15,21),inClasses('city','suburb','town','village')),
 label('districts','place',12,14,inClasses('neighbourhood','quarter','hamlet')),
 label('roadnames','transportation_name',12,zoomStops(12,11,17,14),['has','name'],true),
 label('shops','poi',15,12,inClasses('park','college','hospital','university','stadium','museum','school','attraction','monument','mall','supermarket','place_of_worship'))
];
for(let d=25;d<=29;d++){
 sources['rain'+d]={type:'raster',tiles:['atlas://rain/'+d+'/{z}/{x}/{y}'],tileSize:256,minzoom:2,maxzoom:4};
 layers.splice(layers.findIndex(l=>l.id==='countryNames'),0,{id:'rain'+d,type:'raster',source:'rain'+d,layout:{visibility:'none'},paint:{'raster-fade-duration':0,'raster-opacity':.84,'raster-opacity-transition':{duration:250}}})
}
// Building polygons in the embedded z14 tiles use a distinct source layer.
// Outside the offline pack, standard vector buildings continue through z20.
for(const id of ['shade','hitbox','buildings']){
 const k=layers.findIndex(v=>v.id===id),src=layers[k];
 layers.splice(k+1,0,{...src,id:'local-'+id,'source-layer':'footmap6',minzoom:Math.max(14,src.minzoom)})
}
const style={version:8,projection:{type:'globe'},glyphs:'atlas://font/{range}/{fontstack}',sources,layers,light:{anchor:'viewport',color:'#fffbf1',intensity:.45,position:[1.4,205,39]},sky:{'sky-color':'#071524','atmosphere-blend':zoomStops(0,1,4,1,7,0),'horizon-color':'#94cdef','sky-horizon-blend':.45,'fog-color':'#cbdae1','horizon-fog-blend':.45,'fog-ground-blend':.85}};
const home={center:[56,21],zoom:Math.max(.2,Math.log2(Math.min(innerHeight,innerWidth*.99)/510)+1.44),bearing:0,pitch:0};
const profiles={
 eco:{name:'Eco',still:.84,moving:.5,scale:.90,hz:24},
 laptop:{name:'Laptop',still:1.55,moving:.88,scale:1.12,hz:30},
 ultra:{name:'Detail',still:4.1,moving:3.0,scale:1.65,hz:60}
};
let quality='laptop',motion=false,resizingCanvas=false;
try{const saved=localStorage.getItem('earthscape6-mode');if(Object.hasOwn(profiles,saved))quality=saved}catch{}
const stats={vertices:0,calls:0,cache:0,triangles:0,buildings:0};
function profile(){return profiles[quality]}
function ratioFor(moving){
 const p=profile(),limit=(moving?p.moving:p.still)*1e6;
 return Math.max(.42,Math.min(devicePixelRatio,p.scale,Math.sqrt(limit/(innerWidth*innerHeight)),moving&&quality!=='ultra'?(quality==='eco'?.64:.8):Infinity))
}
function motionScale(on){
 motion=on;
 const next=ratioFor(on);
 if(Math.abs(map.getPixelRatio()-next)>.015){
  resizingCanvas=true;
  try{map.setPixelRatio(next)}finally{resizingCanvas=false}
 }
 if(!$('performance').hidden)graphicsValues();
}

const map=new maplibregl.Map({container:'map',style,...home,minZoom:0,maxZoom:20,maxPitch:72,pixelRatio:ratioFor(false),maxTileCacheSize:96,fadeDuration:130,attributionControl:false,canvasContextAttributes:{antialias:false,preserveDrawingBuffer:false}});
map.addControl(new maplibregl.ScaleControl({maxWidth:100,unit:'metric'}),'bottom-right');
map.on('error',e=>{console.warn(e.error?.message||e);if(e.sourceId==='satellite')report('Satellite unavailable. Use the saved map.');});
function visibility(id,b){const v=b?'visible':'none';if(map.getLayer(id)&&(map.getLayoutProperty(id,'visibility')||'visible')!==v)map.setLayoutProperty(id,'visibility',v)}
function update(){
 const busy=lab||weather||online||!!trip||!$('places').hidden;
 $('orbitBar').hidden=!touring||!!test||!$('performance').hidden;
 $('cityTools').hidden=busy||flightMode||map.getZoom()<14||!$('performance').hidden;
 $('shortcuts').hidden=busy||map.getZoom()<6||flightMode;
 $('satbar').hidden=!online||!$('places').hidden;
 $('zoom').style.visibility=innerWidth<590&&weather?'hidden':'visible';
 if(marker)marker.getElement().hidden=weather||lab||online||map.getZoom()<10||flightMode||!!picked;
 
 const c=map.getCenter(),z=map.getZoom(),iz=Math.max(0,Math.min(14,Math.floor(z))),n=2**iz;
 let x=Math.floor(((c.lng+180)%360+360)%360/360*n),y=Math.floor((1-Math.asinh(Math.tan(c.lat*Math.PI/180))/Math.PI)*n/2);
 const local=z<7||!!DATA.tiles[iz+'-'+x+'-'+y];
 $('orbit').hidden=z<14||lab;$('fa').hidden=z<16||map.getPitch()<4;
 $('coords').textContent=c.lat.toFixed(5)+'°, '+c.lng.toFixed(5)+'°   /   z '+z.toFixed(1);
 $('network').textContent=online?'EOxCloudless · 2024':weather?'IMERG · 2020':night?(z<8?'VIIRS · 2012':'Illustrative night'):local?(z>=14?(map.getPitch()<4?'Plan view':'Estimated 3D'):'Saved atlas'):(navigator.onLine?'Online map':'Offline edge');
 if(innerWidth<590&&z<4)$('zoom').classList.add('mini');else $('zoom').classList.remove('mini');
 if(online){let lev=Math.max(0,Math.min(13,Math.floor(z+1))),nn=2**lev;
 const key=[lev,Math.floor((c.lng+180)/360*nn),Math.floor((1-Math.asinh(Math.tan(c.lat*Math.PI/180))/Math.PI)*nn/2)].join('-');
 $('satState').textContent=DATA.sat[key]?'Saved mosaic · Karachi':DATA.guard[key]?'Saved · lower resolution':navigator.onLine?'Online coverage requested':'Outside saved mosaic'}
 $('hero').hidden=z>4.5||busy||flightMode;
  $('tilt').textContent=map.getPitch()>15?'2D':'3D';
 $('north').style.transform='rotate('+(-map.getBearing())+'deg)';
 $('place').hidden=!active||busy||z<9||flightMode||!!picked;
 $('roofInspect').hidden=!picked||busy||z<14;
 $('spin').hidden=z<14; $('pick').hidden=z<13;
}
function selectSite(name,coord){
 clearPick();active=name;inspectAt(coord,name);previewAt(coord);
 $('placeType').textContent=name.startsWith('Commecs')?'BLOCK 13  /  ST-9':name.startsWith('Block')?'GULISTAN-E-JAUHAR':'EXPLORE  /  '+coord[1].toFixed(4)+'°';if(name==='Jauhar Chowrangi')$('placeType').textContent='ZIA MOHEYDDIN FLYOVER';
 for(const b of $('shortcuts').children)b.classList.toggle('here',name===b.textContent||name.startsWith(b.textContent+' ·'));
 $('where').textContent=name.split(' · Block 13')[0];
 $('check').href='https://www.google.com/maps/@?api=1&map_action=map&center='+coord[1]+'%2C'+coord[0]+'&zoom=19&basemap=satellite';
 if(marker)marker.remove();
 if(!name.match(/°/))$('search').value='';let el=document.createElement('div');el.className=name.startsWith('Commecs')?'pinpoint campusTag':'pinpoint';marker=new maplibregl.Marker({element:el}).setLngLat(coord).addTo(map)
}
let flight=0;
function cancelTrip(){const wasActive=flight||flightMode;cancelAnimationFrame(flight);flight=0;flightMode=false;if(wasActive){if(!trip)motionScale(false);update()}}
for(const e of ['pointerdown','wheel','keydown'])document.addEventListener(e,ev=>{if(!ev.target.closest?.('#tourBar')&&!(e==='keydown'&&['h','n','l'].includes(ev.key.toLowerCase())))cancelTrip()},{capture:true,passive:true});
function descend(coord,z,pitch){
 cancelTrip();map.stop();
 const start=map.getCenter(),z0=map.getZoom(),b0=map.getBearing(),p0=map.getPitch();
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){map.jumpTo({center:coord,zoom:z,pitch,bearing:pitch?(coord[0]===site.xy[0]?154:coord[0]===67.12567?-48:-24):0});return}
 motionScale(true);const lngDelta=(coord[0]-start.lng+540)%360-180;
 let elapsed=0,prevStep=0,prev=performance.now();
 const ease=t=>t*t*(3-2*t);flightMode=true;update();
 function step(now){
 if(trip?.paused||document.hidden){prev=now;flight=requestAnimationFrame(step);return}
 elapsed+=Math.min(140,Math.max(0,now-prev));prev=now;
 if(now-prevStep<1000/profile().hz-1){flight=requestAnimationFrame(step);return}prevStep=now;flightMode=true;const t=Math.min(1,elapsed/4600),k=ease(t),v=1-Math.pow(1-t,7),a=ease(Math.max(0,(t-.58)/.42));
 map.jumpTo({center:[start.lng+lngDelta*v,start.lat+(coord[1]-start.lat)*v],zoom:z0+(z-z0)*k,pitch:p0*(1-k)+pitch*a,bearing:b0*(1-k)+(pitch?(coord[0]===site.xy[0]?154:coord[0]===67.12567?-48:-24):0)*a});
 flight=t<1?requestAnimationFrame(step):0;if(!flight){flightMode=false;if(!trip)motionScale(false);update()}
 }
 flight=requestAnimationFrame(step)
}

function toPlace(name,coord,z=16.5,pitch=56){halt();cancelTrip();closePlaces();if(online)toggleSat(false,false);
 if(name.startsWith('Commecs')){z=17.7;pitch=51}
 if(name==='Safari Park')pitch=45;if(name==='Jauhar Chowrangi'){pitch=62;z=18.04};
 
 setWeather(false);if(lab)setLab(false);
 selectSite(name,coord);$('results').hidden=true;$('search').blur();
 const delta=Math.abs(z-map.getZoom());
 if(delta>6&&map.getZoom()<5){descend(coord,z,pitch);return}
 map.stop();motionScale(true);map.flyTo({center:coord,zoom:z,bearing:pitch?(coord[0]===site.xy[0]?154:coord[0]===67.12567?-48:-24):0,pitch,duration:delta>6?4400:1850,curve:1.26});if(!map.isMoving()&&!trip)motionScale(false);update()
}
const jauhar=()=>toPlace(site.name,site.xy,17.5,57);
ctrl('focus',()=>showPlaces($('places').hidden));ctrl('go',jauhar);
ctrl('earth',()=>{$('search').value='';stopTour();halt();cancelTrip();clearPick();closePlaces();setWeather(false);toggleSat(false,false);setLab(false);active=null;marker?.remove();map.stop().flyTo({...home,duration:2800});update()});
ctrl('plus',()=>map.zoomIn());ctrl('minus',()=>map.zoomOut());
ctrl('tilt',()=>{if(draw)return msg('Finish tracing first');if(picked){clearPick();update()}map.easeTo({pitch:map.getPitch()>15?0:58,duration:700})});
ctrl('north',()=>map.resetNorth());ctrl('full',()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>msg('Use F11 for fullscreen')));
ctrl('info',()=>$('about').showModal());ctrl('closeInfo',()=>$('about').close());
let movedAt=0;
map.on('move',()=>{if(rescue)return;if(touring){$('north').style.transform='rotate('+(-map.getBearing())+'deg)';return}if(picked&&map.getZoom()<14)clearPick();const now=performance.now();if(now-movedAt>=90){movedAt=now;update()}});
map.on('moveend',()=>{if(rescue)return;if(!touring&&!trip&&!flightMode&&!resizingCanvas){if(motion)motionScale(false);update()}});
map.on('resize',()=>{home.zoom=Math.max(.2,Math.log2(Math.min(innerHeight,innerWidth*.99)/510)+1.44);update()});map.on('pitch',adjustFlat);
 let touring=false,lastTime=0,anim=0,deadline=0;
 function halt(){if(touring)motionScale(false);$('spin').textContent='Orbit';touring=false;cancelAnimationFrame(anim);$('orbit').setAttribute('aria-pressed','false');$('orbit').textContent='Orbit';$('orbitBar').hidden=true}
 function orbit(t){
 if(!touring)return;
 const period=1000/profile().hz;if(t+1<deadline){anim=requestAnimationFrame(orbit);return}
 const dt=Math.min(100,t-lastTime);lastTime=t;deadline+=period;if(deadline<t)deadline=t+period;
 map.setBearing(map.getBearing()+dt*.006*(test?1:spinRate));anim=requestAnimationFrame(orbit)
 }
 ctrl('orbit',()=>{if(touring){halt();return}
 if(lab||draw)return msg('Close Roof lab to orbit');if(map.getZoom()<14){msg('Fly to a neighbourhood first');return}
 map.stop();touring=true;motionScale(true);if(map.getPitch()<25)map.setPitch(54);lastTime=performance.now();deadline=lastTime+1000/profile().hz;update();
 $('spin').textContent='Stop';$('orbit').textContent='Stop';$('orbit').setAttribute('aria-pressed','true');anim=requestAnimationFrame(orbit)});
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#orbit,#spin,#runTest,#zen,#restore,#orbitBar,#cityTools,#night,#tune,#performance,#fa')&&touring)halt()},true);
 document.addEventListener('wheel',halt,{passive:true});document.addEventListener('keydown',e=>{if(!['h','H','n','N','l','L','o','O','Escape'].includes(e.key)&&!e.target.closest('#orbitBar'))halt()});
 
map.on('load',async()=>{
 initAtlas();addDetail().then(()=>{streetReady=true;Photon.ready();if(active&&marker)inspectAt(marker.getLngLat().toArray(),active);map.triggerRepaint()}).catch(err=>(console.warn(err),msg('Basic buildings active. Reload to recover 3D details.',8000)));
 const [cities,poi]=await Promise.all([decode(DATA.cities),decode(DATA.poi)]);
 world=cities;lookup=DATA.shortcuts.map(([n,x,y,z])=>[n,x,y,'Featured · Karachi',0,0,n.toLowerCase().replace(/[^a-z0-9]/g,'').replace('johar','jauhar'),z]).concat(poi,cities);
 map.getSource('global').setData({type:'FeatureCollection',features:cities.filter(c=>c[4]>=1000000||c[5]).map((c,i)=>dot(c.slice(1,3),{n:c[0],rank:i}))});
 update()
});
const pinHome=document.createElement('button');pinHome.className='jauh';pinHome.textContent='Karachi  ↗';pinHome.onclick=e=>{e.stopPropagation();jauhar()};const cityPin=new maplibregl.Marker({element:pinHome,anchor:'left'}).setLngLat(site.xy).addTo(map);map.on('move',()=>{if(rescue)return;if(!touring)pinHome.hidden=map.getZoom()>10||weather||online||flightMode||!!trip});
for(const i of [0,4,5,2,3,7,6,8,1]){
 const [name,x,y,z]=DATA.shortcuts[i];const b=document.createElement('button');b.textContent=name;b.onclick=()=>toPlace(name,[x,y],z,z>=15?54:0);$('shortcuts').append(b)
}
let cursor=-1;
$('search').oninput=()=>{
 cursor=-1;let q=$('search').value.trim().toLowerCase(),d=$('results');d.replaceChildren();d.hidden=!q;if(!q)return;
 let key=q.replace(/[^a-z0-9]/g,'').replace('johar','jauhar');
 const ll=q.split(',').map(Number),coords=ll.length===2&&q.split(',').every(a=>a.trim())&&Math.abs(ll[0])<=85&&Math.abs(ll[1])<=180;
 let a=coords?[[q,ll[1],ll[0],'Coordinates']]:key?lookup.filter(r=>r[6].includes(key)).sort((a,b)=>(a[6].indexOf(key)-b[6].indexOf(key))||a[6].length-b[6].length).slice(0,8):[];
 const used=new Set();for(const r of a){if(used.has(r[0]))continue;used.add(r[0]);
 const b=document.createElement('button'),s=document.createElement('small');b.textContent=r[0];s.textContent=r[3];b.append(s);
 b.onclick=()=>{const city=r.length>4&&r[4]>0;toPlace(r[0],r.slice(1,3),r[7]|| (city?11.5:16.8),city||r[7]<14?0:52);$('search').value=r[0]};d.append(b)}
 if(!a.length)d.textContent='Try Jauhar, a city or lat, lon.'
};
$('search').onkeydown=e=>{
 const buttons=[...$('results').querySelectorAll('button')];if(!buttons.length||$('results').hidden)return;
 if(e.key==='Enter')buttons[Math.max(0,cursor)].click();
 if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();cursor=(cursor+(e.key==='ArrowUp'?-1:1)+buttons.length)%buttons.length;buttons.forEach((b,i)=>b.classList.toggle('chosen',i===cursor));buttons[cursor].scrollIntoView({block:'nearest'})}
};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.search'))$('results').hidden=true});
const originalCredit=$('credit').innerHTML;
function ringArea(r){
 const cos=Math.cos(r[0][1]*Math.PI/180),m=Math.PI*6371008.8/180;
 let a=0;
 for(let i=1;i<r.length-1;i++){let x=r[i],y=r[i+1];a+=(x[0]-r[0][0])*(y[1]-r[0][1])-(x[1]-r[0][1])*(y[0]-r[0][0])}
 return Math.abs(a)*cos*m*m/2
}
function inside(p,r){
 let within=false;
 for(let i=0,j=r.length-1;i<r.length;j=i++){
 const [x,y]=r[i],[a,b]=r[j];if((y>p[1])!==(b>p[1])&&p[0]<(a-x)*(p[1]-y)/(b-y)+x)within=!within}
 return within
}
function selfCross(r){
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 for(let i=0;i<r.length-1;i++)for(let j=i+2;j<r.length-1;j++){
 if(i===0&&j===r.length-2)continue;
 const a=r[i],b=r[i+1],c=r[j],d=r[j+1];
 if([0,1].some(k=>Math.max(a[k],b[k])<Math.min(c[k],d[k])||Math.max(c[k],d[k])<Math.min(a[k],b[k])))continue;
 if(cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0)return true}
 return false
}
function result(){
 const rain=mm(),cap=+$('tank').value,v=area*rain*(+$('ratio').value/100),held=Math.min(cap,v);
 $('depth').textContent=rain+' mm';$('capacity').textContent=litres(cap);
 $('area').textContent=area?'APPROX. '+area.toLocaleString('en-US',{maximumFractionDigits:1})+' m²':'NO ROOF SELECTED';
 $('yield').textContent=area?litres(v):'—';$('kept').textContent=area?litres(held):'—';$('spill').textContent=area?litres(v-held):'—';
 displayStudy(v,held);$('finish').disabled=points.length<3||!draw;$('undo').disabled=!points.length||!draw;$('draw').textContent=draw?'Cancel':'Trace roof';
}
function mark(features){map.getSource('selected')?.setData({type:'FeatureCollection',features});result()}
function reset(){
 $('lab').classList.remove('compact');
 area=0;points=[];draw=false;roofSource='';roofCentre=null;map.getCanvas().style.cursor='';mark([]);
 $('guide').textContent='Select a building in plan view, or trace a roof. Scroll to zoom.'
}
function setLab(b){if(b){rememberView();clearPick();$('lab').classList.remove('compact');closePlaces();halt();if(online)toggleSat(false,false)}
 lab=b;$('lab').hidden=!b;$('measure').setAttribute('aria-pressed',b);
 if(!b){reset()}else{
 if(weather)setWeather(false);map.stop();
 const opts=map.getZoom()<14?{center:site.xy,zoom:17.5}:{zoom:Math.max(map.getZoom(),16.8)};
 map.flyTo({...opts,pitch:0,bearing:0,duration:1550});reset()
 }update()
}
function applyRing(poly,h=11,source='Traced outline'){
 const a=ringArea(poly[0])-poly.slice(1).reduce((s,r)=>s+ringArea(r),0);
 if(!Number.isFinite(a)||a<1||a>2e6){msg('Select a smaller, closed building outline.');return}
 $('lab').classList.remove('compact');roofSource=source;roofCentre=poly[0].slice(0,-1).reduce((q,p)=>q.map((x,i)=>x+p[i]/(poly[0].length-1)),[0,0]);area=a;draw=false;points=[];map.getCanvas().style.cursor='';
 mark([{type:'Feature',properties:{h},geometry:{type:'Polygon',coordinates:poly}}]);
 $('guide').textContent='Teal marks your roof. Adjust rain and storage or save a comparison.'
}
function trace(){let features=points.map(p=>dot(p));if(points.length>1)features.push({type:'Feature',geometry:{type:'LineString',coordinates:points},properties:{}});mark(features)}
ctrl('draw',()=>{let b=!draw;reset();draw=b;if(b){$('lab').classList.add('compact');map.easeTo({pitch:0,duration:300});map.getCanvas().style.cursor='crosshair';$('guide').textContent='Click roof corners in order, then Finish. Use Undo to remove a point.'}result()});
ctrl('clear',reset);ctrl('undo',()=>{points.pop();trace()});
ctrl('finish',()=>{if(points.length<3)return;if(points.length>3&&map.project(points[0]).dist(map.project(points.at(-1)))<4)points.pop();const r=[...points,points[0]];if(selfCross(r)){msg('Outline crosses itself. Undo the last point.');return}applyRing([r])});
ctrl('measure',()=>lab?leaveLab():picked?openPicked():setLab(true));ctrl('closeLab',leaveLab);
for(const [name,rain] of DATA.stations)$('station').add(new Option(name+' · '+rain+' mm',name));
$('station').add(new Option('Custom rain','custom'));$('station').value='North Karachi';
$('station').onchange=()=>{let r=DATA.stations.find(a=>a[0]===$('station').value);if(r)$('mm').value=r[1];result()};
$('mm').oninput=()=>{$('station').value='custom';result()};$('tank').oninput=result;
map.on('click',e=>{if(rescue){Photon.click(e);return}
 const pt=e.lngLat.toArray();
 if(weather){sampleAt(pt);return}
 if(online||trip||document.body.classList.contains('zen'))return;
 if(!$('places').hidden){closePlaces();return}
 if(!lab&&map.getPitch()>=4&&map.getZoom()>=16){
  const hit=roofAtScreen(e.point);
  if(hit){inspectRoof(hit);return}
  if(picked){clearPick();update();return}
 }
 if(!lab&&(map.getPitch()>=4||map.getZoom()<14)){if(map.getZoom()>=13){selectSite(pt[1].toFixed(5)+'°, '+pt[0].toFixed(5)+'°',pt);update()}return}
 if(map.getPitch()>=4){map.easeTo({pitch:0,duration:400});msg('Select again in plan view');return}
 if(draw){if(map.getZoom()<14){msg('Zoom closer to trace a roof');return}points.push(pt);trace();return}
 if(map.getZoom()<13){if(lab)msg('Zoom closer to select a building');return}
 if(picked){clearPick();update()}
 let click=e.point;
 const a=map.queryRenderedFeatures(click,{layers:['hitbox','local-hitbox','extra-hit']});
 for(const f of a){
 const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
 for(let poly of polys)if(inside(pt,poly[0])&&!poly.slice(1).some(r=>inside(pt,r))){
 if(!lab){rememberView();clearPick();$('lab').classList.remove('compact');lab=true;$('lab').hidden=false;$('measure').setAttribute('aria-pressed','true');update()}
 const full=f.layer.id==='extra-hit'?indexRoofs[f.properties.uid]:null;
 applyRing(full||poly,Math.max(5,Number(f.properties.render_height)||5)+2.2,full?('Open Buildings'+(estimatedHeights[f.properties.uid]?' · estimated height '+estimatedHeights[f.properties.uid]+' m':' · height unavailable')):'OpenStreetMap · mapped outline');return
 }}
 if(lab){if(map.getPitch()>10){map.easeTo({pitch:0,duration:450});msg('Tap the roof again in plan view')}else msg('No outline here. Try Trace roof.')}
 else{selectSite(pt[1].toFixed(5)+'°, '+pt[0].toFixed(5)+'°',pt);update()}
});

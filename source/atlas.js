const glyph={
 globe:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20M4 6q8 5 16 0M4 18q8-5 16 0',
 pin:'M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0M15 10a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
 layers:'m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
 moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
 rain:'M5 15a5 5 0 1 1 2-10 6 6 0 0 1 11 3 4 4 0 0 1 1 8M10 13l-2 5m7-5-3 8m6-2-1 3',
 roof:'M2 11 12 3l10 8M5 10v10h14V10M9 20v-7h6v7',
 cube:'M12 2 2 7v10l10 5 10-5V7ZM2 7l10 5 10-5M12 12v10',
 full:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
 north:'M12 2 4 21l8-5 8 5Z M12 2v14',
 play:'M6 4 20 12 6 20Z',flight:'M3 11 21 3l-8 18-2-8Z M11 13 21 3',
 download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5'
};
function icon(b,id){b.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+glyph[id]+'"/></svg>')}
document.querySelectorAll('[data-icon]').forEach(b=>icon(b,b.dataset.icon));
let flat=false;
function adjustFlat(){
 const next=map.getPitch()<4;
 if(flat===next)return;flat=next;
 for(const id of ['shade','local-shade','extra-shadow','buildings','local-buildings','extra-buildings'])visibility(id,!flat);
 for(const id of ['hitbox','local-hitbox','extra-hit'])paint(id,'fill-opacity',flat?.65:0);
 for(const id of ['roof-outline','local-outline','extra-outline'])visibility(id,flat)
}
function initAtlas(){
 for(const [key,id] of [['roof-outline','hitbox'],['local-outline','local-hitbox'],['extra-outline','extra-hit']]){
  const src=layers.find(l=>l.id===id);
  map.addLayer({...src,id:key,type:'line',paint:{'line-color':'#457477','line-width':zoomStops(13,.4,18,1.6),'line-opacity':.8}},'highlight');
 }
 flat=map.getPitch()>=4;adjustFlat();toggleNight(night);
}
const nightPaint={ground:['background-color','#101f30'],landuse:['fill-color','#162432'],green:['fill-color','#164543'],water:['fill-color','#09203c'],canals:['line-color','#195072'],curbs:['line-color','#415363'],ordinary:['line-color','#24303f'],small:['line-color','#233143'],big:['line-color','#624c39'],median:['line-color','#ffba69'],dashes:['line-color','#ffe6a8'],'local-buildings':['fill-extrusion-color','#3c526b'],buildings:['fill-extrusion-color','#3c526b'],'extra-buildings':['fill-extrusion-color','#41566d']};
function paint(id,k,v){if(map.getLayer(id))map.setPaintProperty(id,k,v===undefined?layers.find(l=>l.id===id).paint[k]:v)}
function toggleNight(on){
 night=on;surfaceStyle();document.body.classList.toggle('dark',night);paint('extra-shadow','fill-opacity',on?.115:undefined);$('night').setAttribute('aria-pressed',on);visibility('citylights',on);visibility('avenue-light',on);visibility('lamps',on);
 for(const [id,[key,val]] of Object.entries(nightPaint))paint(id,key,on?val:undefined);
 for(const id of ['towns','districts','roadnames','shops']){
  paint(id,'text-color',on?'#d1e5f2':undefined);paint(id,'text-halo-color',on?'#071828':undefined)
 }
 for(const id of ['hitbox','local-hitbox','extra-hit'])paint(id,'fill-color',night?'#59829b':'#ebd8bb');
 for(const id of ['blue','earth'])paint(id,'raster-brightness-max',on?.34:1);
 update();map.triggerRepaint()
}
ctrl('night',()=>{if(online){toggleSat(false,false);toggleNight(true)}else toggleNight(!night)});
function closePlaces(){$('places').hidden=true;$('focus').setAttribute('aria-pressed','false');update()}
function showPlaces(b){if(!b)return closePlaces();clearPick();if(lab)setLab(false);if(weather)setWeather(false);if(online)toggleSat(false,false);$('places').hidden=false;$('focus').setAttribute('aria-pressed','true');update()}
ctrl('closePlaces',closePlaces);
function visit(i){const [name,x,y,z]=DATA.shortcuts[i];toPlace(name,[x,y],z,z>=15?53:0)}
for(const i of [0,4,5,7,6,8,1,2,3,9,10,15,11,12,13,14]){
 const [name,x,y,z]=DATA.shortcuts[i],b=document.createElement('button');b.textContent=name;icon(b,i===0||i===5?'roof':'pin');
 const s=document.createElement('small');s.textContent=i===0?'ST-9':i===1?'City':Math.round(Math.hypot((x-site.xy[0])*101,(y-site.xy[1])*111)*10)/10+' km';
 s.title='Approximate direct distance from Commecs';b.append(s);b.onclick=()=>visit(i);$('list').append(b)
}
ctrl('closePlace',()=>{for(const btn of $('shortcuts').children)btn.classList.remove('here');active=null;marker?.remove();update()});
ctrl('pick',()=>setLab(true));
ctrl('spin',()=>{if(touring)halt();else $('orbit').click()});
const itinerary=[0,4,5,7,2];
function stopTour(){
 if(!trip)return;cancelAnimationFrame(trip.frame);trip=null;motionScale(false);$('tourBar').hidden=true;cancelTrip();map.stop();update()
}
function nextStop(){
 if(!trip)return;
 trip.held=null;trip.delta=0;
 if(++trip.i===itinerary.length){stopTour();return}
 visit(itinerary[trip.i]);trip.ms=0;
 $('prevTour').disabled=trip.i===0;
 if(trip.paused){cancelTrip();map.stop();const [n,x,y,z]=DATA.shortcuts[itinerary[trip.i]];map.jumpTo({center:[x,y],zoom:trip.i===1?18.04:z,bearing:trip.i===0?154:trip.i===1?-48:-24,pitch:[51,62,53,45,53][trip.i]})}
 trip.last=performance.now();
 $('progress').style.width='0%';$('tourText').textContent=(trip.i+1)+' / 5   ·   '+DATA.shortcuts[itinerary[trip.i]][0];
 $('nextTour').textContent=trip.i===4?'End':'Next →';
}
function tickTour(now){
 if(!trip)return;
 const dt=Math.max(0,Math.min(200,now-trip.last));trip.last=now;
 if(!document.hidden&&!trip.paused&&!flight&&!map.isMoving()){
  trip.ms+=dt;trip.delta+=dt;if(trip.delta>=1000/profile().hz-1){if(!reduce.matches)map.setBearing(map.getBearing()+trip.delta*.005);trip.delta=0}
  $('progress').style.width=Math.min(100,trip.ms/80)+'%';
  if(trip.ms>=8000)nextStop()
 }
 if(trip)trip.frame=requestAnimationFrame(tickTour)
}
function startTour(){clearPick();halt();stopTour();motionScale(true);trip={i:-1,paused:false,delta:0};$('pauseTour').textContent='Pause';$('tourBar').hidden=false;nextStop();tickTour(performance.now())}
ctrl('tour',startTour);ctrl('watch',startTour);ctrl('nextTour',nextStop);ctrl('endTour',stopTour);
ctrl('pauseTour',()=>{trip.paused=!trip.paused;
 if(trip.paused&&map.isMoving()&&!flight){trip.held=itinerary[trip.i];map.stop()}
 if(!trip.paused&&trip.held!=null){const i=trip.held;trip.held=null;visit(i)}
 $('pauseTour').textContent=trip.paused?'Resume':'Pause'});
for(const ev of ['pointerdown','wheel','keydown'])document.addEventListener(ev,e=>{if(trip&&!e.target.closest('#tourBar')&&!(ev==='keydown'&&['h','n','l'].includes(e.key.toLowerCase())))stopTour()},{capture:true,passive:true});
document.addEventListener('keydown',e=>{if(rescue)return;
 if(document.body.classList.contains('zen'))return;
 if(e.key==='/'&&!['INPUT','SELECT'].includes(e.target.tagName)){e.preventDefault();$('search').focus()}
 if(e.key==='Escape'){
  if($('about').open||!$('performance').hidden||document.body.classList.contains('zen'))return;
  if(!$('results').hidden){$('results').hidden=true;$('search').blur();return}
  if(!$('places').hidden)closePlaces();else if(weather)setWeather(false,true);else if(online)toggleSat(false,true);else if(lab)leaveLab();else if(picked){clearPick();update()}else if(touring)halt();else $('closePlace').click()
 }
});
function blend(){
 const a=+$('blend').value/100;
 paint('sentinel','raster-opacity',zoomStops(2,0,4,a,13,a,17,a*.48));
 for(const k of ['ordinary','small','curbs','big','median','dashes','rail'])paint(k,'line-opacity',online?zoomStops(8,1-a,13,1-a*.78,16,1):1)
}
let wasNight=false;
function toggleSat(b,restore=true){
 if(b===online)return;
 if(b){
  clearPick();halt();closePlaces();if(weather)setWeather(false,false);if(lab)setLab(false);wasNight=night;if(night)toggleNight(false);
  satView=pose()
 }
 online=b;surfaceStyle();visibility('sentinel',b);$('sat').setAttribute('aria-pressed',b);blend();
 $('credit').innerHTML=originalCredit+(b?' · <a target="_blank" href="https://cloudless.eox.at/">EOxCloudless · EOX IT Services GmbH · modified Copernicus Sentinel 2024 · CC BY-NC-SA 4.0</a>':'');
 if(b)map.flyTo({center:map.getZoom()<8?site.xy:map.getCenter(),zoom:13.05,pitch:0,bearing:0,duration:1800});
 else {if(wasNight)toggleNight(true);if(restore&&satView)map.flyTo({...satView,duration:1400})}
 update()
}
ctrl('sat',()=>toggleSat(!online));ctrl('backSat',()=>toggleSat(false));$('blend').oninput=blend;
const images=new Map();
async function imageFor(key,raw){
 if(!images.has(key)){
  const im=new Image();im.src='data:image/png;base64,'+raw;
  images.set(key,im.decode().then(()=>im))
 }
 return images.get(key)
}
let rainPin,sample=[67.13,24.9113],probeID=0;
async function sampleAt(pt){
 const i=++probeID;sample=pt;$('probe').textContent='Reading the regional image…';if(!rainPin){const target=document.createElement('div');target.className='target';rainPin=new maplibregl.Marker({element:target})}rainPin.setLngLat(pt).addTo(map);
 let [lon,lat]=pt;lon=((lon+540)%360)-180;
 const x=Math.floor(((lon+180)/360*64-42)*256),y=Math.floor(((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*32-25)*256);
 if(x<0||x>=1024||y<0||y>=1024){$('probe').textContent='Choose Sindh, then tap the map to inspect a regional rate.';return}
 const c=document.createElement('canvas');c.width=c.height=1;const ctx=c.getContext('2d');
 ctx.drawImage(await imageFor('sample'+day,DATA.region[day]),x,y,1,1,0,0,1,1);
 if(i!==probeID)return;
 const [r,g,b,a]=ctx.getImageData(0,0,1,1).data,bin=DATA.rates[[r,g,b].join(',')];
 const place=pt[0]===67.13&&pt[1]===24.9113?'Karachi region':lat.toFixed(2)+'°, '+lon.toFixed(2)+'°';
 $('probe').textContent=place+' · '+(a&&bin?bin+' mm/h':'Below display threshold or unavailable')
}
function setDay(d){
 day=d;$('storm').textContent=d+' August';
 for(let v=25;v<=29;v++){
  visibility('rain'+v,weather);paint('rain'+v,'raster-opacity',weather&&day===v?Number($('opacity').value)/100:0);
  $('day'+v).setAttribute('aria-pressed',v===day)
 }
 if(weather)sampleAt(sample)
}
function stop(){clearInterval(playing);playing=false;$('play').textContent='Play'}
function setWeather(b,restore=false){
 if(b===weather)return;
 if(b){clearPick();for(const d of [day,25,26,27,28,29])imageFor('sample'+d,DATA.region[d]);closePlaces();halt();if(online)toggleSat(false,false);if(lab)setLab(false);rainView=pose();sample=[67.13,24.9113]}
 if(!b)rainPin?.remove();weather=b;pinHome.hidden=map.getZoom()>10||weather;stop();$('time').hidden=!b;$('weather').setAttribute('aria-pressed',b);setDay(day);
 if(b)$('region').click();else if(restore&&rainView)map.flyTo({...rainView,duration:1600});
 update()
}
for(let d=25;d<=29;d++){const b=document.createElement('button');b.id='day'+d;b.textContent=d;b.title=d+' August 2020';b.onclick=()=>{stop();setDay(d)};$('days').append(b)}
ctrl('play',()=>{if(playing)stop();else{playing=setInterval(()=>setDay(day===29?25:day+1),1800);$('play').textContent='Pause'}});
ctrl('region',()=>{sampleAt([67.13,24.9113]);map.flyTo({center:[67.9,24.1],zoom:5.65,bearing:0,pitch:0,duration:1600})});
ctrl('world',()=>{map.flyTo({...home,zoom:Math.max(1.25,home.zoom),duration:1600})});
ctrl('weather',()=>setWeather(!weather,true));ctrl('closeTime',()=>setWeather(false,true));$('opacity').oninput=()=>setDay(day);
map.on('zoomend',()=>{if(weather&&map.getZoom()>7){setWeather(false);msg('Regional overlay hidden at street scale')}});
function snapshot(){
 const runoff=area*mm()*+$('ratio').value/100,cap=+$('tank').value;
 return [roofCentre?.[1],roofCentre?.[0],roofSource,area,mm(),+$('ratio').value,cap,runoff,Math.min(cap,runoff),Math.max(0,runoff-cap),$('station').value]
}
function displayStudy(v,held){
 $('origin').textContent=roofSource||'Estimated roof runoff';$('coefficient').textContent=$('ratio').value+'%';
 $('bar').firstElementChild.style.width=v?100*held/v+'%':'0%';
 $('save').disabled=!area&&!saved;$('download').disabled=!area;$('save').textContent=saved?'Clear A':'Save A';
 $('compare').hidden=!saved;
 if(saved)$('compare').textContent='A captured '+litres(saved[8])+(area?' · B captures '+litres(Math.abs(held-saved[8]))+(held>=saved[8]?' more':' less'):' · Choose another roof for B.')
}
ctrl('save',()=>{saved=saved?null:snapshot();result()});$('ratio').oninput=result;
ctrl('download',()=>{
 const rows=[['Case','Latitude','Longitude','Outline','Area_m2','Rain_mm_24h','Coefficient_pct','Capacity_L','Runoff_L','Captured_L','Overflow_L','Scenario'],...(saved?[['A',...saved]]:[]),[saved?'B':'Current',...snapshot()]];
 const csv=rows.map(row=>row.map(v=>typeof v==='number'?Number(v.toFixed(6)):'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='EarthScape-Roof.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
});
result();update();
function inspectAt(coord,name){
 const el=$('inspect');el.hidden=true;$('heightInfo').textContent='';
 if(!streetReady||Math.abs(coord[0]-67.1)>.12||Math.abs(coord[1]-24.91)>.09||name==='Karachi')return;
 // Count representative vertices, not cadastral parcels. Excludes the OSM layer.
 let n=0;const heights=[];
 for(let i=0;i<indexRoofs.length;i++){const rings=indexRoofs[i];
  const [x,y]=rings[0][0];
  if(((x-coord[0])*101000)**2+((y-coord[1])*111200)**2<300**2){n++;if(estimatedHeights[i])heights.push(estimatedHeights[i])}
 }
 if(n){el.textContent=fmt(n)+' satellite outlines · ~300 m';el.hidden=false}
 if(heights.length>4){heights.sort((a,b)=>a-b);$('heightInfo').textContent='Median height '+(0.5*(heights[Math.floor((heights.length-1)/2)]+heights[Math.floor(heights.length/2)])).toFixed(1)+' m · '+heights.length+' estimates'}
}
ctrl('collapse',()=>{$('lab').classList.toggle('compact')});
new MutationObserver(()=>$('collapse').textContent=$('lab').classList.contains('compact')?'Expand':'Fold').observe($('lab'),{attributes:true,attributeFilter:['class']})

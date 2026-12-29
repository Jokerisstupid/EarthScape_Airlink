// Camera and roof inspection. A selection is independent of the place bookmark.
function clearPick(){
 if(!picked)return;
 picked=null;
 map.getSource('selected')?.setData(blank);
 $('roofInspect').hidden=true;
}
function rememberView(){returnView=pose()}
function leaveLab(){
 const old=returnView;returnView=null;setLab(false);
 if(old)map.stop().easeTo({...old,duration:850})
}
function roofName(hit){
 return hit.uid<0?'OSM · display outline':estimatedHeights[hit.uid]?'Open Buildings · modelled height':'Open Buildings · assumed height'
}
function inspectRoof(hit){
 halt();picked=hit;
 const poly=hit.poly;
 const size=ringArea(poly[0])-poly.slice(1).reduce((n,r)=>n+ringArea(r),0);
 $('outlineSize').textContent=size.toLocaleString('en-US',{maximumFractionDigits:1})+' m²';
 $('roofHeight').textContent=hit.h.toFixed(1)+' m';
 $('footprintSource').textContent=roofName(hit);
 $('quickYield').textContent=litres(size*mm()*+$('ratio').value/100);
 $('quickRain').textContent=mm()+' mm of rain · '+$('ratio').value+'% runoff';
 map.getSource('selected').setData({type:'Feature',properties:{h:hit.h+2.35},geometry:{type:'Polygon',coordinates:poly}});
 update()
}
function openPicked(){
 const hit=picked;if(!hit)return;
 setLab(true);
 applyRing(hit.poly,hit.h+2.35,roofName(hit));
 if(!area)return;
 const center=roofCentre;
 map.stop().easeTo({center,pitch:0,bearing:0,zoom:Math.min(19,Math.max(17.8,map.getZoom())),offset:innerWidth>760?[144,25]:[0,-55],duration:820})
}
ctrl('useRoof',openPicked);ctrl('dropRoof',()=>{clearPick();update()});
ctrl('labels',()=>{
 labelsOn=!labelsOn;
 for(const id of ['roadnames','shops','towns','districts'])visibility(id,labelsOn);
 $('labels').setAttribute('aria-pressed',labelsOn);
 document.body.classList.toggle('noLabels',!labelsOn)
});
ctrl('focal',()=>{if(active&&marker){
 const siteIndex=DATA.shortcuts.findIndex(s=>s[0]===active);
 if(siteIndex>=0)visit(siteIndex);else map.easeTo({center:marker.getLngLat(),duration:640})
}else visit(0)});
for(const b of document.querySelectorAll('[data-speed]')){
 b.onclick=()=>{
  spinRate=Math.sign(spinRate)*Number(b.dataset.speed);
  for(const item of document.querySelectorAll('[data-speed]'))item.setAttribute('aria-pressed',item===b)
 }
}
ctrl('reverse',()=>{spinRate*=-1;$('reverse').setAttribute('aria-pressed',spinRate<0)});
ctrl('stopOrbit',halt);
ctrl('prevTour',()=>{if(!trip)return;trip.i=Math.max(-1,trip.i-2);nextStop()});
ctrl('resetView',()=>{$('about').close();visit(0)});
map.on('webglcontextlost',()=>{finishTest(true);stopTour();halt();msg('Graphics paused. Waiting for the browser to restore the map…',12000)});
map.on('webglcontextrestored',()=>{map.triggerRepaint();msg('Map restored. Press 1 to return to Commecs.')});
let lastSample=0;
map.on('render',()=>{
 if(!$('performance').hidden&&(!test||performance.now()-lastSample>360)){
  lastSample=performance.now();
  const s=stats.calls?fmt(stats.triangles)+' triangles · '+(stats.cache/1048576).toFixed(1)+' MB cached':'Street detail at zoom 16+ in 3D';
  if($('sceneStats').textContent!==s)$('sceneStats').textContent=s
 }
});
$('search').addEventListener('focus',()=>{if(!$('performance').hidden)showGraphics(false)});
function readyNotice(){
 if(streetReady&&lookup.length){
  $('ready').textContent='Atlas ready';$('ready').classList.add('ok');
  return
 }
 if(performance.now()<22000)setTimeout(readyNotice,350);
 else $('ready').textContent='Preparing 3D data'
}
readyNotice()

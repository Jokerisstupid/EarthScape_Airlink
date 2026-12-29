// Only draw a satellite inset when the selected place changes.
let previewVersion=0,previewCoord;
async function previewAt(coord){
 const version=++previewVersion;
 previewCoord=coord;
 $('overview').hidden=true;$('place').classList.remove('photo');
 const [lng,lat]=coord;
 if(lng<66.98||lng>67.2||lat<24.83||lat>24.98)return;
 const x=((lng+180)/360*8192)*256-100,y=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*4096*256-63;
 const ctx=$('preview').getContext('2d');const tasks=[];
 for(let a=Math.floor(x/256);a<=Math.floor((x+200)/256);a++)for(let b=Math.floor(y/256);b<=Math.floor((y+126)/256);b++){
  const key='13-'+a+'-'+b,raw=DATA.sat[key]||DATA.guard[key];if(!raw)return;
  const img=new Image();img.src='data:image/jpeg;base64,'+raw;
  tasks.push(img.decode().then(()=>[img,a*256-x,b*256-y]))
 }
 try{
  const tiles=await Promise.all(tasks);if(version!==previewVersion)return;
  for(const [img,u,v] of tiles)ctx.drawImage(img,Math.round(u),Math.round(v));
  ctx.strokeStyle='white';ctx.lineWidth=3;ctx.fillStyle='#ffb14b';ctx.beginPath();ctx.arc(100,63,7,0,Math.PI*2);ctx.fill();ctx.stroke();
  $('overview').hidden=false;$('place').classList.add('photo')
 }catch{}
}
ctrl('overview',()=>{toggleSat(true);map.stop().jumpTo({center:previewCoord,zoom:13.05,bearing:0,pitch:0})});

function surfaceStyle(){
 const on=quality==='ultra'&&!online&&!night;
 visibility('texture',on);
 document.body.classList.toggle('textured',on)
}
const hints={eco:'Lower canvas resolution for battery use. Keeps the same building coverage.',laptop:'Lighter during flights and orbits. Sharper when you stop.',ultra:'Sharper map and daytime satellite texture. Best on a dedicated GPU.'};
function graphicsValues(){
 $('modeName').textContent=profile().name;$('modeHelp').textContent=hints[quality];
 for(const k in profiles)$(k).setAttribute('aria-pressed',k===quality);
 $('pixels').textContent=map.getCanvas().width+' × '+map.getCanvas().height;
 $('cap').textContent=profile().hz+' fps'
}
function showGraphics(on){
 if(on){closePlaces();$('results').hidden=true;setZen(false)}
 $('performance').hidden=!on;$('tune').setAttribute('aria-expanded',on);graphicsValues();update()
}
function finishTest(cancelled){
 if(!test)return;
 const r=test;const end=performance.now();test=null;clearTimeout(r.timer);clearInterval(r.tick);if(r.count)map.off('render',r.count);
 halt();map.stop();if(r.pose)map.jumpTo(r.pose);
 $('runTest').textContent='Test 3D orbit · 8 s';
 if(cancelled){graphicsValues();$('timing').textContent='—';$('testResult').textContent='Test stopped. Keep this tab open during the test.';return}
 const fps=r.total*1000/(end-r.start);
 const gaps=r.gaps.sort((a,b)=>a-b),p95=gaps[Math.max(0,Math.ceil(gaps.length*.95)-1)];
 $('timing').textContent=p95?Math.round(p95)+' ms':'—';
 $('testResult').textContent=profile().name+' · '+fps.toFixed(1)+' rendered fps at '+r.res+'. '+(fps<20&&quality!=='eco'?'Try Eco and repeat.':'Orbit is limited to '+profile().hz+' fps.');
 graphicsValues()
}
function beginTest(){
 if(test){finishTest(true);return}
 if(!streetReady){$('testResult').textContent='Preparing the map. Try again in a moment.';return}
 if(lab){$('testResult').textContent='Close Roof lab before running this test.';return}
 stopTour();halt();cancelTrip();clearPick();setWeather(false);toggleSat(false,false);map.stop();
 if(map.getZoom()<16||map.getPitch()<10){
  map.jumpTo({center:site.xy,zoom:17.7,pitch:51,bearing:154});selectSite('Commecs College',site.xy)
 }
 const r=test={pose:pose(),total:0,gaps:[],prev:0,angle:null};$('timing').textContent='…';$('runTest').textContent='Preparing · Cancel';
 $('testResult').textContent='Warming up the selected 3D view…';
 r.timer=setTimeout(()=>{
   if(test!==r)return;
   $('orbit').click();
   if(!touring){finishTest(true);return}
   r.timer=setTimeout(()=>{
    if(test!==r)return;
    r.start=performance.now();r.res=map.getCanvas().width+' × '+map.getCanvas().height;
    r.count=()=>{
     const angle=map.getBearing();if(angle===r.angle)return;
     const now=performance.now();if(r.prev)r.gaps.push(now-r.prev);
     r.prev=now;r.angle=angle;r.total++
    };map.on('render',r.count);
    $('testResult').textContent='Measuring map renders. Leave the camera running.';
    $('runTest').textContent='8 s · Cancel';
    r.tick=setInterval(()=>{$('runTest').textContent=Math.max(1,Math.ceil(8-(performance.now()-r.start)/1000))+' s · Cancel'},500);
    r.timer=setTimeout(()=>finishTest(false),8000)
   },800)
 },750)
}
ctrl('runTest',beginTest);
for(const key of Object.keys(profiles))ctrl(key,()=>{
 finishTest(true);halt();quality=key;
 try{localStorage.setItem('earthscape6-mode',key)}catch{}
 $('timing').textContent='—';motionScale(false);surfaceStyle();graphicsValues();map.triggerRepaint();$('testResult').textContent='Selected '+profile().name+'. Run the orbit test here to compare.'
});
ctrl('tune',()=>showGraphics($('performance').hidden));ctrl('hidePerf',()=>showGraphics(false));
document.addEventListener('pointerdown',e=>{
 if(test&&!e.target.closest('#runTest'))finishTest(true);
 if(!$('performance').hidden&&!e.target.closest('#performance,#tune'))showGraphics(false)
},true);
document.addEventListener('wheel',()=>finishTest(true),{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){finishTest(true);halt();stop();if(trip&&!trip.paused)$('pauseTour').click()}});
let resizeTimer;
window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{motionScale(motion);graphicsValues()},200)});
function setZen(on){
 if(on){
  if(lab||weather||online){msg('Close the active tool to hide controls');return}
  closePlaces();showGraphics(false);$('search').blur()
 }
 document.body.classList.toggle('zen',on);$('restore').hidden=!on
}
ctrl('zen',()=>setZen(true));ctrl('restore',()=>setZen(false));
document.addEventListener('keydown',e=>{if(rescue)return;
 if(test)finishTest(true)
 const clean=document.body.classList.contains('zen');
 if(e.key==='Escape'){if(clean)setZen(false);if(!$('performance').hidden)showGraphics(false);return}
 if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||$('about').open||e.target.matches('input,select,textarea'))return;
 const k=e.key.toLowerCase();
 if(k==='h')setZen(!clean);
 if(k==='n')$('night').click();
 if(k==='l')$('labels').click();
 if(k==='o'&&!trip&&map.getZoom()>=14)$('orbit').click();
 if('12345'.includes(k)&&k.length===1&&!lab&&!trip)visit([0,4,5,7,2][+k-1])
});
graphicsValues();

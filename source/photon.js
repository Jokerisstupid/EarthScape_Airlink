const Photon=(()=>{
 const zones=@@ZONES@@,q=k=>$('ph'+k),on=(k,f)=>ctrl('ph'+k,f),alpha=i=>String.fromCharCode(65+i);
 const cv=q('FX'),ctx=cv.getContext('2d'),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 let raw,eng,zone=0,ns=[],es=[],A=0,B=3,route=[],sel=-1,pair=-1,build=false,history=[],memory={},pending=false,snapshot,scene=null,towerGPU;
 let anim=0,time=0,running=false,frame=0,toast,burst,alt=[],start=0,delay=0,ratio=1;
 const valid=e=>!e.cut&&!e.hit&&!ns[e.a].off&&!ns[e.b].off;
 const edge=(a,b)=>es.find(e=>e.a===a&&e.b===b||e.a===b&&e.b===a);
 const track=p=>p.slice(1).map((b,i)=>edge(p[i],b));
 const words=p=>p.map(alpha).join(' → ');
 const text=(k,t)=>{(q(k).querySelector('span')||q(k)).textContent=t};
 const flash=(s='',d=4200)=>{clearTimeout(toast);text('Feed',s);if(s)toast=setTimeout(()=>text('Feed',''),d)};
 const pipe=linkStream(),audio=airSound(),studio=airStudio(q,beginSend);
 const screen=document.createElement('canvas'),pen=screen.getContext('2d');
 screen.width=480;screen.height=240;
 const img=new ImageData(pipe.rx,480,240);
 let lanes=[],drone=null,airlinks=[],placeDrone=null,shown=-1,boxRect=null,dragging=false,raised=[],hover=null,checked=false;
 let show=null,freeze=0,cameraTimer=0,desired=null,backgroundTime=0,missionTimer=0;
 const H=()=>ns.length;
 const mid=()=>lerp(ns[A].p,ns[B].p,.5);
 const node=i=>i===H()?drone:ns[i];
 const laneDist=p=>p.slice(1).reduce((sum,j,i)=>sum+eng.length(node(p[i]),node(j)),0);
 const linkAt=(a,b)=>edge(a,b)||airlinks.find(e=>e.a===a||e.a===b);
 const tagName=i=>i===H()?'UAV':alpha(i);
 const shownPath=p=>p.map(tagName).join(' → ');
 const capacity=()=>lanes.length*12;
 const hasAir=()=>airlinks.length===2&&airlinks.every(e=>!e.hit&&!e.cut&&!ns[e.a].off);
 function recompute(){
  if(!eng||!ns.length)return;
  airlinks=drone?.locked?airTests(eng,ns,A,B,drone.p,drone.z):[];
  lanes=beams(ns,es,A,B);
  if(hasAir())lanes.push([A,H(),B]);
  pipe.change(lanes);desired=null;statusLive();
  if(drone)legPanel()
 }
 function statusLive(){
  const pct=Math.floor(pipe.count/2.4+1e-6);
  const name=pipe.running?(!lanes.length?'HOLDING':pipe.count?'RECEIVING':'SENDING'):checked?'VERIFIED':'READY';
  const key=[pct,name,lanes.length,pipe.count,A,B].join('-');if(desired===key)return;desired=key;
  text('State',name+'   /   '+pipe.count+' OF 240 ROWS');
  text('Route',!lanes.length?'No signal':lanes.length+' path'+(lanes.length!==1?'s':'')+'   ·   '+capacity()+' rows/s');
  text('Len',lanes.length?(lanes[0].length>7?'Route '+alpha(A)+' to '+alpha(B):shownPath(lanes[0]))+'   ·   '+Math.round(laneDist(lanes[0]))+' m':match?'Both legs must be ≤ 245 m':drone?'Move into range or auto align':'Restore a link or launch a drone');
  q('Status').style.setProperty('--health',lanes.length?lanes.length>1?'#6dffce':'#ffc275':'#ff827b');
  q('Bar').style.width=pct+'%';
  q('Send').querySelector('span').textContent=pipe.running?'Restart':'Send again';
  q('Black').disabled=!es.some(e=>(e.a===B||e.b===B)&&!e.cut);
  if(q('View').open)proof()
 }
 function proof(){
  const dst=q('Large').getContext('2d');dst.clearRect(0,0,480,240);dst.drawImage(screen,0,0);
  text('Proof','RECEIVER '+alpha(B)+'  /  '+(checked?'BYTE MATCH':'BUFFER'));
  text('Stats',pipe.count+' of 240 rows   ·   '+(pipe.count*1920).toLocaleString('en-US')+' bytes received   ·   '+pipe.dropped+' retried')
 }
 function beginSend(quiet=false){
  shown=-1;checked=false;pen.clearRect(0,0,480,240);pipe.set(studio.pixels());pipe.change(lanes);statusLive();
  if(quiet!==true){audio.tone('on');flash(lanes.length?'Sending picture to '+alpha(B)+'   ·   Try cutting a beam':'Picture queued   ·   Restore a path to start')}
 }
 function warmStart(){
  // Start at a real intermediate state in the demo transmission.
  for(let i=0;i<116;i++)pipe.tick(50,laneDist);
  runTransfer(0)
 }
 function runTransfer(dt){
  if(freeze>0){freeze-=dt;return}
  pipe.tick(dt,laneDist);
  if(pipe.count!==shown){
   shown=pipe.count;
   pen.putImageData(img,0,0);
   if(!pipe.running&&pipe.count===240){
    checked=pipe.match();audio.tone('done');
    if(show&&checked)flash('05   /   Delivered. All 460,800 bytes match.',5200);
    if(!show&&!rehearsal)flash(checked?'Picture delivered   ·   460,800 bytes matched':'Picture mismatch')
   }
   statusLive()
  }
 }
 function legPanel(){
  if(match||!drone)return;
  const words=airlinks.map(e=>alpha(e.a)+'   '+(ns[e.a].off?'off':e.hit?'blocked':e.far?Math.ceil(e.d)+' m !':Math.round(e.d)+' m'));
  text('Legs',drone.locked?words.join('   /   '):'Climbing to relay altitude');
  q('Legs').style.color=hasAir()?'#76ffcf':'#ffc282';
  q('Alt').value=Math.round(drone.z);text('AltLabel',Math.round(drone.z)+' m');
  q('Alt').disabled=q('Follow').disabled=q('Align').disabled=!drone.locked
 }
 function suggest(){
  const centre=mid();
  for(const z of [95,75,115,140,55])for(const radius of [0,28,60,100])for(let j=0;j<(radius?12:1);j++){
   const p=[centre[0]+radius*Math.cos(j*Math.PI/6),centre[1]+radius*Math.sin(j*Math.PI/6)];
   if(safeFloor(p)>z)continue;
   if(airTests(eng,ns,A,B,p,z).every(e=>!e.far&&!e.hit))return {p,z}
  }
  return null
 }
 function safeFloor([x,y]){
  let h=30;for(let w of eng.query(x-4,y-4,x+4,y+4))h=Math.max(h,w.h+6);
  return Math.ceil(h)
 }
 function endDrag(){if(dragging){dragging=false;map.dragPan.enable();map.getCanvas().style.cursor=''}}
 function clearAir(){
  endDrag();clearTimeout(cameraTimer);drone=null;airlinks=[];placeDrone=null;q('Air').hidden=true;
  q('Deploy').querySelector('span').textContent='Launch drone';q('Deploy').setAttribute('aria-pressed','false')
 }
 function align(){
  const solution=suggest();if(!solution)return flash('No clear position found. Move the endpoints closer.');
  drone.p=solution.p;drone.z=solution.z;drone.locked=true;recompute();map.triggerRepaint();focus();
  flash(hasAir()?'Beam lock   ·   Drone in range':'Both endpoints need power')
 }
 function frameAir(){
  const n=drone;if(!n)return;
  const bearing=map.getBearing(),r=bearing*Math.PI/180;
  travel({pitch:60,zoom:Math.min(19.8,Math.log2(71000*innerHeight/(n.z*1.62))),bearing,center:eng.ll([n.p[0]+Math.sin(r)*n.z*1.71,n.p[1]-Math.cos(r)*n.z*1.71])},1050)
 }
 function launch(){
  if(drone){q('Air').hidden=!q('Air').hidden;release();readout();return}
  if(ns[A].off||ns[B].off)return flash('Restore power to both endpoints first.');
  release();stopOrbit();map.stop();
  const solution=suggest()||{p:mid(),z:Math.max(95,safeFloor(mid()))};
  const src=ns.find((n,i)=>i!==A&&i!==B&&!n.off&&dist(n.p,solution.p)>75)||ns[A];
  drone={from:src.p,base:src.z+4,p:src.p.slice(),z:src.z+4,to:solution,clock:0,locked:false,angle:Math.atan2(solution.p[1]-src.p[1],solution.p[0]-src.p[0])};
  q('Deploy').setAttribute('aria-pressed','true');q('Deploy').querySelector('span').textContent='Drone controls';
  q('Air').hidden=!!show;audio.tone('drone');legPanel();readout();flash('Air relay launching   ·   '+alpha(A)+' to '+alpha(B));
  if(reduce.matches){airStep(8000);return}
  motionScale(true);map.easeTo({...dronePose(drone,0),duration:1080})
 }
 function dronePose(n,t){
  let yaw=n.angle*180/Math.PI+90+65-85*t;
  let dir=yaw*Math.PI/180,shift=n.z*1.92+5;
  return {pitch:63,bearing:yaw,zoom:Math.min(19.95,Math.log2(71000*innerHeight/Math.max(129,n.z*1.75))),center:eng.ll([n.p[0]+Math.sin(dir)*shift,n.p[1]-Math.cos(dir)*shift])}
 }
 function airStep(dt){
  if(!drone||drone.locked||map.isMoving())return;
  const n=drone;n.clock+=dt;
  const move=curve((n.clock-850)/3050),lift=curve(n.clock/1450);
  n.p=lerp(n.from,n.to.p,move);n.z=n.base+(n.to.z-n.base)*lift+Math.sin(Math.PI*move)*8;
  if(n.clock>=4100){
   n.locked=true;n.z=n.to.z;n.p=n.to.p;recompute();focus();readout();audio.tone(hasAir()?'on':'fail');
   flash(hasAir()?'Air relay online   ·   '+alpha(A)+' → UAV → '+alpha(B):'Move the relay to clear both beams')
  }else{map.jumpTo(dronePose(n,move));legPanel()}
 }
 function moveAir(p,z){
  if(!drone?.locked)return;
  const m=mid(),r=dist(m,p);
  if(r>270)p=lerp(m,p,270/r);
  const f=safeFloor(p);if(f>155)return;
  drone.p=p;drone.z=Math.max(z,f);recompute();if(!match)readout();map.triggerRepaint()
 }
 function blackout(){
  release();save();
  for(let e of es)if(e.a===B||e.b===B)e.cut=true;
  calc();burst='all';audio.tone('fail');
  if(!pipe.running)beginSend(true);
  flash(hasAir()?'Rooftops isolated   ·   The drone is carrying the signal':'Receiver isolated   ·   Launch the drone to resume');
 }
 function airPick(p){return placeDrone&&dist(p,placeDrone)<28}
 const canvas=map.getCanvas();
 canvas.addEventListener('pointerdown',e=>{
  if(match||!rescue||!drone?.locked||!airPick([e.clientX,e.clientY])||e.button!==0)return;
  stopOrbit();map.stop();e.preventDefault();map.dragPan.disable();dragging=true;
  canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';q('Air').hidden=false
 },true);
 canvas.addEventListener('lostpointercapture',endDrag);
 let basis=null,lastDrag=0;
 function planePoint(x,y){
  const [o,u,v]=basis,a=x*2/innerWidth-1,b=1-y*2/innerHeight;
  const X=u[0]-o[0]-a*(u[2]-o[2]),Y=v[0]-o[0]-a*(v[2]-o[2]),Z=u[1]-o[1]-b*(u[2]-o[2]),W=v[1]-o[1]-b*(v[2]-o[2]);
  let r=a*o[2]-o[0],s=b*o[2]-o[1],det=X*W-Y*Z;
  if(Math.abs(det)<1e-9)return null;
  return [(r*W-s*Y)/det*100,(s*X-r*Z)/det*100]
 }
 canvas.addEventListener('pointermove',e=>{
  if(!rescue||match)return;
  if(dragging&&basis){lastDrag=performance.now();const p=planePoint(e.clientX,e.clientY);if(p)moveAir(p,drone.z);return}
  hover=[e.clientX,e.clientY]
 });
 canvas.addEventListener('pointerleave',()=>hover=null);
 document.addEventListener('keydown',e=>{
  if(match||!rescue||!drone?.locked||blockedUI()||e.target.matches('input,select')||e.ctrlKey||e.metaKey)return;
  const key=e.key.toLowerCase();if(!['w','a','s','d'].includes(key))return;
  const a=(map.getBearing()+({w:0,a:-90,s:180,d:90})[key])*Math.PI/180;
  moveAir([drone.p[0]+11*Math.sin(a),drone.p[1]-11*Math.cos(a)],drone.z);q('Air').hidden=false
 });
 const blockedUI=()=>['Help','Draw','View'].some(k=>q(k).open);
 on('Black',blackout);on('Deploy',launch);on('Align',align);on('Follow',frameAir);
 on('Recall',()=>{clearAir();recompute();focus();readout();flash('Drone recalled')});
 q('Alt').oninput=()=>moveAir(drone.p,+q('Alt').value);
 on('Sound',()=>q('Sound').setAttribute('aria-pressed',audio.toggle()));
 on('Full',()=>$('full').click());
 on('Tools',()=>{q('Advanced').hidden=!q('Advanced').hidden;q('Tools').setAttribute('aria-pressed',!q('Advanced').hidden)});
 on('Send',()=>beginSend());on('Studio',()=>{stopOrbit();studio.open()});on('Thumb',()=>{if(!match)q('Studio').click()});
 on('Shrink',()=>q('View').close());
 function showScreen(){stopOrbit();q('View').showModal();proof()}
 function startShow(){
  if(show){stopShow();return}
  if(!rescue)return;
  show={base:snap(),image:studio.pixels(),history,idx:0,ms:0};
  q('Advanced').hidden=true;q('Tools').setAttribute('aria-pressed',false);history=[];release();clearAir();stopOrbit();init();studio.postcard();calc();beginSend(true);focus();
  $('ph').classList.add('casting');q('Show').querySelector('span').textContent='Stop show';flash('01   /   Sending a postcard over two paths',3500)
 }
 function stopShow(){
  if(!show)return;
  const keep=show;show=null;clearAir();release();stopOrbit();restore(keep.base);history=keep.history;
  q('Src').getContext('2d').putImageData(new ImageData(keep.image,480,240),0,0);
  calc();beginSend(true);q('Show').querySelector('span').textContent='Showtime';$('ph').classList.remove('casting');focus();flash()
 }
 function showStep(dt){
  if(!show||!scene||(map.isMoving()&&!running)||(drone&&!drone.locked))return;
  show.ms+=dt;
  const plan=[[3100,()=>{q('Break').click();flash('02   /   One link down. The second path still works.')}],
   [6200,()=>{blackout();flash('03   /   Receiver isolated. The picture stops.')}],
   [9100,()=>launch()],
   [11700,()=>{q('Air').hidden=true;flash('04   /   The drone is carrying the remaining rows.');if(!reduce.matches)q('Orbit').click()}],
   [30200,()=>{clearAir();stopOrbit();init();history=[];calc();beginSend(true);focus();show.ms=0;show.idx=0;flash('01   /   Sending a postcard over two paths')}]];
  if(plan[show.idx]&&show.ms>=plan[show.idx][0])plan[show.idx++][1]()
 }
 on('Show',startShow);
 let autoplay=false;
 ctrl('autoAir',()=>{autoplay=true;open()});
 document.addEventListener('pointerdown',e=>{if(show&&!e.target.closest?.('#phShow,#phSound,#phFull')){stopShow()}},true);
 document.addEventListener('keydown',e=>{if(show){stopShow();e.preventDefault();e.stopImmediatePropagation()}},true);

 function snap(){return structuredClone({ns,es,A,B})}
 function save(){history.push(snap());if(history.length>40)history.shift()}
 function restore(s){({ns,es,A,B}=s)}
 function release(){editing=false;sel=pair=-1;build=false;map.getCanvas().style.cursor='';q('Inspector').hidden=true}
 function init(){
  const z=zones[zone];ns=z.ids.map(i=>eng.node(i,z.mast));
  es=z.pairs.map(([a,b])=>eng.edge(ns,a,b));A=0;B=3
 }
 function readout(){
  const n=ns[sel];q('Inspector').hidden=!n;
  if(n){
   const links=es.filter(e=>e.a===sel||e.b===sel);
   text('Title',alpha(sel)+(sel===A?' · Source':sel===B?' · Target':' · Relay'));
   text('Details',n.base.toFixed(1)+' m roof  ·  '+links.filter(valid).length+'/'+links.length+' online'+(links.some(e=>e.hit)?'  ·  Obstructed':''));
   text('M',n.mast+' m');q('Height').value=n.mast;
   text('Off',n.off?'Power on':'Power off');
   q('Remove').disabled=sel===A||sel===B||ns.length<=2;
   q('From').disabled=sel===A||sel===B;q('To').disabled=sel===A||sel===B
  }
  q('Build').setAttribute('aria-pressed',build);
  let prompt=show?'Exhibition loop   /   Select Stop show to take control':ride?'Following the shortest rooftop route':pair>=0?'Choose the other end of the link from '+alpha(pair):build?'Select a rooftop for the new relay':!lanes.length?(drone?'Move the drone into range of both ends':'Signal lost. Launch the drone or repair the network.'):es.some(e=>e.hit)?'A building blocks the beam. Raise its mast.':hasAir()?'Aerial bypass active. Drag the drone to test its range.':'Click a beam to cut it or a tower to edit it.';
  text('Prompt',prompt);statusLive();
  q('Ride').disabled=q('Break').disabled=!route.length;q('Undo').disabled=!history.length;
  q('Light').setAttribute('aria-pressed',!night);q('Orbit').setAttribute('aria-pressed',running);
  map.getCanvas().style.cursor=build||pair>=0?'crosshair':''
 }
 function calc(){
  layoutKey=null;if(scene?.length!==ns.length)scene=null;
  if(ride)focus();
  alt=[];delay=0;burst=null;start=performance.now();route=eng.path(ns,es,A,B);recompute();readout();map.triggerRepaint()
 }
 function toggle(e){
  audio.tone(e.cut?'on':'break');
  if(e.hit&&!e.cut)return flash('Blocked by a '+e.hit.h+' m building. Raise a mast or add a relay.');
  if(!e.cut&&!valid(e))return flash('Relay offline. Select it to restore power.');
  release();save();const used=track(route).includes(e);
  e.cut=!e.cut;calc();
  const id=alpha(e.a)+'–'+alpha(e.b);
  if(e.cut){
   alt=eng.path(ns,es,e.a,e.b);
   burst={e,at:start};
   if(used)delay=reduce.matches?0:560;
   flash(id+' cut   ·   '+(!lanes.length?'Transmission stopped':hasAir()&&!route.length?'Drone bypass active':used&&route.length?'Rerouted   '+words(route):alt.length?'Backup   '+words(alt):'Other paths still active'))
  }else flash(id+' restored   ·   '+(route.length?words(route):'Check remaining faults'))
 }
 function audit(){
  const live=es.filter(valid);
  const fail=live.filter(e=>ns.some((n,i)=>!eng.path(ns,es,0,i,e).length));
  return {total:live.length,pass:live.length-fail.length,fail}
 }
 let rehearsal=null,advance=0;
 function finishAudit(report=false){
  if(!rehearsal)return;
  clearTimeout(advance);
  const {base,result}=rehearsal;rehearsal=null;
  restore(base);calc();text('Check','Test all');flash();
  if(report)summary(result)
 }
 function test(){
  if(rehearsal){finishAudit();return}
  const a=audit();
  if(reduce.matches||!a.total)return summary(a);
  release();if(ride||running)focus();
  const base=snap(),indices=es.map((e,i)=>valid(e)?i:-1).filter(i=>i>=0);
  rehearsal={base,result:a};text('Check','Stop test');
  let step=0;
  const next=()=>{
   if(!rehearsal)return;
   if(step===indices.length)return finishAudit(true);
   restore(structuredClone(base));let e=es[indices[step++]];
   e.cut=true;calc();alt=eng.path(ns,es,e.a,e.b);burst={e,at:start};
   const ok=ns.every((n,i)=>eng.path(ns,es,0,i).length);
   flash('TEST  '+step+' / '+indices.length+'    ·    '+alpha(e.a)+'–'+alpha(e.b)+' cut   ·   '+(ok?'All sites connected':'Network split'),1800);
   advance=setTimeout(next,1150)
  };
  next()
 }
 for(const event of ['pointerdown','keydown','change','click'])document.addEventListener(event,e=>{
  if(rehearsal&&!e.target.closest?.('#phCheck'))finishAudit()
 },true);
 function summary(a){
  flash(!a.total?'No working links to test':a.pass+'/'+a.total+' single cuts survived   ·   '+(a.fail.length?'Vulnerable after cutting '+a.fail.slice(0,4).map(e=>alpha(e.a)+'–'+alpha(e.b)).join(', '):'All '+ns.length+' sites stay connected'),6500)
 }
 function repair(){audio.tone('on');
  release();save();for(let e of es)e.cut=false;for(let n of ns)n.off=false;calc();
  flash(es.some(e=>e.hit)?'Power and cuts restored. Physical obstructions remain.':'Cuts repaired and relays powered on')
 }
 function add(pt){
  if(ns.length>=16)return flash('16 relays installed. Remove a relay to add another.');
  const roof=roofAtScreen(pt);
  if(!roof)return flash('Click a visible flat roof. Try zooming in.');
  let w=Array.from(eng.query(...(()=>{const p=eng.xy(roof.poly[0][0]);return [p[0]-1,p[1]-1,p[0]+1,p[1]+1]})())).find(w=>w.h===roof.h&&w.rings[0].some(p=>dist(p,eng.xy(roof.poly[0][0]))<.5));
  if(!w||!eng.site(w)){
    const ps=roof.poly[0].map(eng.xy),p=ps[0];
    w=Array.from(eng.query(p[0]-3,p[1]-3,p[0]+3,p[1]+3)).find(w=>w.h===roof.h&&eng.site(w)&&inside(eng.ll(w.pt),roof.poly[0]))
  }
  if(!w||!eng.site(w)||dist(w.pt,eng.xy(DATA.shortcuts[zones[zone].index].slice(1)))>710)return flash('Choose a roof within 710 m of this area.');
  if(ns.some(n=>dist(n.p,w.pt)<9))return flash('Too close to another relay. Choose a different roof.');
  save();release();sel=ns.length;ns.push(eng.node(w.id,12));
  const opts=ns.slice(0,-1).map((_,i)=>eng.edge(ns,i,sel)).filter(e=>!ns[e.a].off).sort((a,b)=>Number(!!a.hit)-Number(!!b.hit)||a.d-b.d);
  es.push(...opts.slice(0,2));calc();flash('Relay '+alpha(sel)+' added   ·   '+opts.slice(0,2).filter(valid).length+' clear links')
 }
 function select(i){
  q('Air').hidden=true;
  if(pair>=0){
   let a=pair;release();
   if(a===i||edge(a,i)){readout();return flash(a===i?'Select two different relays':'Already linked. Click that beam to cut or repair it.')}
   save();let e=eng.edge(ns,a,i);es.push(e);sel=i;calc();
   return flash(e.hit?'Obstruction at '+e.hit.h+' m. Try a taller mast.':'Link installed   ·   '+Math.round(e.d)+' m')
  }
  const same=sel===i;release();flash();sel=same?-1:i;readout()
 }
 function click({point}){
  if(match||!scene||dragging||performance.now()-lastDrag<200)return;
  const p=[point.x,point.y];
  if(airPick(p)){if(drone?.locked){q('Air').hidden=false;release();readout()}return}
  if(boxRect&&!build&&pair<0&&p[0]>=boxRect[0]&&p[0]<=boxRect[0]+boxRect[2]&&p[1]>=boxRect[1]-4&&p[1]<=boxRect[1]+boxRect[3]+27)return showScreen();

  if(ride){focus();return}
  if(build)return add(point);
  let near=-1,best=25;
  scene.forEach((a,i)=>{if(!a)return;let d=Math.min(dist(a,p),dist([a[0],a[1]-24],p));if(d<best){best=d;near=i}});
  if(near>=0)return select(near);
  if(pair>=0)return flash('Click a lettered relay, or press Esc.');
  let line=null;best=15;
  for(let e of es){
   let [a,b,begin,end]=segment(e.a,e.b);if(!a||!b)continue;
   let u=b[0]-a[0],v=b[1]-a[1],k=((p[0]-a[0])*u+(p[1]-a[1])*v)/(u*u+v*v||1);
   if(k<0||k>1)continue;let d=dist(p,lerp(a,b,k));if(d<best){best=d;line=e}
  }
  if(line)return toggle(line);
  release();readout()
 }
 on('Close',()=>{release();readout()});
 on('Break',()=>{if(route.length)toggle(track(route)[Math.floor((route.length-1)/2)])});
 on('Build',()=>{q('Air').hidden=true;if(ride)focus();const b=!build;release();build=b;readout()});
 on('Check',test);on('Fix',repair);
 on('Undo',()=>{if(history.length){release();const a=A,b=B;restore(history.pop());if(a!==A||b!==B){clearAir();beginSend(true)}calc();flash('Last change undone')}});
 on('Reset',()=>{save();release();clearAir();init();calc();beginSend(true);focus();flash('Original layout restored')});
 on('Connect',()=>{const a=sel;release();pair=a;readout()});
 on('Off',()=>{save();ns[sel].off=!ns[sel].off;calc();flash('Relay '+alpha(sel)+(ns[sel].off?' powered down':' restored'))});
 on('From',()=>{save();A=sel;clearAir();calc();beginSend(true)});on('To',()=>{save();B=sel;clearAir();calc();beginSend(true)});
 on('Remove',()=>{
  save();ns.splice(sel,1);es=es.filter(e=>e.a!==sel&&e.b!==sel);
  for(let e of es){if(e.a>sel)e.a--;if(e.b>sel)e.b--}
  if(A>sel)A--;if(B>sel)B--;release();calc();flash('Relay removed. Letters updated.')
 });
 let editing=false;
 q('Height').oninput=()=>{
  if(!editing){save();editing=true}
  let n=ns[sel];n.mast=+q('Height').value;n.z=n.mast+n.base;
  es=es.map(e=>e.a===sel||e.b===sel?{...eng.edge(ns,e.a,e.b),cut:e.cut}:e);calc();flash()
 };
 q('Height').onchange=()=>editing=false;
 function stopOrbit(){if(ride){ride=null;readout()}ride=null;q('Ride').setAttribute('aria-pressed',false);running=false;motionScale(false);q('Orbit').setAttribute('aria-pressed',false)}
 function travel(p,d){
  stopOrbit();map.stop();scene=null;motionScale(!reduce.matches);map.easeTo({...p,duration:reduce.matches?0:d});
  if(!map.isMoving())motionScale(false)
 }
 // Frame the raised terminals in perspective, leaving room for the controls.
 function target(){
  const xs=ns.map(n=>n.p[0]),ys=ns.map(n=>n.p[1]);
  const x=(Math.max(...xs)+Math.min(...xs))/2,y=(Math.max(...ys)+Math.min(...ys))/2;
  const H=innerHeight,W=innerWidth,D=1.5*H,pitch=56,rad=Math.PI/180,c=Math.cos(pitch*rad),s=Math.sin(pitch*rad);
  let best=-Infinity,view;
  for(let bearing=-85;bearing<=85;bearing+=10){
   const u=Math.cos(bearing*rad),v=Math.sin(bearing*rad);
   const pts=(drone?.locked?ns.concat(drone):ns).map(n=>[(n.p[0]-x)*u+(n.p[1]-y)*v,(n.p[1]-y)*u-(n.p[0]-x)*v,n.z]);
   let lo=.04,hi=4;
   for(let k=0;k<11;k++){
    const m=(lo+hi)/2;
    let tx=0,ty=0,screen,top,bot,l,r;
    for(let j=0;j<5;j++){
     screen=pts.map(([a,b,z])=>{
      const t=D/Math.max(1,D*m-(b-ty)*s-z*c);
      return [(a-tx)*t,((b-ty)*c-z*s)*t]
     });
     l=Math.min(...screen.map(p=>p[0]));r=Math.max(...screen.map(p=>p[0]));
     top=Math.min(...screen.map(p=>p[1]));bot=Math.max(...screen.map(p=>p[1]));
     tx+=(l+r)*m*.43;ty+=((top+bot)*.5+31)*m*.76/c
    }
    if(l<-.333*W||r>(drone&&!show ? .295 : .33)*W||top<(drone?193:150)-H/2||bot>H/2-186){lo=m;continue}
    hi=m;
    let sep=999;for(let a=0;a<screen.length;a++)for(let b=0;b<a;b++)sep=Math.min(sep,dist(screen[a],screen[b]));
    const score=(r-l)*.8+(bot-top)*.38+Math.min(105,sep)*2-22*m+(screen[B][0]-screen[A][0])*.37+screen[B][1]*.14;
    if(score>best){
     best=score;view={center:eng.ll([x+tx*u-ty*v,y+ty*u+tx*v]),pitch,bearing,zoom:Math.max(16.04,Math.min(18.25,Math.log2(70900/m)))}
    }
   }
  }
  return view||{center:eng.ll([x,y]),zoom:16.05,pitch:45,bearing:-18}
 }
 function focus(){travel(target(),850)}
 on('Home',focus);
 on('Zoom',()=>{let n=ns[sel];travel({center:eng.ll([n.p[0],n.p[1]-n.z*.8]),bearing:0,pitch:59,zoom:Math.min(19.55,Math.log2(71000*innerHeight/Math.max(1,n.z*2.7)))},900)});
 on('Orbit',()=>{if(running)return stopOrbit();stopOrbit();map.stop();running=true;motionScale(true);readout()});
 on('Light',()=>{toggleNight(!night);readout()});
 on('Info',()=>{stopOrbit();q('Help').showModal()});on('Dismiss',()=>q('Help').close());
 function load(i){
  clearAir();zone=i;q('Zone').value=i;
  const [,x,y]=DATA.shortcuts[zones[i].index];eng=opticalEngine(raw,[(x-67.12)*100900,(24.91-y)*111195]);
  history=[];release();if(memory[i])restore(memory[i]);else init();calc();beginSend(true);scene=null
 }
 zones.forEach((z,i)=>q('Zone').add(new Option(z.name,i)));
 q('Zone').onchange=()=>{stopOrbit();memory[zone]=snap();load(+q('Zone').value);focus();flash(zones[zone].name+'   ·   '+ns.length+' relays')};
 function open(){
  if(rescue)return;
  if(!streetReady){pending=true;msg('Preparing the rooftop model…');return}
  finishTest(true);halt();stopTour();cancelTrip();map.stop();setZen(false);showGraphics(false);closePlaces();setWeather(false);toggleSat(false,false);if(lab)setLab(false);clearPick();$('results').hidden=true;
  snapshot={pose:pose(),labelsOn,night,art};memory={};
  rescue=true;document.body.classList.add('dispatch');$('ph').hidden=false;
  if(labelsOn)$('labels').click();if(!night)toggleNight(true);if(!art)$('fa').click();
  const at=zones.findIndex(z=>active&&String(active).startsWith(z.name));
  load(at>0&&map.getZoom()>13?at:0);resize();if(!autoplay)warmStart();motionScale(!reduce.matches);
  const p=target();map.flyTo({...p,duration:reduce.matches?0:2450,curve:1.04});
  if(!map.isMoving())lock();if(autoplay){autoplay=false;missionTimer=1}time=performance.now();frame=requestAnimationFrame(loop);
 }
 function lock(){
  if(!rescue||running||ride||drone&&!drone.locked||resizingCanvas||map.isMoving())return;
  if(map.getMinZoom()<16){map.setMinZoom(16);map.setMinPitch(6)}
  if(motion&&!match)motionScale(false)
 }
 map.on('moveend',lock);
 function exit(){
  if(match)leaveChallenge();if(show)stopShow();studio.postcard();pipe.set(studio.pixels());pen.clearRect(0,0,480,240);q('Large').getContext('2d').clearRect(0,0,480,240);
  clearAir();missionTimer=0;rescue=false;pending=false;flash();cancelAnimationFrame(frame);stopOrbit();map.stop();release();
  map.setMinZoom(0);map.setMinPitch(0);document.body.classList.remove('dispatch');$('ph').hidden=true;
  if(labelsOn!==snapshot.labelsOn)$('labels').click();if(night!==snapshot.night)toggleNight(snapshot.night);if(art!==snapshot.art)$('fa').click();
  map.flyTo({...snapshot.pose,duration:reduce.matches?0:1750});update();eng=null;memory={}
 }
 ctrl('pilot',open);ctrl('inCity',open);on('Exit',exit);
 for(let ev of ['dragstart','zoomstart','pitchstart','rotatestart'])map.on(ev,e=>{if(rescue&&(running||ride)&&e.originalEvent)stopOrbit()});
 document.addEventListener('keydown',e=>{
  if(match||!rescue||e.repeat||e.ctrlKey||e.altKey||blockedUI())return;
  if(e.key==='Escape'){if(build||pair>=0||sel>=0){release();readout()}else if(!q('Air').hidden)q('Air').hidden=true;else if(!q('Advanced').hidden)q('Tools').click();else exit();return}
  if(e.target.matches('select,input'))return;
  const key={' ':'Break',r:'Fix',o:'Orbit',f:'Home'}[e.key.toLowerCase()];
  if(key){e.preventDefault();q(key).click()}
 });
 function resize(){
  if(!rescue)return;ratio=Math.min(devicePixelRatio,quality==='eco'?1:1.4);
  cv.width=Math.round(innerWidth*ratio);cv.height=Math.round(innerHeight*ratio);ctx.setTransform(ratio,0,0,ratio,0,0)
 }
 window.addEventListener('resize',resize);
 function render(gl,m,vec){
  if(!ns.length)return;
  const center=map.getCenter();
  $('coords').textContent=center.lat.toFixed(5)+'°, '+center.lng.toFixed(5)+'°   /   z '+map.getZoom().toFixed(1);
  $('network').textContent=night?'Illustrative night':'Estimated heights';
  if(!towerGPU||towerGPU.gl!==gl)towerGPU=opticsGPU(gl);
  const {pose,box,draw}=towerGPU;
  const world=ns.map(n=>vec([120000+n.p[0]/.1009,910000-n.p[1]/.111195]));
  clip=[];scene=ns.map((n,i)=>{
   const [x,y]=world[i],z=n.z,w=m[3]*x+m[7]*y+m[11]*z+m[15];
   const light=n.off?0xff5269:route.includes(i)?0x50ffcc:0x32baff;
   pose(x,y,n.base,1,0);box(0,0,.4,3.4,3.4,.8,0x30455b);
   for(let k of [-1,1])for(let j of [-1,1])box(k*.65,j*.65,n.mast/2,.24,.24,n.mast,0xc4d5ee);
   for(let h=1;h<n.mast;h+=2.8)box(0,0,h,1.92,1.92,.32,0x527591);
   box(0,0,n.mast-.8,2.3,2.3,1.2,0x192e43);box(0,0,n.mast,2.5,2.5,.45,light,1);
   for(const e of es){
    const j=e.a===i?e.b:e.b===i?e.a:-1;if(j<0)continue;
    const [u,v]=world[j],L=Math.hypot(u-x,v-y)||1;
    pose(x,y,z,(u-x)/L,(v-y)/L);box(1.5,0,0,1.65,.87,.92,0xd5edff);box(2.4,0,0,.15,.72,.74,valid(e)?light:0xff3955,1)
   }
   pose(x,y,z,1,0);
   for(let s=0;s<12;s++){
    const th=s*Math.PI/6;
    pose(x+Math.cos(th)*2,y+Math.sin(th)*2,z-.6,-Math.sin(th),Math.cos(th));
    box(0,0,0,1.1,.16,.21,light,1)
   }
   clip.push([(m[0]*x+m[4]*y+m[8]*z+m[12]),(m[1]*x+m[5]*y+m[9]*z+m[13]),w]);
   return w<=0?null:[(1+(m[0]*x+m[4]*y+m[8]*z+m[12])/w)*innerWidth/2,(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/w)*innerHeight/2,w]
  });
  const tm=reduce.matches?0:performance.now();
  if(drone){
   const n=drone;
   function local(p){return vec([120000+p[0]/.1009,910000-p[1]/.111195])}
   const [u,v]=local(n.p);
   const toClip=p=>{const [x,y]=local(p),z=n.z;return [m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[3]*x+m[7]*y+m[11]*z+m[15]]};
   basis=[[0,0],[100,0],[0,100]].map(toClip);
   const at=toClip(n.p);clip.push(at);placeDrone=at[2]>0?project(at):null;
   drawAirframe(towerGPU,[u,v,n.z+1.14],n.angle,tm,Math.min(7.8,Math.max(1.55,at[2]*.0069)),hasAir())
  }
  draw(m)
 }
 let clip=[];
 // Clip in homogeneous coordinates before dividing by w, even on a beam flight.
 function project(h){return [(1+h[0]/h[2])*innerWidth/2,(1-h[1]/h[2])*innerHeight/2,h[2]]}
 function segment(i,j){
  const a=clip[i],b=clip[j];if(!a||!b)return [];
  let first=0,last=1;
  for(const [u,v] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
   let da=a[2]*1.08+a[0]*u+a[1]*v-.01,db=b[2]*1.08+b[0]*u+b[1]*v-.01;
   if(da<0&&db<0)return [];
   if(da<0)first=Math.max(first,da/(da-db));
   if(db<0)last=Math.min(last,da/(da-db))
  }
  return first>last?[]:[project(lerp(a,b,first)),project(lerp(a,b,last)),first,last]
 }
 const c=ctx;
 function line(a,b,color,width,dash=[]){
  c.beginPath();c.setLineDash(dash);c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.strokeStyle=color;c.lineWidth=width;c.stroke();c.setLineDash([])
 }
 function circle(p,r,color,fill=true){
  c.beginPath();c.arc(p[0],p[1],r,0,Math.PI*2);
  if(fill){c.fillStyle=color;c.fill()}else{c.lineWidth=1.6;c.strokeStyle=color;c.stroke()}
 }
 function halo(p,r,col){
  const g=c.createRadialGradient(...p.slice(0,2),0,...p.slice(0,2),r);
  g.addColorStop(0,col+'fa');g.addColorStop(.25,col+'77');g.addColorStop(1,col+'00');circle(p,r,g)
 }
 function tag(x,y,t,col,width){
  c.beginPath();c.roundRect(x-width/2,y-11,width,22,8);c.fillStyle='#041426f5';c.fill();c.strokeStyle=col;c.lineWidth=1;c.stroke();
  c.fillStyle=col;c.font='bold 12px Segoe UI, Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y)
 }
 function radial(p,r,col){
  c.save();c.translate(p[0],p[1]);c.scale(1,.33);
  for(let k of [.73,1])circle([0,0],r*k,col,false);c.restore()
 }
 function radiant(a,b,color,hot){
  const w=hot?1.5:1;
  line(a,b,'#01092088',6*w);line(a,b,color+'15',23*w);line(a,b,color+'25',12*w);
  line(a,b,color+'77',5.5*w);line(a,b,color,2.6*w);line(a,b,'#f3ffff',hot?1.6:.8)
 }
 function pulse(p1,p2,f,color,big=false){
  const [a,b,start,end]=segment(p1,p2);
  if(!a||f<start||f>end)return;
  const p=project(lerp(clip[p1],clip[p2],f));
  const tail=project(lerp(clip[p1],clip[p2],Math.max(start,f-(big?.105:.066))));
  let g=c.createLinearGradient(...tail.slice(0,2),...p.slice(0,2));g.addColorStop(0,color+'00');g.addColorStop(1,'white');
  line(tail,p,g,big?5:3.2);halo(p,big?22:12,color);circle(p,big?3.8:2.25,'#fff')
 }
 let layoutKey=null,dockAt;
 function renderBill(t){
  const p=scene[B];boxRect=null;
  if(!p||ride||drone&&!drone.locked||sel>=0||build||pair>=0)return;
  const offStage=p[0]<-20||p[0]>innerWidth+20||p[1]<40||p[1]>innerHeight-90;
  if(offStage&&!show&&!running)return;
  const w=Math.min(innerWidth*.201,Math.max(195,innerWidth*.169),344),h=w/2,margin=22;
  let x=innerWidth-w-27,y=match?102:121;
  if(!match&&!running&&!show&&!map.isMoving()){
   const cacheKey=[p[0],p[1],scene[0]?.[0],scene[0]?.[1],placeDrone?.[0],placeDrone?.[1],w,innerHeight,q('Air').hidden,es.length].join('|');
   if(layoutKey===cacheKey&&dockAt)[x,y]=dockAt;
   else{
    let best=Infinity;

    const bottom=innerHeight-h-222;
    for(let a of [p[0]+51,p[0]-w-51,p[0]-w/2,margin+6,innerWidth-w-24])for(let b of [p[1]-h-91,p[1]+46,120,bottom,innerHeight*.45-h/2]){
     const X=Math.min(innerWidth-w-(b+h+35<innerHeight*.46-105?24:83),Math.max(margin,a)),Y=Math.max(106,Math.min(bottom,b));
     let loss=dist(p,[X+w/2,Y+h/2]);
     for(let k of [...scene,placeDrone])if(k&&k[0]>X-51&&k[0]<X+w+51&&k[1]>Y-31&&k[1]<Y+h+72)loss+=4500;
     if(!q('Air').hidden&&((X+w>innerWidth-300&&Y<460)||X<97&&Y+h>innerHeight*.24))loss+=5000;
     if(Y<135&&X<innerWidth*.68&&X+w>innerWidth*.32)loss+=550;
     if(loss>=best)continue;
     for(let e of es.concat(airlinks)){
      const a=scene[e.a],b=e.air?placeDrone:scene[e.b];if(!a||!b)continue;
      for(let i=.08;i<.98;i+=.065){
       const xx=a[0]+(b[0]-a[0])*i,yy=a[1]+(b[1]-a[1])*i;
       if(xx>X-14&&xx<X+w+14&&yy>Y-14&&yy<Y+h+43){loss+=1570;break}
      }
     }
     if(loss<best){best=loss;x=X;y=Y}
    }
    if(best>3000&&innerWidth<970)return;
    layoutKey=cacheKey;dockAt=[x,y]
   }
  }else if(!match)x-=61;
  boxRect=[x,y,w,h];const color=!lanes.length?'#ff706a':checked?'#72ffbd':'#5dedff';
  if(!offStage&&dist(p,[x+w/2,y+h/2])<innerWidth*.42){
   c.beginPath();c.moveTo(...p.slice(0,2));c.lineTo(x,y+h/2);c.lineTo(x+w,y+h/2);c.fillStyle=color+'16';c.fill();
   line(p,[x+w/2,y+h/2],color+'aa',1.4)
  }
  c.save();c.translate(x,y);c.shadowColor=color+'88';c.shadowBlur=16;
  c.fillStyle='#041121';c.beginPath();c.roundRect(-5,-5,w+10,h+31,9);c.fill();
  c.shadowBlur=0;c.strokeStyle=color+'b0';c.lineWidth=1;c.stroke();
  if(shown>0)c.drawImage(screen,0,0,w,h);
  c.fillStyle='#0014245e';for(let i=0;i<h;i+=4)c.fillRect(0,i,w,1);
  if(pipe.running){
   const d=h*pipe.count/240;
   const g=c.createLinearGradient(0,d-20,0,d);g.addColorStop(0,color+'00');g.addColorStop(1,color+'65');
   c.fillStyle=g;c.fillRect(0,d-20,w,20);line([0,d],[w,d],color,2);
   if(h-d>=20){c.font='bold 10px monospace';c.textAlign='center';c.fillStyle=color;c.fillText(lanes.length?'RECEIVING':'BUFFER PAUSED',w/2,d+(h-d)/2)}
  }
  c.fillStyle=color;c.font='bold 11px monospace';c.textAlign='left';c.textBaseline='middle';c.fillText(alpha(B)+'   /   '+(checked?'MATCHED':lanes.length?'RECEIVER':'NO SIGNAL'),6,h+13);
  c.textAlign='right';c.fillText(Math.floor(pipe.count*100/240)+'%  ↗',w-5,h+13);
  for(let i of [0,1])for(let j of [0,1]){let X=i*w,Y=j*h;line([X,Y],[X+10*(1-i*2),Y],color,2);line([X,Y],[X,Y+10*(1-j*2)],color,2)}
  c.restore()
 }
 const colors=['#49eaff','#ffb450','#c093ff','#83ffce'];
 function drawOverlay(t){
  c.clearRect(0,0,innerWidth,innerHeight);
  boxRect=null;if(!scene||scene.length!==ns.length||map.getZoom()<16||map.getPitch()<4)return;
  if(reduce.matches)t=0;
  const dt=t-start;
  c.lineCap='round';const lit=new Map();
  lanes.forEach((path,i)=>{for(let j=1;j<path.length;j++)lit.set(linkAt(path[j-1],path[j]),path.includes(H())?'#72ffad':colors[i%4])});
  drawTarget();let linkHover=false;
  for(let e of es.concat(airlinks)){
   const [a,b,begin,end]=segment(e.a,e.b);if(!a||!b)continue;
   let point=null;
   if(!e.air&&hover&&!ride&&!build&&pair<0){
    const x=b[0]-a[0],y=b[1]-a[1],k=((hover[0]-a[0])*x+(hover[1]-a[1])*y)/(x*x+y*y||1);
    if(k>.08&&k<.92&&dist(hover,lerp(a,b,k))<14)point=lerp(a,b,k)
   }
   if(point){linkHover=true;line(a,b,'#ffffff45',16)}
   if(match&&!e.air&&!e.cut)continue;
   if(e.hit||e.cut||node(e.a).off||node(e.b).off){
    line(a,b,'#26091c90',5,[8,7]);line(a,b,'#ff6173',2.25,[8,7]);
    const k=e.hit?.k??.5;if(k<begin||k>end)continue;const p=project(lerp(clip[e.a],clip[e.b],k));
    halo(p,24,'#ff253e');circle(p,11,'#771d39');circle(p,11,'#ff9b96',false);
    for(let f of [-1,1])line([p[0]-3.5,p[1]+f*3.5],[p[0]+3.5,p[1]-f*3.5],'white',2);
    if((burst?.e===e||burst==='all'&&e.cut)&&dt<1000&&dt>=0&&!reduce.matches){c.globalAlpha=1-dt/1000;circle(p,11+dt*.094,'#ff9a87',false);for(let j=0;j<28;j++){const r=dt*.07*(1+j%4*.32),v=j*2.4;const spark=u=>[p[0]+Math.cos(v)*r*u,p[1]+Math.sin(v)*r*u+dt*dt*.00016];line(spark(.86),spark(1),j%2?'#ffe38e':'#ff6d55',2)}c.globalAlpha=1}
    continue
   }
   const col=lit.get(e);
   if(col)radiant(a,b,col,true);
   else if(e.air)radiant(a,b,'#89ffdc',false);
   else{line(a,b,'#040e2799',4);line(a,b,'#88afffd4',1.9,[8,6])}
  }
  let inAir=pipe.flying;
  if(!reduce.matches&&pipe.running&&!ride){
   for(let [i,f] of inAir.entries()){
    if(i%3&&i!==inAir.length-1)continue;
    let remaining=laneDist(f.path)*f.age/f.travel;
    for(let j=1;j<f.path.length;j++){
     const a=f.path[j-1],b=f.path[j],d=eng.length(node(a),node(b));
     if(remaining<=d){pulse(a,b,remaining/d,lit.get(linkAt(a,b))||colors[0],i%6===0);break}
     remaining-=d
    }
   }
  }else if(!ride){
   for(let path of lanes)for(let j=1;j<path.length;j++){
    const a=path[j-1],b=path[j];pulse(a,b,(t/2200+.28*j)%1,lit.get(linkAt(a,b))||colors[0])
   }
  }else if(ride.k+1<route.length)pulse(route[ride.k],route[ride.k+1],ride.t,'#54ffef',true);
  const hot=hover&&scene.some(a=>a&&dist(a,hover)<27);
  if(!dragging&&!build&&pair<0)canvas.style.cursor=hover&&airPick(hover)?'grab':hot||linkHover?'pointer':'';
  scene.forEach((p,i)=>{
   if(!p||p[0]<-100||p[0]>innerWidth+100||p[1]<-100||p[1]>innerHeight+100)return;
   const [x,y]=p,col=ns[i].off||(!lanes.length&&i===B)?'#ff7180':i===sel||pair===i?'#fff6a0':i===B?'#a0ffde':i===A?'#77fcff':'#d3deff';
   const h=hover&&dist(p,hover)<25;
   halo(p,h?45:24,col);radial(p,16+2*Math.sin(t/480+i),col+'d3');circle(p,4.5,'#ffffff');
   if(i===A||i===B||h||sel===i){
    const f=t/1750%1;c.globalAlpha=.92*(1-f);radial(p,18+f*31,col);c.globalAlpha=1
   }
   if(ride||drone&&!drone.locked||match){if(i!==A&&i!==B)return}
   let label=i===A?'  TX':i===B?'  RX':'';
   tag(x,y-28,alpha(i)+label,col,label?59:26)
  });
  if(drone&&placeDrone){
   const [x,y]=placeDrone,col=hasAir()?'#7affa8':'#ffbf69';
   const radius=Math.max(30,Math.min(171,Math.max(8.5,Math.min(42,placeDrone[2]*.035))*innerHeight*1.5/placeDrone[2]));
   halo(placeDrone,21,col);radial([x,y+radius*.5],radius*.93,col+'bf');
   if(!drone.locked)for(let j=0;j<3;j++){let f=(t/1200+j/3)%1;c.globalAlpha=1-f;radial([x,y+radius*f*1.55],radius*(.75+f),col)}c.globalAlpha=1;
   tag(x,y-radius-13,drone.locked?'UAV  /  '+Math.round(drone.z)+' m':'AIRBORNE',col,104);
  }
  renderBill(t)
 }
 @@MISSION@@
 let ride=null;
 const curve=v=>{v=Math.min(1,Math.max(0,v));return v*v*(3-2*v)};
 function flyPose(k,t){
  const a=ns[route[k]],b=ns[route[k+1]],p=lerp(a.p,b.p,t);
  const dir=j=>{const f=ns[route[j]].p,g=ns[route[j+1]].p;return Math.atan2(g[0]-f[0],f[1]-g[1])*180/Math.PI};
  let yaw=dir(k);
  const delta=(i,j)=>(dir(j)-dir(i)+540)%360-180;
  if(k>0)yaw-=delta(k-1,k)*.5*(1-curve(t/.32));
  if(k<route.length-2)yaw+=delta(k,k+1)*.5*curve((t-.68)/.32);
  const z=a.z+(b.z-a.z)*t,angle=yaw*Math.PI/180,offset=z*1.27+8;
  return {center:eng.ll([p[0]+Math.sin(angle)*offset,p[1]-Math.cos(angle)*offset]),bearing:yaw,pitch:63,zoom:Math.min(19.48,Math.log2(70900*innerHeight/Math.max(90,z*2.35)))}
 }
 on('Ride',()=>{
  if(ride)return focus();
  stopOrbit();map.stop();release();readout();
  ride={ms:0,k:0,t:0};readout();q('Ride').setAttribute('aria-pressed',true);motionScale(true);
  map.easeTo({...flyPose(0,0),duration:reduce.matches?0:1250})
 });
 function rideStep(dt){
  if(map.isMoving())return;
  ride.ms+=dt;let f=Math.max(0,ride.ms-450)/3600;
  if(f>=route.length-1+.2){focus();return}
  ride.k=Math.min(route.length-2,Math.floor(f));ride.t=Math.min(1,f-ride.k);
  map.jumpTo(flyPose(ride.k,ride.t))
 }
 function loop(t){
  if(!rescue)return;frame=requestAnimationFrame(loop);
  if(document.hidden||q('Help').open||q('Draw').open){time=t;return}
  const fps=reduce.matches?18:(quality==='eco'?24:quality==='laptop'?30:45);
  if(t-time<1000/fps-1)return;
  const dt=Math.max(0,Math.min(125,t-time));time=t;
  if(missionTimer&&scene&&!map.isMoving()){missionTimer=0;startShow()}
  if(match)missionTick(dt);
  else if(scene&&!rehearsal&&(!map.isMoving()||running||ride)&&(!drone||drone.locked)){runTransfer(dt);showStep(dt)}
  if(drone&&!drone.locked)airStep(dt);
  else if(drone&&!reduce.matches&&!running&&!ride&&t-backgroundTime>65&&map.getZoom()>18){map.triggerRepaint();backgroundTime=t}
  if(ride)rideStep(dt);
  if(running)map.setBearing(map.getBearing()+dt*.006);
  if(!running&&!ride&&(!drone||drone.locked)&&(!match||!match.started||match.done))drawOverlay(t)
 }
 map.on('render',()=>{if(rescue)drawOverlay(performance.now())});
 return {lighting:()=>ns.length?[hasAir()?3:Math.min(lanes.length,2),ns[A].p,ns[B].p]:null,bytes:b=>raw=b,ready:()=>{if(pending){pending=false;open()}},render,click,inspect:()=>({count:pipe.count,matched:checked,challenge:match&&[match.started,match.done,match.ms,match.errors],show:!!show,step:show?.idx,lanes,airlinks,drone,placeDrone,boxRect,zone,route,ns,es,scene,A,B,sel,build,audit:audit()})}
})();

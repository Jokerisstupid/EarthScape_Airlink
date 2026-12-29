 // Pilot challenge uses the same source, receiver and packet queue as free play.
 // Only a pilot's correction can counter the deterministic drift in this mode.
 let match=null,bests={},aimId=null;
 const playfield=q('Field');
 const clock=v=>(v/1000).toFixed(1)+' s';
 function missionFrame(){
   if(!match)return;
   const [x,y]=mid(),r=match.r;
   const m=Math.max(610/innerWidth,410/innerHeight);
   travel({bearing:r*180/Math.PI,pitch:42,zoom:Math.max(16.03,Math.log2(70900/m)),center:eng.ll([x+Math.sin(r)*83,y-Math.cos(r)*83])},630)
 }
 function challenge(){
  if(show)stopShow();
  if(rehearsal)finishAudit();
  const keep=match?.keep||{base:snap(),history};
  stopOrbit();map.stop();release();clearAir();q('Advanced').hidden=true;q('Tools').setAttribute('aria-pressed',false);history=[];
  init();calc();beginSend(true);warmStart();
  for(let e of es)if(e.a===B||e.b===B)e.cut=true;
  let r=Math.atan2(ns[B].p[1]-ns[A].p[1],ns[B].p[0]-ns[A].p[0]),[x,y]=mid();
  match={keep,r,ms:0,started:false,done:false,errors:0,was:false,drift:0,goal:null};
  const p=[x-140*Math.cos(r),y-140*Math.sin(r)];
  drone={p,z:Math.max(95,safeFloor(p)),angle:r,locked:true};
  $('ph').classList.add('racing');q('Zone').disabled=true;q('Race').setAttribute('aria-pressed','true');
  q('Race').querySelector('span').textContent='End challenge';
  playfield.hidden=false;playfield.focus({preventScroll:true});flash();calc();missionFrame();motionScale(true);paintScore();
 }
 function leaveChallenge(){
  if(!match)return;
  const old=match.keep;match=null;aimId=null;
  $('ph').classList.remove('racing');q('Zone').disabled=false;q('Race').setAttribute('aria-pressed','false');q('Race').querySelector('span').textContent='Pilot challenge';playfield.hidden=true;
  clearAir();release();restore(old.base);history=old.history;calc();beginSend(true);focus();flash()
 }
 function paintScore(){
  const m=match;
  const snapKey=[Math.floor(m.ms/100),m.started,m.done,hasAir(),m.drift<0].join('-');
  if(m.last===snapKey)return;m.last=snapKey;
  text('Clock',clock(m.ms));text('Best',bests[zone]?clock(bests[zone]):'—');
  text('Gust',!m.started?'Ready':m.done?'Calm':m.drift<0?'← Left':'Right →');
  text('Signal',m.done?'Delivered':hasAir()?'Locked':'Lost');
  q('Signal').style.color=hasAir()?'#7effbd':'#ff8580';
  text('Prompt',m.done?'Byte match   ·   '+m.errors+' signal loss'+(m.errors===1?'':'es')+'   ·   '+(m.record?'New best for '+zones[zone].name:'Try to beat '+clock(bests[zone])):!m.started?'Click inside the overlap to fly. Keep the drone there against the wind.':!hasAir()?'Signal lost. Steer into the overlap with your mouse or WASD.':'Hold the signal until the whole picture arrives.');
 }
 function steer(p){
  if(!match||match.done||!p||map.isMoving()||!scene)return;
  match.started=true;match.goal=p
 }
 function point(ev){
  if(basis)steer(planePoint(ev.clientX,ev.clientY))
 }
 playfield.onpointerdown=e=>{
  if(!match||match.done||e.button!==0)return;
  aimId=e.pointerId;playfield.setPointerCapture(aimId);point(e)
 };
 playfield.onpointermove=e=>{if(e.pointerId===aimId)point(e)};
 playfield.onlostpointercapture=()=>{aimId=null};
 document.addEventListener('keydown',e=>{
  if(!match||e.ctrlKey||e.metaKey)return;
  const key=e.key.toLowerCase();
  if(['enter',' ','tab'].includes(key)&&e.target.closest('button')){e.stopImmediatePropagation();return}
  e.stopImmediatePropagation();if(key==='tab')return;e.preventDefault();
  if(key==='escape')return leaveChallenge();
  if(key==='r')return challenge();
  if(key==='f')return missionFrame();
  const rel={w:-90,a:180,s:90,d:0,arrowup:-90,arrowleft:180,arrowdown:90,arrowright:0}[key];
  if(rel==null)return;
  const a=match.r+rel*Math.PI/180,p=match.goal||drone.p;
  steer([p[0]+19*Math.cos(a),p[1]+19*Math.sin(a)])
 },true);
 function missionTick(dt){
  const m=match;
  if(!m||m.done||!m.started||!scene||map.isMoving())return;
  m.ms+=dt;
  const t=m.ms/1000;
  m.drift=32*Math.cos(t*1.47)+19*Math.sin(t*2.54)+15;
  const [x,y]=mid(),u=Math.cos(m.r),v=Math.sin(m.r);
  let next=drone.p;
  if(m.goal){
   const f=200*dt/1000/Math.max(.01,dist(next,m.goal));
   next=lerp(next,m.goal,Math.min(1,f));
   if(f>=1)m.goal=null
  }
  let a=(next[0]-x)*u+(next[1]-y)*v+m.drift*dt/1000,b=(next[1]-y)*u-(next[0]-x)*v+dt*.007*Math.cos(t*1.5);
  a=Math.max(-195,Math.min(195,a));b=Math.max(-93,Math.min(93,b));
  moveAir([x+a*u-b*v,y+a*v+b*u],95);
  if(m.was!==hasAir()){
   m.was=hasAir();audio.tone(m.was?'on':'break');if(!m.was)m.errors++
  }
  runTransfer(dt);
  if(checked){
    m.done=true;motionScale(false);m.record=m.ms<(bests[zone]||Infinity);
    if(m.record)bests[zone]=m.ms;
    flash('Delivered   /   Every byte matches   ·   '+clock(m.ms),5000)
  }
  paintScore()
 }
 function drawTarget(){
   if(!match||!basis||!scene||map.isMoving())return;
   const [o,u,v]=basis;
   const loc=p=>project(o.map((a,i)=>a+(u[i]-a)*p[0]/100+(v[i]-a)*p[1]/100));
   const disc=k=>{
    let path=new Path2D(),n=ns[k],r=Math.sqrt(Math.max(0,245**2-(drone.z-n.z)**2));
    for(let i=0;i<=96;i++){
     const a=i*Math.PI/48,p=loc([n.p[0]+r*Math.cos(a),n.p[1]+r*Math.sin(a)]);
     if(i===0)path.moveTo(p[0],p[1]);else path.lineTo(p[0],p[1])
    }
    path.closePath();return path
   };
   c.save();
   const left=disc(A),right=disc(B);
   for(let [path,col] of [[left,'#63e7ff'],[right,'#ffc463']]){
    c.setLineDash([10,6]);c.lineWidth=2;c.strokeStyle=col;c.stroke(path);
    c.fillStyle=col+'0d';c.fill(path)
   }
   c.clip(left);c.clip(right);
   c.fillStyle=hasAir()?'#49ff9d47':'#79ffbf32';c.fillRect(0,0,innerWidth,innerHeight);
   c.setLineDash([]);c.strokeStyle='#a6ffeb55';c.lineWidth=1;
   for(let x=-innerHeight;x<innerWidth;x+=16){c.beginPath();c.moveTo(x,0);c.lineTo(x+innerHeight,innerHeight);c.stroke()}
   c.lineWidth=5;c.strokeStyle='#9bffd5';c.stroke(left);c.stroke(right);c.restore();
   const p=loc(mid());circle(p,13,'#cafcff',false);circle(p,3,'#cafcff');
   if(match.goal){const g=loc(match.goal);circle(g,11,'#fff',false);line(g,loc(drone.p),'#d7faff',1,[4,6])}
   if(match.started&&!match.done&&!reduce.matches){
    const t=match.ms*.001;
    c.save();c.globalAlpha=.48;
    for(let i=0;i<40;i++){
     const x=((i*304.7+85*(32*Math.sin(t*1.47)/1.47-19*Math.cos(t*2.54)/2.54+15*t)/30)%innerWidth+innerWidth)%innerWidth,y=i*103.4%innerHeight;
     line([x,y],[x+match.drift*.88,y],'#c6edff',1.1)
    }
    c.restore()
   }
 }
 on('Race',()=>match?leaveChallenge():challenge());on('Retry',challenge);on('Return',leaveChallenge);
 window.addEventListener('resize',()=>{if(match)missionFrame()});

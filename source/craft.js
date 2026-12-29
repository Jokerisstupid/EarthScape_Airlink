// A quadrotor with four counter-rotating rotors, under-slung optics and gear.
function drawAirframe(gpu,xyz,heading,tm,size,lit){
 const {box,pose}=gpu,[X,Y,H]=xyz,a=heading;
 const place=(x,y,z,rot=a)=>pose(X+size*(x*Math.cos(a)-y*Math.sin(a)),Y+size*(x*Math.sin(a)+y*Math.cos(a)),H+size*z,Math.cos(rot),Math.sin(rot));
 const b=(x,y,z,l,w,h,col,light=0)=>box(x*size,y*size,z*size,l*size,w*size,h*size,col,light);
 const white=0xdee7ee,steel=0x42526c,carbon=0x152334,ice=0x70ffff,gold=0xffb348;
 place(0,0,0);b(0,0,0,3.3,1.62,.72,carbon);b(.1,0,.38,3.35,1.78,.35,white);b(.3,0,.62,2.48,1.4,.2,white);b(1.72,0,.12,.3,1.38,.4,steel);
 b(1.91,0,.15,.08,1.08,.16,ice,1);b(-1.63,0,0,.13,1.2,.14,gold,1);
 for(let i=-2;i<=2;i++)b(-.84+i*.17,0,.74,.08,.85,.045,steel);
 b(0,0,-.49,1.45,1.35,.43,steel);b(0,0,-.81,1.11,1.21,.5,white);b(0,0,-1.11,.84,.87,.2,lit?ice:gold,1);
 for(let sign of [-1,1]){
  place(0,0,0);b(0,1.22*sign,-1.37,3.23,.16,.18,carbon);
  b(.13,.88*sign,.38,1.1,.1,.21,0xf68624);
  for(let dir of [-1,1]){
   b(dir,1.22*sign,-.74,.18,.16,1.22,steel);
   const x=dir*2.46,y=sign*2.28,angle=a+Math.atan2(y,x);
   place(0,0,0,angle);b(1.87,0,.04,3.15,.42,.29,carbon);b(1.5,0,.23,1.8,.49,.21,white);
   b(3.35,0,.27,.7,.68,.69,steel);b(3.35,0,.69,.46,.49,.23,carbon);
   b(3.36,0,-.12,.63,.62,.15,dir===1?ice:0xff5949,1);
   place(x,y,0,a+dir*sign*tm*.025);b(0,0,.86,3.65,.14,.05,carbon);b(0,0,.86,.14,3.65,.05,steel);b(0,0,.92,.39,.39,.14,white);
   for(let k=0;k<20;k++){
    const t=k*Math.PI/10;
    place(x,y,0,t);b(1.89,0,.6,.075,.61,.11,k%5===0?ice:steel,k%5===0?1:0)
   }
   place(0,0,0)
  }
 }
}
// Optional synthesized cues for actions. No soundtrack or network.
function airSound(){
 let ac=null,enabled=false;
 function tone(evt){
  if(!ac||!enabled)return;
  const [freq,end,life]=({break:[330,57,.32],on:[480,870,.19],drone:[80,302,.93],done:[710,1310,.48],fail:[145,63,.52]})[evt];
  const src=ac.createOscillator(),gain=ac.createGain(),now=ac.currentTime;
  src.type='sine';src.frequency.setValueAtTime(freq,now);src.frequency.exponentialRampToValueAtTime(end,now+life);
  gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.065,now+.02);gain.gain.exponentialRampToValueAtTime(.0001,now+life);
  src.connect(gain);gain.connect(ac.destination);src.start(now);src.stop(now+life+.02)
 }
 return {tone,toggle(){try{if(!ac)ac=new AudioContext();ac.resume();enabled=!enabled;tone('on')}catch{}return enabled}}
}

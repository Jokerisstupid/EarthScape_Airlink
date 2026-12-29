// Self-contained postcard generator, local image importer and drawing pad.
function airStudio(q,send){
 const src=q('Src'),ink=q('Ink'),cx=ink.getContext('2d',{willReadFrequently:true}),out=src.getContext('2d',{willReadFrequently:true});
 const history=[],palette=['#79faff','#ffd587','#ff727b','#c1a1ff','#ffffff'];
 let color=palette[0],pen=false,token=0;
 function poster(g){
  let r=74,rand=()=>((r=r*16807%2147483647)/2147483647);
  const grad=g.createLinearGradient(0,0,0,240);
  for(const [f,col] of [[0,'#041532'],[.27,'#2f4786'],[.56,'#d65e70'],[.72,'#ffab5e'],[1,'#0a1536']])grad.addColorStop(f,col);
  g.fillStyle=grad;g.fillRect(0,0,480,240);
  for(let i=0;i<130;i++){g.fillStyle='rgba(255,255,255,'+rand()+')';g.fillRect(rand()*480,rand()*112,1.25,1.25)}
  g.beginPath();g.arc(366,114,62,0,Math.PI*2);g.fillStyle='#ffdc95';g.fill();
  for(let k=0;k<10;k++){g.fillStyle='#ff875e';g.fillRect(302,115+k*5.5,128,k*.28+.6)}
  function block(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
  for(let l=0;l<3;l++)for(let x=-5;x<480;){
   let w=6+Math.floor(rand()*16),h=12+Math.floor(rand()*(75-16*l)),y=184-h;
   if(x>305&&x<425)h/=2,y=184-h;
   block(x,y,w,h,['#7d405f','#422e55','#111d3c'][l]);
   if(rand()>.8)block(x+w/2,y-12,1,14,'#19203f');
   for(let dx=2;dx<w-2;dx+=4)for(let dy=3;dy<h;dy+=6)if(rand()>.55)block(x+dx,y+dy,1.7,2,rand()>.5?'#54d8ee':'#ffbf6b');
   x+=w+1
  }
  // A stylised Mazar-e-Quaid and a layered waterfront skyline.
  g.fillStyle='#171d36';g.beginPath();g.arc(364,129,27,Math.PI,Math.PI*2);g.fill();
  g.beginPath();g.moveTo(319,173);g.lineTo(325,126);g.lineTo(403,126);g.lineTo(410,173);g.fill();
  block(325,126,78,2,'#ffe6b1');block(314,172,101,5,'#181d32');block(310,177,110,7,'#0e172c');
  for(let [x,w,h] of [[364,29,36],[336,9,23],[392,9,23]]){
   g.beginPath();g.moveTo(x-w/2,172);g.lineTo(x-w/2,179-h);g.quadraticCurveTo(x-w/2,174-h,x,170-h);g.quadraticCurveTo(x+w/2,174-h,x+w/2,179-h);g.lineTo(x+w/2,172);g.fillStyle='#dd8b5d';g.fill()
  }
  block(0,184,480,56,'#07152e');
  for(let i=0;i<480;i++)block(rand()*475,184+rand()*53,2+rand()*24,rand()*1.6,rand()>.4?'#204075':'#1d284c');
  for(let i=0;i<65;i++)block(325+rand()*66,185+rand()*43,4+rand()*16,1,'#cd7264');
  g.fillStyle='#ffffff';g.font='bold 17px DM, sans-serif';g.fillText('C O M M E C S',23,42);g.font='bold 56px Space, sans-serif';g.fillText('KARACHI',20,95);
  g.font='bold 12px monospace';g.fillStyle='#b4fbff';g.fillText('24.91° N    67.13° E     /     EARTHSCAPE',21,218);
 }
 function store(){if(history.length>=18)history.shift();history.push(cx.getImageData(0,0,480,240))}
 function choose(col){color=col;[...q('Colors').children].forEach((b,i)=>b.setAttribute('aria-pressed',palette[i]===col))}
 for(let col of palette){
  const b=document.createElement('button');b.style.background=col;b.setAttribute('aria-label','Ink '+col);b.onclick=()=>choose(col);q('Colors').append(b)
 }
 choose(color);
 const pos=e=>{const r=ink.getBoundingClientRect();return [(e.clientX-r.left)*480/r.width,(e.clientY-r.top)*240/r.height]};
 ink.onpointerdown=e=>{
  if(pen!==false)return;pen=e.pointerId;ink.setPointerCapture(pen);store();cx.lineCap='round';cx.lineJoin='round';cx.lineWidth=4;cx.strokeStyle=color;cx.fillStyle=color;
  cx.beginPath();cx.arc(...pos(e),2,0,Math.PI*2);cx.fill();cx.beginPath();cx.moveTo(...pos(e))
 };
 ink.onpointermove=e=>{if(pen!==e.pointerId)return;const p=pos(e);cx.lineTo(...p);cx.stroke();cx.beginPath();cx.moveTo(...p)};
 ink.onlostpointercapture=()=>pen=false;
 function blank(){cx.fillStyle='#071932';cx.fillRect(0,0,480,240)}
 q('Erase').onclick=()=>{if(history.length)cx.putImageData(history.pop(),0,0)};
 q('Blank').onclick=()=>{store();blank()};
 q('Card').onclick=()=>{store();poster(cx)};
 q('Print').onclick=()=>{const t=q('Type').value.trim();if(!t)return;store();cx.save();cx.textAlign='center';cx.font='bold 54px Space, sans-serif';cx.fillStyle=color;cx.shadowColor='#000';cx.shadowBlur=8;cx.fillText(t,240,138,439);cx.restore();q('Type').value=''};
 q('Type').onkeydown=e=>{if(e.key==='Enter')q('Print').click()};
 q('Cancel').onclick=()=>q('Draw').close();
 q('Photo').onclick=()=>q('File').click();
 q('File').onchange=async()=>{
  let f=q('File').files[0];if(!f)return;
  q('File').value='';const id=++token;
  try{
   if(f.size>20000000||!['image/jpeg','image/webp','image/png'].includes(f.type))throw Error();
   let pic=await createImageBitmap(f);
   if(id!==token){pic.close();return}
   store();blank();const r=Math.min(480/pic.width,240/pic.height),w=r*pic.width,h=r*pic.height;
   cx.drawImage(pic,240-w/2,120-h/2,w,h);pic.close();q('FileNote').textContent=''
  }catch{q('FileNote').textContent='Try a JPG, WebP or PNG under 20 MB.'}
 };
 q('Draw').onclose=()=>{token++;history.length=0;blank();q('Type').value='';q('FileNote').textContent=''};
 q('Transmit').onclick=()=>{if(q('Type').value.trim())q('Print').click();out.drawImage(ink,0,0);q('Draw').close();send()};
 poster(out);
 return {open(){blank();q('Draw').showModal()},postcard(){poster(out)},pixels:()=>out.getImageData(0,0,480,240).data}
}

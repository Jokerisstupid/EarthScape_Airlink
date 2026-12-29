// One instanced mesh for a network. All distances are metres in the local atlas frame.
function opticsGPU(gl){
 const program=gl.createProgram();
 function shader(kind,src){
  const s=gl.createShader(kind);gl.shaderSource(s,'#version 300 es\n'+src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(program,s);gl.deleteShader(s)
 }
 shader(gl.VERTEX_SHADER,`
 precision highp float;
 layout(location=0) in vec4 corner;
 layout(location=1) in vec3 position;
 layout(location=2) in vec3 sizes;
 layout(location=3) in vec2 axis;
 layout(location=4) in vec4 ink;
 uniform mat4 world;
 out vec3 color;
 out vec2 uv;
 out float effect;
 void main(){
  mat2 rot=mat2(axis,vec2(-axis.y,axis.x));
  vec3 v=corner.xyz*sizes;
  gl_Position=world*vec4(position+vec3(rot*v.xy,v.z),1.);
  uv=corner.xy*2.;
  color=ink.xyz*(ink.w>0.?1.:corner.w);
  effect=ink.w;
 }`);
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 in vec3 color;
 in vec2 uv;
 in float effect;
 out vec4 pixel;
 void main(){
   float alpha=1.;
   if(effect>1.5){float r=length(uv);alpha=pow(max(0.,1.-r),1.65)*min(effect-2.,1.);}
   pixel=vec4(color*alpha,alpha);
 }`);
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 const uniform=gl.getUniformLocation(program,'world');
 const vao=gl.createVertexArray(),base=gl.createBuffer(),stream=gl.createBuffer(),buf=new Float32Array(12*15000);
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,base);
 const verts=[];
 function side(k,a,b,c,d){for(let i of [a,b,c,c,d,a])verts.push((i&1)-.5,((i>>1)&1)-.5,((i>>2)&1)-.5,k)}
 side(1,4,5,7,6);side(.63,0,1,5,4);side(.8,2,3,7,6);side(.77,0,2,6,4);side(.86,1,3,7,5);side(.45,0,1,3,2);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);
 gl.bindBuffer(gl.ARRAY_BUFFER,stream);gl.bufferData(gl.ARRAY_BUFFER,buf.byteLength,gl.DYNAMIC_DRAW);
 for(let [id,n,off] of [[1,3,0],[2,3,12],[3,2,24],[4,4,32]]){gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,n,gl.FLOAT,false,48,off);gl.vertexAttribDivisor(id,1)}
 gl.bindVertexArray(null);
 let used=0,X,Y,H,U,V;
 function pose(x,y,h,dx,dy){X=x;Y=y;H=h;U=dx;V=dy}
 function box(x,y,z,l,w,h,rgb,fx=0){
  if(used>=buf.length)return;
  buf[used++]=X+x*U-y*V;buf[used++]=Y+x*V+y*U;buf[used++]=z+H;
  buf[used++]=l;buf[used++]=w;buf[used++]=h;buf[used++]=U;buf[used++]=V;
  buf[used++]=(rgb>>16)/255;buf[used++]=((rgb>>8)&255)/255;buf[used++]=(rgb&255)/255;buf[used++]=fx
 }
 function draw(m,glow=false){
  if(!used)return;
  gl.useProgram(program);gl.uniformMatrix4fv(uniform,false,m);gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,stream);gl.bufferSubData(gl.ARRAY_BUFFER,0,buf,0,used);
  gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  if(glow){gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)}else{gl.depthMask(true);gl.disable(gl.BLEND)}
  gl.drawArraysInstanced(gl.TRIANGLES,0,glow?6:36,used/12);
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.depthMask(true);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  used=0
 }
 return {pose,box,draw,gl}
}

import {wasm} from './forest.js?v=3'
import {shared,sky,lighting,material,prepare,finish} from './shaders.js?v=3'
const sin=Math.sin,cos=Math.cos,k=Math.PI/384
export const center=z=>9.5*sin(k*4*z+.82)+2.64*sin(k*7*z-.28)+4.9*sin(k*2*z+1.45)
export const slope=z=>k*(38*cos(k*4*z+.82)+18.48*cos(k*7*z-.28)+9.8*cos(k*2*z+1.45))
const at=(z,x)=>center(z)+x*Math.hypot(1,slope(z))

const vertex=`
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 albedo;
layout(location=3) in vec3 tc;
out vec3 P,N,C,U;
void main(){
 P=pos;P.z+=768.*round((eye.z-P.z)/768.);
 vec3 q=toView(P-eye.xyz);
 gl_Position=vec4(q.xy*vec2(1.,-1.)/viewport.zw-2.*jitter()*q.z,(q.z-nearZ)*farZ*2./(farZ-nearZ)-q.z,q.z);
 N=normal;C=albedo;U=tc;
}`
const screen=`#version 300 es
out vec2 xy;
void main(){
 xy=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(xy*2.-1.,0.,1.);
}`
const samplers=['grain','leaves','bolt','mirror','hdr','depth','resolved']
export async function renderer(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:true})
 if(!gl)throw Error('WebGL 2')
 const {FRAMEBUFFER:FB,TEXTURE_2D:T,TEXTURE_2D_ARRAY:A,ARRAY_BUFFER:VB,ELEMENT_ARRAY_BUFFER:IB}=gl
 const floatOK=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')
 const aniso=gl.getExtension('EXT_texture_filter_anisotropic')
 const params={}
 function shader(type,src){
  let obj=gl.createShader(type)
  gl.shaderSource(obj,src);gl.compileShader(obj)
  if(!gl.getShaderParameter(obj,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(obj))
  return obj
 }
 function program(v,f){
  let p=gl.createProgram()
  gl.attachShader(p,shader(gl.VERTEX_SHADER,v));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,shared+'\nout vec4 result;\n'+f));gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  const loc={}
  samplers.forEach((n,i)=>gl.uniform1i(gl.getUniformLocation(p,n),i))
  for(const n of ['eye','front','rightV','upV','viewport','weather','vehicle','lights','sampleInfo','headPos','headF','oldEye','oldRight','oldFront','oldUp'])loc[n]=gl.getUniformLocation(p,n)
  return ()=>{gl.useProgram(p);for(let n in loc)if(loc[n])gl.uniform4fv(loc[n],params[n])}
 }
 const skyPass=program(screen,sky+'\nin vec2 xy;void main(){result=sky(xy);}')
 const scenePass=program(shared+vertex,lighting+material+`
 in vec3 P,N,C,U;
 void main(){result=ps(Surface(gl_FragCoord,P,N,C,U));}`)
 const prep=program(screen,lighting+prepare+'\nin vec2 xy;void main(){result=prepare(xy);}')
 const finishPass=program(screen,finish+'\nin vec2 xy;void main(){result=finishScene(vec2(xy.x,1.-xy.y));}')
 const worker=new Worker(new URL('./forest.js?v=3',import.meta.url),{type:'module'})
 const cache=new Map(),wait=new Map()
 function upload(t,a){
  let b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,a,gl.STATIC_DRAW);return b
 }
 worker.onmessage=({data:{i,v,data,groups}})=>{
  let vao=gl.createVertexArray();gl.bindVertexArray(vao)
  let vb=upload(VB,v),ib=upload(IB,data)
  for(let j=0;j<4;j++){gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,3,gl.FLOAT,false,48,j*12)}
  gl.bindVertexArray(null)
  cache.set(i,{groups,vao,ib,vb})
  wait.get(i)?.resolve();wait.delete(i)
 }
 worker.onerror=e=>{for(let p of wait.values())p.reject(Error(e.message))}
 function request(i){
  if(cache.has(i))return
  if(wait.has(i))return wait.get(i).promise
  let resolve,reject,promise=new Promise((a,b)=>{resolve=a;reject=b})
  wait.set(i,{resolve,reject,promise});worker.postMessage(i);return promise
 }
 const mobile=matchMedia('(pointer:coarse)').matches
 const reach=mobile?9:13
 function stream(index){
  let todo=[]
  for(let j=-2;j<=reach+1;j++)todo.push(request((index+j+64)%64))
  for(let [i,o] of cache){
   let d=(i-index+64)%64
   if(d>reach+2&&d<61){gl.deleteVertexArray(o.vao);gl.deleteBuffer(o.vb);gl.deleteBuffer(o.ib);cache.delete(i)}
  }
  return Promise.all(todo)
 }
 let ready=stream(0),lastIndex=0
 function bind(id,obj,t=T){gl.activeTexture(gl.TEXTURE0+id);gl.bindTexture(t,obj)}
 function texture(id,t=T,mip=true,repeat=false){
  let obj=gl.createTexture();bind(id,obj,t)
  gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
  for(let p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(t,p,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE)
  return obj
 }
 let [core,...imgs]=await Promise.all([wasm,...['fir','maple','fern','grass','flowers','hazel','noise'].map(async name=>{
  const blob=await (await fetch('art/'+name+'.png')).blob()
  return createImageBitmap(blob,{premultiplyAlpha:name==='noise'?'none':'premultiply',colorSpaceConversion:'none'})
 })])
 const memory=core.memory.buffer,lamps=new Float32Array(memory,core.lights(),36)
 texture(1,A,true,true);gl.texStorage3D(A,11,gl.RGBA8,1024,1024,6)
 for(let i=0;i<6;i++){
  gl.texSubImage3D(A,0,0,0,i,1024,1024,1,gl.RGBA,gl.UNSIGNED_BYTE,imgs[i]);imgs[i].close()
 }
 gl.generateMipmap(A)
 texture(0,T,true,true);gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,imgs[6]);imgs[6].close();gl.generateMipmap(T)
 if(aniso)gl.texParameterf(T,aniso.TEXTURE_MAX_ANISOTROPY_EXT,4)
 let arc=texture(2),iteration=0
 function bolt(){
  core.flash(iteration++);bind(2,arc);gl.texImage2D(T,0,gl.R8,2048,1024,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(memory,core.bolt(),2048*1024));gl.generateMipmap(T)
 }
 bolt()
 let targets=[],width=0,height=0,previous=null,sequence=0
 function target(w,h,id,z){
  const fb=gl.createFramebuffer();gl.bindFramebuffer(FB,fb)
  let rgb=texture(id,T,id!==6),depth
  gl.texImage2D(T,0,floatOK&&id!==6?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,floatOK&&id!==6?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null)
  gl.framebufferTexture2D(FB,gl.COLOR_ATTACHMENT0,T,rgb,0)
  if(z){
   depth=texture(5,T,false)
   for(let p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(T,p,gl.NEAREST)
   gl.texImage2D(T,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
   gl.framebufferTexture2D(FB,gl.DEPTH_ATTACHMENT,T,depth,0)
  }
  if(gl.checkFramebufferStatus(FB)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Render target')
  return {fb,rgb,depth,w,h,id}
 }
 function resize(){
  for(let x of targets){gl.deleteTexture(x.rgb);if(x.depth)gl.deleteTexture(x.depth);gl.deleteFramebuffer(x.fb)}
  width=canvas.width;height=canvas.height
  targets=[target(Math.max(2,width>>1),Math.max(2,height>>1),3,true),target(width,height,4,true),target(width,height,6,false),target(width,height,6,false)];previous=null
 }
 function full(pass,output){
  gl.bindFramebuffer(FB,output?.fb||null)
  gl.viewport(0,0,output?.w||width,output?.h||height)
  gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null)
  pass();gl.drawArrays(gl.TRIANGLES,0,3)
 }
 let ranges=[146,94,144,76,48,137]
 function draw(g){
  if(width!==canvas.width||height!==canvas.height)resize()
  let index=Math.floor(g.z/12)
  if(lastIndex!==index){stream(index);lastIndex=index}
  const fx=Math.max(.585,.495*width/height),fy=fx*height/width
  const ang=Math.atan(slope(g.z))+g.theta*.88,S=sin(ang),C=cos(ang),pitch=.023+g.tilt+.0009*sin(g.time*6.5)+g.hit*.02*sin(g.time*36),bank=.023*g.steer*Math.min(1,Math.abs(g.speed)*.075)+.007*sin(g.z*k*4)
  const cx=at(g.z,g.x),cy=1.314+.009*sin(g.dist*1.41)+.005*sin(g.time*3.1)+.042*g.hit*sin(g.time*33)
  params.viewport=[width,height,fx,fy]
  params.headPos=[cx+1.73*S,cy+pitch*1.73-.656,g.z+1.73*C,0]
  params.headF=[S,0,C,0];params.weather=[g.time,g.flash,g.azimuth,g.speed*.038]
  params.vehicle=[g.high?1:0,g.phase,g.wipe,g.glass?1:0]
  params.lights=[]
  for(let j=-1;j<=2;j++){
   let i=(Math.floor(g.z/64)+j+12)%12*3,z=lamps[i+2]
   params.lights.push(lamps[i],lamps[i+1],z+768*Math.round((g.z-z)/768),0)
  }
  const temporal=!mobile&&previous&&Math.abs(previous.flash-g.flash)<.13&&previous.high===g.high&&Math.abs(g.dist-previous.dist)<2.1
  let i=sequence++%8
  const jx=temporal?[0,-.25,.25,-.375,.125,-.125,.375,-.44][i]:0,jy=temporal?[-.1667,.1667,-.3889,-.0556,.2778,-.2778,.0556,.3889][i]:0
  for(let target of targets.slice(0,2)){
   const reflection=target.id===3,m=reflection?-1:1
   params.eye=[cx,m*cy,g.z,0];params.front=[S,pitch*m,C,0];params.rightV=[C,bank*m,-S,0];params.upV=[-pitch*S-C*bank,m,-pitch*C+S*bank,0]
   params.sampleInfo=[jx,jy,+reflection,temporal?1:0]
   bind(target.id,null);bind(5,null)
   full(skyPass,target);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT)
   scenePass()
   for(let j=-2;j<=reach;j++){
    const o=cache.get((index+j+64)%64)
    if(!o)continue
    gl.bindVertexArray(o.vao)
    for(let b of o.groups){
     if(reflection&&(b.pass===0||b.pass===4))continue
     let z=b.z-g.z;z-=Math.round(z/768)*768
     if(z-b.dz>ranges[b.pass]||z+b.dz< -13)continue
     if(mobile&&((b.pass===4&&z>25)||(b.pass===3&&z>46)))continue
     let x=b.x-cx,y=b.y-m*cy
     function plane(q,r,t){return x*q+y*r+z*t+Math.abs(q)*b.dx+Math.abs(r)*b.dy+Math.abs(t)*b.dz>=-.6}
     if(!plane(S*fx+C,(pitch*fx+bank)*m,C*fx-S)||!plane(S*fx-C,(pitch*fx-bank)*m,C*fx+S)||!plane(S*fy,m,C*fy)||!plane(S*fy,-m,C*fy))continue
     gl.drawElements(gl.TRIANGLES,b.count,gl.UNSIGNED_INT,b.start)
    }
   }
   gl.bindFramebuffer(FB,null);bind(target.id,target.rgb);gl.generateMipmap(T)
  }
  params.oldEye=previous?.eye||params.eye;params.oldRight=previous?.right||params.rightV
  params.oldFront=previous?.front||params.front;params.oldUp=previous?.up||params.upV
  previous={eye:params.eye,right:params.rightV,front:params.front,up:params.upV,flash:g.flash,high:g.high,dist:g.dist}
  bind(5,targets[1].depth);bind(6,targets[3].rgb);full(prep,targets[2]);bind(6,targets[2].rgb);full(finishPass)
  const temp=targets[2];targets[2]=targets[3];targets[3]=temp
 }
 await ready
 return {draw,bolt}
}

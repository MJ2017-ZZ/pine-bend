const sin=Math.sin,cos=Math.cos,k=Math.PI/384
export const center=z=>9.5*sin(k*4*z+.82)+2.64*sin(k*7*z-.28)+4.9*sin(k*2*z+1.45)
export const slope=z=>k*(38*cos(k*4*z+.82)+18.48*cos(k*7*z-.28)+9.8*cos(k*2*z+1.45))
const at=(z,x)=>center(z)+x*Math.hypot(1,slope(z))
const lamp=i=>[at(i*64+21+7*sin(i*2.094395),(i%2?-1:1)*2.58),5.52,i*64+21+7*sin(i*2.094395)]
let seed=712
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
function geometry(start){
 const a=[],v=(p,u,t,m,l)=>a.push(...p,u,t,m,l)
 function face(A,B,C,D,m,l=1,u=0,w=1){
  v(A,u,1,m,l);v(B,w,1,m,l);v(C,w,0,m,l);v(A,u,1,m,l);v(C,w,0,m,l);v(D,u,0,m,l)
 }
 function card(x,y,z,dx,h,dz,r,angle,m,l,tip=1){
  let b=r*cos(angle),c=r*sin(angle)
  face([x-b,y,z-c],[x+b,y,z+c],[x+dx+b*tip,y+h,z+dz+c*tip],[x+dx-b*tip,y+h,z+dz-c*tip],m,l)
 }
 for(let i=start;i<start+16;i+=1){
  let p=(z,x)=>[at(z,x),Math.max(0,Math.abs(x)-4.2)*.19,z]
  for(let [u,w] of [[-40,-4.2],[-4.2,4.2],[4.2,40]])face(p(i,u),p(i,w),p(i+1,w),p(i+1,u),0,1,u,w)
 }
 let ground=a.length/7
 for(let s of [-1,1]){
  for(let i=0;i<24;i++){
   let z=start+rand()*16,d=5.1+rand()**1.4*28,x=at(z,s*d),y=(d-4.2)*.19-.34,h=9+rand()*17,r=.09+rand()*.31,b=rand()*2-1
   card(x,y,z,b,h,0,r,0,1,.68+rand()*.43,.16)
   card(x,y,z,b,h,0,r,1.57,1,.8,.16)
   let base=.14+rand()*.35,leaf=rand()<.24?3:2,n=d>16?11:24
   for(let j=0;j<n;j++){
    let f=j/n,t=base+(1-base)*f,A=j*2.4+x,L=(1-f*.85)*Math.min(5,h*.23)*(.63+rand()*.57)
    card(x+b*t,y+t*h,z,cos(A)*L,(rand()-.42)*L,sin(A)*L,L*.53,A+1.57,leaf,.45+rand()*.55,.71)
    if(d<16)card(x+b*t,y+t*h-.13,z,cos(A)*L,L*.5,sin(A)*L,L*.38,A+1.13,leaf,.48+rand()*.56,.93)
   }
  }
  for(let i=0;i<165;i++){
   let z=start+16*rand(),d=4+rand()**2*8,x=at(z,s*d),y=(d-4.2)*.19-.11,h=.23+rand()*.54+Math.max(0,d-4.65)*.24
   let m=d>5.2&&rand()<.46?6:rand()<.64?4:5
   card(x,y,z,rand()*.38-.19,h,rand()*.32,h*.7,rand()*3.14,m,.52+rand()*.58)
  }
  for(let z=start+4;z<start+16;z+=8){
   let x=at(z,s*4.19)
   card(x,0,z,0,.94,0,.065,0,7,1)
   card(x,.68,z-.012,0,.21,0,.069,0,8,1)
  }
 }
 for(let i=0;i<12;i++){
  let [x,y,z]=lamp(i),s=i%2?-1:1
  if(z>=start&&z<start+16){
   card(x+s*2.08,0,z,0,y,0,.075,0,9,1,.65)
   face([x,y-.05,z],[x+2.1*s,y-.05,z],[x+2.1*s,y+.06,z],[x,y+.06,z],9)
   card(x,y-.084,z-.04,0,.132,0,.32,0,10,1)
  }
 }
 return {a:new Float32Array(a),ground}
}
const vertex=`#version 300 es
layout(location=0)in vec3 pos;layout(location=1)in vec2 st;layout(location=2)in vec2 mat;
uniform vec3 eye;uniform vec2 dir,F;uniform float mirror;
out vec3 P,Q;out vec2 uv;flat out vec2 M;
void main(){
 uv=st;M=mat;P=pos;
 if(mat.x< -0.5){gl_Position=vec4(pos.xy,.999999,1.);Q=vec3(pos.xy*F,1.);return;}
 P.z+=768.*round((eye.z-P.z)/768.);
 vec3 p=P-eye;p.y=P.y*mirror-eye.y;
 Q=vec3(dot(p.xz,vec2(dir.y,-dir.x)),p.y,dot(p.xz,dir));
 gl_Position=vec4(Q.xy/F,Q.z*1.0013-.17,Q.z);
}`
const frag=`#version 300 es
precision highp float;precision highp sampler2DArray;
in vec3 P,Q;in vec2 uv;flat in vec2 M;
uniform vec3 eye,lamps[3];uniform vec2 F,res;uniform float mirror,flash,time,beam;
uniform sampler2DArray plants;uniform sampler2D grain,reflection,skybolt;
out vec4 color;
float noise(vec2 p){return texture(grain,p).r;}
float sq(float v){return v*v;}
void main(){
 vec3 night=vec3(.065,.115,.16),ice=vec3(.43,.67,1.),gold=vec3(1.,.56,.22);
 float kind=M.x;
 if(kind<0.){
  vec2 d=Q.xy*mirror;d.x*=mirror;
  vec2 p=d*vec2(.8,1.9)+time*.002;
  float n=noise(p*.16)*.57+noise(p*.63)*.29+noise(p*2.)*.14;
  vec3 c=night*(1.05+n*.58)+ice*flash*(.35+n*.67);
  c+=texture(skybolt,vec2(.5+d.x*.67,.96-d.y*1.83)).rgb*flash*2.;
  color=vec4(c,1);return;
 }
 float z=Q.z,r=length(Q),a=abs(uv.x);
 vec2 p=P.xz;
 float cut=1.-smoothstep(1.1,2.5+max(0.,z)*.29,abs(Q.x));
 float head=cut*(1.-smoothstep(beam*.37,beam,r))*(1.-smoothstep(1.,1.82+beam*.018,P.y))*smoothstep(0.,4.,z);
 vec3 base=vec3(.3),lit=night*1.13+vec3(.79,.91,1.)*head+ice*(flash*.91),glow=vec3(0);
 if(kind>1.5&&kind<6.5){
  vec4 f=texture(plants,vec3(uv,kind-2.));if(f.a<.34)discard;
  base=f.rgb*M.y*vec3(.75,.88,.85)*(.69+.42*(1.-uv.y));
 }else if(kind==1.)base=vec3(.23,.195,.154)*(.38+noise(vec2(uv.x*.21,P.y*.018)))*M.y;
 else if(kind==0.){
  float n=noise(p*.32),grainy=noise(p*1.51),wet=smoothstep(.39,.68,noise(p*.057)*.65+n*.35);
  base=vec3(.145,.163,.18)*(.35+.65*grainy+.57*n);
  float stripe=min(abs(a-.102)-.049,abs(a-3.67)-.074);
  float paint=1.-smoothstep(-.01,.01+min(.09,.64*fwidth(a)),stripe);
  base=mix(base,(a<1.?vec3(1.,.72,.11):vec3(.9))*(.67+.53*grainy),paint);
  if(a>3.94+.19*n)base=vec3(.136,.158,.089)*(.35+grainy+n);
  else{
   vec2 uvR=gl_FragCoord.xy/res;
   uvR+=vec2(n-.5,grainy-.5)*vec2(.021,.084)*(.42+wet);
   vec3 refl=texture(reflection,uvR).rgb;
   glow+=refl*(.16+wet*.57)*smoothstep(.45,8.,r);
   glow+=vec3(.12,.16,.19)*head*wet*n;
  }
 }else if(kind==7.)base=uv.y<.42?vec3(.05):vec3(.6);
 else if(kind==8.){base=vec3(1.,.61,.11);glow=base*(head*1.7+.14);}
 else if(kind==10.)glow=vec3(1.5,1.2,.78);
 for(int i=0;i<3;i++){
  vec3 v=P-lamps[i];float g=dot(v,v);
  lit+=gold*(33./(g+6.))*smoothstep(-3.,2.,-v.y);
  if(kind==0.&&a<4.){
   vec2 d=lamps[i].xz-eye.xz;
   float side=abs(dot(p-eye.xz,normalize(vec2(d.y,-d.x))));
   float ray=length(p-eye.xz)/max(.01,length(d));
   float width=.13+ray*.72;
   glow+=gold*(.14+noise(p*vec2(.56,2.)))*exp(-side/width)*smoothstep(.06,.22,ray)*(1.-smoothstep(.35,.9,ray))*.93;
  }
 }
 float fog=1.-exp(-.00038*r*r);
 vec3 c=mix(base*lit+glow,night*.97+ice*flash*.52,fog);
 color=vec4(c,1.);
}`
export async function renderer(canvas){
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:false})
 if(!gl)throw Error('WebGL 2를 사용할 수 없습니다. 브라우저 그래픽 가속을 켜 주세요.')
 const prog=gl.createProgram()
 for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]]){
  let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(prog,sh)
 }
 gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
 gl.useProgram(prog)
 const loc=n=>gl.getUniformLocation(prog,n),u=(n,x)=>gl.uniform1f(loc(n),x)
 const array=gl.TEXTURE_2D_ARRAY,tex=gl.TEXTURE_2D
 function texture(name,i,t=tex){
  gl.activeTexture(gl.TEXTURE0+i);const obj=gl.createTexture();gl.bindTexture(t,obj)
  gl.uniform1i(loc(name),i);gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  if(i>=2)for(let p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(t,p,gl.CLAMP_TO_EDGE)
  return obj
 }
 const images=await Promise.all(['fir','maple','grass','fern','hazel','noise'].map(async f=>{let im=new Image();im.src='art/'+f+'.webp';await im.decode();return im}))
 texture('plants',0,array);gl.texStorage3D(array,10,gl.RGBA8,768,768,5)
 images.slice(0,5).forEach((im,i)=>gl.texSubImage3D(array,0,0,0,i,768,768,1,gl.RGBA,gl.UNSIGNED_BYTE,im))
 gl.generateMipmap(array);gl.texParameteri(array,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 texture('grain',1);gl.texImage2D(tex,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[5]);gl.generateMipmap(tex);gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 const refl=texture('reflection',2);gl.texImage2D(tex,0,gl.RGBA,640,320,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
 const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex,refl,0)
 const depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,640,320);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
 texture('skybolt',3)
 function bolt(){
  let a=document.createElement('canvas');a.width=1024;a.height=512;let b=a.getContext('2d')
  b.fillStyle='black';b.fillRect(0,0,1024,512)
  function branch(x,y,n,w,d){
   b.beginPath();b.moveTo(x,y)
   let side=[]
   for(let j=0;j<n;j++){x+=d+rand()*21-10;y+=rand()*7-1;b.lineTo(x,y);if(n>50&&rand()<.08)side.push([x,y])}
   b.shadowColor='#8bbcff';b.strokeStyle='#e4f5ff';b.lineWidth=w
   for(let r of [28,9,3]){b.shadowBlur=r;b.stroke()}
   for(let p of side)branch(...p,29,.8,rand()*14-7)
  }
  branch(385+rand()*220,-4,116,2.5,rand()*3-1.5)
  gl.activeTexture(gl.TEXTURE3);gl.texImage2D(tex,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,a)
 }
 bolt()
 function buffer({a,ground}){
  let vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW)
  for(let j=0;j<3;j++){gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,j?2:3,gl.FLOAT,false,28,[0,12,20][j])}
  return skip=>{gl.bindVertexArray(vao);let i=skip?ground:0;gl.drawArrays(gl.TRIANGLES,i,a.length/7-i)}
 }
 const sky=buffer({a:new Float32Array([-1,-1,0,0,0,-1,0,3,-1,0,0,0,-1,0,-1,3,0,0,0,-1,0]),ground:0})
 let chunks=Array.from({length:48},(_,i)=>buffer(geometry(16*i)))
 gl.enable(gl.DEPTH_TEST)
 function draw(g){
  let w=canvas.width,h=canvas.height,ang=Math.atan(slope(g.z))+g.theta
  let fx=Math.max(.67,.46*w/h),fy=fx*h/w
  let ex=at(g.z,g.x),ey=1.31+.008*sin(g.dist*1.6)+.022*g.hit*sin(g.time*44)
  gl.uniform3f(loc('eye'),ex,ey,g.z);gl.uniform2f(loc('F'),fx,fy);gl.uniform2f(loc('dir'),sin(ang),cos(ang))
  gl.uniform2f(loc('res'),w,h);u('time',g.time);u('flash',g.flash);u('beam',g.high?51:27)
  let lamps=[-1,0,1].map(i=>lamp(i+Math.round((g.z-21)/64)))
  gl.uniform3fv(loc('lamps[0]'),lamps.flat())
  for(let mirror of [-1,1]){
   gl.activeTexture(gl.TEXTURE2);gl.bindTexture(tex,mirror<0?null:refl)
   gl.bindFramebuffer(gl.FRAMEBUFFER,mirror<0?fb:null);gl.viewport(0,0,mirror<0?640:w,mirror<0?320:h)
   gl.clear(gl.DEPTH_BUFFER_BIT);u('mirror',mirror);sky(false)
   for(let i=-1;i<7;i++)chunks[(Math.floor(g.z/16)+i+48)%48](mirror<0)
  }
  return lamps.map(([x,y,z])=>{
   let d=(x-ex)*sin(ang)+(z-g.z)*cos(ang)
   return [.5+.5*((x-ex)*cos(ang)-(z-g.z)*sin(ang))/d/fx,.5-.5*(y-ey)/d/fy,d]
  })
 }
 return {draw,bolt}
}

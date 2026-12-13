export const shared=`#version 300 es
precision highp float;
precision highp sampler2DArray;
precision highp sampler2D;
uniform vec4 eye,front,rightV,upV,viewport,weather,vehicle,lights[4],sampleInfo,headPos,headF;
uniform vec4 oldEye,oldRight,oldFront,oldUp;
uniform sampler2D grain,bolt,mirror,hdr,depth,resolved;
uniform sampler2DArray leaves;
float saturate(float x){return clamp(x,0.,1.);}
vec3 saturate(vec3 x){return clamp(x,0.,1.);}
float smoothRange(float a,float b,float x){float t=saturate((x-a)/(b-a));return t*t*(3.-2.*t);}
struct Surface{vec4 clip;vec3 p;vec3 n;vec3 c;vec3 uv;};
const float nearZ=.085,farZ=163.0;
const vec3 amber=vec3(1.0,.387,.093);
const vec3 whiteHot=vec3(.75,.902,1.0);
const vec3 arc=vec3(.362,.588,1.0);
const vec3 moon=vec3(.019,.056,.089);
#define time weather.x
#define flash weather.y
#define speed weather.w
float sq(float s){return s*s;}
float hash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
vec2 rnd(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.xx+a.yz)*a.zy);
}
vec4 tex(vec2 uv){return texture(grain,uv);}
vec2 noise(vec2 uv){return textureLod(grain,uv,0.0).rg;}
vec3 toView(vec3 p){return vec3(dot(p,rightV.xyz),dot(p,upV.xyz),dot(p,front.xyz));}
vec2 jitter(){return sampleInfo.xy/viewport.xy;}
vec3 ray(vec2 uv){
 vec2 d=((uv+jitter())*2.0-1.0)*vec2(1.0,-1.0)*viewport.zw;
 return front.xyz+rightV.xyz*d.x+upV.xyz*d.y;
}
vec3 fogColor(vec3 d){
 float a=pow(saturate(dot(d,normalize(vec3(sin(weather.z),.27,cos(weather.z))))),12.0);
 return moon*(.165+.27*a)+flash*arc*(.087+.133*a);
}
`
export const sky=`vec4 sky(vec2 uv0){
 vec3 d=normalize(ray(uv0));
 vec2 q=d.xz/(.38+max(0.0,d.y))*.24+vec2(.0016,.0002)*time;
 vec2 a=noise(q);
 float clouds=.48*a.x+.32*noise(q*3.45+.12*a).y+.20*noise(q*9.5).x;
 vec2 b=vec2(atan(d.x,d.z)-weather.z,atan(d.y,length(d.xz)));
 vec2 uv=vec2(.5+b.x*.57,1.0-b.y*1.92);
 float inside=(min(uv.x,uv.y)>0.0 && max(uv.x,uv.y)<1.0)?1.0:0.0;
 float l=textureLod(bolt,uv,.17).r;
 float glo=textureLod(bolt,uv,3.2).r;
 float mist=textureLod(bolt,uv,5.2).r;
 float reflectivity=pow(saturate(1.0-abs(b.x)),4.0)*1.8;
 vec3 glow=vec3(.45,.52,1.0)*(glo*3.4+mist*5.4)+vec3(.89,.95,1.0)*l*19.0;
 vec3 c=moon*(.37+.72*clouds)*(1.1-.47*d.y);
 c+=vec3(.25,.41,1.0)*flash*(.08+.63*reflectivity)*(.061+.59*smoothRange(.31,.66,clouds));
 c+=glow*inside*min(1.0,flash*2.68);
 return vec4(mix(fogColor(d),c,smoothRange(.012,.172,d.y)),1.0);
}
`
export const lighting=`float lampPower(vec3 diff){
 float dist2=dot(diff,diff);
 return saturate((diff.y+1.6)*.82)*smoothRange(23.0,11.0,sqrt(dist2))*48.0/(dist2+2.0);
}
float beam(vec3 p){
 vec3 d=p-headPos.xyz;
 float z=dot(d,headF.xyz);
 float x=abs(dot(d.xz,vec2(headF.z,-headF.x)));
 vec2 uv=vec2(max(0.0,x-.69),d.y+.037*z)/max(1.0,z);
 float center=exp2(-sq(uv.x*3.34)-sq(uv.y*(vehicle.x>.5?6.5:9.1)));
 float flood=exp2(-sq(uv.x*1.65)-sq(uv.y*4.74));
 float cutoff=smoothRange(.103+.074*vehicle.x,.012+.105*vehicle.x,uv.y);
 return smoothRange(-1.3,.15,z)*cutoff*(.93*flood+4.85*center)*smoothRange(36.0+42.0*vehicle.x,9.0,z)/(1.0+.0026*z*z);
}
`
export const material=`float stripe(float x,float w){float a=clamp(fwidth(x)*.55,.00063,.16);return 1.0-smoothRange(w-a,w+a,abs(x));}
vec3 road(Surface i,vec3 light,vec3 lamp,vec3 v,float head){
 vec2 p=i.p.xz;
 float w=abs(i.uv.x);
 vec2 m=tex(p*.067).rg,b=tex(p*.63+.1*m).rg;
 vec4 f=tex(p*2.31);
 float grit=(tex(p*.121).b-.5)*.66+(tex(p*.041).b-.5)*.47+(f.r-.5)*.56;
 float edgeNoise=.014*(b.x-.5)+.016*(f.x-.5);
 float mid=stripe(w-.105+edgeNoise,.054);
 float edge=stripe(w-3.49+edgeNoise,.064);
 float rut=smoothRange(.38,.047,abs(abs(w-1.72)-.821)+b.x*.094);
 float mask=smoothRange(.39,.72,.62*m.x+.32*b.y+.16*f.g);
 float wet=saturate(.41+.52*mask+.16*rut+.3*(m.y-.5));
 float wear=smoothRange(3.75,4.53,w+.49*(b.x-.5)+.23*(f.b-.5));
 vec3 albedo=mix(vec3(.069,.077,.092),vec3(.159,.162,.063),wear);
 albedo*=max(.12,.77+grit+.46*(b.y-.5)-.25*mask);
 albedo*=1.0-.39*smoothRange(.011,.003,abs(b.x-.49)+.009*f.x);
 float pigment=saturate(1.22-.66*f.y-.35*f.a);
 albedo=mix(albedo,vec3(.99,.461,.024)*(1.0+grit*.54),mid*pigment);
 albedo=mix(albedo,vec3(.71,.76,.79)*(1.0+grit*.63),edge*pigment);
 float stud=stripe(i.uv.x,.037)*stripe(fract(i.uv.y/8.0)-.5,.0061);
 vec3 c=albedo*(light+lamp+head*whiteHot*(.40+.21*(mid+edge)+.24*grit));
 c+=stud*vec3(1.0,.57,.083)*(.4+head*2.6);
 // Planar reflection, broken up by standing water, tire tracks and capillary waves.
 vec2 uv=i.clip.xy/viewport.xy;
 vec2 rip=noise(p*1.9+vec2(.031*time,-.17*time))-.5;
 vec2 ripple=(b-.51)*.021+rip*.027+(f.xy-.5)*.038+(f.ba-.5)*.008;
 uv+=ripple*vec2(.37,1.52)*(1.1-wet*.63);
 vec3 refl=textureLod(mirror,uv,.42+2.76*(1.0-wet)+grit*.64).rgb;
 float fresnel=.09+.79*pow(saturate(1.0-abs(v.y)),4.0);
 c+=refl*(.37+wet*.74)*fresnel*(1.0-wear)*(.75+.51*grit);
 for(int k=0;k<4;k++){
   vec3 d=lights[k].xyz-i.p;
   vec3 r=normalize(v+normalize(d));
   float spec=exp2(-sq((r.x*front.z-r.z*front.x)*9.3+3.0*ripple.x)-sq(dot(r.xz,front.xz)*1.96));
   c+=amber*lampPower(d)*spec*(.43+mask+grit*.77)*(.25+wet);
 }
 return c;
}
vec4 ps(Surface i){
 float k=round(i.uv.z);
 vec3 p=i.p;
 if(sampleInfo.z>.5&&p.y<.005)discard;
 vec3 v=normalize(eye.xyz-p);
 float range=length(p-eye.xyz);
 vec3 n=normalize(i.n);
 vec3 a=i.c;
 bool leaf=k>4.5&&k<10.5;
 if(leaf){
   vec4 t=texture(leaves,vec3(i.uv.xy,k-5.0));
   if(t.a<.34)discard;
   a*=t.rgb/max(.23,t.a);
   a*=.38+.29*(1.0-i.uv.y); a=mix(a,vec3(dot(a,vec3(.25,.66,.09))),.5)*vec3(.68,.81,.91);
 }else if(k==1.0){
   vec2 f=tex(i.uv.xy*vec2(1.52,.17)).xy;
   vec2 g=tex(i.uv.xy*vec2(8.4,.78)+f*.05).xy;
   a*=max(.14,.58+(f.x-.51)*1.46+(g.y-.5)*.9);
   a=mix(a,vec3(.061,.124,.039),smoothRange(1.4,0.0,i.uv.y)*f.y);
 }else if(k==2.0){
   vec2 q=tex((p.xz+p.y*.71)*1.33).xy;
   a=mix(a,vec3(.116,.19,.058),smoothRange(.52,.82,q.x+n.y*.37))*(q.y+.25);
 }
 vec3 lamp=vec3(0.0);
 for(int j=0;j<4;j++){
   vec3 d=lights[j].xyz-p;
   float val=lampPower(d);
   lamp+=amber*val*(leaf||k==0.0?.86:.13+.87*saturate(dot(n,normalize(d))));
 }
 float h=beam(p);
 float hue=.19+.81*saturate(dot(n,normalize(vec3(sin(weather.z),.82,cos(weather.z)))));
 vec3 ambient=moon*(.36+.41*saturate(n.y))+flash*vec3(.24,.39,.8)*(.18+hue);
 vec3 c;
 if(k==0.0)c=road(i,ambient,lamp,v,h);
 else{
   float fall=leaf?.48:.119+.52*saturate(dot(n,v));
   c=a*(ambient+lamp+whiteHot*h*fall*.65);
   if(k==4.0)c+=i.c*(.3+8.0*h)*smoothRange(84.0,27.0,range);
   if(k==11.0)c=i.c*19.0;
 }
 float fog=1.0-exp2(-.00022*range*range-.0049*range);
 c=mix(c,fogColor(-v),fog);
 return vec4(c,1.0);
}
`
export const prepare=`float linearZ(vec2 uv){
 float d=texture(depth,uv).r;
 return nearZ*farZ/(farZ-(farZ-nearZ)*d);
}
vec3 lightsInAir(vec3 d,float z){
 vec3 c=vec3(0.0);
 for(int k=0;k<4;k++){
   vec3 L=lights[k].xyz-eye.xyz;
   float t=dot(L,d);
   float r=length(L-d*t);
   float bulb=smoothRange(t-1.0,t+.12,z)*smoothRange(2.0,6.0,t)*smoothRange(118.0,36.0,t);
   float cone=smoothRange(6.4,1.3,r)*smoothRange(t-4.0,t+1.0,z)*smoothRange(0.0,6.0,t)*exp2(-.042*t);
   vec3 l=normalize(L);
   vec2 perp=toView(l-d).xy;
   float streak=exp2(-abs(perp.y)*405.0-abs(perp.x)*19.7);
   c+=amber*(bulb*(.35*exp2(-r*1.75)+.14*streak+.53*exp2(-r*5.0))+.088*cone);
 }
 return c;
}
vec3 tone(vec3 c){
 c=max(c*.99,vec3(0.0));
 c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
 return pow(saturate(c),vec3(1.0/2.22));
}
vec4 prepare(vec2 uv){
 float z=linearZ(uv);
 vec3 d=ray(uv),dir=normalize(d);
 vec3 c=textureLod(hdr,uv,0.0).rgb;
 vec3 blur=textureLod(hdr,uv,3.0).rgb*.31+textureLod(hdr,uv,5.0).rgb*.39+textureLod(hdr,uv,7.0).rgb*.3;
 c+=.083*blur+.31*max(vec3(0.0),blur-.32);
 c+=lightsInAir(dir,z*length(d));
 vec3 beams=vec3(0.0);
 for(int j=0;j<7;j++){
   float r=(float(j)+.75)/7.0*min(z,36.0);
   beams+=whiteHot*beam(eye.xyz+r*d)*(.000079*min(z,36.0));
 }
 c+=beams;
 c*=1.0-.199*dot(uv*2.0-1.0,uv*2.0-1.0);
 vec3 now=tone(c);
 if(sampleInfo.w>.5){
   vec3 delta=eye.xyz-oldEye.xyz;
   delta.z-=768.*round(delta.z/768.);
   vec3 q=z*d+(z>160.?vec3(0.):delta);
   vec2 old=.5+vec2(.5,-.5)*vec2(dot(q,oldRight.xyz),dot(q,oldUp.xyz))/(viewport.zw*max(.01,dot(q,oldFront.xyz)));
   if(all(greaterThan(old,vec2(0.)))&&all(lessThan(old,vec2(1.)))){
    vec2 px=1./viewport.xy;
    vec3 a=textureLod(hdr,uv+px*vec2(1.,0.),0.).rgb;
    vec3 b=textureLod(hdr,uv-px*vec2(1.,0.),0.).rgb;
    vec3 e=textureLod(hdr,uv+px*vec2(0.,1.),0.).rgb;
    vec3 f=textureLod(hdr,uv-px*vec2(0.,1.),0.).rgb;
    vec3 haze=c-textureLod(hdr,uv,0.).rgb;
    vec3 lo=min(now,tone(min(min(a,b),min(e,f))+haze))-.016;
    vec3 hi=max(now,tone(max(max(a,b),max(e,f))+haze))+.016;
    vec3 history=clamp(textureLod(resolved,old,0.).rgb,lo,hi);
    now=mix(now,history,.76-.28*smoothRange(.003,.03,length(old-uv)));
   }
 }
 return vec4(now,1.);}
`
export const finish=`float streaks(vec2 uv,float cells,float seed){
 vec2 p=(uv-.5)*vec2(1.78,1.0);
 float wind=.112+.015*sin(time*1.7)+.58*speed*p.x;
 vec2 g=vec2(p.x-wind*p.y,p.y)*vec2(cells,.16*cells);
 float idx=floor(g.x);g.y-=time*(7.0+4.0*hash(vec2(idx,seed))+5.0*abs(speed));
 vec2 r=rnd(floor(g)+seed);
 vec2 d=fract(g)-.5-(r-.5)*.76;
 return smoothRange(.074,.009,abs(d.x))*smoothRange(.172,.008,abs(d.y))*r.y;
}
vec3 bead(vec2 uv,float scale,float seed,float wiped,float slide){
 vec2 p=(uv*vec2(1.778,1.0)+seed)*scale;
 float id=floor(p.x);
 float spd=slide*(.38+1.48*hash(vec2(id,seed)));
 p.y-=time*spd+slide*.32*sin(2.0*time+id);
 vec2 cell=floor(p);
 vec2 h=rnd(cell);
 float life=fract(time*(.32+h.x*.32)+h.y);
 float size=(.036+.104*h.x*h.y)*smoothRange(.0,.085,life)*smoothRange(1.0,.84,life);
 size*=smoothRange(.012,.52,wiped-hash(cell+7.0)*.95);
 vec2 d=fract(p)-.5-(h-.5)*.54;
 d.x+=slide*.032*sin(6.0*d.y+id+2.0*time);
 d.y*=.91-.37*slide;
 float r=length(d);
 float a=1.0-smoothRange(size*.72,size+.00152*scale,r);
 return vec3(d/max(.023,size)*a,a);
}
float wipeArm(vec2 p,vec2 pivot,float phase,float start,float sweep,out float age){
 vec2 d=p-pivot;
 float r=length(d);
 float angle=atan(-d.y,d.x);
 float a=start+sweep*(.5-.5*cos(phase*6.283185));
 float t=acos(1.0-2.0*saturate((angle-start)/sweep))/6.283185;
 float elapsed=min(fract(phase-t),fract(phase+t));
 age=3.0;
 if(r>.176&&r<1.035&&angle>=start&&angle<start+sweep&&vehicle.z>.01)
     age=elapsed/max(.1,vehicle.z);
 vec2 arm=vec2(cos(a),-sin(a));
 float x=dot(d,arm),y=dot(d,vec2(-arm.y,arm.x));
 float band=abs(y-.008*sin(x*4.0));
 float blade=(1.0-smoothRange(.006,.009,band))*smoothRange(.16,.19,x)*smoothRange(1.04,1.034,x);
 float joint=(1.0-smoothRange(.008,.011,abs(y+.023*sin(5.0*x))))*smoothRange(.65,.57,x)*step(0.0,x);
 return max(blade,joint);
}
vec4 finishScene(vec2 uv){
 vec2 p=uv*vec2(1.778,1.0);
 float w1,w2;
 float blade=wipeArm(p,vec2(.132,1.143),vehicle.y,.115,1.59,w1);
 blade=max(blade,wipeArm(p,vec2(.861,1.142),vehicle.y,.103,1.38,w2));
 float washed=min(w1,w2);
 vec3 drops=vec3(0.0);
 if(vehicle.w>0.0){
   drops=bead(uv,24.0,3.17,washed,0.0)+bead(uv,49.0,4.53,washed,0.0)*.82+bead(uv,13.0,6.41,washed,.81)*.9;
   drops+=bead(uv,93.0,1.15,washed,0.0)*.6;
 }
 vec2 q=uv-drops.xy*vec2(.014,.022);
 vec3 c=textureLod(resolved,q,0.0).rgb;
 vec2 nd=(uv*2.0-1.0)*vec2(1.0,-1.0)*viewport.zw;
 if(nd.y<-.373){
    float z=.591/(-nd.y-.088);
    float x=nd.x*z-.16;
    float rib=exp2(-sq((abs(x)-.52)/.091));
    float a=smoothRange(-.018,.021,1.935-.304*x*x-.38*pow(abs(x),8.0)-z+.029*rib);
    vec2 refl=vec2(uv.x+.017*sign(x)*rib,1.126-uv.y+.11*x*x+.061*rib);
    vec3 car=textureLod(resolved,refl,0.0).rgb*vec3(.37,.45,.52)+vec3(.019,.038,.064)+.052*rib;
    car+=arc*flash*.11;
    c=mix(c,car,a);
 }
 float lineRain=.78*streaks(uv,107.0,17.0)+.54*streaks(uv,153.0,27.0)+.38*streaks(uv,243.0,76.0);
 vec3 rainLight=whiteHot*(.063+.29*smoothRange(.32,.86,uv.y))+.48*c+arc*.61*flash;
 c+=lineRain*rainLight*.75;
 float dropA=saturate(drops.z);
 vec3 spec=textureLod(resolved,vec2(uv.x,.3)+drops.xy*.17,0.0).rgb;
 c=mix(c,c*.63+.29*spec+(.15+.28*flash)*pow(saturate(-drops.y+.32*drops.x),3.0)*whiteHot,dropA);
 if(vehicle.w>0.0){
    c+=vec3(.011,.022,.036)*(.84+.41*flash)*saturate(washed*1.1);
    c=mix(c,vec3(.011,.021,.034)+.043*flash,blade*.98);
 }
 c+=.005*(hash(gl_FragCoord.xy)-.5);
 return vec4(saturate(c),1.0);
}`

import {renderer,slope} from './scene.js?v=2'
const $=id=>document.getElementById(id),world=$('world'),rain=$('weather'),ctx=null
const g={z:0,x:1.63,theta:0,dist:0,time:0,speed:0,hit:0,flash:0,high:true,steer:0,phase:0,wipe:.73,glass:true,azimuth:.292}
let scene,playing=false,started=false,muted=false,storm=!matchMedia('(prefers-reduced-motion: reduce)').matches,auto=false,keys={},wipe=1,phase=0,steer=0
let age=50,next=2.85,last=0,notice=0,audio,master,motor,rev,noise,scale=1
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),rnd=Math.random
function size(){
 let ratio=Math.min(devicePixelRatio,1.45,Math.sqrt(2700000/(innerWidth*innerHeight)))*scale
 world.width=rain.width=Math.round(innerWidth*ratio);world.height=rain.height=Math.round(innerHeight*ratio)
}
size();addEventListener('resize',()=>{size();if(scene&&!playing)scene.draw(g)})
function message(t){$('note').textContent=t;notice=1.7}
function volume(){if(master)master.gain.setTargetAtTime(playing&&!muted?.49:0,audio.currentTime,.04)}
function engine(){
 if(!window.AudioContext)return
 if(audio){audio.resume();volume();return}
 audio=new AudioContext();master=audio.createGain();master.connect(audio.destination);volume()
 noise=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate)
 const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=rnd()*2-1
 const s=audio.createBufferSource(),f=audio.createBiquadFilter(),a=audio.createGain()
 f.frequency.value=4100;f.type='lowpass';a.gain.value=.29;s.buffer=noise;s.loop=true;s.connect(f).connect(a).connect(master);s.start()
 motor=audio.createOscillator();motor.type='triangle';rev=audio.createGain();motor.frequency.value=35;rev.gain.value=.1;motor.connect(rev).connect(master);motor.start()
}
function thunder(){
 if(!audio)return
 let s=audio.createBufferSource(),f=audio.createBiquadFilter(),a=audio.createGain(),t=audio.currentTime+.65+rnd()*.8
 s.buffer=noise;s.loop=true;f.frequency.value=149;f.Q.value=1.6
 a.gain.setValueAtTime(.01,t);a.gain.linearRampToValueAtTime(3.7,t+.09);a.gain.exponentialRampToValueAtTime(.01,t+4.6)
 s.connect(f).connect(a).connect(master);s.start(t);s.stop(t+4.7)
}
function strike(){
 if(!storm){message('번개 꺼짐');return}
 if(age<3.4)return
 scene.bolt();g.azimuth=Math.atan(slope(g.z))+g.theta*.72+rnd()*.455-.235;age=0;next=7+rnd()*7;thunder()
}
function labels(){
 $('light').textContent='번개 '+(storm?'켬':'끔');$('sound').textContent='소리 '+(muted?'끔':'켬')
 $('full').textContent=document.fullscreenElement?'화면 복귀':'전체 화면'
}
labels()
function start(){
 if(!scene||playing)return
 playing=true;document.body.classList.add('driving')
 if(!started){g.speed=6;started=true;message(matchMedia('(pointer:coarse)').matches?'가속 버튼을 길게 누르세요':'W 가속   ·   A D 조향   ·   C 정속 주행')}
 last=performance.now();requestAnimationFrame(frame)
 try{engine()}catch{muted=true;labels()}
}
function pause(){
 if(!playing)return
 playing=false;keys={};volume();document.body.classList.remove('driving');$('menu').classList.add('paused')
 $('play').textContent='RESUME';$('desc').textContent='일시 정지   /   '+(g.dist/1000).toFixed(2)+' km'
 document.querySelectorAll('.hit').forEach(el=>el.classList.remove('hit'))
}
function action(k){
 if(k==='KeyF'){storm=!storm;g.flash=0;age=50;labels();message($('light').textContent)}
 if(k==='KeyM'){muted=!muted;volume();labels();message($('sound').textContent)}
 if(!playing){if(['Enter','KeyW','ArrowUp','Escape'].includes(k)&& (k!=='Escape'||started))start();return}
 if(k==='Escape')pause()
 if(k==='KeyT')strike()
 if(k==='KeyV'){g.glass=!g.glass;message(g.glass?'앞유리 켬':'앞유리 끔')}
 if(k==='KeyX'){wipe=(wipe+1)%3;message(['와이퍼 끔','와이퍼 보통','와이퍼 빠르게'][wipe])}
 if(k==='KeyL'){g.high=!g.high;message(g.high?'상향등':'하향등')}
 if(k==='KeyC'){auto=!auto;message(auto?'정속 주행 60 km/h':'정속 주행 해제')}
 if(k==='KeyR'){g.speed=0;g.x=1.63;g.theta=steer=0;auto=false;message('차로 복귀')}
}
$('play').onclick=start
if(!document.fullscreenEnabled)$('full').hidden=true
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
document.addEventListener('fullscreenchange',labels)
addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return
 if(!playing&&['Enter','Space'].includes(e.code)&&document.activeElement.tagName==='BUTTON')return
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Enter'].includes(e.code))e.preventDefault()
 if(!e.repeat)action(e.code)
 keys[e.code]=true
})
addEventListener('keyup',e=>keys[e.code]=false)
for(let b of document.querySelectorAll('[data-act]'))b.onclick=()=>action(b.dataset.act)
for(let b of document.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.key]=true;b.classList.add('hit')}
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>{keys[b.dataset.key]=false;b.classList.remove('hit')}
 b.oncontextmenu=e=>e.preventDefault()
}
function step(dt){
 const gas=keys.KeyW||keys.ArrowUp,brake=keys.KeyS||keys.ArrowDown
 let turn=Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft))
 g.time+=dt;age+=dt;next-=dt;notice-=dt
 if(notice<0)$('note').textContent=''
 if(next<0&&storm)strike()
 g.flash=storm?Math.exp(-age*4)*(.7+.29*Math.cos(age*29))+.51*Math.exp(-Math.abs(age-.22)*18):0
 if(brake||keys.Space||gas)auto=false
 let speed=g.speed
 speed+=dt*(gas?6.25:auto?clamp((16.67-speed)*2+1.9,0,6):brake?speed>0?-11:-3:0)
 let friction=(keys.Space?20:.78)+.004*speed*speed
 g.speed=Math.sign(speed)*clamp(Math.abs(speed)-dt*friction,0,speed>0?36:6)
 steer+=(turn-steer)*Math.min(1,dt*7)
 g.theta+=(steer*(.36-.005*Math.abs(speed))-g.theta)*Math.min(1,dt*6)
 const ds=g.speed*dt
 g.dist+=Math.abs(ds);g.z=(768+g.z+ds*Math.cos(g.theta)/Math.hypot(1,slope(g.z)))%768
 g.x+=ds*Math.sin(g.theta);g.hit=Math.max(0,g.hit-dt*2.2)
 if(Math.abs(g.x)>3.51){
  g.x=Math.sign(g.x)*3.29;g.speed*=.39;g.theta*=-.44;g.hit=1;auto=false;message('갓길 접촉')
 }
 if(motor){motor.frequency.setTargetAtTime(32+Math.abs(g.speed)*2.9,audio.currentTime,.09);rev.gain.setTargetAtTime(gas?.23:.13,audio.currentTime,.08)}
 if(wipe||phase>0){phase+=dt*(wipe===2?1.22:.69);if(phase>=1)phase=wipe?phase-1:0}
}
let slow=0
function frame(now){
 if(!playing)return
 let dt=clamp((now-last)*.001,0,.09);last=now
 if(dt>.038)slow++;else slow=Math.max(0,slow-1)
 if(slow>21&&scale>.6){scale*=.8;size();slow=0}
 let steps=Math.max(1,Math.ceil(dt*100))
 for(let i=0;i<steps;i++)step(dt/steps)
 g.steer=steer;g.phase=phase;g.wipe=wipe===2?1.27:(wipe||phase>0?.73:0);scene.draw(g)
 $('speed').textContent=String(Math.round(Math.abs(g.speed)*3.6)).padStart(3,'0')
 $('dist').textContent=(auto?'CRUISE   ':g.speed<0?'R   ':'')+(g.dist/1000).toFixed(2)+' km'
 requestAnimationFrame(frame)
}
try{
 scene=await renderer(world);g.flash=storm?.57:.06;scene.draw(g);$('menu').classList.add('ready')
 $('play').textContent='PLAY NOW';$('play').disabled=false
}catch(e){
 console.error(e);$('play').textContent='RETRY';$('play').disabled=false;$('play').onclick=()=>location.reload()
 $('info').textContent='Chrome 또는 Edge에서 그래픽 가속을 켜고 다시 시도하세요.'
}

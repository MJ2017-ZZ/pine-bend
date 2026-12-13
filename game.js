import {renderer} from './scene.js?v=3'
const $=id=>document.getElementById(id),world=$('world'),rain=$('weather'),ctx=null
const g={z:0,x:1.63,theta:0,dist:0,time:0,speed:0,hit:0,flash:0,high:true,steer:0,phase:0,wipe:.73,glass:true,azimuth:.292}
let scene,core,playing=false,started=false,muted=false,storm=matchMedia('(prefers-reduced-motion: reduce)').matches?0:2,keys={}
let last=0,notice=0,audio,master,queued=0,scale=1,raf=0
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const fields='z x theta dist time speed hit flash high steer phase wipe glass azimuth seq hits cruise tilt wipeMode assist target age'.split(' ')
function snapshot(ptr){
 const view=new Float32Array(core.memory.buffer,ptr,22)
 if(g.seq!==undefined&&view[14]!==g.seq)scene.bolt()
 if(view[15]>g.hits)message('갓길 접촉   ·   R 차로 복귀')
 fields.forEach((k,i)=>g[k]=view[i])
}
function size(){
 let ratio=Math.min(devicePixelRatio,1.45,Math.sqrt(2700000/(innerWidth*innerHeight)))*scale
 world.width=rain.width=Math.round(innerWidth*ratio);world.height=rain.height=Math.round(innerHeight*ratio)
}
size();addEventListener('resize',()=>{size();if(scene&&!playing)scene.draw(g)})
function message(t){$('note').textContent=t;notice=1.7}
function volume(){if(master)master.gain.setTargetAtTime(playing&&!muted?.82:0,audio.currentTime,.028)}
function pump(){
 if(!playing||!audio||audio.state!=='running'||muted)return
 let now=audio.currentTime
 if(queued<now)queued=now+.012
 while(queued<now+.155){
  const data=new Int16Array(core.memory.buffer,core.sound(),8192),clip=audio.createBuffer(2,4096,48000)
  for(let k=0;k<2;k++){let a=clip.getChannelData(k);for(let i=0;i<4096;i++)a[i]=data[i*2+k]/32768}
  const src=audio.createBufferSource();src.buffer=clip;src.connect(master);src.start(queued);queued+=4096/48000
 }
}
function engine(){
 if(!window.AudioContext)return
 if(!audio){audio=new AudioContext();master=audio.createGain();master.connect(audio.destination);setInterval(pump,48)}
 audio.resume();volume();pump()
}
function labels(){
 $('light').textContent='번개 '+(['끔','은은하게','강하게'][storm]);$('sound').textContent='소리 '+(muted?'끔':'켬')
 $('full').textContent=document.fullscreenElement?'화면 복귀':'전체 화면'
}
labels()
function start(){
 if(!scene||playing)return
 playing=true;document.body.classList.add('driving')
 if(!started){core.start();started=true;if(matchMedia('(pointer:coarse)').matches)message('가속 버튼을 길게 누르세요')}
 last=performance.now();raf=requestAnimationFrame(frame)
 try{engine()}catch{muted=true;labels()}
}
function pause(){
 if(!playing)return
 playing=false;cancelAnimationFrame(raf);keys={};volume();document.body.classList.remove('driving');$('menu').classList.add('paused')
 $('play').textContent='RESUME';$('desc').textContent='일시 정지   /   '+(g.dist/1000).toFixed(2)+' km'
 document.querySelectorAll('.hit').forEach(el=>el.classList.remove('hit'))
}
function action(k){
 if(k==='KeyF'){storm=(storm+2)%3;if(core){core.strength(storm);snapshot(core.tick(0,0,0,0,0));if(!playing&&scene)scene.draw(g)}labels();message($('light').textContent)}
 if(k==='KeyM'){muted=!muted;volume();labels();message($('sound').textContent)}
 if(!playing){if(['Enter','KeyW','ArrowUp','Escape'].includes(k)&& (k!=='Escape'||started))start();return}
 if(k==='Escape')pause()
 if(/^Key[TVXLCGR]$/.test(k)){
  if(k==='KeyT'&&(!storm||g.age<3.4)){message(!storm?'번개 꺼짐':'잠시 후 다시 시도하세요');return}
  core.control(k.charCodeAt(3));snapshot(core.tick(0,0,0,0,0))
  const desc={KeyV:g.glass?'앞유리 켬':'앞유리 끔',KeyX:['와이퍼 끔','와이퍼 보통','와이퍼 빠르게'][g.wipeMode],KeyL:g.high?'상향등':'하향등',KeyG:g.assist?'조향 보조 켬':'조향 보조 끔',KeyR:'차로 복귀',KeyC:g.cruise?'정속 주행 '+Math.round(g.target*3.6)+' km/h':'정속 주행 해제'}
  if(desc[k])message(desc[k])
 }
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
 const turn=Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft))
 snapshot(core.tick(dt,+!!gas,+!!brake,turn,+!!keys.Space))
 notice-=dt;if(notice<0)$('note').textContent=''
}
let slow=0
function frame(now){
 if(!playing)return
 let dt=clamp((now-last)*.001,0,.09);last=now
 if(dt>.038)slow++;else slow=Math.max(0,slow-1)
 if(slow>21&&scale>.6){scale*=.8;size();slow=0}
 let steps=Math.max(1,Math.ceil(dt*100))
 for(let i=0;i<steps;i++)step(dt/steps)
 scene.draw(g)
 $('read').style.setProperty('--power',(10+Math.abs(g.speed)*2.49)+'%')
 $('assist').textContent=(g.high?'상향등':'하향등')+'　'+(g.assist?'조향 보조':'수동 조향')
 $('speed').textContent=String(Math.round(Math.abs(g.speed)*3.6)).padStart(3,'0')
 $('dist').textContent=(g.cruise?'CRUISE   ':g.speed<0?'R   ':'')+(g.dist/1000).toFixed(2).padStart(5,'0')+' km'
 raf=requestAnimationFrame(frame)
}
try{
 const drive=fetch('./drive.wasm?v=3').then(r=>r.arrayBuffer()).then(bytes=>WebAssembly.instantiate(bytes,{env:{atanf:Math.atan,tanhf:Math.tanh}}))
 const [view,game]=await Promise.all([renderer(world),drive])
 core=game.instance.exports;core.__wasm_call_ctors();core.strength(storm)
 snapshot(core.tick(0,0,0,0,0));scene=view;scene.draw(g);$('menu').classList.add('ready')
 $('play').textContent='PLAY NOW';$('play').disabled=false
}catch(e){
 console.error(e);$('play').textContent='RETRY';$('play').disabled=false;$('play').onclick=()=>location.reload()
 $('info').textContent='Chrome 또는 Edge에서 그래픽 가속을 켜고 다시 시도하세요.'
}

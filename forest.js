// Starting random state at each 12 m boundary, recorded from the C++ course.
const seeds=[1948831,2511296154,3002679323,932776061,298646542,3421271041,3787221849,3167128608,2706301011,2287113307,122378785,1110268237,46861714,3943360990,1175525939,3944528261,3118747766,708492088,1789778048,3431436775,3396724252,183114292,4168197856,1948481696,1011395064,1378132907,1618295117,1732035711,1034752182,1071614106,539444722,154418753,2039006932,3420495123,3205211997,1377317964,395068152,3096906544,1311587051,3581107707,904577215,482804972,3920658491,1117991753,2338091137,2678413028,1404146748,1481625507,612438483,694819707,702648958,4135107830,3410304563,3131770458,4213572722,790422473,151806289,2445067360,2077100235,2032841153,1935402730,1062006052,1744652692,1594023032]
export const wasm=fetch('./forest.wasm?v=3').then(r=>r.arrayBuffer()).then(bytes=>WebAssembly.instantiate(bytes,{env:{sinf:Math.sin,cosf:Math.cos,atanf:Math.atan,powf:Math.pow,expf:Math.exp}})).then(o=>o.instance.exports)
if(typeof document==='undefined'){
 self.onmessage=async ({data:i})=>{
  const core=await wasm
  core.build(i,seeds[i])
  const b=core.memory.buffer,v=b.slice(core.vertices(),core.vertices()+core.nv()*48),data=b.slice(core.indices(),core.indices()+core.ni()*4)
  const offset=core.groups(),meta=new Uint32Array(b),bounds=new Float32Array(b),groups=[]
  for(let j=0;j<core.ng();j++){
   const a=offset/4+9*j
   let [x,y,z,X,Y,Z]=bounds.subarray(a+2,a+8)
   groups.push({start:meta[a]*4,count:meta[a+1],pass:meta[a+8],x:(x+X)/2,y:(y+Y)/2,z:(z+Z)/2,dx:(X-x)/2,dy:(Y-y)/2,dz:(Z-z)/2})
  }
  postMessage({i,v,data,groups},[v,data])
 }
}

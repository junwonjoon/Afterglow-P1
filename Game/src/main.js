// Afterglow  |  The road to the sea
// Metres. +Y up, +Z to the bay. A zero heading looks south.
const $=id=>document.getElementById(id)
const canvas=$('world')
const {abs,sin,cos,tan,atan2,asin,PI,sqrt,hypot,floor,ceil,min,max,round,pow,exp}=Math
const TAU=PI*2, RAD=PI/180
const clamp=(n,a=0,b=1)=>min(b,max(a,n))
const lerp=(a,b,k)=>a+k*(b-a)
const smooth=t=>(t=clamp(t),t*t*(3-2*t))
const step=(a,b,n)=>smooth((n-a)/(b-a))
const fract=t=>t-floor(t)
const wrap=t=>t-TAU*floor((t+PI)/TAU)
const sq=x=>x*x, dist=(x,z,a,b)=>sqrt(sq(x-a)+sq(z-b))
const mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const norm=a=>mul(a,1/(sqrt(dot(a,a))||1))
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],O=[0,0,0]
let randomSeed=724553
const random=()=>((randomSeed=Math.imul(1664525,randomSeed)+1013904223>>>0)/4294967296)
const range=(a,b)=>lerp(a,b,random()), pick=list=>list[floor(random()*list.length)]
function hash(x,z){
  let v=Math.imul(x,71337319)^Math.imul(z,178114841)
  v=Math.imul(v^v>>>13,0x7feb352d)
  return ((v^v>>>16)>>>0)/4294967296
}
function noise(x,z){
  const a=floor(x),b=floor(z),u=smooth(x-a),v=smooth(z-b)
  return lerp(lerp(hash(a,b),hash(a+1,b),u),lerp(hash(a,b+1),hash(a+1,b+1),u),v)
}
const WHITE=0xffffff, WOOD=0x704643, INK=0x333246, IRON=0x424759, CREAM=0xffedcb, TEAL=0x477782, VERM=0xb9422e
const colors=new Map()
function rgb(c){
  if(typeof c!=='number')return c
  let a=colors.get(c)
  if(!a){a=[(c>>16)&255,(c>>8)&255,c&255];colors.set(c,a)}
  return a
}
const tint=(c,f)=>mul(rgb(c),f)
const toFloat=c=>tint(c,1/255)
const places=DATA.roads.map(([p],i)=>({id:i,x:p[0],z:p[1],get name(){return tr('places')[i]}}))
const seats=[], houses=[], lights=[], obstacles=[], poles=[], cables=[], bells=[], footprints=[]
const sides=[-1,1]
const game={phase:'loading',ready:false,hidden:document.hidden,clock:960,fixed:false,preview:null,tide:Math.random()*79,age:0,visited:false,familiar:false,known:false,friends:[],seat:null,memory:null,ride:null,trip:null,sailing:false,voyage:null,fishing:null,hud:true,place:-1}
const prefs={language:'en',signs:'ja',weather:'auto',cup:0,flowers:0,speed:1.4,sensitivity:1,ambient:68,steps:66,music:23,motion:70,reduced:false,quality:'auto',fpsLimit:0,showFps:false,drag:false,hudMode:'brief',sleeves:false}
const eye={x:places[0].x,y:43.6,z:places[0].z,yaw:-.09,pitch:-.08,foot:42,lift:1.6,moving:false}
const near=(x,z)=>dist(eye.x,eye.z,x,z)
const nowLight=()=>game.preview===null?game.clock:game.preview
const phaseName=t=>tr('phases')[t<480?0:t<1200?1:t<1740?2:t<2160?3:4]
const perf={frames:0,draws:0,triangles:0,scale:1,fps:0}
let gl,renderer,audio,actors
const wallClock=()=>performance.now()/1000
function fail(error){
  console.error(error)
  $('status').textContent=error.message||String(error)
  $('status').hidden=false
  for(const id of ['atlas','hud','menu','coverTools','together','start','again'])$(id).hidden=true
  for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close()
  audio?.pause()
  fadeTitle?.cancel();fadeTitle=null
  $('title').classList.remove('returning')
  $('title').inert=false;$('title').hidden=false
  $('retry').hidden=false
  $('retry').focus()
  game.phase='error'
}

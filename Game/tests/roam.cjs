// Sample all directions without steering around obstacles or toward a road.
// The same seed reproduces a bad frame in the real movement controller.
const {check}=require('./layout.cjs')
const assert=require('node:assert/strict')
const samples=Number(process.env.ROAM||2400),hz=Number(process.env.ROAM_HZ||30)
const selected=process.env.ROAM_CASE===undefined?-1:Number(process.env.ROAM_CASE)
assert(Number.isInteger(samples)&&samples>=0&&[30,60,90].includes(hz))
assert(Number.isSafeInteger(selected)&&selected>=-1,'ROAM_CASE must be a nonnegative integer')
check(String.raw`
{
  game.phase='walking';game.hidden=false;game.ready=false;refreshHud=()=>{}
  const hz=${hz},samples=${samples},selected=${selected},dt=1/hz
  const r=(n,k)=>hash(n+7077,k+4005)
  let frames=0,trials=0,peak=0,porches=0,chairs=0
  // Collision freedom alone misses shoulders wedged into a corner. Use
  // the actual step solver and require an exit after releasing the keys.
  function canLeave(){
    const pose={...eye},before={...gait}
    for(let i=0;i<16;i++){
      const a=TAU*i/16
      const travel=placeFoot(.014*sin(a),.014*cos(a))
      const free=travel>0&&dist(pose.x,pose.z,eye.x,eye.z)>.005
      Object.assign(eye,pose);Object.assign(gait,before)
      if(free)return true
    }
    return false
  }
  function spawn(x,z,yaw){
    const y=heightAt(x,z)
    Object.assign(eye,{x,z,foot:y,lift:1.6,y:y+1.6,yaw,pitch:-.003})
    held.clear();settleStride();walking(dt)
  }
  function tick(n){
    const x=eye.x,z=eye.z
    game.age+=dt;walking(dt);frames++
    const d=dist(x,z,eye.x,eye.z)
    const sole=gait.air?gait.altitude:gait.sole
    peak=max(peak,d)
    const where=()=>JSON.stringify({id:n,hz,from:[x,z],to:[eye.x,eye.z],sole,platform:gait.platform?.tag,
      replay:typeof n==='number'?'ROAM_CASE='+n+' ROAM_HZ='+hz+' npm run test:roam':undefined})
    if(!Number.isFinite(eye.y)||!canWalk(eye.x,eye.z,eye.foot))throw Error('off map '+where())
    if(d>runSpeed()*dt*1.022)throw Error('horizontal ejection '+where())
    // Below the footbridge the lower limit is the actual bank. The deck
    // is a ceiling there, and must clear the walker's head.
    const below=underDeck(eye.x,eye.z,sole)
    const ground=heightAt(eye.x,eye.z,below)
    if(sole<supportAt(eye.x,eye.z,ground)-.0001)throw Error('below floor '+where())
    if(below&&sole+eye.lift>bridgeCeiling(eye.x,eye.z,sole)+.001)throw Error('inside deck '+where())
    if(!hasClearance(eye.x,eye.z,sole+.001,BODY-.0001))throw Error('inside object '+where())
  }
  function trial(x,z,yaw,n,jog,hop){
    if(selected!==-1&&selected!==n)return false
    const y=heightAt(x,z)
    if(!canWalk(x,z,y)||!hasClearance(x,z,supportAt(x,z,y)+.002,.226))return false
    spawn(x,z,yaw)
    held.add('KeyW')
    if(jog)held.add('ShiftLeft')
    const j=round(hz*(.13+.38*r(n,122)))
    if(selected===n)console.log('Replaying',{n,hz,x,z,yaw,jog,jumpFrame:hop?j:null})
    for(let i=0;i<ceil(2.55*hz);i++){
      if(i===j&&hop)jump()
      if(i===round(hz*1.57))held.clear()
      tick(n)
    }
    // On a descending cliff the landing may be far below the takeoff.
    for(let i=0;i<hz*1.6&&gait.air;i++)tick(n)
    assert(!gait.air,'failed to settle '+[n,x,z,yaw])
    assert(canLeave(),'trapped after landing '+[n,hz,eye.x,eye.z,gait.sole,gait.platform?.tag])
    trials++
    return true
  }
  const regressions=new Set([1665,1778,1861,2130,3256,4652,5825,7537,10006,11939,15834,23154,23583,31110,33323])
  function roam(n){
    // The new station handrail overlaps the old start of 1778 by 22 mm.
    // Keep approaching that post from the same side, with a 55 mm setback.
    const x=18+281*r(n,1),z=4+229*r(n,2)-(n===1778?.055:0)
    const ran=trial(x,z,TAU*r(n,3),n,n%3!==2,n%4!==0)
    if(regressions.has(n))assert(ran,'lost regression start '+[n,x,z])
  }
  if(selected===-1){
    for(let n=0;n<samples;n++)roam(n)
    // Previously failing landings, including the platform bank at 5825.
    for(const n of regressions)if(n>=samples)roam(n)
  }else if(selected<100000)roam(selected)
  for(const [id,h] of houses.entries())for(let i=0;i<24;i++){
    const a=i*TAU/24,u=sin(a),v=cos(a)
    const d=min(.5*h.w/abs(u),.5*h.d/abs(v))+1.515
    const [x,z]=lotPosition(h,d*u,d*v)
    if(trial(x,z,h.yaw+PI+a+.64*sin(i*5.11),100000+id*40+i,i%3===0,i%3!==2))porches++
  }
  for(const [j,p] of seats.entries())for(let i=0;i<20;i++){
    const a=i*TAU/20+p.yaw,x=p.x+1.43*sin(a),z=p.z+1.43*cos(a)
    if(trial(x,z,a+PI,200000+j*20+i,i%2===1,true))chairs++
  }
  if(selected!==-1)assert.equal(trials,1,'unknown or blocked start for ROAM_CASE='+selected)
  console.log(hz,'Hz',trials,'walks including',porches,'around buildings and',chairs,'around seats,',
    frames,'frames,',gait.jumps,'jumps,',gait.landings,'landings. Longest horizontal frame',peak.toFixed(5),'m')

  // Stand directly under the suspended sign, then on the two backrests.
  // The head should stop below the sign or the board, with open floor.
  const backs=['backrest station','backrest platform'].map(tag=>{
    const b=obstacles.find(o=>o.tag===tag)
    return [b.x,b.z,tag,STATION_Y+3.172]
  })
  if(selected===-1)for(const [x,z,tag,bottom] of [[STATION_X-2.947,STATION_Z-.12,'sign',STATION_Y+2.2965],...backs]){
    spawn(x,z,0)
    if(tag!=='sign'){
      const b=obstacles.find(o=>o.tag===tag)
      gait.platform=b;gait.sole=b.top;gait.pad=b.top-eye.foot
    }else assert(hasClearance(x,z))
    const start=gait.sole
    let top=0
    jump()
    for(let i=0;i<hz*1.2;i++){tick(tag);top=max(top,eye.y)}
    assert(bottom-top>=.08&&bottom-top<=.12&&!gait.air&&abs(gait.sole-start)<.001,'ceiling at '+tag)
  }
}
`)

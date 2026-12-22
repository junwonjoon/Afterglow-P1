// Visit the station using the real controller. Compare the four sills in
// the sloping car frame against the platform at their world coordinates.
const {check}=require('./layout.cjs')
check(String.raw`
{
game.phase='walking';game.hidden=false;game.ready=false;refreshHud=()=>{}
residents()
const train=actors.train
function put(x,z,yaw=0,foot=heightAt(x,z)){
  held.clear()
  Object.assign(eye,{x,z,yaw,pitch:0,foot,lift:1.6,y:foot+1.6})
  settleStride()
}
function stepTrain(h){
  game.age+=h
  runTrain(train,game.age,h)
}
function reset(age=0){
  game.age=age
  Object.assign(train,{delay:0,pace:1,yielding:false})
  trainJourney(age,train)
}
function walk(n,h=1/60){
  held.add('KeyW')
  for(let i=0;i<round(n/h);i++){walking(h);stepTrain(h)}
  held.clear()
}
const c=cos(RAIL_ROLL),s=sin(RAIL_ROLL)
// A short step off the outer girder used to drop a walker into the gap
// behind the mural. Release all keys at the edge, land, then walk out.
let exits=0
for(const hz of [30,60,90])for(const dir of sides){
  for(const x of [95.84,96.28,96.65,102.72,103.04,103.24,103.72,104.08]){
    reset()
    const z=TRACK+dir*1.78
    put(x,z,dir>0?0:PI,trackFloor(x,z))
    const level=eye.y
    walk(.08,1/hz)
    assert(abs(eye.y-level)<.14,'camera dropped through coping '+[x,z,hz,eye.y-level])
    for(let i=0;i<hz&&gait.air;i++)walking(1/hz)
    const edge=[x,dir,hz,eye.z,gait.sole]
    assert(!gait.air&&hasClearance(eye.x,eye.z,gait.sole+.001,BODY-.0001),'inside abutment '+edge)
    eye.yaw+=PI
    walk(.19,1/hz)
    assert(onRails(eye.x,eye.z),'cannot return to track '+edge)
    eye.yaw+=PI
    walk(1.52,1/hz)
    assert(dir*(eye.z-z)>1.45&&!gait.air,'pinned behind station stairs '+edge)
    exits++
  }
}
console.log(exits,'unassisted exits off the station abutments')
// The fences beside the open railway are scenery. Only the bridge
// railings above the deck and the actual moving carriages remain solid.
for(const x of [157,163,180,194,208,219,241,252,274,282]){
  for(const dir of sides){
    reset()
    const z=TRACK-3.94*dir
    put(x,z,dir<0?PI:0)
    walk(1.13,1/60)
    assert((eye.z-z)*dir>1.01,'invisible rail fence '+[x,z,eye.z])
  }
}
for(const x of [179,195,208,217,229,245,254,276,282])for(const dir of sides){
  reset()
  const z=TRACK-4.21*dir
  put(x,z,dir<0?PI:0)
  walk(9.5,1/60)
  assert((eye.z-z)*dir>8.44,'blocked between rail fences '+[x,z,eye.z])
}
// Pass directly by the observer at track speed. Only the eye pose may
// vibrate, and only close to moving axles when motion is enabled.
{
  put(195,163.4,0,railway(195))
  const standing={x:eye.x,z:eye.z,yaw:eye.yaw,foot:eye.foot},peak=[]
  prefs.motion=100
  for(let j=-100;j<=100;j++){
    train.x=195+j*.15;train.speed=TRAIN_SPEED
    headMotion(0)
    peak.push(abs(gait.rise))
    assert(abs(gait.pitch)<.0017&&abs(gait.roll)<.0006)
  }
  for(const [key,value] of Object.entries(standing))assert.equal(eye[key],value)
  assert(max(...peak)>.0055&&max(...peak)<.008,'missing or excessive axle vibration')
  const silent=()=>{headMotion(0);assert.equal(abs(gait.rise)+abs(gait.pitch)+abs(gait.roll)+abs(gait.across),0)}
  train.x=193;prefs.motion=0;silent()
  prefs.motion=100;prefs.reduced=true;silent()
  prefs.reduced=false;gait.air=true;gait.altitude=gait.sole;silent();gait.air=false
  eye.z=TRACK-20;silent();eye.z=163.4
  prefs.reduced=false;train.speed=0;silent()
  train.speed=TRAIN_SPEED;train.x=248;silent()
  prefs.motion=70;reset()
}
{
  const arrival=(TRAIN_STOP+37)/TRAIN_SPEED+BRAKE/2-10
  for(const dt of [-7,-6,0,1,DWELL,DWELL+1,DWELL+5])assert.equal(brakePressure(trainJourney(arrival+dt,{})),0)
  for(const dt of [-3,-2,-1])assert(brakePressure(trainJourney(arrival+dt,{}))>.9)
  assert(brakePressure({yielding:true,speed:TRAIN_SPEED*.42})>.9)
  assert.equal(brakePressure({yielding:true,speed:0}),0)
}
for(const side of sides)for(const door of sides){
  for(const edge of [-.552,0,.552]){
    const x=side*carOffset+door*3.333+edge
    const u=TRAIN_STOP+x*c-DOOR_SILL*s
    const y=railway(TRAIN_STOP)+s*x+DOOR_SILL*c
    assert(abs(heightAt(u,PLATFORM_EDGE)-y)<.00001,'misaligned sill '+u)
  }
}
const stairs=[...new Set([...stairCells.values()].flat())].filter(s=>s.route===-4)
assert.equal(stairs.length,18)
for(const stair of stairs)for(let i=0;i<=10;i++)for(let j=0;j<=10;j++){
  const [a,b,c,d]=stair.points
  const [x,y,z]=mix(mix(a,b,i/10),mix(d,c,i/10),j/10)
  const exposure=y-heightAt(x,z,true)
  assert(exposure>0&&exposure<.31,'unsupported station step '+[x,z,exposure])
}
for(const off of [-.86,0,.86]){
  put(102.87,STATION_Z+off,PI/2)
  walk(6.7)
  assert(eye.x>111.18&&abs(gait.sole-STATION_Y)<.02,'station climb '+[eye.x,eye.z,gait.sole])
  eye.yaw=-PI/2;walk(6.8)
  assert(eye.x<103&&!gait.air,'station descent')
}
// The platform edge must be reachable without a seam or an invisible wall.
// Probe both diagonals and the narrow ledge just beyond either end.
for(let i=-700;i<=700;i++)for(let j=0;j<=50;j++){
  const x=TRAIN_STOP+i*.02,z=TRACK-1.825+j*.02
  if(!onPlatform(x,z))assert(heightAt(x,z,true)<trackFloor(x,z),'bank above steel '+[x,z])
}
reset()
put(TRAIN_STOP,163.14)
walk(2)
assert(abs(eye.z-TRACK)<.12&&abs(gait.sole-sleeperLevel(eye.x))<.001,'track floor '+[eye.z,gait.sole])
for(let i=0;i<2400;i++)stepTrain(1/60)
assert(train.yielding&&train.speed===0&&abs(eye.x-train.x-NOSE-2.6)<.001)
eye.yaw=PI;walk(.76);held.add('KeyW');jump();walk(1.2)
assert(eye.z<164&&gait.sole>railway(eye.x)&&!gait.air,'return to platform')
let dwell=0
for(let i=0;i<1800;i++){
  const x=train.x
  stepTrain(1/60)
  assert(train.x>=x-.00001&&train.x-x<=TRAIN_SPEED/60+.00001,'jump after standstill')
  if(train.stopped){dwell++;assert(train.x===TRAIN_STOP&&train.speed===0)}
}
assert(abs(dwell/60-DWELL)<.02&&train.x>TRAIN_STOP+5,'late service failed to stop')
// Side entry against an occupied track, then a late step ahead of a cab.
reset(20)
put(TRAIN_STOP,163.9)
walk(2)
assert(eye.z<=TRACK-1.54&&eye.z>=PLATFORM_EDGE-.02,'walked through car')
for(const hz of [10,30,60,90]){
  for(const distance of [.02,.3,5,25,50]){
    reset()
    const x=train.x+NOSE+distance
    put(x,TRACK,0,sleeperLevel(x))
    for(let j=0;j<hz*32;j++){
      stepTrain(1/hz)
      assert(train.x+NOSE<eye.x,'cab crossed occupied track')
    }
    assert(train.speed===0&&train.yielding,'train failed to wait')
  }
}
for(const x of [100,bridgeX(TRACK)]){
  reset();put(x,TRACK)
  for(let j=0;j<TRAIN_PERIOD*30;j++)stepTrain(1/30)
  assert(train.delay===0,'false brake at a separated crossing '+x)
}
// Cross under the footbridge on the track and both banks. A player who
// stays on the lower level must never collide with the upper railings.
for(const hz of [30,60,90])for(const dir of sides){
  for(const dz of [-5.6,-3,-2.4,-1.6,-1.2,0,1.2,1.6,2.4,3,5.6]){
    const z=TRACK+dz,x=bridgeX(z)-4.3*dir
    reset()
    put(x,z,dir*PI/2,onRails(x,z)?trackFloor(x,z):heightAt(x,z,true))
    walk(7,1/hz)
    assert(dir*(eye.x-x)>9.4&&abs(eye.z-z)<.001,'bridge rail blocked lower path '+[hz,dir,dz])
    assert(!gait.air&&gait.sole<bridgeY(z)-2,'fell or snapped to the deck')
  }
  for(const x of [259,263.7,264.9,265.8,269]){
    const z=TRACK-4.36*dir
    reset();put(x,z,dir>0?0:PI,heightAt(x,z,true))
    walk(7,1/hz)
    assert(dir*(eye.z-z)>8.7&&abs(eye.x-x)<.001,'could not step across rails '+[hz,dir,x])
  }
}
// Walk up the bank from below to where there is less than a palm's
// clearance. The very first jump frame must respect the timber too.
for(const hz of [30,60,90])for(const dir of sides)for(const dx of [0,.8,1.75]){
  reset()
  const x=bridgeX(TRACK)+dx*dir
  put(x,TRACK,dir>0?0:PI,trackFloor(x,TRACK))
  held.add('KeyW')
  for(let i=0;i<7*hz;i++){
    walking(1/hz)
    if(!gait.air&&bridgeCeiling(eye.x,eye.z,gait.sole)-gait.sole-eye.lift<.116)break
  }
  held.clear()
  const limit=bridgeCeiling(eye.x,eye.z,gait.sole),foot=gait.sole
  const where=[hz,eye.x,eye.z]
  assert(limit-foot-eye.lift>=0&&limit-foot-eye.lift<.116,'missed the low bank '+where)
  for(let i=0;i<.52*hz;i++)walking(1/hz)
  jump()
  assert(gait.air,'jump never started '+where)
  for(let i=0;i<hz;i++){
    walking(1/hz)
    assert(gait.altitude+eye.lift<=limit+.0001&&eye.y<=limit+.0001,'head through beam '+[...where,i])
  }
  assert(!gait.air&&abs(gait.sole-foot)<.001,'landed on bridge '+where)
}
console.log('18 low-clearance jumps on the two banks below the footbridge')
reset();put(bridgeX(TRACK),TRACK,0,sleeperLevel(bridgeX(TRACK)))
jump()
for(let j=0;j<60*30;j++){walking(1/30);stepTrain(1/30)}
assert(!gait.air&&abs(gait.sole-sleeperLevel(eye.x))<.001,'jump landed on the wrong level')
assert(train.yielding&&train.speed===0&&train.x+NOSE<eye.x,'train did not wait under the bridge')
walk(2.1)
assert(eye.z>TRACK+2&&train.speed>0,'train did not resume when track cleared')
console.log('96 lower-level crossings plus a train stop beneath the timber deck')
console.log('Four level doors, 18 supported stairs, full dwell, 20 obstruction stops, platform exit, bridge and underpass OK')
}
`)

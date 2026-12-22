// Cross the actual waterline in both directions. Leave the clock, keys,
// collision solver, boat, buoyancy and contact events on the production path.
const {check}=require('./layout.cjs')
check(String.raw`
{
  game.phase='walking';game.ready=game.hidden=false;refreshHud=()=>{}
  residents();beginSeaWatch()
  const put=(x,z,yaw=0)=>{
    held.clear()
    Object.assign(eye,{x,z,foot:heightAt(x,z),lift:1.6,y:heightAt(x,z)+1.6,yaw,pitch:-.12})
    settleStride()
  }
  function tick(dt){
    game.age+=dt;game.tide+=dt;walking(dt)
    assert([eye.x,eye.y,eye.z,gait.sole,gait.vx,gait.vz].every(Number.isFinite),'invalid swim pose')
    assert(eye.y>waterAt(eye.x,eye.z)+.034,'eye under the waves '+[eye.x,eye.y,eye.z])
  }
  function travel(hz,seconds,keys=['KeyW']){
    held.clear();for(const key of keys)held.add(key)
    for(let i=0;i<round(seconds*hz);i++)tick(1/hz)
  }
  for(const hz of [30,60,90]){
    for(const x of [85,116,137]){
      const coast=bay(x)
      put(x,coast-.32)
      travel(hz,2.47)
      assert(eye.z>coast+2.38&&!gait.swimming,'blocked while wading '+[x,hz,eye.z])
      travel(hz,4.4)
      assert(gait.swimming&&!gait.air&&eye.y<.63,'no transition to swimming')
      const z=eye.z,steps=gait.beats,prints=footprints.length
      travel(hz,4)
      const slow=eye.z-z
      assert(slow>3&&slow<7,'swim speed '+slow)
      const mid=eye.z
      travel(hz,5,['KeyW','ShiftLeft'])
      assert(eye.z-mid>slow*1.65,'no fast strokes')
      assert.equal(gait.beats,steps);assert.equal(footprints.length,prints)
      const start=eye.z
      travel(hz,3,[])
      assert(abs(eye.z-start)<.45&&!eye.moving&&gait.swimming,'drifting at rest')
      jump();assert(!gait.air,'jumped on top of water')
      travel(hz,21,['KeyS'])
      assert(!gait.swimming&&!gait.air&&eye.z<coast&&eye.y>1.5,'cannot return to land')
      jump();assert(gait.air,'jump disabled on land')
    }
    put(210.52,233.29)
    held.add('KeyW');jump()
    for(let i=0;i<2*hz;i++)tick(1/hz)
    assert(!gait.air&&gait.swimming&&eye.z>235,'jump from the pier')
    prefs.reduced=true
    travel(hz,.8,[])
    const y=eye.y
    travel(hz,5)
    assert.equal(eye.y,y);assert(!gait.pitch&&!gait.roll&&!gait.widen)
    prefs.reduced=false
  }
  for(const yaw of [0,PI*.5,PI,-PI*.5]){
    const x=158+sin(yaw)*332,z=100+cos(yaw)*332
    put(x,z,yaw)
    travel(30,15,['KeyW','ShiftRight'])
    assert(dist(x,z,eye.x,eye.z)>29&&gait.swimming,'open sea on all four sides')
    assert.equal(heightAt(eye.x,eye.z),-5)
    assert.equal(surfaceAt(eye.x,eye.z),'water')
  }
  // The former edges of the land mesh must be submerged. No seam or
  // accidental alias back to another row of the height field.
  for(let x=XMIN;x<=XMIN+NX;x++)for(const z of [ZMIN,ZMIN+NZ])assert(fields.y[grid(x,z)]< -1,'exposed edge '+[x,z])
  for(let z=ZMIN;z<=ZMIN+NZ;z++)for(const x of [XMIN,XMIN+NX])assert(fields.y[grid(x,z)]< -1,'exposed edge '+[x,z])
  for(const [x,z] of [[0,2000],[0,-2000],[819,51],[-942,132]])assert(Number.isFinite(groundAttribute(fields.sand,x,z)))
  const swimOut=(x,z,yaw=0)=>{
    game.sailing=true
    Object.assign(skiff,{x,z,yaw,speed:0,turn:0})
    eye.yaw=yaw
    skipperView()
    held.clear()
    assert(canLeaveBoat())
    jump()
    travel(60,1.5,[])
    assert(!game.sailing&&gait.swimming&&skiff.anchored)
    assert(dist(x,z,eye.x,eye.z)>1.4&&near(x,z)<2.8)
  }
  for(const a of [0,1.32,-2.74]){
    swimOut(161,401,a)
    const entry=[eye.x,eye.z]
    const save=savedSailing()
    stepOnPier(0);resumeSailing(save)
    assert(abs(eye.x-entry[0])+abs(eye.z-entry[1])<.001&&gait.swimming&&!game.sailing&&skiff.anchored,'resume in water')
    eye.yaw=atan2(skiff.x-eye.x,skiff.z-eye.z)
    travel(60,1.4)
    assert(near(skiff.x,skiff.z)>.9,'passed through the hull')
    assert.equal(interaction()?.id,'sail')
    interaction().act()
    travel(60,1.5,[])
    assert(game.sailing&&!skiff.anchored&&!gait.swimming)
    assert.equal(interaction()?.id,'cast')
    stepOnPier(0)
  }
  for(const [i,b] of BERTHS.entries()){
    moorAt(1-i)
    put(b.x,b.z,b.yaw+PI/2)
    travel(60,1.4)
    assert(!game.sailing&&eye.foot<0&&near(b.landX,b.landZ)>.8,'entered dock wall')
    assert.equal(interaction()?.id,'ladder')
    interaction().act()
    travel(60,1.6,[])
    assert(!gait.swimming&&!gait.air&&onPier(eye.x,eye.z)&&eye.foot===2.04)
    assert.equal(skiff.dock,1-i,'climbing the rungs moved a moored boat')
  }
  stepOnPier(0)
  game.sailing=true;skiff.speed=CRUISE;skipperView()
  jump();assert(!skiff.transfer,'left a moving boat')
  stepOnPier(0)
  put(136,682)
  const [occupiedX,occupiedZ]=ferry.pos
  resumeSwim({x:136,z:682,yaw:0,pitch:0,anchor:[occupiedX,occupiedZ,0]})
  assert(skiff.anchored&&skiff.x===occupiedX&&skiff.z===occupiedZ,'a passing boat erased the saved launch')
  const before=savedSailing()
  stepOnPier(1);resumeSailing(before)
  assert(!game.sailing&&gait.swimming&&eye.z===682)
  console.log('Water entries, two ladders, saved swim, anchored boat and reboarding OK')
  console.log('Beach, jumping from the pier, strokes, floating, land recovery and four offshore directions OK')
}
`)

// Replays share the same tide and bite stream, independent of the daylight
// slider. Probe the entire line, including the upswing and retrieval.
const {check}=require('./layout.cjs')
check(String.raw`
{
  residents();refreshHud=()=>{};game.ready=false;game.phase='walking';game.hidden=false
  const lamp=obstacles.find(p=>p.tag==='pier light'&&p.x<216)
  function put(x=210.5,z=233,yaw=0){
    held.clear();game.seat=game.ride=game.fishing=null
    Object.assign(eye,{x,z,yaw,pitch:-.21,y:3.64,lift:1.6,foot:2.04})
    settleStride()
  }
  put(210.5,230.2);assert(!fishingAction())
  put(210.5,233,PI);assert(!fishingAction())
  let samples=0,catches=new Set(),low=100
  for(const x of [208.55,210.5,212.47])for(const z of [231.8,233.43])for(const yaw of [-.78,.05,.84]){
    put(x,z,yaw)
    assert.equal(interaction()?.id,'cast')
    castLine(round(x*356+z*34+yaw*680))
    const r=game.fishing
    let hit=false,missed=false,release=false,waiting=false,lastFish=null
    for(let j=0;j<1600&&game.fishing;j++){
      game.tide+=1/30
      updateFishing(1/30)
      if(!game.fishing)break
      if(r.phase==='bite'&&r.attempt===0)missed=true
      if(!hit&&r.phase==='bite'&&r.attempt===1&&r.t>.32){
        hit=true;interaction().act();catches.add(r.species)
        assert.equal(r.phase,'reel')
      }
      const rig=fishingRig(r)
      if(r.phase==='wait'){
        assert(abs(rig.float[1]-waterAt(rig.float[0],rig.float[2]))<.08)
        waiting=true
      }
      if(r.phase==='release'){
        release=true
        if(lastFish&&r.t>.75)assert(rig.fish[1]<lastFish[1],'fish stalled above the water')
        lastFish=rig.fish
      }
      if(r.phase==='reel'&&r.caught){
        const gap=hypot(...sub(rig.line.at(-1),rig.fish))
        assert(abs(gap-.137)<.001,'leader separated from the fish')
      }
      for(const p of [...rig.rod,rig.float]){
        if(onPier(p[0],p[2]))assert(p[1]>2.16,'rod or float in deck')
      }
      eye.yaw=wrap(eye.yaw+.13)
      for(const p of rig.line){
        samples++
        assert(p.every(Number.isFinite),'invalid line vertex')
        if(onPier(p[0],p[2]))low=min(low,p[1]-2.04)
        assert(dist(p[0],p[2],lamp.x,lamp.z)>.25||p[1]>3.75,'lamp intersection')
      }
      if(rig.fish&&rig.fish[1]<2.2)assert(rig.fish[2]>233.75,'fish through the boards')
    }
    assert(waiting&&missed&&hit&&release&&!game.fishing,'miss & retry sequence')
    assert(dist(fishRing.x,fishRing.z,lastFish[0],lastFish[2])<.18,'splash missed the landing')
    assert(dist(fishRing.x,fishRing.z,x,z)>5,'splash hidden below casting view')
  }
  assert.equal(catches.size,2)
  assert(low>.4,'line under the pier')
  put();game.clock=1360;game.fixed=true;selectWeather('rain',true)
  castLine(88)
  advance(.09);const t=game.fishing.t
  game.phase='menu';advance(1.4)
  assert.equal(game.fishing.t,t,'pause skipped the cast')
  game.phase='walking'
  for(let i=0;game.fishing.phase!=='bite'&&i<160;i++)advance(.1)
  assert.equal(game.fishing.phase,'bite')
  assert.equal(game.clock,1360)
  assert.equal(weather.rain,1)
  const seed=game.fishing.wait
  cancelFishing();put();selectWeather('clear',true);castLine(88)
  assert.equal(game.fishing.wait,seed,'non-reproducible bite')
  for(let i=0;i<25;i++)advance(.1)
  interaction().act()
  for(let i=0;i<30;i++)advance(.1)
  assert.equal(game.fishing,null,'early retrieval')
  put();castLine(7)
  Object.assign(game.fishing,{phase:'wait',t:game.fishing.wait-.01})
  const splashTime=fishRing.start
  held.add('KeyD');advance(1/30)
  assert.equal(game.fishing,null)
  assert.equal(fishRing.start,splashTime,'bite fired after leaving the pier')
  for(const phase of ['cast','wait','bite','reel','hold','release']){
    put();castLine(7)
    Object.assign(game.fishing,{phase,t:0})
    held.add('KeyS');advance(1/30)
    assert(!game.fishing&&eye.z<233,'movement failed to free pole '+phase)
    put();castLine(7);game.fishing.phase=phase;jump()
    assert(!game.fishing&&gait.air,'first Space must jump '+phase)
  }
  const sounds=[]
  audio={
    swing(){sounds.push('cast')},
    splash(at,power,kind){assert(at.every(Number.isFinite)&&power>0);sounds.push(kind)},
    reel(caught){sounds.push(caught?'hook':'retrieve')},
    cancelLine(){sounds.push('cancel')}
  }
  put();castLine(94);updateFishing(CAST_TIME+.01)
  updateFishing(game.fishing.wait);interaction().act()
  updateFishing(REEL_TIME);updateFishing(CRADLE_TIME);updateFishing(RELEASE_TIME)
  assert.equal(sounds.join(','),'cast,land,bite,hook,tug,release','the landing and the bite should sound different')
  sounds.length=0
  put();castLine(94);updateFishing(.1);held.add('KeyS');updateFishing(10)
  assert.equal(sounds.join(','),'cast,cancel','cancelled casts must fall silent')
  sounds.length=0
  put();castLine(94);updateFishing(CAST_TIME+.01);interaction().act();updateFishing(1.9)
  assert.equal(sounds.join(','),'cast,land,retrieve','early retrieve must not sound like a catch')
  console.log(samples,'line vertices, nearest clearance above planks',low,'m, two fish, missed bites, rain, pause and cancellation OK')
}
`)

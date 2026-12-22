// Follow one physical train through two stops, two completely hidden transfers
// and back to the same door. No frame-by-frame timer in either station.
const {check}=require('./layout.cjs')
check(String.raw`
{
  residents()
  const train=actors.train
  let stops=[],links=0,old,phase
  const dt=1/60
  for(let n=0;n<=floor(TRAIN_PERIOD/dt);n++){
    const t=n*dt
    trainJourney(t,train)
    if(train.stopped&&!old?.stopped)stops.push({hill:train.hill,x:train.x,t})
    if(old){
      if(old.hill!==train.hill){
        links++
        const [,a]=cabinTunnel(old,[]),[,b]=cabinTunnel(train,[])
        const phase=b-a-round((b-a)/lampPitch)*lampPitch
        assert(abs(phase-TRAIN_SPEED*dt)<.001,'jump in the row of tunnel lights')
        for(const a of [old,train]){
          const depth=boreDepth(a.x,a.hill)
          assert(depth-NOSE>18&&depth+NOSE<TUBE,'visible portal transition')
        }
      }else assert(train.x>=old.x-1e-6&&train.x<=old.x+dt*TRAIN_SPEED+.0001)
      assert(abs(train.speed-old.speed)<=dt*TRAIN_SPEED/BRAKE+.0001)
      assert(abs(train.distance-old.distance)<=dt*TRAIN_SPEED+.0001,'axle discontinuity')
    }
    for(const hill of [false,true]){
      const eta=platformWait(train,hill)
      assert.equal(eta===0,train.stopped&&train.hill===hill)
      if(eta)assert.equal(trainJourney(t+eta+.00001,{}).hill,hill)
    }
    if(train.doors>0){
      assert(train.stopped&&train.speed===0&&train.until>.15)
      assert.equal(train.x,train.hill?HILL_STOP:TRAIN_STOP)
    }
    old={...train}
  }
  assert.equal(links,2)
  assert.equal(stops.length,2)
  assert(!stops[0].hill&&stops[1].hill)
  assert(abs(stops[0].t-17.2)<.03)
  console.log('Single service',stops,'seconds per circuit',TRAIN_PERIOD)
  game.phase='walking';game.hidden=false;game.ready=false;refreshHud=()=>{}
  selectWeather('rain',true)
  function at(age){
    game.age=age;train.delay=0;train.pace=1;train.yielding=false
    trainJourney(age,train)
  }
  function put(x,z,yaw=0,y=heightAt(x,z)){
    game.ride=game.seat=null;held.clear()
    Object.assign(eye,{x,z,yaw,pitch:0,lift:1.6,y:y+1.6,foot:y})
    settleStride()
  }
  function stepFor(seconds,hz=30){
    const n=ceil(seconds*hz)
    for(let i=0;i<n;i++)advance(seconds/n)
  }
  // The actual footprint crosses both ways. A gesture, a timer, or
  // standing still at the platform must never pull anyone onto a train.
  function approach(hill,u,t=1.25,v=2.47){
    at(FIRST_STOP+(hill?uphill.seconds:0)+t)
    const [x,y,z]=onTrainLane(train,u,(hill?1:-1)*v)
    assert(hasClearance(x,z,y+.205)&&canWalk(x,z),'blocked doorway '+[hill,u,v])
    put(x,z,hill?PI:0)
    assert(!['board','alight'].includes(interaction()?.id),'still using a button at the door')
  }
  function stride(key,seconds,hz=30){
    held.add(key)
    const n=ceil(hz*seconds)
    for(let i=0;i<n;i++){
      const {x,y,z}=eye
      advance(seconds/n)
      assert(!gait.air,'fell off edge of platform')
      assert(dist(x,z,eye.x,eye.z)<=prefs.speed*seconds/n+.002,'snap while crossing the sill')
      assert(abs(eye.y-y)<.07,'vertical step at sill')
    }
    held.delete(key)
  }
  function board(hill,u,t=1.25){
    approach(hill,u,t)
    stride('KeyW',1.764)
    assert(game.ride&&abs(game.ride.v)<.04,'cannot walk onto train '+[hill,u])
    assert(abs(eye.z-trackZ(hill))<.04)
  }
  let crossings=0
  for(const hill of [false,true])for(const door of carDoors){
    for(const hz of [10,30,60,120])for(const offset of [-.29,0,.29]){
      approach(hill,door+offset)
      stepFor(.3,hz)
      assert(!game.ride,'boarded while waiting')
      stride('KeyW',.86,hz)
      assert(game.ride,'door obstructed '+[hill,door,hz,offset])
      assert(!interaction())
      const fixed=eye.z
      stepFor(.4,hz)
      assert(abs(eye.z-fixed)<1e-6,'moved without input at the threshold')
      stride('KeyS',.87,hz)
      assert(!game.ride&&abs(eye.z-trackZ(hill))>2.42,'could not reverse direction')
      crossings++
    }
    for(const offset of [-.9,-.68,.68,.9]){
      approach(hill,door+offset,2,1.99)
      stride('KeyW',.94)
      assert(!game.ride&&abs(eye.z-trackZ(hill))>=1.557-.001,'walked through frame '+[hill,door,offset])
    }
    approach(hill,door,.11,1.81)
    stride('KeyW',.37)
    assert(!game.ride,'boarded while still opening')
    approach(hill,door,DWELL-1.2,1.74)
    stride('KeyW',.288)
    assert(game.ride&&train.delay>.09,'door closed during boarding')
    const save=savedPassage()
    stepFor(2)
    assert(train.stopped&&train.doors>.97,'train left someone on the sill')
    put(145,27)
    resumePassage(save)
    assert(game.ride&&abs(game.ride.v-save.v)<1e-6,'lost saved position on the sill')
    stride('KeyW',.97)
    assert(abs(game.ride.v)<.12)
    stepFor(1.8)
    assert(!train.stopped&&train.speed>0,'train never resumed')
    board(hill,door)
    trainSeat();stepFor(1.2)
    assert(game.ride.sitting&&abs(eye.lift-1.19)<.01)
    trainSeat(true);stepFor(.7)
    assert(!game.ride.sitting&&eye.lift===1.6)
    stepFor(platformWait(train,!hill)+1.7,12)
    assert(openDoors(train)&&train.hill!==hill)
    eye.yaw=wrap(eye.yaw)
    const delta=door-game.ride.u
    held.add(sin(eye.yaw+PI/2)*delta>0?'KeyD':'KeyA')
    stepFor(abs(delta)/prefs.speed)
    held.clear()
    assert(abs(game.ride.u-door)<.02,'could not find original door')
    stride('KeyW',1.742)
    assert(!game.ride&&hasClearance(eye.x,eye.z,eye.foot+.205)&&canWalk(eye.x,eye.z))
    assert.equal(locationAt(eye.x,eye.z),hill?4:HILL_PLACE)
  }
  console.log(crossings,'walk-in / back-out round trips')
  const cushions=new Set()
  for(let i=-1234;i<=1234;i++){
    const u=i/100,c=cushionAt(u)
    assert(abs(c-u)<1.145,'jumped down the aisle')
    assert(abs(nearestDoor(c)-c)>1,'seated at a door')
    assert.equal(cushionAt(c),c,'unstable seat on reload')
    cushions.add(c)
  }
  assert.equal(cushions.size,18,'both ends of both cars have seats')
  board(false,carDoors[0],DWELL-3)
  eye.yaw=PI/2;held.add('KeyW')
  stepFor(19)
  assert.equal(game.ride.u,12.34,'gangway or cab stop')
  held.clear();trainSeat();stepFor(1.6)
  stepFor((uphill.splice-1)/TRAIN_SPEED+BRAKE/2-(train.cycle-DWELL))
  assert(boreDepth(train.x,train.hill)>30)
  const before=savedPassage(),where=[eye.x,eye.z,eye.foot]
  game.phase='menu';stepFor(15);game.phase='walking'
  assert.deepEqual(savedPassage(),before,'live map moved a passenger')
  at(3);put(145,26)
  resumePassage(JSON.parse(JSON.stringify(before)))
  assert(game.ride.sitting&&train.speed>0&&abs(eye.x-where[0])<.0001&&eye.z===where[1])
  assert.equal(interaction(),null,'exit inside bore')
  stepFor(.6)
  assert(train.hill&&boreDepth(train.x,true)>28&&eye.z<14)
  stepFor(platformWait(train,false)+1.2)
  assert(openDoors(train)&&!train.hill,'missed stop made trip irreversible')
  trainSeat(true);stepFor(.75)
  eye.yaw=-PI/2
  stride('KeyW',(game.ride.u-carDoors[3])/prefs.speed)
  eye.yaw=PI;stride('KeyW',1)
  stepFor(10)
  assert(game.ride&&train.stopped&&train.doors>.99,'train left during crossing')
  stride('KeyW',.64)
  assert(!game.ride&&besideTrack(eye.x,eye.z))
  stepFor(2.5)
  assert(!train.stopped)
  for(const from of [false,true]){
    resumePassage({...before,from,u:900})
    assert(!game.ride&&hasClearance(eye.x,eye.z,eye.foot+.205)&&canWalk(eye.x,eye.z))
    assert.equal(locationAt(eye.x,eye.z),from?HILL_PLACE:4)
  }
  for(const hz of [10,30,60]){
    put(HILL_STOP,HILL_TRACK,0,trackFloor(HILL_STOP,HILL_TRACK))
    at(FIRST_STOP+uphill.seconds-12)
    stepFor(28,hz)
    assert(train.yielding&&!train.speed&&train.x+NOSE<eye.x,'hill track occupied')
    put(HILL_STOP,14.1,PI)
    stepFor(19,hz)
    assert(!train.yielding&&train.x>=HILL_STOP,'service did not resume')
    for(const [x,z,u,v] of [[125,24,143,16.8],[143,16.8,125,24],[144.84,27.65,144.84,17.80]]){
      put(x,z,atan2(u-x,v-z));held.add('KeyW')
      const budget=ceil(hz*(dist(x,z,u,v)+2)/prefs.speed)
      for(let i=0;i<budget&&dist(eye.x,eye.z,u,v)>.135;i++)advance(1/hz)
      assert(dist(eye.x,eye.z,u,v)<.14&&!gait.air,'approach blocked '+[x,z,hz,eye.x,eye.z])
      assert(abs(eye.foot-heightAt(u,v))<.14)
    }
    put(summitStair,24.87,PI)
    held.add('KeyW');stepFor(6.1,hz)
    assert(eye.z<17.4&&abs(eye.foot-HILL_PLATFORM)<.03,'hill station stairs up '+[eye.z,eye.foot])
    eye.yaw=0;stepFor(6.3,hz)
    assert(eye.z>24&&!gait.air,'hill station stairs down')
  }
  console.log('Two-way boarding at 8 doorways, held departure, full lap, tunnel restore, hill track and stairs OK')
}
`)

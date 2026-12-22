// Observations use active seconds. Scrubbing the light or opening the
// guide must never replay one moment over and over.
const {check}=require('./layout.cjs')
check(String.raw`
{
  game.phase='walking';game.hidden=game.ready=false
  game.fixed=true;game.clock=1910
  residents()
  selectWeather('clear',true)
  Object.assign(eye,{x:97.64,z:204.38,pitch:.04,yaw:0})
  const q=actors.scenes
  const visit=dt=>{
    game.age+=dt;game.tide+=dt
    trainJourney(game.age,actors.train)
    villageScenes(dt)
  }
  assert(q.wire&&cables.includes(q.wire))
  for(let bird=0;bird<2;bird++){
    let last
    for(let frame=-1;frame<905;frame++){
      const {x,y,z,yaw}=swallowFlight(q,bird,frame/60)
      assert([x,y,z,yaw].every(Number.isFinite))
      if(last)assert(hypot(x-last.x,y-last.y,z-last.z)<.3,'discontinuous flight')
      last={x,y,z}
      for(const h of houses){
        if(separation(x,z,h)<.44)assert(y>h.top+.35,'swallow through a roof')
      }
      if(frame<=0||frame===904){
        const p=q.wire[6+bird]
        assert(hypot(x-p[0],y-p[1]-.103,z-p[2])<1e-6,'missed the wire')
      }
    }
  }
  for(const phase of ['menu','title']){
    game.phase=phase
    for(let j=0;j<1200;j++)visit(.1)
    assert(!q.stars&&!q.answers)
  }
  game.phase='walking'
  for(let j=0;j<7300;j++){
    visit(.1)
    assert.equal(game.clock,1910)
    if(q.starTime<2)assert(q.starTime>=0)
    if(q.answers&&q.answerTime<.105){
      const dir=atan2(moorings[REPLY_BOAT][0]-254.69,moorings[REPLY_BOAT][1]-209.47)
      assert(abs(wrap((game.tide-1.24)*.67-dir))<.08,'not replying to the lighthouse')
    }
  }
  assert(q.stars>=2&&q.stars<=5)
  assert(q.answers>=3&&q.answers<=9)
  const seen=q.stars,replies=q.answers
  selectWeather('rain',true)
  for(let j=0;j<3100;j++)visit(.1)
  assert.equal(q.stars,seen);assert.equal(q.answers,replies)
  selectWeather('clear',true)
  for(let j=0;j<1800;j++){
    game.clock=j%2?1260:1900
    visit(.1)
  }
  assert.equal(q.stars,seen)
  game.clock=958
  const trips=q.trips,flights=q.flights
  for(let j=0;j<9000;j++)visit(.1)
  assert(q.trips-trips>=8)
  assert(q.flights>flights&&q.flights-flights<q.trips-trips,'trains should sometimes pass quietly')
  prefs.reduced=true
  game.clock=1990
  for(let j=0;j<4300;j++)visit(.1)
  assert.equal(q.stars,seen)
  console.log('Return flights, skipped trains, fixed starry nights, beacon replies, time preview and rain OK')
}
`)

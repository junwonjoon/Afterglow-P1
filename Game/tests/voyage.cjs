// Pilot the actual boat. Positions chosen around a landing are a sweep,
// never a replacement for checking the movement from one quay to the next.
const {check}=require('./layout.cjs')
check(String.raw`
{
  game.phase='walking';game.hidden=game.ready=false
  refreshHud=()=>{};residents();beginSeaWatch()
  const b=skiff
  const traffic=t=>{ferry.time=t;ferry.pos=ferryPose(t)}
  traffic(15)
  let plans=0,passes=0
  for(const [i,d] of BERTHS.entries()){
    stepOnPier(i)
    assert(onPier(eye.x,eye.z)&&hasClearance(eye.x,eye.z))
    assert.equal(eye.foot,2.04)
    assert(!boatAction(),'cannot board while looking away')
    eye.yaw=wrap(eye.yaw+PI)
    assert.equal(interaction()?.id,'sail')
    interaction().act()
    assert(game.sailing&&!interaction())
    for(let f=0;f<73;f++)walking(1/60)
    assert(!b.transfer&&hullClear(b.x,b.z,b.yaw))
    jump();useSeat();assert(!game.seat&&!gait.air)
    for(let j=-4;j<=4;j++)for(let k=-4;k<=4;k++)for(let l=0;l<36;l++){
      const x=d.x+j*.716,z=d.z+k*.716,a=l*TAU/36
      if(dist(x,z,d.x,d.z)>3.27||!hullClear(x,z,a))continue
      Object.assign(b,{x,z,yaw:a})
      const approach=dockApproach()
      assert(approach&&approach.i===i,'missed berth '+[x,z,a])
      for(let m=1;m<=95;m++){
        const p=dockPose(approach,m/96)
        assert(hullClear(...p),'clipped during mooring '+p)
      }
      plans++
    }
    moorAt(i)
    b.speed=.79;assert(!boatAction(),'jumped onto a moving boat')
    b.speed=0
    for(const hz of [30,60,90]){
      moorAt(i);game.sailing=true;skipperView()
      const pilot=(seconds,keys)=>{
        held.clear();for(const key of keys)held.add('Key'+key)
        for(let j=0;j<round(seconds*hz);j++){
          game.tide+=1/hz;game.age+=1/hz
          const x=b.x,z=b.z
          walking(1/hz)
          assert(hullClear(b.x,b.z,b.yaw),'hull crossed '+[b.x,b.z])
          assert(dist(b.x,b.z,x,z)<5/hz,'jump in water')
          assert(Number.isFinite(eye.y))
          assert(!safeWater(eye.x,eye.z),'jump overlaps passenger')
          passes++
        }
      }
      pilot(2.9,'W');pilot(2.9,'')
      assert(b.speed===0&&near(d.x,d.z)>7)
      pilot(4.85,'S');pilot(2.55,'')
      assert(near(d.x,d.z)<2.87,'reverse approach '+[i,hz,near(d.x,d.z)])
      assert.equal(interaction()?.id,'moor','missing moor action')
      interaction().act()
      assert(!interaction())
      pilot(2.43,'')
      assert(!game.sailing&&near(d.landX,d.landZ)<.01)
      assert.equal(heightAt(eye.x,eye.z),eye.foot)
      assert(!gait.air&&!game.ride)
      // Reverse, turn against the landing, then steer across the bay.
      game.sailing=true
      pilot(1.78,'SA');pilot(5.2,'WD');pilot(14,'W')
      pilot(4.9,'SA');pilot(1.8,'D');pilot(14,'W');pilot(3.27,'')
      assert(!b.speed&&!b.turn)
    }
  }
  // First separate the row of floats from the fishing boat 65 m beyond it.
  // Hold traffic still for a deliberate obstruction and replay with a live clock.
  function crossing(t,live,hz){
    game.tide=t;game.age=0;traffic(t);moorAt(1);game.sailing=true
    Object.assign(b,{x:124,z:236,yaw:0})
    skipperView();eye.yaw=0;eye.pitch=-.226
    const save=savedSailing()
    stepOnPier(1);resumeSailing(save)
    const label='start='+t+' live='+live+' Hz='+hz
    let first=null,passed=false
    for(let j=0;j<30*hz;j++){
      const before=b.z
      game.age+=1/hz;game.tide+=1/hz
      sailing(1/hz,1,0)
      if(live)updateFerry(1/hz)
      if(before===b.z&&!first)first=[b.x,b.z,ferry.pos[0],ferry.pos[1]].map(x=>+x.toFixed(3))
      assert(hullClear(b.x,b.z,b.yaw),label+' hull overlap at '+[b.x,b.z])
      if(b.z>buoyArc(b.x)+5)passed=true
    }
    const context=label+' first stop [x,z,boatX,boatZ]='+first+' final z='+b.z
    assert(passed,context+' did not pass the floats')
    if(!live&&t<4){
      assert(first&&first[1]>328&&first[1]<330,context)
      assert(!hullClear(b.x,b.z+.09,b.yaw),context+' stopped short of traffic')
      assert.equal(b.speed,0,context+' still pushing through the hull')
      assert(b.foam<.01,context+' wake did not settle')
      const stopped=b.z
      for(let j=0;j<hz;j++)sailing(1/hz,-1,0)
      assert(b.z<stopped-.6&&b.speed<0&&hullClear(b.x,b.z,b.yaw),context+' cannot reverse')
      for(let j=0;j<2*hz;j++)sailing(1/hz,1,0)
      assert(b.speed===0&&abs(b.z-stopped)<.01,context+' failed to stop again')
      // Once the obstruction leaves, the same throttle must carry us through.
      traffic(15)
      for(let j=0;j<9*hz;j++)sailing(1/hz,1,0)
    }else assert.equal(first,null,context+' unexpected stop')
    assert(b.z>358&&b.speed>4.4,context+' failed to clear open water')
    return [t,live,hz,first,b.z,b.speed]
  }
  const repeated=[]
  for(const t of [0,1,2,3,4,15,35,79])for(const live of [false,true]){
    const run=crossing(t,live,60)
    assert.deepEqual(crossing(t,live,60),run)
    repeated.push(run)
  }
  for(const hz of [30,120,144])for(const live of [false,true])crossing(1,live,hz)
  console.log('Repeatable crossings [start,live,Hz,first stop,finish,speed]',JSON.stringify(repeated))
  traffic(15)
  for(const [x,z,yaw] of [[257,241,1.88],[163,234,-1.44]]){
    Object.assign(b,{x,z,yaw})
    skipperView();eye.yaw=yaw;eye.pitch=-.226
    const save=savedSailing()
    stepOnPier(1);resumeSailing(save)
    assert(game.sailing&&b.x===x&&b.z===z&&!b.speed)
    for(let j=0;j<1800;j++)navigate(1/60,1,0)
    assert(hullClear(b.x,b.z,b.yaw))
  }
  const bad=savedSailing()
  resumeSailing({...bad,z:229,x:210.5})
  assert(!game.sailing&&onPier(eye.x,eye.z),'damaged save inside pier')
  const fish=new Set()
  let lines=0,seed=0
  for(const angle of [0,.513,-1.314,PI,-PI*.5]){
    Object.assign(b,{x:135,z:233,yaw:0})
    game.sailing=true;prefs.reduced=false
    skipperView();eye.yaw=angle;eye.pitch=-.17
    for(let i=0;i<4;i++){
      assert.equal(interaction()?.id,'cast')
      castLine(++seed);const r=game.fishing
      assert(abs(wrap(r.yaw-angle))<1e-8)
      for(let k=0;game.fishing&&k<600;k++){
        game.tide+=1/30;walking(1/30);updateFishing(1/30)
        if(!game.fishing)break
        if(r.phase==='bite'){fish.add(r.species);interaction().act()}
        const rig=fishingRig(r)
        assert(rig.hand[1]>1.12)
        assert.equal(b.x,135);assert.equal(b.z,233)
        for(const p of [...rig.line,...rig.rod]){
          assert(p.every(Number.isFinite))
          if(abs(p[0]-b.x)<.92&&abs(p[2]-b.z)<2.94){
            assert(p[1]>.82,'line cuts through skiff')
          }
          lines++
        }
      }
      assert(!game.fishing&&fishRing.start>game.tide-.2)
    }
  }
  assert.equal(fish.size,3)
  castLine(778);held.add('KeyW');updateFishing(.125);walking(.125)
  assert(!game.fishing&&b.speed>0)
  held.clear()
  prefs.reduced=true
  skipperView()
  const y=eye.y
  for(let j=0;j<250;j++){
    game.tide+=.06;walking(.06)
    assert.equal(eye.y,y);assert(!gait.roll&&!gait.pitch)
  }
  console.log(plans,'approach angles,',passes,'steps afloat,',lines,'line samples, three fish, safe landing, reduced motion and reload OK')
}
`)

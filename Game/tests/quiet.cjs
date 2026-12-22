// Exercise idle scheduling, shelter, damp logs and quiet interactions
// against the same world data the browser uses.
const {check}=require('./layout.cjs')
check(String.raw`
{
  residents()
  game.phase='walking';game.hidden=game.ready=false
  game.fixed=true;game.clock=1835
  refreshHud=()=>{}
  sit(camp.seat,true)
  for(let i=0;i<4096;i++){
    const series=quietVisits()
    assert.deepEqual(series.map(s=>s.kind).sort(),['glider','leaves','swallowtail'])
    let end=0
    for(const visit of series){
      assert(visit.at>end&&visit.at+visit.duration<=581)
      end=visit.at+visit.duration
    }
  }
  beginStillness()
  pressed.add('KeyE')
  for(let i=0;i<80;i++)quietTime(.25)
  assert.equal(stillness.elapsed,0)
  pressed.clear()
  quietTime(.56);assert.equal(stillness.elapsed,0)
  const events=[]
  for(let i=0;i<6000;i++){
    quietTime(.1)
    const a=stillness.active
    if(a&&!a.age){
      events.push(a.kind)
      assert(a.centre.every(Number.isFinite)&&a.scale>0)
    }
  }
  assert.deepEqual(events.sort(),['glider','leaves','swallowtail'])
  const elapsed=stillness.elapsed
  game.phase='menu';advance(1)
  game.phase='walking';game.hidden=true;advance(4)
  assert.equal(stillness.elapsed,elapsed)
  game.hidden=false
  const transition=(mode,seconds=7)=>{
    selectWeather(mode)
    for(let i=0;i<seconds*20;i++)advanceWeather(.05)
  }
  function visit(id){
    const seat=seats.find(s=>s.id===id)
    stand();sit(seat,true)
    return seat
  }
  const wet=()=>{
    assert.equal(weather.fire,0);assert.equal(fireBrightness(),0)
    assert(weather.doused)
  }
  transition('cloud')
  assert.equal(weather.fire,1,'clouds alone do not extinguish a dry fire')
  transition('rain')
  wet()
  assert.equal(weather.rain,1);assert(weather.wet>.79)
  assert.equal(weather.shelter,0)
  for(const id of ['station','platform']){
    const s=visit(id)
    assert(rainFloor(s.x,s.z)>s.y+3,'rain through station roof')
    for(let i=0;i<40;i++)advanceWeather(.05)
    assert(weather.shelter>.99)
  }
  visit('camp')
  assert(!interaction(),'cannot light wet logs in rain')
  rekindle();wet()
  for(const id of ['cloud','mist','cloud']){transition(id);wet()}
  const action=interaction()
  assert.equal(action.id,'rekindle')
  visit('lookout')
  action.act();wet() // The old prompt cannot light a distant pit.
  visit('camp')
  action.act()
  assert(weather.fire>0&&!weather.doused&&!interaction())
  transition('mist')
  assert.equal(weather.fire,1)
  transition('rain');wet()
  transition('clear');wet()
  assert.equal(interaction().id,'rekindle','manual window closes too soon')
  // Stop near the dry threshold, interrupt it with mist, then measure
  // again. Use the dry clock, not the start of the sky transition.
  const dryFor=target=>{
    for(let j=0;j<400&&weather.dry<target;j++)advanceWeather(.05)
    assert(weather.dry>=target)
  }
  dryFor(13.8);wet()
  transition('mist');wet();assert.equal(weather.dry,0)
  transition('clear');dryFor(13.9);wet()
  for(let j=0;j<49;j++)advanceWeather(.05)
  assert.equal(weather.fire,1);assert(fireBrightness()>.55)
  assert.equal(weather.rain,0);assert.equal(game.clock,1835)
  selectWeather('rain',true);wet()
  selectWeather('auto',true)
  assert.equal(weather.fire,1)
  const modes=[],lit=[]
  for(let i=0;i<10100;i++){
    advanceWeather(.1)
    if(modes.at(-1)!==weather.mode)modes.push(weather.mode)
    if((weather.fire===1||weather.fire===0)&&weather.fire!==lit.at(-1))lit.push(weather.fire)
  }
  assert.deepEqual(modes.slice(0,7),['clear','cloud','rain','cloud','clear','mist','clear'])
  assert.deepEqual(lit.slice(0,3),[1,0,1])
  assert(weather.fire>=0&&weather.fire<=1)
  // Select two beach points at the same elevation but different phases.
  let both=null
  for(let x=88;x<=141&&!both;x+=1){
    for(let z=202;z<217;z+=.024){
      const y=heightAt(x,z)
      if(y<.09||y>.099||waterAt(x,z)<.102)continue
      for(let a=x+5;a<x+20&&!both;a++){
        for(let b=202;b<217;b+=.024){
          if(abs(heightAt(a,b)-y)<.006&&waterAt(a,b)<-.041){
            both=[[x,z],[a,b]];break
          }
        }
      }
    }
  }
  assert(both)
  for(const [x,z] of both)imprint(x,z,1,0)
  washSand(game.age)
  assert.equal(footprints[0].washed,game.age)
  assert.equal(footprints[1].washed,null)
  const at=game.age
  for(let k=0;k<190;k++){game.tide+=.05;game.age+=.05;washSand(game.age)}
  assert.equal(footprints[0].washed,at);assert(footprints[1].washed>at)
  washSand(game.age+23);assert(!footprints.length)
  // A returning cat always walks its route, even if the next stop is a nap.
  game.familiar=true
  const a=actors.cat
  for(const outcome of ['stretch','nap']){
    const [x,z]=a.spots.shade
    Object.assign(a,{goal:'shade',x,z,y:heightAt(x,z),nap:0,stretch:0,visit:null,target:null,wait:21,petAt:-12})
    visit('hydrangea')
    let maxMove=0,seen=false
    for(let j=0;j<1380;j++){
      const before=[a.x,a.y,a.z]
      game.age+=1/60;updateLife(1/60)
      a.companion=outcome
      maxMove=max(maxMove,hypot(...sub(before,[a.x,a.y,a.z])))
      if(a[outcome]>.92){
        seen=true
        assert.equal(a.goal,outcome==='stretch'?'bench':'feet')
        assert.equal(interaction()?.id,'pet')
        interaction().act()
        break
      }
    }
    assert(seen&&maxMove<.09,'cat '+outcome+' '+maxMove)
    for(let j=0;j<60;j++){game.age+=1/60;updateLife(1/60)}
    assert(a.stretch<.01&&a.nap<.01)
  }
  visit('tea')
  const host=actors.folk[0],home=[host.x,host.z]
  prefs.cup=2
  interaction().act()
  let nearest=Infinity
  for(let j=0;j<420;j++){
    game.age+=1/60;updateLife(1/60)
    const d=dist(teaVisit.x,teaVisit.z,host.x,host.z)
    nearest=min(nearest,d)
    assert.equal(host.block.x,host.x)
    assert.equal(host.block.z,host.z)
    assert(nearbyBlocks.get(floor(host.x/8)*100+floor(host.z/8)).includes(host.block))
    assert(dist(host.x,host.z,...resolve(host.x,host.z))>.35)
  }
  assert(nearest<.58&&teaVisit.served&&teaVisit.cup===2)
  assert(dist(...home,host.x,host.z)<.001)
  console.log('4,096 schedules, three idle encounters, weather, shelter, fire, footprints, cat and tea OK')
}
// Drive the normal update loop for a full village day. Camera visibility
// and drawing are verified separately by the browser tests.
{
  Object.assign(game,{phase:'walking',hidden:false,ready:false,fixed:false,clock:960,age:0,tide:0,seat:null})
  pressed.clear();held.clear()
  residents()
  selectWeather('auto',true)
  sit(camp.seat,true)
  Object.assign(eye,{yaw:camp.seat.yaw,pitch:-.11})
  beginStillness();beginSeaWatch()
  const modes=new Set(),guests=new Set()
  let stops=0,wet=0,dry=0
  for(let i=1;i<=24000;i++){
    const stopped=actors.train.stopped,doused=weather.doused
    advance(.1)
    if(!stopped&&actors.train.stopped)stops++
    if(!doused&&weather.doused)wet++
    if(doused&&!weather.doused)dry++
    modes.add(weather.mode)
    if(stillness.active&&i<=6000)guests.add(stillness.active.kind)
    if(i%100===0){
      const expected=(960+i/10)%2400,delta=abs(game.clock-expected)
      assert(game.clock>=0&&game.clock<2400&&min(delta,2400-delta)<1e-6,'daylight at '+i/10)
      assert(abs(game.age-i/10)<1e-6&&abs(game.tide-i/10)<1e-6)
    }
  }
  assert.deepEqual([...modes].sort(),['clear','cloud','mist','rain'])
  assert.equal(guests.size,3)
  assert(wet>=2&&dry>=2,'repeated showers and automatic relighting')
  assert.equal(stops,44,'both station stops in a full day from a fresh session')
  game.fixed=true
  const heldLight=game.clock
  for(let i=0;i<120;i++)advance(.1)
  assert.equal(game.clock,heldLight)
  assert(abs(game.age-2412)<1e-6&&abs(game.tide-2412)<1e-6)
  console.log('40 minutes simulated, 44 station stops, four weather modes, three idle events, daylight hold OK')
}
`)

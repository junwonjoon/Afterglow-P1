const {check}=require('./layout.cjs')
check(String.raw`
{
  residents()
  game.phase='walking';game.ready=false;game.hidden=false
  refreshHud=()=>{}
  // Painted features need to meet the curved cheek from a side view too.
  let faceMarks=0
  const saved={oval,beam,cyl}
  oval=cyl=()=>{}
  beam=(a,b,w,d,color)=>{
    if(![0x4d3740,0xa85448].includes(color))return
    for(const [x,y,z] of [a,b]){
      const front=.038+.16*sqrt(1-sq(x/.158)-sq((y+.013)/.184))
      assert(abs(z-front)<.004,'floating eye or hidden mouth '+[x,y,z,front])
    }
    faceMarks++
  }
  residentHead(actors.folk[0],0xffc7a4,false,true)
  assert(faceMarks>=4)
  ;({oval,beam,cyl}=saved)
  const walkers=actors.folk.filter(p=>p.route!==undefined)
  assert(walkers.length>=7,'no one is out on a walk')
  assert(actors.cats.length>=6,'no cats outside Hydrangea Steps')
  const peopleStart=walkers.map(p=>[p.x,p.z]),trips=new Set()
  let samples=0
  for(let i=0;i<2700;i++){
    game.age+=.1;game.tide+=.1;game.clock=i%2400
    weather.rain=i>2000?.8:0
    updateLife(.1)
    for(const [k,p] of walkers.entries()){
      const y=heightAt(p.x,p.z)
      assert(hasClearance(p.x,p.z,y+.14,.345)&&canWalk(p.x,p.z,y),'walk into obstacle '+[p.job,p.x,p.z])
      assert(ceilingAt(p.x,p.z,y)-y>1.88,'low roof')
      if(dist(p.x,p.z,...peopleStart[k])>2.1)trips.add(p.job)
      samples++
    }
    for(const a of actors.cats.slice(1)){
      if(a.goal==='bench'||a.target?.jump)continue
      assert(hasClearance(a.x,a.z,a.y+.05,.16),'blocked cat '+a.seat.id)
      assert(abs(a.y-heightAt(a.x,a.z))<.002,'floating cat')
    }
  }
  assert.equal(trips.size,walkers.length)
  for(const p of walkers){
    Object.assign(eye,{x:p.x+sin(p.yaw)*1.65,z:p.z+cos(p.yaw)*1.65,yaw:wrap(p.yaw+PI),foot:heightAt(p.x,p.z)})
    const action=interaction()
    assert.equal(action?.id,'greet',p.job)
    action.act()
    assert(p.met&&p.last===game.age&&game.friends.includes(p.id))
    const lane=routes[p.route].sample(p.along)
    const x=lane.x+cos(lane.yaw)*p.side,z=lane.z-sin(lane.yaw)*p.side
    const s=Math.sign(p.side)
    Object.assign(eye,{x:x-s*1.05*cos(lane.yaw),z:z+s*1.05*sin(lane.yaw),
      yaw:lane.yaw+s*PI/2,foot:heightAt(x,z)})
    settleStride()
    updateLife(.01)
    held.add('KeyW')
    let closest=Infinity
    for(let i=0;i<65;i++){
      game.age+=.02;walking(.02);updateLife(.02)
      closest=min(closest,near(p.x,p.z))
    }
    assert(closest>=.41,p.job+' passed through visitor at '+closest)
    held.clear();held.add('KeyS')
    for(let i=0;i<39;i++){game.age+=.02;walking(.02);updateLife(.02)}
    held.clear()
    assert(near(p.x,p.z)>1.23,'caught behind '+p.job)
  }
  for(const a of actors.cats.slice(1)){
    sit(a.seat,true)
    for(let i=0;i<290&&!(a.goal==='bench'&&a.rest>.92);i++){
      game.age+=.06;updateLife(.06)
    }
    assert(a.goal==='bench'&&a.rest>.92,a.seat.id+' never sat down')
    const pet=interaction()
    assert.equal(pet?.id,'pet',a.seat.id)
    pet.act()
    assert.equal(pat.target,a)
    assert(a.petAt===game.age)
    // A delayed snapshot can still describe the cat before the visit.
    const started=a.petAt
    game.age+=.85;a.petAt-=8
    assert.equal(patPose()?.reach,1,'a cat update interrupted the visitor’s hand')
    a.petAt=started
    assert(game.friends.includes(a.id))
    stand()
  }
  const before=game.friends.slice()
  residents()
  assert.deepEqual(before,game.friends)
  assert(actors.cats.slice(1).every(c=>c.goal==='bench'))
  console.log(walkers.length,'walking neighbours,',samples,'foot placements,',actors.cats.length,'cats, all visits OK')
}`)

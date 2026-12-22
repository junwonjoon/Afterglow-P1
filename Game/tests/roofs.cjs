// A camera teleport to a ridge does not prove that a real jump reaches it.
const {check}=require('./layout.cjs')
check(String.raw`
{
  game.phase='walking';game.hidden=false;game.ready=false;refreshHud=()=>{}
  const hz=60
  function tick(){
    const x=eye.x,z=eye.z
    game.age+=1/hz;walking(1/hz)
    assert(dist(x,z,eye.x,eye.z)<=prefs.speed/hz+.0001,'horizontal warp')
    assert(Number.isFinite(eye.y))
  }
  function spawn(x,z,yaw){
    held.clear()
    Object.assign(eye,{x,z,foot:heightAt(x,z),lift:1.6,yaw,pitch:0})
    settleStride();tick()
  }
  const panels=[...new Set([...overheadCells.values()].flat())]
  let climbed=0
  for(const [i,h] of houses.entries()){
    // Higher ground behind the shrine puts its tall eave in reach.
    const m=h.type==='shrine'?{...h,s:-h.s,c:-h.c}:h.model||h
    const front=h.porch?h.porch.front+1.07:h.model?3.37:3.76
    const roof=panels.find(p=>p.tag==='roof'&&dist(m.x,m.z,p.x,p.z)<.25)
    const room=visitorRooms.find(r=>r.h===h)
    assert(roof,'missing roof '+i)
    if(room){
      assert(hasClearance(m.x,m.z,room.y+.01),'blocked visiting room '+i)
      assert(!hasClearance(...room.knob,room.y+.01),'unlatched door '+i)
      assert(ceilingAt(m.x,m.z,room.y)<m.top,'missing room ceiling '+i)
    }else assert(!hasClearance(m.x,m.z,m.y+.18),'solid interior '+i)
    function reach(u,lead){
      const [x,z]=lotPosition(m,u,front+lead)
      if(!hasClearance(x,z,supportAt(x,z)+.01))return false
      spawn(x,z,atan2(m.s,m.c)+PI);held.add('KeyW')
      for(let attempt=0;attempt<4;attempt++){
        jump()
        for(let q=0;q<hz*2;q++){
          tick()
          if(!gait.air&&gait.landAge>.17)break
        }
        if(gait.platform!==roof||gait.air)continue
        for(let q=0;q<hz*6&&near(m.x,m.z)>.16;q++){
          eye.yaw=atan2(m.x-eye.x,m.z-eye.z)
          tick()
          assert(!gait.air&&gait.platform===roof,'lost tiles '+i)
          assert(hasClearance(eye.x,eye.z,gait.sole+.001,BODY-.0001),'invisible wall '+i)
          assert(abs(gait.sole-tileAt(roof,eye.x,eye.z))<.0001,'incorrect contact '+i)
        }
        if(near(m.x,m.z)>.16)return false
        assert(!nearestSeat()&&!interaction(),'action through the roof')
        held.clear()
        const y=gait.sole
        jump()
        for(let j=0;j<hz*2;j++)tick()
        assert(!gait.air&&abs(y-gait.sole)<.001&&gait.last.material==='stone','ridge landing '+i)
        // Walk off the front edge, including any lower porch roof. A
        // mismatched head and foot margin used to trap the walker here.
        eye.yaw=atan2(m.s,m.c);held.add('KeyW')
        let ground=false
        for(let j=0;j<hz*9;j++){
          tick()
          if(!gait.air&&!gait.platform?.roof&&gait.landAge>.2){
            ground=true;break
          }
        }
        held.clear()
        assert(ground,'cannot leave awning '+i)
        assert(hasClearance(eye.x,eye.z,gait.sole+.001,BODY-.0001),'ground overlap '+i)
        return true
      }
      return false
    }
    const ok=[0,-.48,.48,-.9,.9,1.31,-1.31,1.73,-1.73,2.7,-2.7,3.3,-3.3].some(u=>
      [.66,.39,.16,.87].some(lead=>reach(u,lead)))
    assert(ok,'unreachable ridge '+i)
    climbed++
  }
  const h=houses.find(h=>h.porch&&h.porch.kind===6)
  spawn(...lotPosition(h,0,h.porch.front+.54),h.yaw+PI)
  jump()
  for(let i=0;i<hz*2;i++){
    tick()
    assert(eye.y<=ceilingAt(eye.x,eye.z)+.01,'jump through porch')
  }
  const still=[eye.x,eye.z,eye.yaw,eye.pitch],ys=[]
  for(let i=0;i<hz*9;i++){tick();ys.push(eye.y)}
  const extent=max(...ys)-min(...ys)
  assert(extent>.004&&extent<.013,'idle breath range')
  assert.deepEqual([eye.x,eye.z,eye.yaw,eye.pitch],still)
  prefs.reduced=true;tick();const y=eye.y
  for(let j=0;j<hz*5;j++){tick();assert(abs(eye.y-y)<.00001)}
  console.log(climbed,'roofs from ground to ridge and back, jump, landing, underside and reduced motion OK')
}
`)

// Use the same jump, collision and sitting functions as a walk. Start in
// front of each seat and jump onto it instead of assigning a platform.
const {check}=require('./layout.cjs')
check(String.raw`
{
  game.phase='walking';game.hidden=game.ready=false;refreshHud=()=>{}
  let trials=0
  for(const hz of [30,60,90])for(const seat of seats){
    const [x,z]=seat.exit,label=seat.id+' at '+hz+' Hz'
    Object.assign(eye,{x,z,yaw:seat.yaw+PI,pitch:0,foot:heightAt(x,z),lift:1.6})
    settleStride()
    held.add('KeyW');jump()
    assert(gait.air,'cannot jump beside '+label)
    useSeat()
    assert(!game.seat,'sat in midair '+label)
    for(let i=0;i<1.4*hz;i++){
      if(near(seat.x,seat.z)<.25)held.clear()
      walking(1/hz)
    }
    held.clear()
    assert.equal(gait.platform?.tag,'seat '+seat.id,'missed '+label)
    assert(abs(gait.sole-seat.y-seat.top)<.001,'wrong height on '+label)
    jump()
    assert(gait.air,'cannot jump off '+label)
    for(let i=0;i<1.4*hz;i++)walking(1/hz)
    assert.equal(gait.platform?.tag,'seat '+seat.id,'wrong landing on '+label)
    useSeat()
    assert.equal(game.seat,seat,'could not sit on '+label)
    useSeat()
    assert(!game.seat&&near(x,z)<.001&&!gait.air,'did not return to ground '+label)
    trials++
  }
  assert(seats.length>=23)
  console.log(trials,'seat approaches, jumps from the seat, landings and exits')
}
`)

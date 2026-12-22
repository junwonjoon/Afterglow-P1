// Walk in from real ground. Test the outside face, a late door close,
// both sides of the frame, the seat, and the complete walk back out.
const {check}=require('./layout.cjs')
check(String.raw`
{
  game.phase='walking';game.ready=game.hidden=false;refreshHud=()=>{}
  residents()
  assert.equal(visitorRooms.length,2)
  let count=0
  for(const r of visitorRooms){
    const {h,y}=r,{front,u,doorW}=h.porch
    const point=(a,b)=>lotPosition(h,a,b)
    const along=()=>h.s*(eye.x-h.x)+h.c*(eye.z-h.z)
    function start(a,b,yaw=h.yaw+PI){
      held.clear();game.seat=null
      const [x,z]=point(a,b)
      Object.assign(eye,{x,z,yaw,pitch:0,lift:1.6,foot:heightAt(x,z)})
      settleStride()
    }
    assert.equal(r.panels.length,r.tea?5:4)
    assert(overheadShelter(h.x,h.z,y))
    assert(r.leaves.every(b=>b.tag==='house'))
    for(const hz of [30,60,90])for(const offset of [0,.28,-.28])for(const pace of [1.4,2.8]){
      r.target=0;start(u+offset,front+1.97);updateRooms(1)
      assert(hasClearance(eye.x,eye.z,eye.foot+.2))
      prefs.speed=pace
      const walk=(until,seconds=3)=>{
        held.add('KeyW')
        for(let j=0;j<seconds*hz;j++){
          const {x,z}=eye
          game.age+=1/hz
          walking(1/hz);updateRooms(1/hz)
          assert(Number.isFinite(eye.y))
          assert(near(x,z)<=pace/hz+.0001,'skipped threshold')
          if(until())break
        }
        held.clear()
      }
      walk(()=>false)
      assert.equal(interaction()?.id,r.tea?'openTea':'openStudio')
      assert(!roomAt(eye.x,eye.z))
      assert(!nearestSeat())
      interaction().act()
      walk(()=>abs(along()-r.track)<.09)
      assert(abs(along()-r.track)<.09,'stuck entering '+r.id)
      assert.equal(surfaceAt(eye.x,eye.z),'wood')
      r.target=0;updateRooms(.3)
      assert.equal(r.target,1,'pinched by closing door')
      walk(()=>along()<.61)
      assert.equal(roomAt(eye.x,eye.z,eye.foot),r)
      assert(abs(gait.sole-y)<.001)
      assert(!nearestSeat()||nearestSeat().room===r.id)
      eye.yaw=h.yaw
      walk(()=>along()>1.43)
      assert.equal(interaction()?.id,'closeDoor')
      interaction().act();updateRooms(1)
      assert.equal(interaction()?.id,'openDoor')
      walk(()=>false,1.16)
      assert(along()<r.track,'closed door exit')
      interaction().act()
      walk(()=>along()>front+1.91)
      assert(along()>front+1.85,'trapped at '+r.id)
      count++
    }
    for(const side of [1,-1]){
      start((r.w/2+.5)*side,0,h.yaw-side*PI/2)
      assert(!nearestSeat(),'through the wall')
      assert(!roomAction(),'through a side window')
    }
    if(!r.tea){
      start(-.37,-.23)
      assert.equal(interaction().id,'sketch')
      for(let i=1;i<=3;i++){interaction().act();assert.equal(r.page,i%3)}
    }
    const a=seats.find(s=>s.id===r.id)
    const [x,z]=a.exit
    Object.assign(eye,{x,z,foot:y})
    settleStride();useSeat()
    assert.equal(game.seat,a)
    if(r.tea){
      const keeper=actors.host
      assert(keeper&&keeper.id==='local-host')
      const home=[keeper.x,keeper.z]
      assert.equal(interaction().id,'tea')
      for(let i=0;i<3;i++){
        game.age+=20;prefs.cup=i
        interaction().act();lifeMoments(.05)
        assert(teaVisit.inside&&!teaVisit.served&&teaVisit.cup===i)
        assert(keeper.serving&&!actors.folk[0].serving)
        for(let j=0;j<160;j++){
          game.age+=.05;lifeMoments(.05)
          assert(hasClearance(keeper.x,keeper.z,y+.15,.232),'host crossed a counter or bench')
          assert(near(keeper.x,keeper.z)>.72)
          if(!teaVisit.served&&j<36)assert(keeper.serving)
        }
        assert(teaVisit.served&&!keeper.serving,'did not bring the tea')
        assert(dist(keeper.x,keeper.z,...home)<.001)
        const c=a.cat
        assert(teaVisit.y===c[1]&&dist(teaVisit.x,teaVisit.z,c[0],c[2])<.33)
      }
      stand()
      start(1.61,-.018)
      eye.yaw=atan2(keeper.x-eye.x,keeper.z-eye.z)
      assert.equal(interaction()?.id,'greet')
      interaction().act()
      assert(game.friends.includes(keeper.id))
      sit(a,true)
      game.age+=24
      interaction().act()
      // A guest who gets up to look around can stand in the aisle.
      stand();start(2.957,-.34)
      for(let j=0;j<80;j++){
        game.age+=.04;lifeMoments(.04)
        assert(near(keeper.x,keeper.z)>=PERSONAL_SPACE)
      }
      sit(a,true)
      for(let j=0;j<220;j++){
        game.age+=.04;lifeMoments(.04)
      }
      assert(teaVisit.served&&!keeper.serving,'host did not resume after guest left')
    }
    remember();startView(true)
    assert.equal(game.seat,a)
    stand();assert(hasClearance(eye.x,eye.z,y))
    const i=seats.indexOf(a)
    seats.splice(i,1);verifySavedSeat()
    assert.equal(game.memory.id,r.tea?'tea':'hydrangea')
    seats.splice(i,0,a)
  }
  console.log(count,'full walks through sliding doors, anti-pinch, rain, drawings, tea and save recovery OK')
}
`)

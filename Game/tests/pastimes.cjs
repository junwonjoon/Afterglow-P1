// Optional village objects never take control of a walk or require a return.
const {check}=require('./layout.cjs')
check(String.raw`
{
  residents();game.phase='walking';game.ready=game.hidden=false;refreshHud=()=>{}
  function face(x,z,yaw,y=heightAt(x,z)){
    held.clear();game.ride=game.seat=game.fishing=null;game.sailing=false
    Object.assign(eye,{x,z,yaw,y:y+1.6,foot:y,lift:1.6,pitch:-.38})
    settleStride()
  }
  const hits=[]
  audio={playBox(p,n){hits.push(['note',p,n])},stopBox(){},skipSound(x,z){hits.push(['stone',x,z])},arrange(){hits.push(['flowers'])}}
  const {box:b}=pastimes
  face(b.x,b.z-1.19,0)
  assert.equal(interaction()?.id,'musicBox')
  assert(abs(b.y-heightAt(b.x,b.z)-.936)<.002)
  for(let j=0;j<3;j++){
    hits.length=0
    interaction().act()
    assert(b.playing)
    updatePastimes(.1)
    if(j===0){interaction().act();assert(!b.playing);continue}
    const saved=b.t,notes=hits.length
    game.phase='menu';updatePastimes(10)
    assert.equal(b.t,saved);assert.equal(hits.length,notes)
    game.phase='walking'
    for(let i=0;i<900;i++)updatePastimes(1/60)
    assert(!b.playing&&hits.length===boxTune.length,'short tune should end without looping')
  }
  interaction().act();face(116,209,0)
  updatePastimes(.12);assert(!b.playing,'still playing after leaving the hill')
  for(const r of visitorRooms){
    const [x,z]=lotPosition(r.h,.56-r.w*.5+1.26,0)
    face(x,z,r.h.yaw-PI/2,r.y)
    assert.equal(roomAt(x,z,r.y),r)
    const previous=prefs.flowers
    for(let i=1;i<=3;i++){
      assert.equal(interaction()?.id,'flowers','shelf hidden by another prompt in '+r.id)
      interaction().act()
      assert.equal(prefs.flowers,(previous+i)%3)
      updatePastimes(1)
    }
    eye.yaw+=PI
    assert.notEqual(interaction()?.id,'flowers')
  }
  let throws=0,rings=0
  for(const hz of [24,30,60,90])for(const x of [64,83,107,121,139,154])for(const yaw of [-.51,0,.42]){
    face(x,bay(x)-1.25,yaw)
    const a=interaction()
    assert.equal(a?.id,'skip',[x,yaw])
    a.act()
    const toss=pastimes.skip
    assert(toss&&!interaction(),'no overlapping toss')
    hits.length=0
    const sx=eye.x,sz=eye.z
    for(let j=0;j<hz*4&&pastimes.skip;j++){
      game.tide+=1/hz;game.age+=1/hz;updatePastimes(1/hz)
      const p=stonePosition()
      if(p){
        assert(p.every(Number.isFinite))
        assert(p[1]>waterAt(p[0],p[2])-.025,'stone below water')
        assert(p[1]>heightAt(p[0],p[2]),'stone went into the sand')
      }
    }
    assert(!pastimes.skip&&hits.length>=3&&hits.length<=5,'missing or duplicate skipping sound')
    let range=0
    for(const [kind,u,v] of hits){
      const d=dist(sx,sz,u,v)
      assert(kind==='stone'&&heightAt(u,v)<-.1&&d>range&&d<20,'invalid impact')
      range=d;rings++
    }
    assert.equal(eye.x,sx);assert.equal(eye.z,sz);throws++
  }
  face(115,bay(115)-1,PI);assert.notEqual(interaction()?.id,'skip')
  eye.yaw=0;interaction().act()
  held.add('KeyS');updatePastimes(.12)
  assert(!pastimes.skip,'walking must release the windup')
  held.clear()
  eye.yaw=0;interaction().act();updatePastimes(.5)
  const t=pastimes.skip.t
  game.phase='menu';updatePastimes(3);assert.equal(pastimes.skip.t,t)
  clearPastimes();assert(!pastimes.skip&&!b.playing)
  console.log('Box replay, interruption and pause, two flower shelves,',throws,'casts,',rings,'water contacts OK')
}
`)

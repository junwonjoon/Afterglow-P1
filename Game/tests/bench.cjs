'use strict'
const {check}=require('./layout.cjs')
check(`
  let n=0
  for(const b of seats.filter(b=>b.style==='bench')){
    const slots=benchSlots(b)
    assert.equal(slots.length,4)
    for(const [i,slot] of slots.entries()){
      const [x,z]=slot.exit
      for(const other of slots.slice(0,i)){
        assert(dist(x,z,...other.exit)>.52,b.id+' duplicate exit '+i)
        assert(dist(slot.x,slot.z,other.x,other.z)>.61,b.id+' overlapping shoulders')
      }
      for(const d of [0,.15,.3]){
        const X=x+sin(b.yaw)*d,Z=z+cos(b.yaw)*d,y=heightAt(X,Z)
        const label=b.id+' '+i+' exit '+d
        assert(abs(y-b.y)<.29,label+' abrupt drop')
        assert(dist(X,Z,camp.x,camp.z)>1.02,label+' fire')
        assert(canWalk(X,Z,y)&&hasClearance(X,Z,y+.08,.26),label+' blocked')
        assert(dist(X,Z,...resolve(X,Z,.26,y+.08))<.001,label+' nudged')
      }
      n++
    }
  }
  assert.equal(n,68)
  {
    setTeaTable()
    const b=seats.find(b=>b.id==='tea-window'),places=benchSlots(b)
    assert.equal(places.length,4)
    for(const p of places){
      assert(hasClearance(...p.exit,b.y+.08,BODY),'stool exit '+places.indexOf(p))
      assert.equal(roomAt(...p.exit,b.y)?.id,b.id)
      assert.equal(platformAt(p.x,p.z,b.y+1,b.y).ob?.tag,'tea stool')
      for(const q of places)if(q!==p){
        assert(dist(p.x,p.z,q.x,q.z)>.75)
        assert(dist(...p.exit,...q.exit)>.54)
      }
    }
    assert.equal(places.filter(p=>cos(b.yaw-p.yaw)>.98).length,2)
  }
  console.log('All '+n+' bench places have non-overlapping, walkable exits')
`)

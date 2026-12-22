'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const looks=global.walkLooks=require('../src/looks.js')
const rules=require('../src/room-rules.js')
function setup(){
  let now=0,i=0
  const door=rules.door(()=>now),rejected=[]
  const ask=()=>{
    const token='x'.repeat(18)+String(i++).padStart(4,'0')
    assert.equal(door.knock(token,token,'Sol',looks.presets[0],'0612'),'new')
    return door.pending.get(token)
  }
  function at(t){now=t;door.sweep((p,why)=>{door.remove(p);rejected.push(why)})}
  return {door,ask,at,rejected}
}
test('Names are plain text and cannot supply HTML, invisible controls or invented roles',()=>{
  assert.equal(rules.name('  수아.12 '),'수아.12')
  assert.equal(rules.name('<⛴>\u202e'), '')
  assert.equal(rules.name(['guest']), '')
  assert.equal(rules.name('q'.repeat(999)).length,18)
})
test('Three reservations plus the host fill the room, including the two requests racing for the last seat',()=>{
  const {door,ask}=setup()
  const a=ask(),b=ask(),c=ask(),d=ask()
  for(const p of [a,b])assert(door.admit(door.take(p)))
  assert(door.take(c))
  assert.equal(door.take(d),null)
  assert(!door.admit(d))
  assert.equal(door.reserved.size,3)
  door.remove(b)
  assert(door.take(d));assert.equal(d.spot,b.spot)
  assert.notEqual(d.id,b.id)
  assert(!door.admit(b))
  assert.equal(door.reserved.size,3)
})
test('A request has 120 seconds. After approval there are 15 seconds to connect',()=>{
  const {door,ask,at,rejected}=setup()
  const p=ask();at(119999);assert(door.pending.has(p.key))
  at(120000);assert(!door.take(p))
  const q=door.take(ask())
  at(134999);assert(door.reserved.has(q.id))
  at(135000);assert(!door.admit(q))
  assert.deepEqual(rejected,['expired','late'])
  const r=ask();assert(door.admit(door.take(r)));at(999999)
  assert(door.reserved.has(r.id))
})
test('Duplicates do not extend a waiting ticket and a stale cancellation cannot remove its replacement',()=>{
  const {door,ask,at}=setup()
  const a=ask()
  at(119999)
  assert.equal(door.knock(a.key,a.ticket,'Sol',a.look,a.code),'waiting')
  at(120000)
  assert.equal(door.knock(a.key,a.ticket,'Sol',a.look,a.code),'repeat')
  assert.equal(door.knock(a.key,'y'.repeat(22),'Sol',a.look,a.code),'new')
  door.remove(a);assert(door.pending.has(a.key))
  for(let i=0;i<7;i++)ask()
  assert.equal(door.knock('Z','z'.repeat(22),'Sol',a.look,a.code),'full')
})
test('Simultaneous requests resolve to four distinct bench positions',()=>{
  const people=new Map([0,1,2,3,4].map(i=>[i,{}]))
  const sit=id=>rules.chooseSeat(people,id,'ridge',4,[1,2,3,0])
  for(const id of [0,1,2,3]){people.get(id).seat=sit(id);assert(!sit(id))}
  assert(!sit(4));people.get(0).seat=null
  assert.deepEqual(sit(4),['ridge',1])
})

test('Spatial speech stays within 4 dB even behind a wall. Room voice is constant.',()=>{
  const db=(space,d,wall)=>-20*Math.log10(rules.voiceGain(space,d,wall))
  for(const wall of [true,false]){
    let previous=0
    for(const d of [0,2,3,5,8,13,20,24,100,1000,9000]){
      const actual=db(true,d,wall)
      assert.equal(rules.voiceGain(false,d,wall),1)
      assert(actual>=previous&&actual<4.00001)
      previous=actual
    }
    assert(Math.abs(previous-4)<.00001)
  }
  assert(Math.abs(db(true,13,true)-3)<.00001)
  assert.equal(rules.voiceGain(true,2,false),1)
})

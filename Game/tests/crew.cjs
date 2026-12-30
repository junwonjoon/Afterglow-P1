// Host decisions exercise the same ordered seat list and disposable steering
// samples as WebRTC, including a late packet after the captain changes.
const fs=require('node:fs'),path=require('node:path')
const {check}=require('./layout.cjs')
const src=['room-rules','coast','companions'].map(n=>fs.readFileSync(path.resolve(__dirname,'../src',n+'.js'),'utf8')).join('\n')
check(src+String.raw`
{
  let t=1000
  globalThis.performance={now:()=>t}
  const pier=BERTHS[0]
  const row=[pier.landX,2.04,pier.landZ,-1.571,-.65,0,0,2,0,0,0,0,0,0,0]
  const people=[0,1,2,3].map(id=>({id,seat:null,point:row.slice()}))
  const [me,captain,next,last]=people
  const s={host:true,myId:0,me,visitors:new Map(people.map(p=>[p.id,p])),
    play:{playing:()=>false,sample(){}},send(){},changed(){}}
  const w=sharedVillage(s)
  last.point[2]=30
  w.command(last,['boat',last.point]);assert(!last.seat,'remote boarding')
  last.point[2]=pier.landZ
  w.command(last,['boat',[1]]);assert(!last.seat,'malformed boarding pose')
  captain.point[6]=64 // Last unreliable pose still shows the captain aboard.
  for(const p of [captain,next,last])w.command(p,['boat',row])
  assert.equal(w.pilot,1)
  assert.deepEqual(people.slice(1).map(p=>p.seat[1]),[0,1,2])
  assert(w.validSeat(['@boat',3]))
  for(const k of [4,-1,1.5,'1'])assert(!w.validSeat(['@boat',k]))
  const driver=row.slice()
  driver[6]=64;driver[8]=1
  assert(validPose(driver))
  for(const [i,x] of [[6,65],[8,5],[8,.5]])assert(!validPose(driver.with(i,x)))
  const a=w.boatState(),moving=a.with(1,rounded(a[1]+.24)).with(4,2)
  w.receivePose(last,1,driver,moving)
  assert.deepEqual(w.boatState(),a,'passenger drove the boat')
  w.receivePose(captain,1,driver,moving)
  assert.deepEqual(w.boatState(),moving)
  for(const [n,bad] of [moving.with(1,150),moving.with(4,40),moving.with(3,1),moving.with(2,NaN)].entries()){
    w.receivePose(captain,n+2,driver,bad)
    assert.deepEqual(w.boatState(),moving)
  }
  w.command(captain,['moored',a.with(3,1)])
  w.command(next,['helm'])
  assert.equal(w.pilot,1)
  t+=1800;w.check()
  assert.equal(skiff.speed,0)
  skiff.z+=9
  w.release(captain);s.visitors.delete(captain.id)
  assert(skiff.anchored&&w.pilot===null)
  w.command(next,['helm']);w.command(last,['helm'])
  assert.equal(w.pilot,2)
  const change=w.boatState()
  assert(!skiff.anchored&&change[9]>a[9])
  w.receivePose(next,1,driver,change.with(4,2).with(9,a[9]))
  assert.deepEqual(w.boatState(),change,'stale helm packet')
  w.command(last,['return'])
  assert.equal(w.pilot,2);assert.equal(skiff.z,change[1])
  w.command(next,['return'])
  assert.deepEqual(w.boatState().slice(0,9),a.slice(0,9))
  for(const [i,b] of BERTHS.entries()){
    const exits=BOAT_SEATS.map((_,j)=>pierExit(i,j))
    for(const [j,d] of exits.entries()){
      assert(onPier(d.x,d.z)&&hasClearance(d.x,d.z),'blocked pier exit '+i+'/'+j)
      for(const other of exits.slice(0,j))assert(dist(d.x,d.z,other.x,other.z)>.65)
    }
  }
  console.log('Boat authority, stale samples, disconnect recovery and eight exits OK')
}
`)

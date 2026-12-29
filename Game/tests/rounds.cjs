// Repeatable timing experiments with no network, no page and no media devices.
const test=require('node:test'),assert=require('node:assert/strict')
const {start,newGrace}=require('../src/round-rules.js')
const config=(mode,more={})=>({id:8,mode,party:[1,2,3],host:1,leader:1,ready:[1,2,3],visible:()=>true,...more})
const packet=(n,t,x,y=1.3,z=2)=>({round:8,n,t,x,y,z})
const action=(to,n,t)=>({round:8,n,t,to})
const poses=(room,time,d=1,y=0)=>{
  for(let id=1;id<=3;id++)room.pose(id,packet(time,time,id===1?0:d,id===1?0:y),time)
}
test('no involuntary joining, late join, silent consent, stale round or unbounded packet',()=>{
  for(const patch of [{ready:[1,2]},{party:[1]},{party:[1,2,2]},{party:[1,2,3,4,5]},{rtt:241},{leader:7},{mode:'unknown'}])
    assert.equal(start(config('tag',patch)),null)
  const r=start(config('tag')),p=packet(1,0,28)
  for(const bad of [{...p,x:Infinity},{...p,y:NaN},{...p,round:7},{...p,t:-1},{...p,t:600},{...p,n:1.1}])
    assert.equal(r.pose(2,bad,0),'discard')
  assert.equal(r.pose(4,p,0),'discard')
  assert.equal(r.pose(2,p,0),'accepted')
  assert.equal(r.pose(2,packet(2,20,91),48),'discard')
  assert.equal(r.pose(2,p,3),'discard')
  assert.equal(r.pose(2,packet(3,25,28.01),670),'discard')
})
test('stop cue safety and a single forgiving setback under loss, jitter and reordering',()=>{
  let trials=0,relaxed=0,uncertain=0,setbacks=0,discarded=0
  for(const rtt of [0,80,200,240])for(const hz of [15,20])for(let seed=1;seed<=100;seed++)for(const moves of [false,true]){
    let state=seed
    const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
    const r=start(config('freeze',{rtt}))
    const cue=r.beginStop(0,1800,1780)
    assert.equal(cue.grace,newGrace(rtt))
    for(const id of [2,3])assert(r.acknowledge(id,cue.serial,300))
    const frames=[]
    for(let n=1;n<=hz*4;n++){
      const t=Math.round(n*1000/hz)
      if(rand()<.07)continue
      const at=t+Math.max(0,rtt/2+100*rand()-50)
      // A released run has at most 110ms of residual travel. Camera bob,
      // head direction, shore breeze and a small positional error are harmless.
      const x=4*Math.min(t,moves?3150:1910)/1000+.018*Math.sin(n)
      frames.push({at,p:packet(n,t,x,1.54+.05*Math.sin(t),1+.024*Math.cos(n))})
    }
    const outcomes=frames.sort((a,b)=>a.at-b.at).map(({p,at})=>r.pose(2,p,at))
    const count=outcomes.filter(q=>q==='one-step').length
    discarded+=outcomes.filter(q=>q==='discard').length
    if(!moves){assert.equal(count,0,'false stop');relaxed++}
    else{
      assert(count<=1)
      if(!count){assert(outcomes.includes('uncertain'));uncertain++}
      setbacks+=count
    }
    trials++
  }
  assert(setbacks>relaxed*.96&&discarded>0)
  console.log(JSON.stringify({trials,relaxed,falseStops:0,setbacks,uncertain,discarded}))
})
test('an unacknowledged cue, long silence or late clock never punishes movement',()=>{
  for(const ack of [false,true]){
    const r=start(config('freeze')),cue=r.beginStop(0,1100,2100)
    assert(!r.acknowledge(2,cue.serial,1060))
    if(ack)for(const id of [2,3])r.acknowledge(id,cue.serial,800)
    r.pose(2,packet(1,1270,0),1270)
    for(let n=2;n<18;n++){
      const t=ack?1660+n*60:1270+n*60
      assert.equal(r.pose(2,packet(n,t,n*.19),t+51),'uncertain')
    }
  }
})
test('hide requires a full view, clears stale players',()=>{
  const r=start(config('hide',{visible:(a,b,t)=>t>25500}))
  for(let t=24100;t<=26500;t+=50){
    poses(r,t,8)
    if(t===24900||t===25300||t===25900)assert(!r.request(1,action(2,t,t),t+63))
    if(t===26100){
      assert(!r.request(3,action(2,t,t),t+30))
      assert(r.request(1,action(2,t,t),t+63))
      assert(!r.request(1,action(2,t,t),t+78))
    }
  }
  assert(r.request(1,action(3,26500,26500),26551))
  assert.equal(r.over,'together')
})
test('tag requires a fresh common pose and clear sight. No ping-pong or catch through a floor',()=>{
  for(const delay of [0,40,100,140,180,300])for(const d of [.92,1.55])for(const floor of [0,2.4])for(const wall of [false,true]){
    const r=start(config('tag',{visible:()=>!wall}))
    poses(r,800,d,floor);poses(r,850,d,floor)
    const at=850+delay
    assert.equal(r.request(1,action(2,1,850),at),d===.92&&floor===0&&!wall&&delay<=140)
    assert(!r.request(1,action(3,1,850),at))
    if(r.leader===2){
      assert(!r.request(2,action(1,2,850),at+3))
      poses(r,4000);assert(r.request(2,action(1,3,4000),4060))
      assert.equal(r.leader,1)
    }
  }
  const r=start(config('tag'))
  poses(r,100);poses(r,433)
  assert(!r.request(1,action(2,1,391),455),'extrapolated over a packet gap')
})
test('the host or leader leaving, 1 player left and expiry restore a solo walk',()=>{
  for(const mode of ['hide','tag','freeze']){
    const a=start(config(mode,{leader:2}));a.leave(1);assert.equal(a.size,0);assert.equal(a.over,'walk')
    const b=start(config(mode,{leader:2}));b.leave(2);assert.equal(b.size,0)
    const c=start(config(mode));c.leave(3);assert.equal(c.size,2);c.leave(2);assert.equal(c.size,0)
    const d=start(config(mode))
    assert(!d.playing(116000));assert.equal(d.over,'time');assert.equal(d.size,0)
  }
})
test('the host runs too, and only one penalty applies per stop',()=>{
  const r=start(config('freeze',{host:0,leader:0,party:[0,1],ready:[0,1]}))
  const cue=r.beginStop(0,1600,1400)
  assert(r.acknowledge(1,cue.serial,200))
  for(const [n,x,expected] of [[1,1,'accepted'],[2,1.24,'one-step'],[3,1.5,'accepted']]){
    const t=1700+100*n
    assert.equal(r.pose(0,packet(n,t,x),t),expected)
  }
})
test('all 12 starts clear, well blocks a tag, invalid updates cannot drive a pose or round',()=>{
  const {readFileSync}=require('node:fs')
  const read=key=>readFileSync(require.resolve('../src/'+key+'.js'),'utf8')
  require('./layout.cjs').check(['room-rules','companions','rounds'].map(read).join('\n')+`
  {
    for(const mode in playgrounds){
      for(let i=0;i<4;i++){
        const [x,z]=roundSpot(mode,i),y=heightAt(x,z)
        assert(inField(mode,x,z)&&canWalk(x,z,y)&&hasClearance(x,z,y+.08,.32))
        assert(dist(x,z,...resolve(x,z,.26,y+.08))<.001)
        if(mode==='freeze')for(let u=x;u>=59;u-=.1){
          const h=heightAt(u,z)
          assert(canWalk(u,z,h)&&dist(u,z,...resolve(u,z,.26,h+.08))<.001,'blocked lane '+i)
        }
      }
    }
    const [x,z]=playgrounds.tag.start
    assert(roundSight({x,z,y:18,yaw:0,pitch:0},{x,z:z+2,y:18},true))
    assert(!roundSight({x,z,y:18,yaw:0,pitch:0},{x,z:z-2,y:18},true))
    const well=obstacles.find(b=>b.tag==='well')
    const a={x:well.x-1,z:well.z,y:heightAt(well.x,well.z)}
    assert(!roundSight(a,{...a,x:well.x+1},false))
    const pose=[1,1,0,0,0,0,0,0,0,0,0,0,0,0,0]
    assert(validPose(pose))
    for(const bad of [NaN,Infinity,null,'10',1.001,-1]){
      const p=pose.slice();p[12]=bad
      assert(!validPose(p))
    }
    pose[6]=32
    assert(!validPose(pose))
    const fish=[...pose,2,.1,10,1,0,1,0,9]
    assert(validPose(fish))
    fish[20]=500;assert(!validPose(fish))
    const round={id:1,mode:'hide',wait:25,players:[0,1],at:0,leader:0,until:0,guard:0,cue:null,found:[],slips:[],end:''}
    assert(validRound(round))
    for(const bad of [null,{},['tag'],'toString','__proto__']){
      assert(!validRound({...round,mode:bad}))
    }
    assert(!validRound({...round,players:[0,0]}))
    assert(!validRound({...round,found:[2]}))
    assert(!validRound({...round,slips:[0]}))
    const beach={...round,mode:'freeze',at:1000,until:91000,cue:[1,4000,5820]}
    assert(validRound(beach))
    for(const cue of [[0,4000,5820],[1,4000,4010],[2,1e6,1e6+1600]]){
      assert(!validRound({...beach,cue}))
    }
  }
  `)
})

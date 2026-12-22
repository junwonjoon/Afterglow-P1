// This test uses production movement and feet. Mock only the HUD and
// animation clock so that thousands of steps need no real-time wait.
const {check}=require('./layout.cjs')
check(String.raw`
game.phase='walking';game.hidden=false;game.ready=false
refreshHud=()=>{}
const tick=(dt=1/60)=>{game.age+=dt;walking(dt)}
function put(x,z,yaw=0){
  held.clear()
  Object.assign(eye,{x,z,foot:heightAt(x,z),y:heightAt(x,z)+1.6,lift:1.6,yaw,pitch:-.16})
  settleStride()
  tick()
}
function remainingDistance(p){return dist(eye.x,eye.z,...p)}
function follow(points,dt=1/60){
  held.add('KeyW')
  let hops=gait.landings,peak=0
  for(const p of points){
    const budget=ceil((remainingDistance(p)/prefs.speed+1.32)/dt)
    for(let i=0;remainingDistance(p)>prefs.speed*dt*.95;i++){
      if(i>budget||!Number.isFinite(eye.y))return 'stuck '+[eye.x,eye.z,eye.foot,...p].map(n=>n.toFixed(3)).join(' ')
      eye.yaw=atan2(p[0]-eye.x,p[1]-eye.z)
      const y=gait.sole
      tick(dt)
      peak=max(peak,abs(gait.sole-y))
    }
  }
  held.clear()
  if(hops!==gait.landings)return 'drop '+peak.toFixed(3)
  return ''
}
function journey(p){
  const h=houses[p.id],a=h.porch
  const list=a?[.58,1.167,1.551].map(d=>lotPosition(h,a.u,a.front+d)):
    h.model?[2.836,3.664,4.107].map(d=>lotPosition(h.model,h.model.door,d)):[lotPosition(h,0,3.51)]
  let s=0
  const used=new Set()
  while(p){
    assert(!used.has(p.id),'loop at '+p.id)
    used.add(p.id)
    for(let j=s;j<p.length;j+=.21)list.push(p.sample(j))
    list.push(p.sample(p.length))
    if(p.to<0){
      const end=routes[-1-p.to].sample(p.at)
      assert(dist(...list.at(-1),end.x,end.z)<.01)
      break
    }
    s=p.at
    p=approaches.find(t=>t.id===p.to)
    assert(p,'missing lane at junction')
  }
  return list
}

assert.equal(approaches.length,houses.length)
const ids=new Set(approaches.map(p=>p.id))
assert.equal(ids.size,houses.length)
let total=0,rounds=0
for(const p of approaches){
  total+=p.length
  const path=journey(p)
  for(let s=0;s<p.length;s+=.11){
    const [x,z]=p.sample(s)
    assert(laneValue(x,z)>.65,'unpainted lane '+p.id)
    assert(dist(x,z,...resolve(x,z))<.001,'collision on lane '+p.id)
  }
  for(const [speed,dt] of [[1.4,1/60],[.9,1/30],[2.8,1/30]]){
    prefs.speed=speed
    // From public path to door and right back, no teleport at the door.
    put(...path.at(-1))
    assert.equal(follow([...path].reverse(),dt),'','arrival at '+p.id)
    if(houses[p.id].model){
      assert.equal(gait.platform?.tag,'cottage porch')
      const floor=gait.sole
      jump()
      let apex=0
      for(let i=0;i<ceil(1.2/dt);i++){
        tick(dt)
        apex=max(apex,eye.y-floor)
      }
      assert(apex>2&&apex<2.17&&!gait.air,'head must stay below cottage eaves')
      assert.equal(gait.platform?.tag,'cottage porch')
      assert(abs(floor-gait.sole)<.0001)
    }
    assert.equal(follow(path,dt),'','departure from '+p.id)
    rounds++
  }
}
console.log(approaches.length,'entrances,',total.toFixed(1),'m of lanes,',rounds,'round trips to the public routes')
prefs.speed=1.4
// The lighthouse bench opens onto the water. Walk across the former
// fence line and back, including the clear passage east of the rocks.
for(const x of [245,247,249,251,253,255,257.61,259,260.6,267.6]){
  put(x,220.34)
  assert.equal(follow([[x,bay(x)+.14],[x,220.34]]),'','blocked at the lighthouse shore '+x)
}
// A jump from the rocks east of the lighthouse can land in the shallows.
// Leave a way out on foot even when standing against the water limit.
for(const hz of [30,60,90]){
  const cove=[275.6,216.88],gap=[274.62,215.78],hill=[274.02,214.2]
  put(...cove)
  assert.equal(follow([gap,hill,gap,cove],1/hz),'','lighthouse tide pool at '+hz+' Hz')
}
const faces=new Set([...stairCells.values()].flat().filter(t=>t.route===-2))
let probes=0
for(const {lot,points:[a,b,c,d],bottom} of faces){
  for(let m=0;m<=10;m++)for(let j=0;j<=5;j++){
    const [x,y,z]=mix(mix(a,b,.001+.998*m/10),mix(d,c,.001+.998*m/10),.001+.998*j/5)
    const h=heightAt(x,z)
    assert(h<y&&h>bottom&&y-h<.28,'buried stone or open foundation at '+lot)
    assert(dist(x,z,...resolve(x,z))<.001,'blocked lane stair '+lot)
    assert(abs(supportAt(x,z)-y)<.0001,'wrong lane support '+lot)
    probes++
  }
}
console.log(faces.size,'lane steps,',probes,'checks of support, footings and clearance')
let worst=0,tests=0
for(const [i,h] of houses.entries()){
  if(!h.porch)continue
  for(const {points:[a,b,c,d],bottom} of h.porch.steps){
    for(let j=0;j<=16;j++)for(let k=0;k<=5;k++){
      const [x,y,z]=mix(mix(a,b,j/16),mix(d,c,j/16),k/5)
      const floor=heightAt(x,z),dy=y-floor
      assert(dy<=.411&&dy>0&&bottom<floor,'porch stone '+i)
      worst=max(worst,dy)
      tests++
    }
  }
}
console.log(tests,'porch footing probes, max exposure',worst.toFixed(3),'m')
for(const b of obstacles)if(['bamboo','flower line','hydrangea','shrub'].includes(b.tag)){
  assert(b.soft,'hard plants')
  assert(!nearbyBlocks.get(floor(b.x/8)*100+floor(b.z/8))?.includes(b))
}
// A collider can move or shrink when a lot is fitted. Crossing a spatial
// cell seam must not drop a cap, block a walkway or silence a hedge.
function indexed(cells,b,xRadius,zRadius){
  for(let i=floor((b.x-xRadius)/8);i<=floor((b.x+xRadius)/8);i++){
    for(let j=floor((b.z-zRadius)/8);j<=floor((b.z+zRadius)/8);j++){
      assert(cells.get(100*i+j)?.includes(b),'missing cell for '+[b.tag,b.x,b.z,i,j])
    }
  }
}
for(const b of obstacles)if(!b.soft){
  const x=b.circle?b.w:abs(b.c)*b.w+abs(b.s)*b.d
  const z=b.circle?b.w:abs(b.s)*b.w+abs(b.c)*b.d
  indexed(nearbyBlocks,b,x+BODY,z+BODY)
}
let crossed=0
for(const b of brushes){
  indexed(brushCells,b,b.r,b.r)
  if(b.power<.5||b.r<.51)continue
  if([-1,-.5,0,.5,1].some(k=>dist(b.x+k*b.r,b.z,...resolve(b.x+k*b.r,b.z,.35))>.001))continue
  put(b.x-b.r,b.z,PI/2)
  const n=gait.rustles
  const problem=follow([[b.x,b.z],[b.x+b.r,b.z]])
  tick()
  assert(!problem&&gait.rustles>n&&gait.brush===0,'bush contact '+b.x+','+b.z)
  crossed++
}
assert(crossed>=20)
console.log(brushes.length,'soft patches,',crossed,'unobstructed shrub crossings and stops')
const stone=obstacles.filter(o=>o.kind==='stone')
for(const dt of [1/30,1/60,1/90]){
  let hops=0,stood=0
  const reached=new Set(),crossedWalls=new Set()
  for(const b of stone)for(const side of [-1,1]){
    const c=b.c*side,s=-b.s*side
    // A post may face the midpoint of a section. Check beside it too,
    // so the post cannot make a segment disappear from both directions.
    const axis=()=>(eye.x-b.x)*c+(eye.z-b.z)*s
    const pos=(u,p)=>[b.x+c*p+b.s*b.d*u,b.z+s*p+b.c*b.d*u]
    const free=p=>dist(...p,...resolve(...p))<=.01
    const u=[0,.25,-.25,.5,-.5,.7,-.7,-.86,.86].find(u=>free(pos(u,-.84))&&free(pos(u,.81)))
    if(u===undefined)continue
    const at=p=>pos(u,p),uv=at(-.84)
    put(...uv,atan2(c,s))
    held.add('KeyW')
    for(let i=0;i<ceil(.716/dt);i++)tick(dt)
    // An uphill cap already below step height may be walked onto.
    if(axis()>-.305){
      assert(b.top-supportAt(...at(-.427))<=.21,'walked through stone wall')
      continue
    }
    jump()
    let peak=0,perch=false
    for(let i=0;i<ceil(1.9/dt);i++){
      tick(dt)
      peak=max(peak,axis())
      if(!gait.air&&gait.platform===b)perch=true
    }
    assert(peak>.54,'blocked stone wall at '+[b.x,b.z,side,1/dt])
    if(perch){stood++;reached.add(b)}
    crossedWalls.add(b)
    hops++
  }
  assert.equal(crossedWalls.size,stone.length,'stone sections crossed')
  assert.equal(reached.size,stone.length,'stone sections stood on')
  assert(hops>200&&stood>200)
  console.log(1/dt,'Hz,',stone.length,'stone sections,',hops,'clear approaches,',stood,'landings on the coping')
}
// Cross the timber bridge along both rails and the middle. Walk on and
// off it without a jump or a fall at either abutment.
for(const dt of [1/30,1/60,1/90])for(const offset of [-2.12,0,2.12])for(const side of sides){
  const point=z=>[bridgeX(z)+offset,z]
  const start=TRACK-(BRIDGE_END+.67)*side
  put(...point(start))
  const end=point(TRACK+(BRIDGE_END+.67)*side)
  assert.equal(follow([end],dt),'','deck at '+[dt,side,offset])
}
console.log('18 crossings over the railway from landing to landing')
// At shoulder height the ring is wider than its post. Leave enough room
// behind the pole to pass on the water side, and no barrier over the cap.
for(const x of [196.53,217.93,231.018]){
  for(const dir of sides){
    const dx=x+dir*.318
    assert(!hasClearance(dx,212.5,2.04,.03),'missing outer ring contact at '+dx)
    assert(hasClearance(x+dir*.39,212.5,2.04,.015),'invisible wall beside the buoy')
    assert(hasClearance(x+dir*.27,212.69,2.04,.025),'invisible wall behind the buoy')
    for(const hz of [30,60,90]){
      put(dx,211.42)
      held.add('KeyW')
      for(let i=0;i<hz;i++)tick(1/hz)
      assert(eye.z<212.25&&eye.z>212.10,'passed through ring at '+[x,dir,hz,eye.z])
      held.clear()
    }
  }
  assert(!hasClearance(x,212.68,2.04,.015),'missing post')
  assert(hasClearance(x,212.55,3.67),'infinite barrier above the ring')
  assert(hasClearance(x,213.06,2.04),'cannot walk behind post')
}
console.log('Three lifebuoys, 18 shoulder contacts and free space behind the posts')
// A diagonal stride travels over the lip and falls into water. A shoe
// still on the last board must never leave an imprint on the sea bed.
const edges=[[212.39,217.5,45],[212.39,217.5,135],[221,223.35,135],
  [221,227.19,45],[208.55,218,-45],[224,213.75,45],[118,bay(118)+1.86,26]]
for(const dt of [1/30,1/60,1/90]){
  for(const [x,z,a] of edges){
    put(x,z,a*RAD)
    held.add('KeyW')
    const traces=footprints.length
    let fell=false
    for(let i=0;i<round(2/dt);i++){
      tick(dt)
      assert(canWalk(eye.x,eye.z,eye.foot)&&eye.y>.12,'invalid waterline')
      fell||=gait.air
      if(x!==118){
        assert.equal(footprints.length,traces)
        if(eye.foot===2.04&&gait.last&&gait.last.at===game.age)assert.equal(gait.last.material,x===224?'stone':'wood')
      }
    }
    assert.equal(fell,x!==118,'unexpected flight at '+[x,z,a])
    assert(!gait.air&&eye.foot<0,'no touchdown at '+[x,z,a])
    if(x===221&&a===135){
      // This diagonal runs straight into the visible moored fishing boat.
      const gap=boatContact(eye.x,eye.z)
      assert(gap>=BODY-.0001&&gap<BODY+.031,'missed the hull or stopped too early '+gap)
      eye.yaw+=PI
      const p=[eye.x,eye.z]
      for(let i=0;i<round(.48/dt);i++)tick(dt)
      assert(dist(...p,eye.x,eye.z)>.54,'caught between the hull and the pier')
    }else assert(dist(x,z,eye.x,eye.z)>1.86,'stalled at edge '+[x,z,a,1/dt])
  }
  for(const [start,end] of [[210.23,214.963],[214.963,210.23]]){
    put(start,225.29)
    assert.equal(follow([[end,225.29]],dt),'')
  }
}
// The last millimetres of the coping are still wood or stone, never an
// isolated strip of shallow water underneath the top of the seawall.
for(let x=194;x<=233;x+=.044){
  if(onPier(x,QUAY_EDGE))continue
  assert.equal(heightAt(x,QUAY_EDGE),2.04)
  const z=QUAY_EDGE+.0001
  assert(heightAt(x,z)<0&&canWalk(x,z),'closed water below quay at '+x)
}
console.log('Dock, quay and beach entries and both directions across pier passed.')
`)

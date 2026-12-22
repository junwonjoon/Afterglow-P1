// Numeric checks from the actual drawing primitives. Off-path ground is
// treated the same way as the main walk, including the backs of the houses.
const {check}=require('./layout.cjs')
check(String.raw`
const original={stoneCourse,face,tube,tree,bamboo,bough,box,block}
const planks=[]
block=(p,u,v,w,...etc)=>{
  if(abs(u[0]-2.48)<.001&&abs(w[2]-.246)<.001)planks.push({p:world(add(p,v)),u,w})
  original.block(p,u,v,w,...etc)
}
const walls=[],basesOfWalls=[],plants=[],rails=[]
stoneCourse=(points,h,skip)=>{
  const run=original.stoneCourse(points,h,skip),edges=new Map()
  walls.push(edges)
  return i=>{
    face=(ps,...more)=>{
      if(more[1]===WALL&&more[2]?.[1]<-.5)basesOfWalls.push(ps)
      const keys=ps.map(p=>p.map(v=>v.toFixed(6)).join(','))
      for(let j=0;j<keys.length;j++){
        const k=[keys[j],keys[(j+1)%keys.length]].sort().join('/')
        edges.set(k,(edges.get(k)||0)+1)
      }
      original.face(ps,...more)
    }
    run(i)
    face=original.face
  }
}
let planting=null
for(const fn of ['tree','bamboo']){
  const plant=(...args)=>{
    planting=fn
    original[fn](...args)
    planting=null
  }
  if(fn==='tree')tree=plant
  else bamboo=plant
}
// Record the actual rings before the final terrain fit. Check them after
// the trunk and its detail batch have both been moved to their final site.
let trunkRing
const limbs=[]
bough=(a,b,c,r0,r1,r2,paint,trunk)=>{
  const record={planting,mesh:current,start:current.count,k:5}
  if(trunk){plants.push(record);trunkRing=record}
  else limbs.push({stem:trunkRing,branch:record})
  original.bough(a,b,c,r0,r1,r2,paint,trunk)
}
tube=(a,b,r,c,k,...args)=>{
  if(planting==='bamboo'&&r===.069&&b[1]-a[1]>2){
    plants.push({planting,mesh:current,start:current.count,k})
  }
  original.tube(a,b,r,c,k,...args)
}
box=(x,y,z,w,h,d,...args)=>{
  if(w===8.04&&h===.109&&d===.118)rails.push(world([x,y+h*.5,z]))
  original.box(x,y,z,w,h,d,...args)
}
village(null)
{
  // Check the packed triangles, including faces hidden by another material
  // at exactly the same depth. Sample away from the triangulation diagonals.
  const treads=[...new Set([...stairCells.values()].flat())].filter(t=>t.route!==-3) // GLB omitted by layout
  const tops=new Map(treads.map(t=>[Math.fround(t.y),[]])),front=[],deck=[]
  const lip=Math.fround(PLATFORM_EDGE)
  for(const {f,idx,size} of batches){
    for(let i=0;i<size;i+=3){
      const a=idx[i]*7,b=idx[i+1]*7,c=idx[i+2]*7
      const list=tops.get(f[a+1])
      if(list&&f[b+1]===f[a+1]&&f[c+1]===f[a+1])list.push([a,b,c].map(k=>[f[k],f[k+2]]))
      if(f[a+2]===lip&&f[b+2]===lip&&f[c+2]===lip)front.push([a,b,c].map(k=>[f[k],f[k+1]]))
      if(f[a+2]>=164&&f[a+2]<=lip&&[a,b,c].every(k=>abs(f[k+1]-platformLevel(f[k]))<.00001))
        deck.push([a,b,c].map(k=>[f[k],f[k+2]]))
    }
  }
  function coverage(tris,x,y){
    let layers=0
    const side=([u,v],[p,q])=>(p-u)*(y-v)-(q-v)*(x-u)
    for(const [a,b,c] of tris){
      const i=side(a,b),j=side(b,c),k=side(c,a)
      if((i>0&&j>0&&k>0)||(i<0&&j<0&&k<0))layers++
    }
    return layers
  }
  const checks={tread:0,front:0,deck:0}
  function single(kind,faces,x,y,route=''){
    const n=coverage(faces,x,y)
    checks[kind]++
    assert.equal(n,1,'overlapping or missing '+kind+' face at '+[x,y]+' '+route)
  }
  for(const {points:[a,b,c,d],y,route} of treads){
    for(const u of [.067,.309,.637,.942])for(const v of [.119,.428,.813]){
      const [x,,z]=mix(mix(a,b,u),mix(d,c,u),v)
      single('tread',tops.get(Math.fround(y)),x,z,route)
    }
  }
  for(let m=-11;m<11;m++)for(const u of [.137,.418,.759,.973]){
    const x=TRAIN_STOP+m+u
    for(const d of [.012,.037,.095,.111,.123,.31,.829])single('front',front,x,platformLevel(x)-d)
    for(const z of [.026,.143,.183,.359,.437])single('deck',deck,x,164+z)
  }
  console.log(treads.length,'stair treads, single surface checks',checks)
}
let bridgeChecks=0,clearance=Infinity
assert.equal(planks.length,36)
for(const {p,u,w} of planks)for(let i=-28;i<=28;i++)for(let j=-4;j<=4;j++){
  const [x,y,z]=add(p,add(mul(u,i/28),mul(w,j/4)))
  const soil=heightAt(x,z,true)
  assert(soil<y,'exposed ground through footbridge at '+[x,z])
  assert(abs(supportAt(x,z)-y)<.0001,'feet out of contact with boards at '+[x,z])
  assert(canWalk(x,z,y))
  clearance=min(clearance,y-soil)
  bridgeChecks++
}
console.log(bridgeChecks,'deck contacts, minimum clearance above soil',clearance.toFixed(4),'m')
let edges=0
for(const map of walls)for(const [edge,count] of map){
  assert.equal(count,2,'open stone edge '+edge)
  edges++
}
assert(edges>1000)
assert.equal(basesOfWalls.length,obstacles.filter(o=>o.kind==='stone').length)
let wallChecks=0,worst=-Infinity
for(const [a,b,c,d] of basesOfWalls){
  for(let j=0;j<=30;j++)for(let k=0;k<=4;k++){
    const [x,y,z]=mix(mix(a,b,j/30),mix(d,c,j/30),k/4)
    const gap=y-heightAt(x,z)
    assert(gap<0,'retaining wall above final terrain '+[x,y,z,gap])
    worst=max(worst,gap)
    wallChecks++
  }
}
console.log(walls.length,'wall groups,',edges,'paired edges,',wallChecks,'base contacts, highest offset',worst.toFixed(4),'m')
let bordering=0
for(const t of brushes){
  const r=t.r-.24
  for(const b of obstacles)if(b.kind==='stone'||b.tag==='garden wall'){
    const x=t.x-b.x,z=t.z-b.z
    const u=max(0,abs(x*b.c-z*b.s)-b.w),v=max(0,abs(x*b.s+z*b.c)-b.d)
    if(u>r+.5||v>r+.5)continue
    assert(u*u+v*v>=r*r,'flower through masonry at '+[t.x,t.z])
    bordering++
  }
}
assert(bordering>0)
console.log(bordering,'plant and masonry clearances')
const bases={tree:0,bamboo:0}
let exposed=-10
for(const {planting,mesh,start,k} of plants){
  const f=mesh.f
  for(let j=0;j<k;j++){
    const i=(start+4*j+3)*7,x=f[i],y=f[i+1],z=f[i+2]
    if(x<16||x>301||z<2)continue
    const above=y-heightAt(x,z,true)
    exposed=max(exposed,above)
    assert(above<0,'exposed '+planting+' rim '+[x,y,z,above].join(','))
    bases[planting]++
  }
}
assert(bases.tree>1000&&bases.bamboo>400)
console.log('Submerged rim vertices',bases,'highest offset',exposed.toFixed(4))
function ring({mesh,start},at){
  return circle(5).map((_,j)=>{
    const i=(start+at+4*j)*7
    return [mesh.f[i],mesh.f[i+1],mesh.f[i+2]]
  })
}
let leastWood=Infinity
for(const {stem,branch} of limbs){
  for(const part of [stem,branch])assert.deepEqual(ring(part,0),ring(part,23),'open bend')
  const lower=ring(stem,3),fork=ring(stem,0),tip=ring(stem,20)
  for(const [x,y,z] of ring(branch,3)){
    const [a,b]=y<fork[0][1]?[lower,fork]:[fork,tip]
    const cut=a.map((p,i)=>mix(p,b[i],(y-p[1])/(b[i][1]-p[1])))
    for(let j=0;j<5;j++){
      const [u,,v]=cut[j],[p,,q]=cut[(j+1)%5]
      const inset=((q-v)*(x-u)-(p-u)*(z-v))/hypot(p-u,q-v)
      assert(inset>0,'exposed branch base at '+[x,y,z])
      leastWood=min(leastWood,inset)
    }
  }
}
assert(limbs.length>1000)
console.log(limbs.length,'joined limbs, minimum trunk inset',leastWood.toFixed(4),'m')
let uncovered=0,bare=0
for(const path of routes){
  for(let s=0;s<path.length-.4;s+=.1){
    const a=path.sample(s),b=path.sample(s+.4),c=path.sample(s+.2)
    if(treadAt(c.x,c.z)>-Infinity)continue
    bare=max(bare,abs(heightAt(b.x,b.z)-heightAt(a.x,a.z))/.4)
    uncovered++
  }
}
assert(bare<=.145)
const {y,edge}=fields
let total=0,bad=0,peaks=0
for(let z=4;z<233;z++)for(let x=18;x<299;x++){
  const k=grid(x,z)
  if(y[k]<-.3)continue
  const neighbours=[y[k-1],y[k+1],y[k-STRIDE],y[k+STRIDE]]
  if(max(y[k]-max(...neighbours),min(...neighbours)-y[k])>.18)peaks++
  for(const a of [k,k+STRIDE+1]){
    const slope=hypot(y[a]-y[k+1],y[a]-y[k+STRIDE])
    if(slope>.5&&(edge[a]+edge[k+1]+edge[k+STRIDE])/3<.12)bad++
    total++
  }
}
assert.equal(bad,0,'stretched paving')
assert.equal(peaks,0,'isolated spikes or pits')
console.log(total,'land triangles,',uncovered,'40 cm walk samples outside stairs, maximum grade',bare.toFixed(4))

assert.equal(rails.filter(p=>p[2]>100).length,96)
assert.equal(rails.filter(p=>p[2]<100).length,46)
const c=cos(RAIL_ROLL)
for(const [x,h,z] of rails){
  const hill=z<100
  assert(abs((h-railLevel(x,hill))*(hill?1:c)-RAIL_TOP)<1e-6)
  assert(abs(abs(z-trackZ(hill))-RAIL_CENTRE)<1e-6)
}
const train=new Mesh(),axle=new Mesh()
buildInto(train,()=>commuter(0))
let margin=100
for(let j=0;j<train.count;j++){
  const x=train.f[j*7],u=abs(train.f[j*7+2]-TRACK),v=train.f[j*7+1]-railway(x)
  margin=min(margin,ARCH-hypot(u,max(v-SPRING,0)))
}
assert(margin>.2,'train clips an arch')
const bands=[]
tube=(a,b,r,paint,k,...args)=>{
  if(r===WHEEL_RADIUS+.0018)bands.push({start:current.count,k})
  original.tube(a,b,r,paint,k,...args)
}
buildInto(axle,wheelset)
assert.equal(bands.length,2)
actors={train:{x:0}}
let gap=-1,sink=1,contacts=0
for(let x=-4;x<=320;x+=.219){
  actors.train.x=x
  const pose=transit(0)
  for(let id=14;id<22;id++)for(const {start,k} of bands){
    const base=id*16
    let nearest=100
    for(let j=0;j<k;j++){
      const offset=7*(start+j*4+3),a=axle.f[offset],b=axle.f[offset+1]
      const u=pose[base]*a+pose[base+4]*b+pose[base+12]
      const v=pose[base+1]*a+pose[base+5]*b+pose[base+13]
      nearest=min(nearest,(v-railway(u))*c-RAIL_TOP)
    }
    gap=max(gap,nearest);sink=min(sink,nearest);contacts++
  }
}
assert(gap<.00001&&sink>-.0019,'wheel-to-rail gap or deep intersection')
console.log(contacts,'tread contacts (mm)',(sink*1000).toFixed(3),(gap*1000).toFixed(3),'arch margin',margin.toFixed(3),'m')
`,false)

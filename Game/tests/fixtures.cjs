// Compare the actual support rims to the final terrain, not the temporary
// surface in use when the asset was initially placed. Check the underside
// from every side, including the downhill end of each short garden wall.
const {check}=require('./layout.cjs')
const supports=check(String.raw`
const saved={tube,box},footings=[],tires=[],lamps=[],planters=[]
const base=(kind,points)=>footings.push({kind,points})
tube=(a,b,r,c,k=7,...other)=>{
  assert(Number.isInteger(k)&&k>=3,'bad number of tube sides at '+world(a))
  if(r===.152&&other[1]===GLOW)lamps.push(world(a))
  if(r===.027&&c===0x303441&&a[1]<=.018)tires.push(world(a))
  const id=r===.127&&c===0x777784?'utility':
    r===.849&&c===0xdfd9d1?'well':
    r===.075&&a[1]<-.18?'lantern':
    r===.149&&c===0x6e707e?'lamp foot':
    r===.33&&c===0x9d9a96?'stone lamp':
    r===.324&&c===0x797681?'postbox':null
  if(id)base(id,circle(k).map(([u,v])=>world(add(a,[r*u,0,r*v]))))
  saved.tube(a,b,r,c,k,...other)
}
box=(x,y,z,w,h,d,c,tex,...args)=>{
  if(c===0x58463b&&d===.304)planters.push(world([x,y+h*.5,z]))
  const id=c===0xc4c1be&&d===.212?'garden wall':
    w===.13&&d===.102&&h>.44?'seat':
    w===.11&&d===.105&&c===0x987972?'sign':
    w===.132&&h>=3&&d===.15?'well posts':
    w===.462&&d===.462&&h>.8?'headland':
    w===1.45&&h===.49?'perch':
    w===1.299&&d===2.24?'viaduct':
    (w===.077||w===.118)&&w===d&&h>.6?'fence':
    c===0xc6c2bf&&tex===WALL&&h>1?'home':null
  if(id){
    const points=[]
    for(const side of sides)for(let j=-6;j<=6;j++){
      points.push(world([x+w*j/12,y-h*.5,z+side*d*.5]),world([x+side*w*.5,y-h*.5,z+d*j/12]))
    }
    base(id,points)
  }
  saved.box(x,y,z,w,h,d,c,tex,...args)
}
village(null)

let total=0,worst=-Infinity
const byKind={}
for(const {kind,points} of footings){
  byKind[kind]=(byKind[kind]||0)+1
  const [mx,,mz]=mix(points[0],points.at(-1),.5)
  if(kind==='lamp foot'||kind==='stone lamp'){
    const radius=kind==='stone lamp'?.33:.149
    const [x,,z]=mix(points[0],points[points.length/2],.5)
    for(const wall of obstacles)if(wall.tag==='rail'||wall.tag==='garden wall'){
      const a=x-wall.x,b=z-wall.z
      assert(!overlapsFoot(wall,a*wall.c-b*wall.s,a*wall.s+b*wall.c,radius),
        'lamp base crosses '+wall.tag+' at '+[x,z])
    }
  }
  // The bridge edge posts join the girder at their centres. Part of
  // the rim projects beyond the edge of the deck.
  const deck=kind==='fence'&&isDeck(mx,mz)
  for(const [x,y,z] of points){
    const gap=y-(deck?heightAt(mx,mz):heightAt(x,z,kind==='viaduct'))
    assert(gap<=0,'exposed '+kind+' footing at '+[x,y,z]+' by '+gap)
    worst=max(worst,gap)
    total++
  }
}
assert.equal(byKind.home,houses.filter(h=>h.porch).length)
assert.equal(byKind.seat,seats.length*4)
assert.equal(byKind.utility,poles.length)
assert.equal(byKind['garden wall'],obstacles.filter(b=>b.tag==='garden wall').length)
assert(byKind.fence>200&&byKind['stone lamp']>=10&&byKind['lamp foot']>=50&&byKind.headland===2)
assert.equal(byKind.well,1)
assert.equal(byKind['well posts'],2)
assert.equal(lamps.length,2,'both pier lamps need visible glass')
assert.equal(tires.length,4)
for(const [x,y,z] of tires)assert(abs(y-.027-heightAt(x,z))<.007,'suspended bicycle '+[x,z])
const pots=obstacles.filter(b=>b.tag==='window box')
assert(planters.length>20&&pots.length===planters.length)
for(const [x,y,z] of planters){
  const lip=pots.find(b=>dist(b.x,b.z,x,z)<.03)
  assert(lip&&abs(lip.top-y)<.001,'solid support must match the flower box at '+[x,z])
}
console.log(footings.length,'fixtures,',total,'footing checks, highest offset',worst.toFixed(4),'m,',pots.length,'flower boxes,',tires.length,'tyres')
// Read back the collision surfaces in cottage-local coordinates. This
// asset comes from a separate GLB and is excluded from the box spy.
const m=houses.find(h=>h.model).model
const cottageProfiles=[]
function record(name,y,points){
  const coords=points.map(([x,z])=>[(x-m.x)*m.c-(z-m.z)*m.s,(x-m.x)*m.s+(z-m.z)*m.c])
  cottageProfiles.push({name,height:y-m.y,bounds:[0,1].flatMap(k=>{
    const v=coords.map(q=>q[k])
    return [min(...v),max(...v)]
  })})
}
const cottageStairs=new Set([...stairCells.values()].flat().filter(t=>t.route===-3))
for(const t of cottageStairs){
  record('Veranda',t.y,t.points.map(([x,y,z])=>[x,z]))
  for(const [x,y,z] of t.points)assert(heightAt(x,z)>m.y&&heightAt(x,z)<y)
}
for(const b of obstacles)if(b.tag==='cottage porch'||b.tag==='side bench'){
  record(b.tag==='side bench'?'Bench':'Veranda',b.top,sides.flatMap(u=>sides.map(v=>lotPosition(b,u*b.w,v*b.d))))
}
cottageProfiles
`,false)

// Check against the independent mesh, picking the horizontal faces at
// the claimed support heights. A change to the model must update physics.
const fs=require('node:fs'),assert=require('node:assert/strict')
const glb=fs.readFileSync(require('node:path').resolve(__dirname,'../art/Cottage.glb'))
const size=glb.readUInt32LE(12),model=JSON.parse(glb.toString('utf8',20,20+size))
assert.equal(supports.length,4)
for(const {name,height,bounds} of supports){
  const points=[]
  for(const p of model.meshes.find(mesh=>mesh.name===name).primitives){
    const a=model.accessors[p.attributes.POSITION],v=model.bufferViews[a.bufferView]
    for(let j=0;j<a.count;j++){
      const off=28+size+v.byteOffset+(a.byteOffset||0)+j*v.byteStride
      if(Math.abs(glb.readFloatLE(off+4)-height)<.0002)points.push([glb.readFloatLE(off),glb.readFloatLE(off+8)])
    }
  }
  assert(points.length>=4,'missing '+name+' top at '+height)
  const extent=[0,1].flatMap(k=>{
    const values=points.map(q=>q[k])
    return [Math.min(...values),Math.max(...values)]
  })
  assert(bounds.every((n,i)=>Math.abs(n-extent[i])<.0002),'support differs from '+name+' at '+height)
}
console.log('Cottage.glb porch, side bench and both step profiles match their walking surfaces.')

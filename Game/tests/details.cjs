// Inspect the generated model and its packed vertices. This also runs on
// machines with no GPU, sound device or browser.
const {check}=require('./layout.cjs')
check(String.raw`
{
  const old={washingLine,box,beam,tube,face,laundry,hoop},units=[]
  let racks=0,items=0,samples=0,gap=Infinity
  washingLine=(y,z,width)=>{
    const clips=[],arms=[],sockets=[],previousBox=box
    let rod
    box=(x,y,z,w,h,d,c,...args)=>{
      if(c===IRON)clips.push([x,y,z])
      old.box(x,y,z,w,h,d,c,...args)
    }
    tube=(a,b,r,...args)=>{
      if(r===.019)rod=[a,b]
      else sockets.push(mix(a,b,.5))
      old.tube(a,b,r,...args)
    }
    beam=(a,b,...args)=>{arms.push([a,b]);old.beam(a,b,...args)}
    laundry=(u,top,depth,...args)=>{
      items++
      assert(rod&&abs(top-rod[0][1])<.001&&abs(depth-rod[0][2])<.001,'loose laundry')
      let pins=0
      face=(ps,c,t,n,ao,wind,...extra)=>{
        const first=current.count
        old.face(ps,c,t,n,ao,wind,...extra)
        if(!Array.isArray(wind))return
        ps.forEach(([x,h,d],i)=>{
          // Use the quantized attribute consumed by vertex.glsl. Bound
          // all three sine waves and project onto any balcony rotation.
          const weight=current.b[28*(first+i)+27]/127
          const drift=weight*2.52*.215*hypot(1,.46)
          const room=min(d-(z-.5),z-.0445-d,width*7/16-.0235-abs(x))-drift
          assert(room>.02,'cloth hits a sill, rail or arm at '+world([x,h,d]))
          gap=min(gap,room);samples++
          if(abs(h-top+.006)<.0001){
            assert(weight===0&&abs(d-depth)<.019,'shoulder detached from rod')
            pins++
          }
        })
      }
      old.laundry(u,top,depth,...args)
      face=old.face
      assert(pins>=2,'missing shoulder fasteners')
    }
    old.washingLine(y,z,width)
    box=previousBox
    beam=old.beam;tube=old.tube;laundry=old.laundry
    assert(clips.length===2&&arms.length===4&&sockets.length===2&&rod)
    for(const side of sides){
      const x=side*width*7/16
      const foot=clips.find(v=>abs(v[0]-x)<.001)
      assert(foot&&abs(foot[1]-y)+abs(foot[2]-z)<.001,'clamp misses handrail')
      const upright=arms.find(([a])=>hypot(...sub(a,foot))<.06)
      const slope=upright&&arms.find(([a])=>hypot(...sub(a,upright[1]))<.025)
      assert(slope&&sockets.some(p=>hypot(...sub(p,slope[1]))<.001),'open elbow joint')
      const [u,v,w]=slope[1]
      assert(rod[0][0]<u&&u<rod[1][0]&&abs(rod[0][1]-v)+abs(rod[0][2]-w)<.001,'floating rod')
    }
    racks++
  }
  box=(x,y,z,w,h,d,c,...args)=>{
    if(c===0xdad6cf||c===IRON&&h===.058&&w===.067){
      for(let i=-8;i<=8;i++)for(let j=-4;j<=4;j++)units.push(world([x+i*w/16,y-h*.5,z+j*d/8]))
    }
    old.box(x,y,z,w,h,d,c,...args)
  }
  const buoys=[]
  hoop=(x,y,z,r,thick,...args)=>{
    const m=current,start=m.size,first=m.count
    old.hoop(x,y,z,r,thick,...args)
    if(!args[1])return
    // Weld duplicate positions across stripe boundaries. Each edge
    // on the inflated ring must belong to exactly two triangles.
    const edges=new Map(),names=[]
    let back=-Infinity
    for(let i=first;i<m.count;i++){
      const [u,v,w]=m.f.subarray(7*i,7*i+3)
      names[i-first]=[u,v,w].join(',')
      back=max(back,w)
      assert(abs(hypot(hypot(u-x,v-y)-r,w-z)-thick)<.00004,'uneven life ring')
    }
    for(let i=start;i<m.size;i+=3)for(let j=0;j<3;j++){
      const key=[names[m.idx[i+j]-first],names[m.idx[i+(j+1)%3]-first]].sort().join('/')
      edges.set(key,(edges.get(key)||0)+1)
    }
    assert(edges.size>0&&[...edges.values()].every(n=>n===2),'hole between two bands')
    buoys.push({x,z,y,back,r,thick})
  }
  village(null)
  hoop=old.hoop
  box=old.box
  assert.equal(buoys.length,3)
  for(const {x,y,z,back,r,thick} of buoys){
    const post=obstacles.find(b=>b.tag==='ring post'&&b.x===x)
    const ring=obstacles.find(b=>b.tag==='ring'&&b.x===x)
    assert(post&&post.z-post.d-back>.045,'ring cuts into post')
    assert(ring&&ring.w===r+thick&&ring.d===thick&&ring.z===z&&ring.top===y+(r+thick),'buoy collider mismatch')
  }
  assert(racks>=15&&items>=66&&samples>=3400,'lost a drying rack')
  assert(units.length>=35*3*17*9,'missing wall brackets')
  for(const [x,y,z] of units)assert(y>heightAt(x,z),'air conditioner intersects bank at '+[x,z])
  console.log(racks,'racks,',items,'pieces,',samples,'wind bounds, minimum clearance',gap.toFixed(3),'m;',units.length,'wall fixture probes')

  // Room identity and decoration travel with the pane, not the camera.
  const byHome=new Map(),walkers=new Map(),portraits=new Set()
  let plants=0,plain=0
  for(const {b,f,count} of batches)for(let i=0;i<count;i++){
    const mode=b[i*28+23]
    if(mode<12||mode>30)continue
    const slot=floor(f[7*i+3]/2),id=floor(abs(slot)/4),aspect=floor(f[7*i+4]/2)
    const row=floor(abs(aspect)/512)
    assert(abs(aspect)%512>0&&id>0&&id<=houses.length,'invalid pane encoding')
    // One complete quad, including both triangles, owns the passing resident.
    if(slot<0){
      assert(mode!==30,'walker assigned to an unlit pane')
      assert(row<indoorFolk.length&&((row===0)===(houses[id-1].type==='tea')),'wrong neighbour in home '+id)
      portraits.add(row)
      walkers.set(id,(walkers.get(id)||0)+1)
    }else assert.equal(row,0,'portrait index on a static pane')
    if(aspect>0)plants++
    else plain++
    byHome.set(id,(byHome.get(id)||0)|(aspect>0?1:2))
  }
  const both=[...byHome.values()].filter(x=>x===3).length
  assert.equal(walkers.size,byHome.size,'each eligible house needs a designated window')
  for(const [id,n] of walkers)assert.equal(n,4,'partial or repeated moving figure in home '+id)
  assert.equal(portraits.size,indoorFolk.length)
  assert(indoorFolk[0].ribbon&&!people[0].ribbon,'lost the teahouse ponytail')
  const model=new Mesh()
  for(const row of portraits)for(const sway of [-1,1]){
    model.reset()
    buildInto(model,()=>windowResident(row,sway))
    // The cup must lead the face, and the face must lead the back.
    assert(model.x0>-.5&&model.x1<.45&&model.y1<1.84&&model.y0<.58,'cropped profile')
    let cup=0,face=0,back=0
    const clay=cups[row%cups.length].clay
    for(let j=0;j<model.count;j++){
      const x=model.f[7*j],y=model.f[7*j+1]
      if(y>1.4)face=min(face,x)
      const k=28*j+20,b=model.b
      if(((b[k]<<16)|(b[k+1]<<8)|b[k+2])===clay)cup=min(cup,x)
      if(y>1.1)back=max(back,x)
    }
    assert(cup<face-.065&&face<-.15&&back>.12,'missing cup or sideways pose')
  }
  console.log(walkers.size+' houses with one moving window apiece, '+portraits.size+' resident profiles')
  const ratio=plants/(plants+plain)
  assert(byHome.size>=55&&both>=.7*byHome.size&&ratio>.2&&ratio<.5,'uniform window decoration')
  const train=new Mesh()
  buildInto(train,()=>commuter(0))
  // Project the opaque shell onto the closed door's seal plane. Head-on
  // coverage alone misses a gap in depth between a leaf and its jamb.
  const shell=[],ca=cos(RAIL_ROLL),sa=sin(RAIL_ROLL)
  for(let i=0;i<train.count;i++){
    const x=train.f[7*i],y=train.f[7*i+1]-railway(0),z=train.f[7*i+2]-TRACK
    shell.push([ca*x+sa*y,ca*y-sa*x,z])
  }
  function sealed(side,u,h,dx=0,dy=0){
    const point=([x,y,z])=>[x-u-dx*(side*z-1.435),y-h-dy*(side*z-1.435)]
    const edge=([a,b],[c,d])=>a*d-b*c
    for(let i=0;i<train.size;i+=3){
      const k=train.idx[i]
      if(side*shell[k][2]<1.25||train.b[28*k+23]===CABIN[0])continue
      const A=shell[k],B=shell[train.idx[i+1]],C=shell[train.idx[i+2]]
      const a=point(A),b=point(B),c=point(C)
      const p=edge(b,c),q=edge(c,a),r=edge(a,b),area=p+q+r
      if(abs(area)<1e-9||min(p,q,r)<-1e-9&&max(p,q,r)>1e-9)continue
      // Reject hits inside the cabin. A bench visible through a crack
      // must not count as part of the seal.
      if(side*(p*A[2]+q*B[2]+r*C[2])/area>1.4)return true
    }
    return false
  }
  for(const side of sides)for(const u of carDoors){
    for(const h of [.64,1.32,1.96,2.61,2.85]){
      for(const dir of sides)for(const slope of [2.5,0,.5,6]){
        assert(sealed(side,u+dir*.554,h,dir*slope),'light through door jamb '+[side,u,dir,h,slope])
      }
      assert(sealed(side,u,h),'light between door leaves '+[side,u,h])
    }
    for(const dir of sides){
      assert(sealed(side,u+dir*.27,2.928,0,2),'open door header')
      assert(sealed(side,u+dir*.27,DOOR_SILL,0,-2),'open sill')
      assert(!sealed(side,u+dir*.27,2.1),'blocked door glazing')
    }
  }
  console.log('Closed jambs, tops, sills, centre seals and clear glass at',2*carDoors.length,'doorways')
  let glass=0
  for(let i=0;i<train.count;i++){
    const mode=train.b[i*28+23]
    assert(mode!==PAPER[0],'paper lantern art on the train')
    if(mode===CABIN[0])glass++
  }
  assert.equal(glass,56*4,'passenger, cab or door glazing missing')
  console.log(plants/4,'planted and',plain/4,'plain panes,',both,'mixed houses,',glass/4,'train panes')
  residents()
  const line=new Mesh()
  let clearance=Infinity
  assert.equal(quayTies.length,2)
  for(const tie of quayTies){
    let high=-Infinity,low=Infinity
    for(let t=0;t<180;t+=.25){
      transit(t)
      line.reset()
      buildInto(line,()=>moorLine(tie))
      const end=[0,0,0]
      for(let i=0;i<line.count;i++){
        const [x,y,z]=line.f.subarray(i*7,i*7+3)
        if(z<=QUAY_EDGE)clearance=min(clearance,y-QUAY_TOP)
        if(i>=line.count-8){
          end[0]+=x/8;end[1]+=y/8;end[2]+=z/8
        }
      }
      const local=cleat(tie),k=tie.boat*16
      for(let j=0;j<3;j++){
        const expected=local.reduce((v,n,i)=>v+n*matrices[k+4*i+j],matrices[k+12+j])
        assert(abs(end[j]-expected)<.00003,'rope detached from moving boat')
      }
      high=max(high,end[1]);low=min(low,end[1])
    }
    assert(high-low>.1,'rope has stopped following the tide')
  }
  assert(clearance>=0&&clearance<.01,'rope buried in or floating over the coping')
  console.log(buoys.length,'closed life rings and 1,440 line poses, stone clearance',clearance.toFixed(4),'m')
  // Sweep each hull and fender through its roll and yaw. Include the
  // outboard timber piles of the pier as well as the deck itself.
  const hulls=[]
  for(let i=0;i<6;i++){
    const mesh=new Mesh(),m=moorings[i],k=i*16
    buildInto(mesh,i===SKIFF_ID?launchModel:()=>boatShape(m[3],m[4],true,quayTies.find(t=>t.boat===i)))
    let west=Infinity,east=-Infinity,north=Infinity,south=-Infinity
    for(let t=0;t<64;t+=.5){
      transit(t)
      for(let j=0;j<mesh.count;j++){
        const u=mesh.f[7*j],v=mesh.f[7*j+1],w=mesh.f[7*j+2]
        const x=matrices[k+12]+u*matrices[k]+v*matrices[k+4]+w*matrices[k+8]
        const z=matrices[k+14]+u*matrices[k+2]+v*matrices[k+6]+w*matrices[k+10]
        west=min(x,west);east=max(x,east);north=min(z,north);south=max(z,south)
      }
    }
    assert(east<208.35||west>212.65,'boat meets pier pile '+i)
    assert(east<212||west>228.7||south<223.18||north>227.38,'boat enters jetty '+i)
    for(const b of hulls)assert(east<b.west||west>b.east||south<b.north||north>b.south,'hulls touch '+i)
    hulls.push({west,east,north,south})
  }
  for(const [path,position,n] of [[bayFlight,gullPosition,9],[hillFlight,hillBirdPosition,5]]){
    let gap=Infinity,crossings=0
    const homes=houses.filter(h=>abs(h.x-path.x)<path.rx+10&&abs(h.z-path.z)<path.rz+10)
    for(let i=0;i<n;i++)for(let t=0;t<2400;t+=.5){
      const {x,y,z,vy}=position(i,t)
      assert(y-.32>heightAt(x,z)+2,'flight through terrain')
      if(vy!==undefined&&t%5===0)assert(abs((position(i,t+.001).y-position(i,t-.001).y)*500-vy)<1e-5)
      for(const h of homes)if(separation(x,z,h)<1.6){
        gap=min(gap,y-.32-h.top)
        crossings++
      }
    }
    assert(crossings>100&&gap>=4,'low wing over a roof '+gap)
    console.log(n,'birds,',crossings,'roof samples, clearance',gap.toFixed(2),'m')
  }
}
`,false)

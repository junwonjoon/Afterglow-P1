// Walkability at a shared edge is insufficient: a crack can be narrower
// than a footprint. Inspect the actual indexed mesh from both sides and
// compare vertex shading even across independently culled drawing cells.
const {check}=require('./layout.cjs')
check(String.raw`
{
  const sidesSeen=new Map(),positions=new Map(),area=new Uint16Array(TOTAL)
  const stride=NX*SUB+1,span=stride*(NZ*SUB+1)
  const id=(x,z)=>round((x-XMIN)*SUB)+stride*round((z-ZMIN)*SUB)
  const pos=i=>[XMIN+(i%stride)/SUB,ZMIN+floor(i/stride)/SUB]
  function side(a,b){
    const k=min(a,b)*span+max(a,b)
    const previous=sidesSeen.get(k)
    if(!previous)sidesSeen.set(k,a<b?1:-1)
    else{
      assert(previous===(a<b?-1:1),'unmatched winding '+pos(a)+' to '+pos(b))
      sidesSeen.set(k,2)
    }
  }
  // Start with clean geometry buffers but retain the finished terrain,
  // paths, collision data, grading and four portal cut-outs.
  cells.clear();batches.length=0
  meshLand()
  let points=0,triangles=0,bytes=0,seams=0,refined=0,peak=0
  for(const g of cells.values()){
    const {count,size,f,idx}=g
    const keys=new Uint32Array(count),visits=new Uint8Array(count)
    const raw=new Uint32Array(g.v)
    points+=count;bytes+=count*28+size*(count<=65535?2:4)
    for(let i=0;i<count;i++){
      const a=i*7,x=f[a],y=f[a+1],z=f[a+2]
      const key=keys[i]=id(x,z),old=positions.get(key)
      if(old){
        for(let j=0;j<7;j++)assert(old.raw[old.a+j]===raw[a+j],'inconsistent border paint or normal at '+[x,z])
        seams++
      }else positions.set(key,{raw,a})
      assert(abs(y-heightAt(x,z,true))<.00001,'vertex does not touch ground at '+[x,z])
    }
    for(let i=0;i<size;i+=3){
      const p=idx[i],q=idx[i+1],r=idx[i+2]
      assert(p<count&&q<count&&r<count)
      visits[p]++;visits[q]++;visits[r]++
      side(keys[p],keys[q]);side(keys[q],keys[r]);side(keys[r],keys[p])
      const a=p*7,b=q*7,c=r*7
      const x=(f[a]+f[b]+f[c])/3,z=(f[a+2]+f[b+2]+f[c+2])/3
      const h=(f[a+1]+f[b+1]+f[c+1])/3,ground=heightAt(x,z,true)
      assert(abs(ground-h)<.00001,'floating terrain face at '+[x,z,ground-h])
      const crossY=(f[b+2]-f[a+2])*(f[c]-f[a])-(f[c+2]-f[a+2])*(f[b]-f[a])
      assert(crossY>0,'inverted face at '+[x,z])
      area[grid(floor(x),floor(z))]+=crossY*SUB*SUB
      triangles++
    }
    assert(!visits.includes(0),'unused ground vertex')
  }
  for(let x=XMIN;x<XMIN+NX;x++)for(let z=ZMIN;z<ZMIN+NZ;z++){
    const k=grid(x,z),y=fields.y
    const mouth=(x===tunnels[0].x-1||x===tunnels[1].x)&&abs(z+.5-TRACK)<4||
      (x===hillTunnels[0].x-1||x===hillTunnels[1].x)&&abs(z+.5-HILL_TRACK)<4
    const sea=max(y[k],y[k+1],y[k+STRIDE],y[k+STRIDE+1])<=-.7
    assert(area[k]===(mouth||sea?0:2*SUB*SUB),'hole or double surface at '+[x,z])
    if(!courts[k])continue
    refined++
    const d=1/SUB,H=(u,v)=>heightAt(u,v,true)
    for(let j=0;j<SUB;j++)for(let i=0;i<SUB;i++){
      const u=x+i*d,v=z+j*d,h=H(u,v)
      const ring=[H(u+d,v),H(u-d,v),H(u,v+d),H(u,v-d)]
      peak=max(peak,h-max(...ring),min(...ring)-h)
    }
  }
  assert(peak<.18,'isolated quarter-metre spike')
  let paired=0,open=0
  for(const [key,count] of sidesSeen){
    if(count===2){paired++;continue}
    const [x,z]=pos(floor(key/span)),[u,v]=pos(key%span)
    const portal=[...tunnels,...hillTunnels].some(t=>{
      const track=hillTunnels.includes(t)?HILL_TRACK:TRACK
      return max(abs(x-t.x),abs(u-t.x))<=1&&max(abs(z-track),abs(v-track))<=4
    })
    if(portal||x===u&&(x===XMIN||x===XMIN+NX)||z===v&&(z===ZMIN||z===ZMIN+NZ))continue
    if(max(heightAt(x,z,true),heightAt(u,v,true))<=-.7)continue
    open++
  }
  assert.equal(open,0,'unpaired interior edges or T-junctions')
  // The lip on the outside of a portal and the track bed are different
  // elevations. Check both edges of the masonry and the first footprint
  // beyond it along every segment, including both ends of each seam.
  assert.equal(wingGuards.length,8*WING_STEPS)
  let shoulders=0,lip=0,outerDrop=0,grade=0
  for(const {a,b,track} of wingGuards){
    const out=Math.sign(a[2]-track)*dist(a[0],a[2],b[0],b[2])/abs(b[0]-a[0])
    for(let i=0;i<=60;i++){
      const [x,h,z]=mix(a,b,i/60)
      const inner=z-out*WING_HALF,outer=z+out*WING_HALF
      const foot=z+out*(WING_HALF+.266)
      assert(abs(heightAt(x,inner,true)-groundAttribute(fields.y,x,inner))<.00001,'earth inside cut')
      assert(canWalk(x,foot)&&hasClearance(x,foot,heightAt(x,foot)+.205),'blocked bank')
      lip=max(lip,h-heightAt(x,outer,true))
      outerDrop=max(outerDrop,h-heightAt(x,foot,true))
      for(let j=0;j<=5;j++){
        const u=foot+Math.sign(out)*j*.19
        const dz=heightAt(x,u+.02,true)-heightAt(x,u-.02,true)
        const dx=heightAt(x+.02,u,true)-heightAt(x-.02,u,true)
        grade=max(grade,hypot(dz,dx)/.04)
      }
      shoulders++
    }
  }
  assert(lip<.25&&outerDrop<.12&&grade<2,'open slot behind a portal')
  console.log(shoulders,'wing sections sampled, exterior lip',lip.toFixed(4),'m, walkable side',outerDrop.toFixed(4),'m')
  console.log(points,'ground vertices,',triangles,'triangles,',bytes,'bytes,',refined,'refined tiles')
  console.log(paired,'edge pairs,',seams,'matching border vertices, no internal cracks, maximum isolated fine peak',peak.toFixed(4),'m')
}
`)

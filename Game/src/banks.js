// Widen the earth shoulder under the little headland seat. Only the level
// part inside the fence is paved. Soil tapers away to the existing beach.
function capeTerrace(){
  for(let z=177;z<=202;z++)for(let x=253;x<=274;x++){
    const k=grid(x,z)
    const rim=hypot(max(0,abs(x-266.91)-1.91),max(0,abs(z-188.74)-1.59))-.94
    const fade=step(1.94,3.24,fields.dh[k])
    const target=6.385-.546*max(0,rim)*step(-1.36,1.78,rim)
    const low=max(target,fields.y[k])
    const profile=lerp(low,6.385,step(2.81,.04,rim))
    fields.y[k]=lerp(fields.y[k],profile,fade*step(9.4,6.85,rim))
    fields.edge[k]=min(fields.edge[k],rim+.24)
  }
}
// Plants are placed before the last house is levelled. Keep short mesh
// spans so their roots can follow the final soil, including near the verge.
const roots=[]
function plantBase(x,z,r=0,deep=false){
  const y=heightAt(x,z,deep)
  const key=(floor(x/CELL)+12)*1000+(floor(z/CELL)+12)*10
  const start=[0,1,2].map(i=>cells.get(key+i)?.count||0)
  return (touch,shade)=>{
    const spans=[]
    for(let i=0;i<3;i++){
      const m=cells.get(key+i)
      if(m&&m.count>start[i])spans.push([m,start[i]*7,m.count*7])
    }
    roots.push({x,y,z,r,deep,spans,touch,shade})
  }
}
// Timber slats let flowers grow between them. Masonry needs a clear
// strip of soil for each plant, even on the far side of a garden wall.
function inStone(x,z,r){
  const near=nearbyBlocks.get(floor(x/8)*100+floor(z/8))
  if(near)for(const b of near){
    if(b.kind!=='stone'&&b.tag!=='garden wall')continue
    const a=x-b.x,d=z-b.z
    if(abs(a*b.c-d*b.s)<b.w+r&&abs(a*b.s+d*b.c)<b.d+r)return true
  }
  return false
}
function settlePlants(){
  // Find the nearer side of each new alley. A shrub's mesh, rustle and
  // patch of contact shade move together, without re-rolling the village.
  const planted=[]
  for(const {x,y,z,r,deep,spans,touch,shade} of roots){
    let u=x,v=z
    const verge=max(.006,.49-r*.52)
    if(r&&(laneValue(x,z)>verge||inStone(x,z,r))){
      outer:for(let d=.38;d<4.9;d+=.37)for(let j=0;j<19;j++){
        const a=j*2.39996+x
        const p=x+cos(a)*d,q=z+sin(a)*d
        if(laneValue(p,q)>verge||inStone(p,q,r)||heightAt(p,q)<.28||treadAt(p,q)>-Infinity||
          groundAttribute(fields.dh,p,q)<1.89+r||blocksRest(p,q,.84*r)||doorstep(p,q,r))continue
        if(dist(p,q,...resolve(p,q,r*.79))>.001||planted.some(other=>dist(p,q,other[0],other[1])<.72*(r+other[2])))continue
        u=p;v=q;planted.push([u,v,r]);break outer
      }
    }
    if(touch){touch.x=u;touch.z=v}
    if(shade)pool(u,v,shade,shade,.57)
    const dy=heightAt(u,v,deep)-y
    if(u===x&&v===z&&abs(dy)<.0001)continue
    for(const [m,a,b] of spans)for(let j=a;j<b;j+=7){
      m.f[j]+=u-x;m.f[j+1]+=dy;m.f[j+2]+=v-z
      // Relocated plants may extend beyond the original cell bounds.
      m.x0=min(m.x0,m.f[j]);m.x1=max(m.x1,m.f[j])
      m.y0=min(m.y0,m.f[j+1]);m.y1=max(m.y1,m.f[j+1])
      m.z0=min(m.z0,m.f[j+2]);m.z1=max(m.z1,m.f[j+2])
    }
  }
  plantRoots()
  roots.length=0
  brushes.forEach(indexBrush)
}
// Constrained smoothing of the height field. A path, step, porch, post,
// stone seat or pier must keep its supports. Other grid points are free
// to relax, including the back edges of lots that face away from the road.
function landAnchors(){
  const locked=new Uint8Array(TOTAL)
  for(let z=-2;z<238;z++)for(let x=10;x<308;x++){
    const k=grid(x,z),d=abs(z-TRACK)
    if(fields.dh[k]<2.64||d<3.95||d<10.2&&(boreDepth(x)>-7.6||abs(x-bridgeX(z))<5.2)||
      (z>=202&&x<=237)||fields.y[k]<.25)locked[k]=1
  }
  function fix(x,z){
    const k=grid(floor(x),floor(z))
    locked[k]=locked[k+1]=locked[k+STRIDE]=locked[k+STRIDE+1]=1
  }
  for(const b of obstacles){
    if(b.soft||b.tag==='tree'||b.tag==='veranda'||b.tag==='house')continue
    if(b.tag==='rail'){
      const m=b.d-.035
      fix(b.x+b.s*m,b.z+b.c*m);fix(b.x-b.s*m,b.z-b.c*m)
    }else{
      fix(b.x,b.z)
      if(b.w>.36||b.d>.36)for(const a of sides)for(const f of sides)
        fix(b.x+b.c*b.w*a+b.s*b.d*f,b.z-b.s*b.w*a+b.c*b.d*f)
    }
  }
  for(const h of houses){
    for(let z=floor(h.z)-8;z<=h.z+8;z++)for(let x=floor(h.x)-8;x<=h.x+8;x++){
      const u=(x-h.x)*h.c-(z-h.z)*h.s,v=(x-h.x)*h.s+(z-h.z)*h.c
      const p=h.porch
      const solid=abs(u)<=h.w*.5+.12&&abs(v)<=h.d*.5+.06
      if(solid||p&&v>p.front-.1&&v<=p.front+2.92&&
        (abs(u-p.u)<=p.doorW/2+1.54||abs(u)<p.aw*.5+.78&&v<=p.front+1.68))locked[grid(x,z)]=1
    }
  }
  return locked
}
function softenBanks(locked){
  const {y}=fields,base=y.slice(),next=y.slice()
  const free=[]
  for(let z=0;z<=225;z++)for(let x=13;x<=305;x++){
    const k=grid(x,z)
    if(locked[k])continue
    free.push(k)
  }
  for(let pass=0;pass<17;pass++){
    for(let i=0;i<free.length;i++){
      const k=free[i],l=y[k-1],r=y[k+1],b=y[k-STRIDE],t=y[k+STRIDE]
      const around=(l+r+t+b)*.25
      const diff=max(abs(t-b),abs(l-r),4*abs(around-y[k]))
      const hold=.024+.23*step(1.48,.23,diff)
      next[k]=lerp(y[k],lerp(around,base[k],hold),.86)
    }
    for(let i=0;i<free.length;i++)y[free[i]]=next[free[i]]
  }
}
// Check both actual draw triangles. A smooth vertex normal can hide an
// abrupt cut at a terrace rim. No pavement mask may run down that cut.
function trimPaving(){
  const {y,edge}=fields
  function bank(i,j,k){
    if(edge[i]>.78&&edge[j]>.78&&edge[k]>.78)return
    const rise=sq(y[i]-y[j])+sq(y[i]-y[k])
    if(rise<.137) return
    const soil=lerp(-.86,.85,step(.137,.233,rise))
    edge[i]=max(soil,edge[i]);edge[j]=max(soil,edge[j]);edge[k]=max(soil,edge[k])
  }
  for(let z=0;z<237;z++)for(let x=10;x<=305;x++){
    const k=grid(x,z)
    bank(k,k+1,k+STRIDE);bank(k+1+STRIDE,k+1,k+STRIDE)
  }
  // The apron ends against a separate vertical coping. Keep the stone
  // right up to the join even where the hidden bank drops behind it.
  for(let x=TRAIN_STOP-11;x<=TRAIN_STOP+11;x++){
    edge[grid(x,164)]=-.55
    edge[grid(x,165)]=2.7
  }
  // The stone approach stops at the first board. The much steeper bed
  // below the span is a different surface and should not inherit a path.
  for(let z=TRACK-BRIDGE_END-1;z<=TRACK+BRIDGE_END+1;z++){
    const mid=bridgeX(z)
    for(let x=floor(mid)-5;x<mid+6;x++){
      const k=grid(x,z)
      if(abs(z-TRACK)<BRIDGE_END)edge[k]=max(edge[k],5)
      else edge[k]=min(edge[k],abs(x-mid)-DECK_HALF+.07)
    }
  }
  // Clamp paint at the source. Both resolutions of the visible mesh
  // and the sound underfoot must interpolate the same four values.
  for(let k=0;k<edge.length;k++)edge[k]=clamp(edge[k],-3,5)
}

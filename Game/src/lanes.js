// The public footways are wider than the 1 m terrain grid. The little
// paths need finer edges. A single channel distance mask follows the very
// same ground triangles (including around corners), so it cannot float.
const LANE_SIZE=2048,VERGE=8,lanes=new Uint8Array(LANE_SIZE*LANE_SIZE)
const approaches=[]
function laneValue(x,z){
  const u=(x-32)*VERGE-.5,v=z*VERGE-.5
  if(u<0||v<0||u>=LANE_SIZE-1||v>=LANE_SIZE-1)return 0
  const i=floor(u),j=floor(v),k=i+LANE_SIZE*j
  return lerp(lerp(lanes[k],lanes[k+1],u-i),lerp(lanes[k+LANE_SIZE],lanes[k+LANE_SIZE+1],u-i),v-j)/255
}
function markLane(a,b,w){
  const dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz
  if(l2<1e-8)return
  const first=floor((min(a[0],b[0])-33-w)*VERGE),last=ceil((max(a[0],b[0])-31+w)*VERGE)
  const start=floor((min(a[1],b[1])-1-w)*VERGE),end=ceil((max(a[1],b[1])+1+w)*VERGE)
  for(let j=start;j<=end;j++)for(let i=first;i<=last;i++){
    const k=j*LANE_SIZE+i,x=32+(i+.5)/VERGE-a[0],z=(j+.5)/VERGE-a[1]
    const f=clamp((x*dx+z*dz)/l2)
    const strength=.5+.59*(w-sqrt(sq(x-f*dx)+sq(z-f*dz)))
    if(strength>0)lanes[k]=max(lanes[k],round(255*min(1,strength)))
  }
}
// A station ramp has fixed landings. Grade each terrain vertex once from
// its nearest segment, then let the shoulders blend into the existing bank.
// The same centre line drives the shader and the material under each shoe.
function stationWalk(points,weight){
  const profile=new Map(),width=.94
  const homes=houses.filter(h=>points.some(([x,z])=>separation(x,z,h)<7))
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],len2=dx*dx+dz*dz
    markLane(a,b,width)
    for(let z=floor(min(a[1],b[1]))-3;z<max(a[1],b[1])+4;z++){
      for(let x=floor(min(a[0],b[0]))-3;x<max(a[0],b[0])+4;x++){
        const u=x-a[0],v=z-a[1],t=clamp((u*dx+v*dz)/len2)
        const gap=hypot(u-dx*t,v-dz*t),k=grid(x,z)
        if(gap>=(profile.get(k)?.gap??4))continue
        let hold=weight(x,z)
        for(const h of homes)hold=min(hold,step(.23,1.52,separation(x,z,h)))
        profile.set(k,{gap,h:lerp(a[2],b[2],t),hold})
      }
    }
  }
  const {y}=fields
  for(const [k,q] of profile)y[k]=lerp(y[k],q.h,q.hold*step(3.55,1.38,q.gap))
  // Round the inside of bends and diffuse the cut across the grassy bank.
  for(let pass=0;pass<4;pass++){
    for(const [k,q] of profile){
      const around=(y[k-1]+y[k+1]+y[k-STRIDE]+y[k+STRIDE])*.25
      const target=lerp(around,q.h,.96*step(2.1,1.32,q.gap))
      q.next=lerp(y[k],target,q.hold*step(4,2.8,q.gap))
    }
    for(const [k,q] of profile)y[k]=q.next
  }
}
function sideLane({id,to,at,points}){
  const widths=[.637,.706,.68,.752],w=widths[id%4]
  let length=0
  const pos=points.map((p,i)=>{
    if(i){
      length+=dist(...p,...points[i-1])
      markLane(points[i-1],p,w)
    }
    return length
  })
  const h=houses[id]
  if(h.porch)markLane(lotPosition(h,h.porch.u,h.porch.front+1.27),points[0],w+.093)
  if(h.model)markLane(lotPosition(h.model,h.model.door,4),points[0],w+.093)
  function sample(s){
    s=clamp(s,0,length)
    let i=1
    while(i<pos.length-1&&pos[i]<s)i++
    const t=(s-pos[i-1])/max(.0001,pos[i]-pos[i-1]),a=points[i-1],b=points[i]
    return [lerp(a[0],b[0],t),lerp(a[1],b[1],t)]
  }
  function frame(s){
    const p=sample(s),a=sample(s-1.064),b=sample(s+1.064)
    const d=max(.001,dist(...a,...b))
    return {x:p[0],z:p[1],u:(b[1]-a[1])/d,v:(a[0]-b[0])/d}
  }
  return {id,to,at,points,pos,length,sample,frame,w}
}
// A crossfall small enough for two feet. Blend the cut into surrounding
// earth. All sections use the same reference before any ground is moved,
// so shared lanes do not change height with generation order.
function gradeLanes(locked){
  if(!DATA.paths.length)return
  const wish=new Map(),soil=fields.y
  for(const p of DATA.paths){
    const lane=sideLane(p)
    approaches.push(lane)
    const {length,sample,frame}=lane,n=ceil(length/.31)
    const y0=heightAt(...sample(0)),y1=heightAt(...sample(length))
    for(let j=0;j<=n;j++){
      const s=length*j/n,{x,z,u,v}=frame(s)
      const avg=(heightAt(...sample(s-1.8))+heightAt(...sample(s+1.8))+
        heightAt(...sample(s-.8))+heightAt(...sample(s+.8))+heightAt(x,z))*.2
      const target=lerp(avg,lerp(y0,y1,j/n),.58)
      const front=step(-.16,.98,s)*step(length+.24,length-.81,s)
      for(let iz=floor(z)-2;iz<=z+3;iz++)for(let ix=floor(x)-2;ix<=x+3;ix++){
        const k=grid(ix,iz)
        if(locked[k])continue
        const dx=ix-x,dz=iz-z
        const w=front*step(2.88,.87,abs(dx*u+dz*v))*step(1.236,.08,abs(dx*v-dz*u))
        if(w<.003)continue
        let q=wish.get(k)
        if(!q)wish.set(k,q={total:0,weight:0,peak:0})
        q.total+=w*target;q.weight+=w;q.peak=max(q.peak,w)
      }
    }
  }
  for(const [k,q] of wish){
    soil[k]+=clamp(q.total/q.weight-soil[k],-.78,.78)*q.peak
    q.h=soil[k]
  }
  for(let i=0;i<3;i++){
    for(const [k,q] of wish){
      const around=(soil[k-1]+soil[k+1]+soil[k-STRIDE]+soil[k+STRIDE])*.25
      q.y=lerp(around,q.h,.076+.61*q.peak)
    }
    for(const [k,q] of wish)soil[k]=q.y
  }
}

// A gentle crossfall requires more than one vertex across a narrow lane.
// Refine only the plots which need it. Boundary vertices are shared or
// interpolated on the neighbouring metre grid, never a raised path ribbon.
const SUB=4,courts=new Array(TOTAL)
function refineCourts(){
  const changes=new Map(),stride=STRIDE*SUB
  const key=(u,v)=>u+stride*v
  for(const lane of approaches){
    const {length:L,sample,frame,w}=lane
    const y=s=>heightAt(...sample(s))
    const end=max(.85,L-(lane.to<0?1.85:.13))
    const rate=(y(end)-y(0))/end
    if(abs(rate)<.045&&L<6&&abs(y(L*.5)-y(0))<.1)continue
    const n=ceil(L*5)
    for(let j=0;j<=n;j++){
      const s=j*L/n,{x,z,u,v}=frame(s),lift=y(s)
      const avg=(y(s-1.25)+y(s-.65)+lift+y(s+.65)+y(s+1.25))*.2
      const line=y(0)+rate*min(s,end)
      const grade=abs(rate)>.11
      const target=lerp(lift,lerp(avg,line,L<7?.88:grade?.71:.47),step(-.12,.96,s)*step(end+.1,end-.9,s))
      for(let a=floor((x-2)*SUB);a<=(x+2)*SUB;a++)for(let b=floor((z-2)*SUB);b<=(z+2)*SUB;b++){
        const dx=a/SUB-x,dz=b/SUB-z
        const side=abs(dx*u+dz*v),along=abs(dx*v-dz*u)
        const f=step(.59,.054,along)*step(w+1.16,w-.11,side)
        if(f<=.001)continue
        const k=key(a,b)
        let t=changes.get(k)
        if(!t)changes.set(k,t={a,b,force:0,weight:0,sum:0,bed:0})
        // Project onto the lane's tangent. This gives an even crossfall at
        // the full width of a stone, including the inside of a bend.
        const alongLane=s-dx*v+dz*u
        const fit=grade?step(w+.62,w-.04,side)*step(-.32,.22,alongLane)*step(end+.29,end-.32,alongLane):0
        t.bed=max(t.bed,fit)
        t.sum+=(target+rate*(alongLane-s)*fit)*f;t.weight+=f;t.force=max(t.force,f)
      }
    }
  }
  for(const t of changes.values()){
    const x=t.a/SUB,z=t.b/SUB,old=heightAt(x,z)
    const d=groundAttribute(fields.dh,x,z)
    if(d<1.96||treadAt(x,z)>-Infinity||treadAt(x+.25,z)>-Infinity||
      treadAt(x-.25,z)>-Infinity||treadAt(x,z+.25)>-Infinity||treadAt(x,z-.25)>-Infinity||
      treadAt(x+.25,z-.25)>-Infinity||treadAt(x-.25,z+.25)>-Infinity)continue
    const weight=max(t.force,t.bed)*step(1.96,2.43,d)
    let dy=clamp(t.sum/t.weight-old,-.414,.414)*weight
    if(abs(dy)<.003)continue
    const obs=nearbyBlocks.get(floor(x/8)*100+floor(z/8))
    if(obs)for(const b of obs){
      if(b.soft||b.tag==='tree')continue
      const dx=x-b.x,dz=z-b.z
      const gap=max(abs(dx*b.c-dz*b.s)-b.w,abs(dx*b.s+dz*b.c)-b.d)
      dy*=step(.106,.47,gap)
      if(abs(dy)<.003)break
    }
    if(abs(dy)>=.003){t.dy=dy;t.orig=dy;t.y=old}
  }
  // Diffuse the shoulder up to the last fixed stone. This prevents a
  // quarter-metre high crease where a diagonal step cuts a grid corner.
  const neighbours=[1,-1,stride,-stride]
  for(let pass=0;pass<5;pass++){
    for(const [k,t] of changes){
      if(t.dy===undefined)continue
      let avg=0
      for(const dk of neighbours){
        const other=changes.get(k+dk)
        if(other?.dy!==undefined)avg+=other.y+other.dy
        else avg+=heightAt(t.a/SUB+(dk%stride)/SUB,t.b/SUB+Math.trunc(dk/stride)/SUB)
      }
      t.next=lerp(avg*.25-t.y,t.orig,.05+.133*t.force+.61*t.bed)
    }
    for(const t of changes.values())if(t.next!==undefined)t.dy=t.next
  }
  fillWingBanks(changes,key)
  // Cut the bank back behind the two exposed ends of the platform. A
  // one-metre triangle from the high paving to the ballast poked through
  // the steel ledge. Keep the crest untouched and share this finer slope
  // between the visible ground, shoe contacts and the adjoining tiles.
  for(let a=(TRAIN_STOP-14)*SUB;a<=(TRAIN_STOP+14)*SUB;a++){
    const x=a/SUB
    for(let j=1;j<SUB;j++){
      const b=164*SUB+j
      const bed=railway(x)-lerp(.57,1.12,j/SUB)
      const dy=bed-groundAttribute(fields.y,x,b/SUB)
      if(dy<0)changes.set(key(a,b),{a,b,dy})
    }
  }
  for(const {a,b,dy} of changes.values()){
    if(dy===undefined)continue
    for(let u=floor((a-1)/SUB);u<=floor(a/SUB);u++)for(let v=floor((b-1)/SUB);v<=floor(b/SUB);v++){
      const k=grid(u,v)
      if(courts[k])continue
      const tile=courts[k]=new Float32Array((SUB+1)**2)
      for(let j=0;j<=SUB;j++)for(let i=0;i<=SUB;i++){
        const move=changes.get(key(u*SUB+i,v*SUB+j))?.dy||0
        tile[j*(SUB+1)+i]=groundAttribute(fields.y,u+i/SUB,v+j/SUB)+move
      }
    }
  }
}
// Split each coarse triangle only along its refined neighbours. A single
// refined edge makes a fan. Two refined edges make a strip. This avoids
// T-junctions (visible as tiny pinholes against the sky when seen edge-on).
function joinCourt(g,vertex,x,z,s,splitZ,splitX){
  const a=vertex(x,z)
  let b=splitZ?a:vertex(x,z+s*SUB),c=splitX?a:vertex(x+s*SUB,z)
  if(!splitX&&!splitZ){g.tri(a,b,c);return}
  for(let n=1;n<=SUB;n++){
    const u=splitZ?vertex(x,z+n*s):b,v=splitX?vertex(x+n*s,z):c
    if(splitZ)g.tri(b,u,n===1?v:c)
    if(splitX&&(!splitZ||n>1))g.tri(c,u,v)
    b=u;c=v
  }
}

// Keep a continuous flight on a sustained climb. Shallow bends and
// junctions use the graded paving itself, without isolated stone blocks.
const laneFlights={
  7:[[.095,1.56]],23:[[.12,1.38]],54:[[0,2.81]],
  38:[[0,3.5]],4:[[.215,4.55]],30:[[0,3.67]],0:[[.094,3.79]],26:[[0,3.6]],
  40:[[1.91,7.7]],51:[[1.66,16.13]],58:[[7.99,21.56]],
  57:[[1.45,11.73]],53:[[1.29,23.47]]
}
function laneStairs(){
  for(const lane of approaches){
    const {id,frame,w}=lane
    for(const [start,end] of laneFlights[id]||[]){
      const n=ceil((end-start)/.422)
      const section=j=>{
        const s=lerp(start,end,j/n),{x,z,u,v}=frame(s)
        const wide=(id===40||id===51?.706:.838)*w
        return sides.map(side=>[x+side*u*wide,0,z+side*v*wide])
      }
      const flight=[]
      for(let i=0;i<n;i++){
        const [a,b]=section(i),[d,c]=section(i+1)
        let lo=Infinity,hi=-Infinity
        for(let m=0;m<=9;m++)for(let j=0;j<=4;j++){
          const [x,,z]=mix(mix(a,b,m/9),mix(d,c,m/9),j/4)
          const h=heightAt(x,z)
          lo=min(lo,h);hi=max(hi,h)
        }
        flight.push({points:[a,b,c,d],y:hi+.016,bottom:lo-.113})
      }
      balanceSteps(flight)
      for(const [i,{points,y,bottom}] of flight.entries()){
        const [a,b,c,d]=points
        for(const p of points)p[1]=y
        registerTread(-2,points,id,bottom)
        cell(a[0],a[2],1)
        const tintC=tint(0xded8cb,.936+hash(id,i+57)*.074)
        face(points,tintC,crop(FLAGSTONE,.1,.13*(i%6),.69,.19),Y,[.93,.93,1,1])
        for(const [p,q] of [[a,b],[b,c],[c,d],[d,a]]){
          const at=[p[0],bottom,p[2]],bt=[q[0],bottom,q[2]]
          face([p,q,bt,at],0xb2a99c,crop(WALL,.12,.05,.61,.19),null,[1,1,.56,.56])
        }
      }
    }
  }
}

// Offline routing. Run after changing lots, fences or the public footways.
// Narrow lanes can join an earlier one. Each join carries its distance so
// a test can walk all the way to a public route in either direction.
'use strict'
const fs=require('node:fs'),path=require('node:path')
const {check}=require('../tests/layout.cjs')
const city=check(`({
  obstacles,brushes,fields,
  steps:houses.filter(h=>h.porch).map(h=>{const p=h.porch,[x,z]=lotPosition(h,p.u,p.front+1.352);return {x,z,w:p.doorW/2+.27,d:.353,s:h.s,c:h.c}}),
  entries:houses.map(h=>h.porch?lotPosition(h,h.porch.u,h.porch.front+1.972):
    h.model?lotPosition(h.model,h.model.door,4.81):lotPosition(h,0,4.68)),
  directions:houses.map(h=>[h.s,h.c]),
  routes:routes.map(p=>Array.from({length:Math.ceil(p.length/.19)+1},(_,i)=>p.sample(.19*i))),
  heightAt
})`,true,[])
const {floor,round,hypot,abs,max,min,ceil}=Math
const {entries,directions,obstacles,brushes,routes,heightAt}=city
const pitch=.32,X=34,Z=13,W=772,H=616,N=W*H
const point=k=>[X+k%W*pitch,Z+floor(k/W)*pitch]
const index=(x,z)=>round((x-X)/pitch)+W*round((z-Z)/pitch)
const lerp=(a,b,f)=>a+(b-a)*f
const mix=(a,b,f)=>[lerp(a[0],b[0],f),lerp(a[1],b[1],f)]
const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
const elev=new Float32Array(N),cost=new Float32Array(N),clear=new Float32Array(N)
const aim=new Map(),paths=[]
const close=(x,z,b)=>{
  const dx=x-b.x,dz=z-b.z
  return b.circle?hypot(dx,dz)-b.w:hypot(max(0,abs(dx*b.c-dz*b.s)-b.w),max(0,abs(dx*b.s+dz*b.c)-b.d))
}
function around(x,z,r,fn){
  const i0=max(1,floor((x-X-r)/pitch)),i1=min(W-2,ceil((x-X+r)/pitch))
  const j0=max(1,floor((z-Z-r)/pitch)),j1=min(H-2,ceil((z-Z+r)/pitch))
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++)fn(i+W*j,X+i*pitch,Z+j*pitch)
}
function terrain(){
  clear.fill(10)
  for(const b of obstacles){
    if(b.soft)continue
    around(b.x,b.z,hypot(b.w,b.d)+1.7,(k,x,z)=>clear[k]=min(clear[k],close(x,z,b)))
  }
  for(const b of city.steps){
    around(b.x,b.z,2.19,(k,x,z)=>{
      const g=close(x,z,b)
      if(g<.204)clear[k]=0
      else clear[k]=min(clear[k],.64+g)
    })
  }
  for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){
    const k=j*W+i,x=X+i*pitch,z=Z+j*pitch
    elev[k]=heightAt(x,z)
    if(clear[k]<.39||abs(z-166)<6.6)continue
    cost[k]=1+4*max(0,1.22-clear[k])**2+126*max(0,.921-clear[k])**2
  }
  for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){
    const k=i+j*W
    if(!cost[k])continue
    const slope=hypot(elev[k-1]-elev[k+1],elev[k-W]-elev[k+W])/(2*pitch)
    cost[k]+=1.85*max(0,slope-.14)+31*max(0,slope-.35)**2
  }
  for(const b of brushes)if(b.power>.4){
    around(b.x,b.z,b.r+.96,(k,x,z)=>{
      if(cost[k])cost[k]+=b.power*max(0,b.r+.94-hypot(x-b.x,z-b.z))**2
    })
  }
  for(const [id,r] of routes.entries()){
    for(const q of r){
      const k=index(q.x,q.z)
      if(cost[k])aim.set(k,{to:-1-id,at:q.s,end:[q.x,q.z]})
    }
  }
}
function join(route){
  let at=0
  for(let i=1;i<route.points.length;i++){
    const p=route.points[i-1],q=route.points[i],l=distance(p,q),n=ceil(l/.14)
    for(let j=0;j<n;j++){
      const end=mix(p,q,j/n),k=index(...end)
      if(at+j*l/n<(route.id===39?3.74:1.74)||!cost[k]||aim.has(k))continue
      aim.set(k,{to:route.id,at:at+j*l/n,end})
    }
    at+=l
  }
}
// One reusable min heap. The final data contains no runtime path search.
const seen=new Float32Array(N),parent=new Int32Array(N),heap=[]
function insert(k,v){
  if(v>=seen[k])return
  seen[k]=v
  let i=heap.length
  while(i&&heap[(i-1)>>1][1]>v){heap[i]=heap[(i-1)>>1];i=(i-1)>>1}
  heap[i]=[k,seen[k]]
}
function take(){
  const q=heap[0],next=heap.pop()
  if(!heap.length)return q
  let i=0
  while(i*2+1<heap.length){
    let j=i*2+1
    if(j+1<heap.length&&heap[j+1][1]<heap[j][1])j++
    if(next[1]<=heap[j][1])break
    heap[i]=heap[j];i=j
  }
  heap[i]=next
  return q
}
const steps=[1,-1,W,-W,W+1,W-1,1-W,-1-W].map((d,i)=>[d,pitch*(i<4?1:Math.SQRT2)])
function find(id){
  const [x,z]=entries[id],[dx,dz]=directions[id]
  heap.length=0;seen.fill(Infinity)
  around(x,z,.41,(k,u,v)=>{
    const d=hypot(u-x,v-z)
    if(!cost[k]||d>.506)return
    parent[k]=-1
    insert(k,d+max(0,d-dx*(u-x)-dz*(v-z))*.7)
  })
  while(heap.length){
    const [k,v]=take()
    if(seen[k]<v)continue
    if(aim.has(k)){
      const dest=aim.get(k),line=[dest.end]
      for(let n=k;n!==-1;n=parent[n])line.push(point(n))
      line.push([x,z])
      const points=line.reverse().filter((q,i,p)=>i===0||i===p.length-1||
        distance(p[0],q)>.12&&distance(q,p.at(-1))>.18)
      return {id,points,at:dest.at,to:dest.to}
    }
    for(const [d,l] of steps){
      const n=k+d
      if(!cost[n]||seen[n]<=v+l)continue
      const rise=abs(elev[n]-elev[k])/l
      const turn=parent[k]!==-1&&k-parent[k]!==d?.061:0
      const f=v+turn+l*((cost[k]+cost[n])*.5+5.1*rise*rise+65*max(0,rise-.33)**2)
      if(f>=seen[n])continue
      parent[n]=k;insert(n,f)
    }
  }
  throw Error('No public path for home '+id)
}
function roundCorners(a){
  // Corner cutting respects the fence clearance. Resample to a stable
  // spacing so neither the pavement nor the grade depends on grid angle.
  let list=[a[0]]
  const legal=(p,q)=>{
    const n=ceil(distance(p,q)/.108)
    for(let i=1;i<n;i++){
      const k=index(...mix(p,q,i/n))
      if(!cost[k]||clear[k]<.769)return false
    }
    return true
  }
  for(let i=1;i<a.length-1;i++){
    const p=list.at(-1),q=a[i+1],len=distance(p,q)
    if(len<2.45&&legal(p,q)){
      let maxD=0
      for(let j=i;j>0&&p!==a[j];j--){
        const [x,z]=a[j]
        maxD=max(maxD,abs((x-p[0])*(q[1]-p[1])-(z-p[1])*(q[0]-p[0]))/max(.01,len))
      }
      if(maxD<.315)continue
    }
    list.push(a[i])
  }
  list.push(a.at(-1))
  for(let pass=0;pass<2;pass++){
    const prev=list
    list=[prev[0]]
    for(let i=1;i<prev.length-1;i++){
      const p=prev[i],a=mix(p,prev[i-1],.31),b=mix(p,prev[i+1],.31)
      if(legal(a,b))list.push(a,b)
      else list.push(p)
    }
    list.push(prev.at(-1))
  }
  return list.map(p=>p.map(n=>+n.toFixed(3)))
}
terrain()
const order=entries.map((p,i)=>[i,min(...routes.map(r=>min(...r.map(q=>hypot(p[0]-q.x,p[1]-q.z)))))])
for(const [id,short] of order.sort((a,b)=>a[1]-b[1])){
  const r=find(id)
  r.points=roundCorners(r.points)
  // Leave a landing before a tight turn along the face of a house.
  const room={22:.432,40:.148,43:.245,51:.321,58:.448,52:.212}[id]||0
  if(room){
    const [dx,dz]=directions[id]
    r.points=r.points.map(([x,z])=>{
      const t=max(0,1-distance([x,z],entries[id])/3.9)
      const shift=room*t*t*(3-2*t)*min(1,distance([x,z],entries[id])/.81)
      return [+(x+shift*dx).toFixed(3),+(z+shift*dz).toFixed(3)]
    })
  }
  r.at=+r.at.toFixed(3)
  paths.push(r);join(r)
  const length=r.points.reduce((s,p,i,a)=>i?s+distance(p,a[i-1]):s,0)
  const rise=heightAt(...r.points[0])-heightAt(...r.points.at(-1))
  console.log(id,'=>',r.to<0?'R'+(-1-r.to):'H'+r.to,'near',short.toFixed(1),'length',length.toFixed(1),'rise',rise.toFixed(1),'grade',(rise/length).toFixed(2))
}
const file=path.resolve(__dirname,'../art/paths.json')
const data='[\n'+paths.map(r=>JSON.stringify(r)).join(',\n')+'\n]\n'
if(process.argv.includes('--check')){
  if(fs.readFileSync(file,'utf8')!==data)throw Error('Paths differ from the current village. Regenerate them with npm run paths and check both directions.')
  console.log(paths.length,'approaches match art/paths.json')
}else fs.writeFileSync(file,data)

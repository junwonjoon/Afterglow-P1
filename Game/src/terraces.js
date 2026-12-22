// Work from the actual door axis. A house facing uphill needs a small cut
// in the bank, while a downhill entry needs fill and a supported threshold.
function lotPosition(h,a,b){
  return [h.x+h.c*a+h.s*b,h.z-h.s*a+h.c*b]
}
// This cottage comes from the GLB instead of the procedural house kit.
// Its step centres, top panels, side bench and pots are in model space
// (Assets/Source/build.cjs). Preserve the original setback only for layout.
function fitCottage(h){
  const m=h.model,at=(u,v)=>lotPosition(m,u,v)
  Object.assign(h.reservation,{x:m.x,z:m.z,w:2.683,d:2.272})
  const platform=(u,v,w,d,r,tag)=>low(obstacle(...at(u,v),w,d,h.yaw,false,tag),m.y+r,'wood')
  platform(0,2.7805,5.61,1.428,.476,'cottage porch')
  platform(3.06,-.54,.417,1.709,.4425,'side bench')
  for(const s of sides)obstacle(...at(2.493*s,3.093),.136,.147,h.yaw,false,'porch post')
  for(let i=0;i<2;i++){
    const w=2.12-.17*i,d=.845-.411*i,z=3.827-i*.219
    const top=m.y+.152*(i+1)+.002
    registerTread(-3,[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
      const [x,v]=at(m.door+a*w*.5,z+b*d*.5)
      return [x,top,v]
    }),houses.indexOf(h),m.y)
  }
  // Skirting either side of the cottage should brush the visible
  // hydrangeas, including the ones behind the bench.
  for(const [x,z,k] of [[-1.409,3.865,1.12],[-.737,3.802,.825],[-2.917,3.629,1.405],
    [-3.055,2.723,1.508],[-3,1.847,1.774],[-3,.799,1.365],[-3,-.05,1.295],[-3,-1,1.56],
    [-2.81,-2.08,1.46],[-1.8,-2.52,1.842],[-.778,-2.55,1.224],[.171,-2.52,.984],
    [2.79,-2.121,1.271],[3.003,-1.763,.825],[3.187,1.909,.968],
    [-2.188,3.803,1.21],[2.403,3.804,.87],[2.985,3.255,1.213],[2.919,2.653,.716]]){
    brush(...at(x,z),k*.41,k*.79,.86)
  }
}
function gradeEntries(lots){
  const {y,edge,dh}=fields
  const smoothArea=new Map(),anchors=new Set()
  for(const h of lots){
    if(!h.porch)continue
    const {w,d,front,u,aw,doorW}=h.porch
    const radius=ceil(hypot(w*.5+3,front+5.8))
    for(let z=floor(h.z)-radius;z<=h.z+radius;z++)for(let x=floor(h.x)-radius;x<=h.x+radius;x++){
      const k=grid(x,z)
      if(dh[k]<2.22||abs(z-TRACK)<6.5)continue
      const a=(x-h.x)*h.c-(z-h.z)*h.s,b=(x-h.x)*h.s+(z-h.z)*h.c
      const q=b-front,side=abs(a)-w/2
      if(q>5.7||side>3.16||b< -d*.5-3.1)continue
      const reach=step(2.22,2.86,dh[k])
      const margin=max(side,-b-d*.5,q-1.71)
      if(margin<.84)anchors.add(k)
      if(dh[k]>3.2&&margin>.84&&margin<3.1&&abs(z-TRACK)>10){
        const weight=step(.84,1.59,margin)*step(3.1,2.34,margin)
        if(weight>.001&&away(x,z,.62))smoothArea.set(k,max(weight,smoothArea.get(k)||0))
      }
      const court=step(aw*.5+2.15,aw*.5+.39,abs(a))*step(4.69,1.21,q)
      const door=step(doorW*.5+2.41,doorW*.5+.64,abs(a-u))
      const entry=max(court,door*step(5.64,2.16,q))*step(-.98,-.12,q)
      if(entry>.0001){
        let influence=reach*entry
        // Do not flatten the adjacent plot, path or a bench exit.
        for(const other of houses)if(other!==h&&abs(other.x-x)<8&&abs(other.z-z)<8){
          influence*=step(.36,2.1,separation(x,z,other))
        }
        for(const seat of seats)if(abs(seat.x-x)<4&&abs(seat.z-z)<4){
          influence*=step(1.92,3.97,dist(x,z,seat.x,seat.z))
        }
        const base=h.y-.067
        const grade=base+clamp(y[k]-base,-.294,.219)*max(0,q-1.74)
        y[k]=lerp(y[k],grade,influence)
      }
      // A narrow strip of stone by the sill returns to earth along the
      // verge. Keep the footways, and break up the rectangular lawn edge.
      const rim=max(side,abs(b)-d*.5)
      const fringe=noise(x*.64,z*.64)-.49
      const walk=step(.91,1.48,abs(a-u))*step(-.58,.32,q)+step(1.8,.94,q)
      const outside=step(.16,1.38,rim+fringe*.51)*step(3.07,1.76,rim)
      const blend=outside*reach*clamp(walk)
      edge[k]=lerp(edge[k],max(edge[k],.68+fringe),blend)
      if(q>.49&&q<3.12)edge[k]=min(edge[k],abs(a-u)-1.21+.23*fringe+max(0,q-2.42)*1.61)
    }
  }
  // Two short diffusion passes soften corners of the bank without moving
  // planted objects, terraces, stair grades or the walking loop.
  for(let pass=0;pass<2;pass++){
    const field=y.slice()
    for(const [k,w] of smoothArea)if(!anchors.has(k)){
      const target=(field[k+1]+field[k-1]+field[k+STRIDE]+field[k-STRIDE])*.25
      y[k]+=w*clamp((target-field[k])*.82,-.139,.139)
    }
  }
}

function supportPorch(h){
  const {front,u,aw,doorW,offset,kind}=h.porch
  const ground=(a,b)=>heightAt(...lotPosition(h,a,b+front))-h.y-offset
  function lowest(a,b,w,d){
    let low=0
    for(let i=0;i<=ceil(w*4);i++)for(let j=0;j<=ceil(d*4);j++){
      low=min(low,ground(a+w*(i/ceil(w*4)-.5),b+d*(j/ceil(d*4)-.5)))
    }
    return low-.14
  }
  const material=kind%2?0xacacac:0xb8afa1
  cell(h.x,h.z)
  pose(h.x,h.y+offset,h.z,h.yaw,()=>{
    // Full masonry under the deck, with a recessed footing, stone corners
    // and a dark timber sill immediately below the floorboards.
    const a=aw-.116,foot=lowest(0,.457,a,1.027)
    h.porch.base=foot
    box(0,(foot-.07)*.5,front+.457,a,-.07-foot,1.027,material,WALL,.56)
    box(0,-.108,front+.464,aw-.04,.068,1.055,0x573a35,PLANKS,.77)
    for(const s of sides){
      const x=s*(aw*.5-.193)
      box(x,(foot-.1)*.5,front+.823,.314,-.1-foot,.322,0xb5b1ab,FLAGSTONE,.65)
    }
    const w=doorW+.6
    const steps=h.porch.steps=[]
    function stepStone(z,depth,top,width){
      const low=lowest(u,z,width,depth)
      const height=top-low
      box(u,(top+low)*.5,front+z,width,height,depth,material,WALL,.57)
      box(u,top-.024,front+z,width+.033,.053,depth+.015,0xd7d2c9,FLAGSTONE,.83)
      const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>
        world([u+a*(width+.033)*.5,top+.0025,front+z+b*(depth+.015)*.5]))
      registerTread(-1,points)
      steps.push({points,bottom:h.y+offset+low})
    }
    stepStone(1.181,.42,-.025,w)
    stepStone(1.545,.35,-.185,w+.104)
    const [x,z]=lotPosition(h,u,front+1.536)
    pool(x,z,w*.88,.57,.45,false,h.yaw)
  })
}
// Finish after the last house has been placed: lot grading must be final
// before we calculate the minimum height under each stone.
function supportEntrances(){
  for(const h of houses)if(h.porch)supportPorch(h)
}

// Reserve a shallow landing beyond each bottom step for anyone approaching.
function doorstep(x,z,r=0){
  for(const h of houses){
    if(!h.porch||abs(x-h.x)>8||abs(z-h.z)>8)continue
    const {front,u,doorW}=h.porch
    const a=(x-h.x)*h.c-(z-h.z)*h.s-u,b=(x-h.x)*h.s+(z-h.z)*h.c-front
    if(abs(a)<doorW*.5+.53+r&&b>.9-r&&b<2.31+r)return h
  }
}
function bankGarden(){
  for(const [i,h] of houses.entries()){
    if(!h.porch)continue
    const {front,u,aw,doorW}=h.porch
    const salt=hash(i,501)
    for(const s of sides){
      const side=(s<0?1:2)+i*4
      const width=aw*.5-u*s-doorW*.5-.53
      if(width<.63||hash(side,31)<.19)continue
      const count=2+floor(width*1.83)
      for(let k=0;k<count;k++){
        const size=.143+.19*hash(k,side)
        const a=u+s*(doorW*.5+.61+(k+.54)*width/count)
        const b=front+1.286+.17*hash(k+401,side)+.143*sin(k+side)
        const [x,z]=lotPosition(h,a,b)
        if(laneValue(x,z)>.25||roadDist(x,z)<2.19||!away(x,z,.142)||doorstep(x,z,.08))continue
        const y=heightAt(x,z)
        cell(x,z,2)
        const f=hash(k,side*734)
        if(f>.28){
          const c=tint(salt>.56?0xb9ad9d:0x95958e,.95+.21*f)
          pose(x,y+.006,z,h.yaw+.21*f,()=>{
            oval(0,0,0,size*1.1,size*(.62+.24*f),size,c,7,4,WALL)
          },.24*sin(side+k),.28*hash(side,k))
        }
        if(f<.62||k===0){
          const h=.39+.34*hash(side,k)
          for(const a of [0,1.55])card(x,y+h*.294,z,h*1.11,h,a+side*.41,k===0&&salt>.47?BLUE:DAISY,0xd6e7c1,.075,.16)
        }
        pool(x,z,.53,.44,.54)
      }
    }
  }
}

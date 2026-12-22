// Village path geometry follows the same centre lines as the illustrated map.
const levels=[42,32,27,18,10,2,2,2,16,28,42]
const flats=[12,10,16,10,14,0,0,17,14,17,12,13,12]
const routes=[], widthOf=[2.02,1.67,1.98,2.02,1.95,2.3,2.35,2.1,1.87,1.86,1.7,1.68,1.8]
function lane(i,j,a,b,c,d){
  const p=DATA.roads[i][0],q=DATA.roads[j][0],r=[]
  for(let k=0;k<=48;k++){
    const t=(k%24)/24,u=1-t
    const [start,ctrl,end]=k<24?[p,[a,b],[c,d]]:[[c,d],[2*c-a,2*d-b],q]
    r.push(k===48?q:start.map((x,l)=>x*u*u+2*t*u*ctrl[l]+t*t*end[l]))
  }
  return r
}
function makeRoutes(){
  const lines=DATA.roads.concat([lane(1,3,119,64,124,76),lane(3,9,136,109,174,96),lane(3,8,171,141,190,134)])
  for(const [i,line] of lines.entries()){
    const heights=[[32,18],[18,28],[18,16]]
    const [start,end]=i<10?[levels[i],levels[i+1]]:heights[i-10]
    let length=0
    const points=line.map(([x,z],k)=>{
      if(k)length+=dist(x,z,...line[k-1])
      return {x,z,s:length}
    })
    const pad=flats[i]/2
    function elevation(s){return lerp(start,end,clamp((s-pad)/(length-2*pad)))}
    function sample(s,offset=0){
      s=clamp(s,0,length)
      let l=0,h=points.length-1
      while(l+1<h){
        const m=(l+h)>>1
        if(points[m].s<=s)l=m
        else h=m
      }
      const a=points[l],b=points[h],f=(s-a.s)/(b.s-a.s)
      const yaw=atan2(b.x-a.x,b.z-a.z)
      const x=lerp(a.x,b.x,f)+offset*cos(yaw),z=lerp(a.z,b.z,f)-offset*sin(yaw)
      return {x,z,y:elevation(s),s,yaw,route:i}
    }
    routes.push({i,points,start,end,length,elevation,sample,pad,width:widthOf[i]})
  }
}
const XMIN=-64,ZMIN=-64,NX=448,NZ=320,STRIDE=NX+1
const TOTAL=STRIDE*(NZ+1)
const fields={y:new Float32Array(TOTAL),dh:new Float32Array(TOTAL),edge:new Float32Array(TOTAL),r:new Int16Array(TOTAL),s:new Float32Array(TOTAL),sand:new Float32Array(TOTAL)}
const grid=(x,z)=>x-XMIN+STRIDE*(z-ZMIN)
const atGrid=(x,z)=>grid(clamp(round(x),XMIN,XMIN+NX),clamp(round(z),ZMIN,ZMIN+NZ))
const roadDist=(x,z)=>fields.dh[atGrid(x,z)]
const RAIL_SLOPE=-.054,RAIL_ROLL=Math.atan(RAIL_SLOPE),RAIL_CENTRE=.605
const RAIL_TOP=-.0145,WHEEL_RADIUS=.362,WHEEL_Y=RAIL_TOP+WHEEL_RADIUS
const railway=x=>13.25+RAIL_SLOPE*(x-100)
const TRACK=166
// The sill is measured normal to the graded track in commuter().
const DOOR_SILL=.542,TRAIN_STOP=122,STATION_X=118,STATION_Z=160.36,PLATFORM_GAP=1.557,PLATFORM_EDGE=TRACK-PLATFORM_GAP
const platformLevel=x=>railway(x)+DOOR_SILL/cos(RAIL_ROLL)
const STATION_Y=platformLevel(STATION_X)
const HILL_STOP=145,HILL_TRACK=12,HILL_RAIL=44.65,HILL_PLATFORM=HILL_RAIL+DOOR_SILL
const hillPlatform=(x,z)=>abs(x-HILL_STOP)<=16&&z>=HILL_TRACK+PLATFORM_GAP&&z<=18
const trackZ=hill=>hill?HILL_TRACK:TRACK
const railLevel=(x,hill)=>hill?HILL_RAIL:railway(x)
const hillLine=z=>abs(z-HILL_TRACK)<2
const onPlatform=(x,z)=>x>=TRAIN_STOP-11&&x<=TRAIN_STOP+11&&z>=164&&z<=PLATFORM_EDGE
const onRails=(x,z)=>abs(z-trackZ(hillLine(z)))<=1.825&&boreDepth(x,hillLine(z))<-.27
const sleeperLevel=x=>railway(x)-.1175/cos(RAIL_ROLL)
// The outer steel ledge is one small step above the gravel, followed by
// the sleepers. A single 28 cm step here used to block a sideways approach.
const trackFloor=(x,z)=>hillLine(z)?HILL_RAIL-(abs(z-HILL_TRACK)>1.2165?.258:.1175):
  abs(z-TRACK)>1.2165?railway(x)-.258/cos(RAIL_ROLL):sleeperLevel(x)
function inTrainPath(x,z,y){
  const hill=hillLine(z),h=railLevel(x,hill)
  return abs(z-trackZ(hill))<1.54&&y>h-1.98&&y<h+3.61&&boreDepth(x,hill)<0
}
// Includes the nose, lights and a shoe. Leave the entire platform walkable.
const NOSE=13.64
function rollingStock(x,z,y){
  return actors&&actors.train.hill===hillLine(z)&&abs(x-actors.train.x)<NOSE&&inTrainPath(x,z,y)
}
// x is the exposed edge of the masonry. Positive d points into the hill.
const tunnels=[{x:22,dir:-1},{x:292,dir:1}]
const hillTunnels=[{x:108,dir:-1},{x:182,dir:1}]
function boreDepth(x,hill=false){
  const pair=hill?hillTunnels:tunnels
  return max(pair[0].x-x,x-pair[1].x)
}
const TUBE=52,PORTAL_ROOF=5.78
function tunnelHill(x,z,original){
  const d=boreDepth(x),r=abs(z-TRACK)
  if(d< -14||d>67||r>18)return original
  const terrain=noise(x*.18,z*.21),h=railway(x)
  // Earth *above* the bore is separate from its rail bed. The join at
  // d=0..1 is meshed by tunnelMouth(), leaving the arch completely open.
  if(d>=1){
    const crown=h+5.9+step(1,17,d)*(3.72+terrain*3.14)+r*.03
    const shoulder=step(18,4,r)*step(67,TUBE+2,d)
    const softened=lerp(original,crown,step(21,1,d)*step(16,4,r))
    return lerp(softened,max(softened,crown),shoulder)
  }
  const grade=h-.52-(x<100?2.65*step(0,-2,d):0)
  const ridge=grade+(7.22+terrain*2.86)*step(2.9,12.1,r)
  const bank=lerp(original,ridge,step(-14,-3,d)*step(17,5.8,r))
  // Bring soil round the outside of the splayed wing wall. Leave the
  // track bed and the inside of the arch clear at every section.
  const outside=step(4.22-.28*d,6.45-.28*d,r)*step(11,7,r)
  return lerp(bank,max(bank,h+5.33+d*.98+.32*terrain),outside*step(-6.4,-3.1,d))
}
const BODY=.213,BRIDGE_END=9,DECK_HALF=2.48
const BRIDGE_CLEAR_HALF=DECK_HALF+(BODY+.052)*hypot(1,.29)+.015
const bridgeX=z=>264.9+.29*(z-TRACK)
const isDeck=(x,z)=>abs(z-TRACK)<=BRIDGE_END&&abs(x-bridgeX(z))<=DECK_HALF+1e-7
const footbridge={centre:0,grade:0}
const bridgeY=z=>footbridge.centre+footbridge.grade*(z-TRACK)
const underDeck=(x,z,feet)=>isDeck(x,z)&&feet<bridgeY(z)-.24
// Use the same surface to estimate a slope and to place the next foot.
// Otherwise the difference between the sleepers and the soil slows each stride.
function walkFloor(x,z,sole,limit){
  if(isDeck(x,z)&&sole>=bridgeY(z)-.24)return bridgeY(z)
  if(onRails(x,z)&&!onPlatform(x,z)&&!hillPlatform(x,z)){
    const bed=trackFloor(x,z)
    if(limit>=bed)return bed
  }
  return max(FLOAT_FLOOR,heightAt(x,z,underDeck(x,z,sole)))
}
// Match the underside of the boards, cross beams and stone end supports.
// A walker on top has no overhead restriction from the same structure.
function bridgeCeiling(x,z,feet){
  const along=abs(z-TRACK)
  if(along>BRIDGE_END+.1)return Infinity
  const across=abs(x-bridgeX(z))
  // Include the slanted handrail's full collision reach. Otherwise a
  // jump can meet a post from underneath, just outside the timber.
  if(across>BRIDGE_CLEAR_HALF||feet>=bridgeY(z)-.24)return Infinity
  const end=along>BRIDGE_END-.81&&across<=DECK_HALF+.12
  const beam=abs(along%1.5-.75)<.22&&across<=DECK_HALF
  return bridgeY(z)-(end?1.732:beam?.596:across>DECK_HALF-.24?.471:.382)-.092
}
// Fit a single, level cross-section between both landings. Previously the
// deck spanned the outside corners of the hill, but the feet sampled the
// hollow in the middle. At the abutments cut back the earth under the boards.
function fitBridge(){
  const {y}=fields
  const endY=z=>groundAttribute(y,bridgeX(z),z)
  const a=endY(TRACK-BRIDGE_END),b=endY(TRACK+BRIDGE_END)
  footbridge.centre=(a+b)*.5+.014
  footbridge.grade=(b-a)/(2*BRIDGE_END)
  for(const side of sides)for(let n=-2;n<=2;n++){
    const z=TRACK+side*(BRIDGE_END+n),mid=bridgeX(z)
    for(let x=floor(mid)-5;x<=mid+5;x++){
      const k=grid(x,z),across=abs(x-mid)
      if(n<0){
        if(across<=DECK_HALF+1.36)y[k]=min(y[k],bridgeY(z)-.47)
      }else{
        const weight=step(DECK_HALF+2.05,DECK_HALF+.99,across)*step(2.38,0,n)
        y[k]=lerp(y[k],bridgeY(z)-.014,weight)
      }
    }
  }
}
function bay(x){
  return 210+3.6*cos((x-76)*.045)+4*step(177,195,x)+13*step(232,246,x)-35*step(267,296,x)-32*step(57,0,x)
}
// The coping reaches 213.263 + 1.28/2. Keeping the exact edge avoids
// a millimetre-wide strip of shallows at the foot of the two-metre wall.
const QUAY_EDGE=213.263+1.28*.5,QUAY_TOP=1.997+.143*.5
// Walking and buoyancy meet continuously. The camera is 1.6 m above
// this support, leaving 36 cm for breathing, even on a long open crossing.
const FLOAT_FLOOR=-1.24
const offGrid=(x,z)=>x<XMIN||z<ZMIN||x>=XMIN+NX||z>=ZMIN+NZ
const onQuay=(x,z)=>x>=194&&x<=233&&z>=212.14&&z<=QUAY_EDGE
const onPier=(x,z)=>(z>=209.16&&z<=233.44&&x>=208.5&&x<=212.51)||(z>=223.28&&z<=227.27&&x>212.43&&x<=228.47)
const beach=(x,z)=>step(175,190,z)*step(25,57,x)*step(204,172,x)
// Attribute interpolation matches the two triangles in each metre.
function groundAttribute(a,x,z){
  if(offGrid(x,z))return a===fields.y?-5:0
  const u=floor(x),v=floor(z),dx=x-u,dz=z-v,k=grid(u,v)
  return blendGround(a,k,STRIDE,dx,dz)
}
function blendGround(a,k,stride,dx,dz){
  if(dx+dz<=1)return a[k]*(1-dx-dz)+a[k+1]*dx+a[k+stride]*dz
  return a[k+1+stride]*(dx+dz-1)+a[k+1]*(1-dz)+a[k+stride]*(1-dx)
}
function heightAt(x,z,under=false){
  if(offGrid(x,z))return -5
  const room=!under&&roomAt(x,z)
  if(room)return room.y
  if(!under&&(onPier(x,z)||onQuay(x,z)))return 2.04
  if(!under&&isDeck(x,z))return bridgeY(z)
  if(!under&&onPlatform(x,z))return platformLevel(x)
  if(!under&&hillPlatform(x,z))return HILL_PLATFORM
  const u=floor(x),v=floor(z),dx=x-u,dz=z-v,k=grid(u,v)
  const fine=courts[k]
  if(fine){
    const a=dx*SUB,b=dz*SUB,i=floor(a),j=floor(b)
    return blendGround(fine,j*(SUB+1)+i,SUB+1,a-i,b-j)
  }
  return blendGround(fields.y,k,STRIDE,dx,dz)
}
function generateLand(){
  makeRoutes()
  const {y,dh,r,s,edge,sand}=fields
  dh.fill(1e6);r.fill(-1)
  for(const path of routes){
    for(let j=1;j<path.points.length;j++){
      const a=path.points[j-1],b=path.points[j],dx=b.x-a.x,dz=b.z-a.z,ll=dx*dx+dz*dz
      if(ll<.000001)continue
      const x0=floor(min(a.x,b.x))-24,x1=ceil(max(a.x,b.x))+24
      const z0=floor(min(a.z,b.z))-24,z1=ceil(max(a.z,b.z))+24
      for(let v=z0;v<=z1;v++)for(let u=x0;u<=x1;u++){
        const t=clamp(((u-a.x)*dx+(v-a.z)*dz)/ll),k=grid(u,v)
        const d=sq(u-a.x-t*dx)+sq(v-a.z-t*dz)
        if(d<dh[k]){dh[k]=d;r[k]=path.i;s[k]=lerp(a.s,b.s,t)}
      }
    }
  }
  for(let z=ZMIN;z<=ZMIN+NZ;z++)for(let x=XMIN;x<=XMIN+NX;x++){
    const k=grid(x,z),d=dh[k]=sqrt(dh[k]),path=routes[r[k]]
    const fine=noise(x*.14,z*.14),w=noise(x*.045,z*.045),forest=noise(x*.022,z*.022)
    const hill=step(44,1,x)+step(280,321,x)+step(19,-26,z)
    let h=48.5-z*.247+(w-.5)*2.35+(forest-.5)*4.3+(fine-.5)*.55+hill*(10+15*forest)
    h+=4.15*exp(-(sq(x-107)+sq((z-83)*.85))/291)
    if(path)h=lerp(path.elevation(s[k]),h,step(2.35,19,d))
    // A dip between two bamboo knolls opens the seated line to the beacon.
    const cutaway=exp(-sq((x-101.4-1.07*(z-65.96))/7.24)-sq((z-76)/9.74))
    h-=cutaway*2.24*step(66.2,71,z)*step(2.53,6,d)
    let m=d-(path?path.width:2)
    for(let i=0;i<places.length;i++){
      const p=places[i]
      const radius=[4.5,4,4.6,7.3,4.2,2,4.5,5.5,4.7,4][i]
      const a=dist(x,z,p.x,p.z)
      if(a<radius+4){
        h=lerp(h,levels[i],step(radius+3,radius-1,a))
        m=min(m,a-radius)
      }
    }
    // Two lanes share their first few metres out of Dusk Alley. Keep
    // the fork level until the walking strips have actually separated.
    if(path?.i===8&&s[k]<19){
      const grade=16+.03*max(0,s[k]-7)+.247*max(0,s[k]-12.5)
      h=lerp(h,lerp(grade,h,step(16.5,19,s[k])),step(4.6,2.34,d))
    }
    if(path?.i===3&&s[k]>3&&s[k]<14){
      const grade=path.elevation(s[k])+.217*step(12,5,s[k])
      h=lerp(h,grade,step(3,5.6,s[k])*step(14,12,s[k])*step(4.9,2.74,d))
    }
    // The shore is a real shallow slope. The last few metres catch the tide.
    const margin=bay(x)-z
    const coast=lerp(.36,.197,beach(x,z))
    if(z>138){
      const waterEdge=margin*coast
      h=lerp(h,min(2.04,waterEdge),step(177,194,z)*step(-18,-3,x)*step(336,310,x)*(path?.i===7?step(2.8,10,d):1))
      h=min(h,waterEdge+max(0,margin-6)*1.41)
      if(z>240)h=-5
      if(onPier(x,z))h=min(1.88,h)
    }
    sand[k]=beach(x,z)
    // A sunlit path on the raised breakwater.
    if(z>190&&x>189)m=min(m,margin*.9-5.2)
    edge[k]=m+.32*(fine-.5)
    if(abs(z-TRACK)<9&&boreDepth(x)<=0){
      const cut=step(8.5,3.9,abs(z-TRACK))
      // The viaduct's underslung girders need headroom even away from the
      // marked underpass. East of the fence the railway is cut into the hill.
      const clearance=.4+2.68*step(165,154,x)
      h=lerp(h,min(railway(x)-clearance,h),cut)
    }
    // A gravel shoulder supports the open part of the former raised
    // line. Taper into the last viaduct pier and both grassy banks.
    if(x>154&&x<221&&abs(z-TRACK)<7){
      const fill=step(154,168,x)*step(221,218,x)*step(7,2.96,abs(z-TRACK))
      h=lerp(h,max(h,railway(x)-.4),fill)
    }
    h=tunnelHill(x,z,h)
    // Close the old three land edges with inlets and rounded capes.
    // The rock above both rail tunnels stays intact; the last triangles
    // on every side are below the lowest trough in the water shader.
    if(x<20||x>300||z<12){
      const back=z+48+6*cos(x*.049)+3.7*sin(.117*x)
      const head=step(126,159,z)*step(191,174,z)
      const side=min(x+47+5*cos(.073*z),367-x+6*sin(.086*z))
      const flank=lerp(side,min(x+57,374-x),head)
      const d=min(back,flank)-.0125*sq(max(0,20-abs(back-flank)))+2.3*(w-.5)
      const beachRock=step(3,18,d)
      const slope=.27*d+max(0,d-4)*(.94+.53*forest)
      const cap=slope+beachRock*(fine-.5)*2.6
      const k0=step(20,0,x)+step(300,320,x)+step(12,-3,z)
      const grade=min(h,cap)-.03125*sq(max(0,8-abs(h-cap)))
      h=lerp(h,grade,clamp(k0))
      sand[k]=max(sand[k],step(6,1,abs(d))*step(.15,.74,forest))
      if(z>188)edge[k]=lerp(edge[k],4,clamp(k0))
    }
    y[k]=max(-5,h)
  }
  walkingGrades()
  fitBridge()
}
// Level only the part beneath a house; feather the rim into the existing slope.
function padLand(x,z,w,d,angle,h,surround=1.55,stone=false,force=false){
  const c=cos(angle),s=sin(angle),r=ceil(hypot(w,d)/2+surround+1)
  for(let v=floor(z)-r;v<=z+r;v++)for(let u=floor(x)-r;u<=x+r;u++){
    const a=max(0,abs((u-x)*c-(v-z)*s)-w/2),b=max(0,abs((u-x)*s+(v-z)*c)-d/2)
    const k=grid(u,v),amount=step(surround,0,hypot(a,b))*(force?1:step(fields.r[k]===7?1.92:1.4,3,fields.dh[k]))
    fields.y[k]=lerp(fields.y[k],h,amount)
    if(stone&&amount>.22)fields.edge[k]=min(fields.edge[k],.3-amount*2)
  }
}
// Ground occlusion and local lantern light, stored together in world metres.
const MAPSIZE=1024,shadeMap=new Uint8Array(MAPSIZE*MAPSIZE*2)
function pool(x,z,w,d,strength,lamp=false,angle=0){
  const u=(x+64)*2,v=(z+64)*2,k=ceil(max(w,d)*2),c=cos(angle),s=sin(angle)
  for(let b=max(0,floor(v-k));b<=min(MAPSIZE-1,v+k);b++)for(let a=max(0,floor(u-k));a<=min(MAPSIZE-1,u+k);a++){
    const p=((a+.5-u)*c-(b+.5-v)*s)/(2*w),q=((a+.5-u)*s+(b+.5-v)*c)/(2*d),r=p*p+q*q
    if(r>=1)continue
    const i=(a+b*MAPSIZE)*2+Number(lamp)
    shadeMap[i]=min(255,shadeMap[i]+round(255*strength*(1-r)*(1-r)))
  }
}
// Vertices on a narrow lane, the surrounding meadows and the join between
// the two share a height, normal and paint sample. The cache is local to a
// draw cell. Nothing is uploaded for a face hidden below the tide.
function meshLand(){
  const {y,edge,sand}=fields
  const stride=CELL*SUB+1,ids=new Int32Array(stride*stride)
  const base=(x,z)=>heightAt(x,z,true)
  for(let z=ZMIN;z<ZMIN+NZ;z+=CELL)for(let x=XMIN;x<XMIN+NX;x+=CELL){
    cell(x+1,z+1)
    const g=current
    ids.fill(-1)
    function vertex(i,j){
      const at=i+j*stride
      if(ids[at]>=0)return ids[at]
      const u=x+i/SUB,v=z+j/SUB,k=grid(u,v)
      const whole=i%SUB===0&&j%SUB===0
      const fine=!whole||courts[k]||courts[k-1]||courts[k-STRIDE]||courts[k-STRIDE-1]
      // The bank below the outer apron is not part of its upper normal.
      const n=v===164&&onPlatform(u,v)?norm([-RAIL_SLOPE,1,base(u,163)-base(u,v)]):
        fine?norm([base(u-.4,v)-base(u+.4,v),.8,base(u,v-.4)-base(u,v+.4)]):
        norm([(y[k-1]??y[k])-(y[k+1]??y[k]),2,(y[k-STRIDE]??y[k])-(y[k+STRIDE]??y[k])])
      const lit=.09*noise(u*.24,v*.24)+(fine?.91+.016*noise(u,v):.9+.04*hash(u,v))
      const e=whole?edge[k]:groundAttribute(edge,u,v)
      const s=whole?sand[k]:groundAttribute(sand,u,v)
      ids[at]=g.count
      g.vert(u,fine?base(u,v):y[k],v,e,s,[246,248,255],6,n,0,lit)
      return ids[at]
    }
    function square(i,j,d){
      const a=vertex(i,j),b=vertex(i+d,j),c=vertex(i,j+d),f=vertex(i+d,j+d)
      g.tri(a,c,b);g.tri(c,f,b)
    }
    for(let b=0;b<CELL;b++)for(let a=0;a<CELL;a++){
      const k=grid(x+a,z+b),i=a*SUB,j=b*SUB
      if((x+a+1===tunnels[0].x||x+a===tunnels[1].x)&&abs(z+b+.5-TRACK)<4)continue
      if((x+a+1===hillTunnels[0].x||x+a===hillTunnels[1].x)&&abs(z+b+.5-HILL_TRACK)<4)continue
      if(courts[k]){
        g.ensure((SUB+1)**2,6*SUB*SUB)
        for(let v=0;v<SUB;v++)for(let u=0;u<SUB;u++)square(i+u,j+v,1)
        continue
      }
      if(max(y[k],y[k+1],y[k+STRIDE],y[k+STRIDE+1])<=-.7)continue
      const left=courts[k-1],top=courts[k-STRIDE],right=courts[k+1],bottom=courts[k+STRIDE]
      if(!left&&!top&&!right&&!bottom){
        g.ensure(4,6)
        square(i,j,SUB)
      }else{
        g.ensure(4*SUB,3*(4*SUB-2))
        // Keep the original diagonal and the two collision planes.
        joinCourt(g,vertex,i,j,1,left,top)
        joinCourt(g,vertex,i+SUB,j+SUB,-1,right,bottom)
      }
    }
  }
}
// Use the very same convex quadrilaterals that draw the stone treads.
// An 8 m cell indexes only nearby faces. On a shared lip the higher wins.
const stairCells=new Map()
function registerTread(route,points,lot=-1,bottom=null){
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[2])
  const edges=points.map(([x,,z],i)=>{
    const [u,,v]=points[(i+1)%4]
    return [z-v,u-x,x*v-z*u]
  })
  const floorFace={route,lot,bottom,points,edges,y:points[0][1]}
  for(let a=floor(min(...xs)/8);a<=floor(max(...xs)/8);a++){
    for(let b=floor(min(...zs)/8);b<=floor(max(...zs)/8);b++){
      const key=a*100+b
      if(!stairCells.has(key))stairCells.set(key,[])
      stairCells.get(key).push(floorFace)
    }
  }
}
function treadAt(x,z){
  const bucket=stairCells.get(floor(x/8)*100+floor(z/8))
  let high=-Infinity
  if(bucket)outer:for(const t of bucket){
    if(t.y<=high)continue
    for(const e of t.edges)if(x*e[0]+z*e[1]+e[2]<-.0000001)continue outer
    high=t.y
  }
  return high
}
const supportAt=(x,z,grade=heightAt(x,z))=>max(grade,treadAt(x,z))
// Keep the planting reservations used by the layout distinct from player
// collision. Paint and leaves do not produce an invisible body in the world.
const nearbyBlocks=new Map(),brushCells=new Map(),brushes=[]
function brush(x,z,r,h,power=1){
  const span=r+.24,b={x,z,r:span,h,power}
  brushes.push(b)
  return b
}
function indexBrush(b){
  const {x,z,r:span}=b
  for(let a=floor((x-span)/8);a<=floor((x+span)/8);a++)for(let c=floor((z-span)/8);c<=floor((z+span)/8);c++){
    const key=a*100+c
    if(!brushCells.has(key))brushCells.set(key,[])
    brushCells.get(key).push(b)
  }
}
function brushing(x,z,feet){
  const list=brushCells.get(floor(x/8)*100+floor(z/8))
  let sound=0,side=0
  if(list)for(const b of list){
    const dx=b.x-x,dz=b.z-z,d=dx*dx+dz*dz
    if(d>b.r*b.r)continue
    const k=b.power*step(1,.26,d/(b.r*b.r))*step(b.h,b.h*.56,feet-heightAt(b.x,b.z))
    if(k>sound){
      sound=k
      side=(dx*cos(eye.yaw)-dz*sin(eye.yaw))/b.r
    }
  }
  return {sound,side}
}
// top is the height at the centre. dz is rise per metre in the
// obstacle's local +Z direction, so even an inclined cap can be stood on.
function low(ob,top,material='stone',dz=0){
  ob.top=top;ob.material=material;ob.dz=dz
  return ob
}
// Mount each low ceiling in the same local frame as its visible panel.
// Signs and eaves leave all the floor space underneath them open.
const overheadCells=new Map()
const EAVE_MARGIN=.109
function overhead(x,y,z,w,d){
  const [u,h,v]=world([x,y,z])
  const r=hypot(w,d)*.5+.2
  const panel={x:u,z:v,y:h-.092,w:w*.5+EAVE_MARGIN,d:d*.5+EAVE_MARGIN,c:xAxis[0],s:-xAxis[2]}
  for(let a=floor((u-r)/8);a<=floor((u+r)/8);a++)for(let b=floor((v-r)/8);b<=floor((v+r)/8);b++){
    const key=a*100+b
    if(!overheadCells.has(key))overheadCells.set(key,[])
    overheadCells.get(key).push(panel)
  }
  return panel
}
// Roof surfaces share the local frame of the ceiling, including turned
// gables. Keep a shoe on the last tile until the head clears its margin.
// Otherwise the underside can pin a falling walker to a lower awning.
function roofPanel(x,bottom,z,w,d,top,tag='roof'){
  const p=overhead(x,bottom,z,w,d),base=origin[1]
  p.tag=tag;p.material='stone';p.roof=true
  p.half=w/2;p.depth=d/2
  p.topAt=(u,v)=>base+top(u,v)
  return p
}
function tileAt(p,x,z,pad=0){
  const a=x-p.x,b=z-p.z,u=a*p.c-b*p.s,v=a*p.s+b*p.c
  if(abs(u)>p.half+pad||abs(v)>p.depth+pad)return -Infinity
  return p.topAt(clamp(u,-p.half,p.half),clamp(v,-p.depth,p.depth))
}
function ceilingAt(x,z,feet=-Infinity,grip=null){
  const near=overheadCells.get(floor(x/8)*100+floor(z/8))
  let upper=bridgeCeiling(x,z,feet)
  if(near)for(const p of near){
    const u=x-p.x,v=z-p.z
    if(p===grip||abs(u*p.c-v*p.s)>=p.w||abs(u*p.s+v*p.c)>=p.d)continue
    // Match platformAt exactly. A tolerance here alone can hide the
    // ceiling a frame before the same tile is high enough to stand on.
    if(feet>p.y&&(p.roof?feet>=tileAt(p,x,z,EAVE_MARGIN):feet>p.y+.22))continue
    upper=min(upper,p.y)
  }
  return upper
}
function capAt(b,u,v){
  if(b.tag==='ring')return b.top-b.w+sqrt(max(0,sq(b.w)-sq(max(0,abs(u)-BODY))))
  if(b.rock)return b.top-b.rock*(1-sqrt(max(0,1-(u*u+v*v)/sq(b.w*1.2))))
  return b.top+b.dz*clamp(v,-b.d,b.d)
}
function overlapsFoot(b,u,v,r){
  if(abs(u)>=b.w+r||abs(v)>=b.d+r)return false
  if(b.circle)return u*u+v*v<sq(b.w+r)
  return sq(max(0,abs(u)-b.w))+sq(max(0,abs(v)-b.d))<r*r
}
// Two opposing contacts can cancel each other's correction. Check actual
// clearance at the final point, never just the length of the correction.
function hasClearance(x,z,limit=-Infinity,r=BODY){
  const set=nearbyBlocks.get(floor(x/8)*100+floor(z/8))
  if(set)for(const b of set){
    if(b.soft)continue
    const dx=x-b.x,dz=z-b.z,u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c
    if(overlapsFoot(b,u,v,r)&&(b.top===undefined||capAt(b,u,v)>limit)&&!aboveStructure(b,x,z,limit))return false
  }
  return true
}
function platformAt(x,z,limit,ground){
  const set=nearbyBlocks.get(floor(x/8)*100+floor(z/8))
  let ob=null
  if(set)for(const b of set){
    if(b.top===undefined||b.soft)continue
    const dx=x-b.x,dz=z-b.z,u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c
    if(!overlapsFoot(b,u,v,BODY))continue
    const y=capAt(b,u,v)
    if(y>ground&&y<=limit){ob=b;ground=y}
  }
  const panels=overheadCells.get(floor(x/8)*100+floor(z/8))
  if(panels)for(const p of panels){
    if(!p.roof||limit<p.y)continue
    const y=tileAt(p,x,z,EAVE_MARGIN)
    if(y>ground&&y<=limit){ob=p;ground=y}
  }
  return {y:ground,ob}
}
function obstacle(x,z,w,d,yaw=0,circle=false,tag=''){
  const r=hypot(w,d)*.5+.5
  const ob={x,z,w:w/2,d:d/2,c:cos(yaw),s:sin(yaw),circle,tag}
  obstacles.push(ob)
  if(tag==='hydrangea'||tag==='shrub'||tag==='flower line'||tag==='bamboo'){
    ob.soft=true
    return ob
  }
  for(let a=floor((x-r)/8);a<=floor((x+r)/8);a++)for(let b=floor((z-r)/8);b<=floor((z+r)/8);b++){
    const k=a*100+b
    if(!nearbyBlocks.has(k))nearbyBlocks.set(k,[])
    nearbyBlocks.get(k).push(ob)
  }
  return ob
}
const underRoof=new Set(['house','celadon','porch post','shrine','shrine post','offering box',
  'well','ticket window','platform post','station sign','neighbour'])
function aboveStructure(b,x,z,limit){
  if(b.deck)return limit!==-Infinity&&limit<bridgeY(z)-.38
  if(b.tag==='viaduct')return limit>=trackFloor(x,z)
  if(!underRoof.has(b.tag)||limit===-Infinity)return false
  const panels=overheadCells.get(floor(x/8)*100+floor(z/8))
  if(panels)for(const p of panels){
    if(!p.roof||p.y>limit||p.tag==='awning'&&b.tag!=='porch post')continue
    const y=tileAt(p,x,z,EAVE_MARGIN)
    if(y>-Infinity&&y<=limit)return true
  }
  return false
}
function resolve(x,z,r=BODY,limit=-Infinity){
  const set=nearbyBlocks.get(floor(x/8)*100+floor(z/8))
  if(set)for(const b of set){
    const vx=x-b.x,vz=z-b.z
    let u=vx*b.c-vz*b.s,v=vx*b.s+vz*b.c
    if(b.soft||abs(u)>b.w+r||abs(v)>b.d+r||aboveStructure(b,x,z,limit))continue
    if(b.top!==undefined&&capAt(b,u,v)<=limit)continue
    let du=b.circle?u:u-clamp(u,-b.w,b.w),dv=b.circle?v:v-clamp(v,-b.d,b.d)
    const length2=du*du+dv*dv,rad=b.circle?b.w+r:r
    if(length2>=rad*rad)continue
    if(length2<1e-10){
      if(b.circle){du=rad-u;dv=-v}
      else if(b.w-abs(u)<b.d-abs(v))du=(b.w+rad-abs(u))*(u<0?-1:1)
      else dv=(b.d+rad-abs(v))*(v<0?-1:1)
    }else{const k=rad/sqrt(length2)-1;du*=k;dv*=k}
    x+=du*b.c+dv*b.s;z+=dv*b.c-du*b.s
  }
  return [x,z]
}
function canWalk(x,z,y=heightAt(x,z)){
  if(!Number.isFinite(x+z+y))return false
  if(abs(z-HILL_TRACK)<=1.825&&!hillPlatform(x,z)&&boreDepth(x,true)<1){
    if(onRails(x,z)&&abs(y-trackFloor(x,z))<.001)return true
    return boreDepth(x,true)>=.99&&y>HILL_RAIL+5.5
  }
  if(abs(z-TRACK)<=1.825&&(!isDeck(x,z)||underDeck(x,z,y))&&!onPlatform(x,z)&&boreDepth(x)<1){
    if(onRails(x,z)&&abs(y-trackFloor(x,z))<.001)return true
    // Over the tunnel and beneath the viaduct are two walkable surfaces.
    // Only exclude the footprint of a train and its low girders.
    const clearance=railway(x)-y
    return clearance>=2.77||boreDepth(x)>=.99&&clearance< -5.5
  }
  return true
}


// Layout setbacks include eaves, foliage and space for planting. At the end
// of construction, trim the solid shapes down to what the walker can touch.
function fitBarriers(){
  for(const o of obstacles){
    switch(o.tag){
      case 'house': o.w-=.073;o.d-=.049;break
      case 'sign': o.w=.081;o.d=.066;break
      case 'lamp': o.w=o.d=.127;break
      case 'tree': o.w=o.d=o.w*.87;break
      case 'bicycle': o.d=.136;break
      case 'platform post': o.w=o.d=.087;break
      case 'rail': if(o.kind==='stone')o.w=.214;break
      // The original setback keeps trees off the portal. Only the edge
      // and its visible railing should remain solid after planting.
      case 'tunnel': o.x-=o.dir*1.762;o.w=.604;break
      // The deck supports feet from above. A swimmer meets only its
      // physical face. Never add another setback along the edge.
      case 'quay': case 'pier': case 'shrine steps': o.soft=true;break
      case 'shrine':
        o.d=2.49;o.x-=o.s*.65;o.z-=o.c*.65
        break
    }
  }
  for(const {a,b} of wingGuards){
    const len=dist(a[0],a[2],b[0],b[2])
    const part=obstacle((a[0]+b[0])*.5,(a[2]+b[2])*.5,2*(WING_HALF+.022),len+.041,
      atan2(b[0]-a[0],b[2]-a[2]),false,'wing wall')
    low(part,(a[1]+b[1])*.5+.092,'stone',(b[1]-a[1])/len)
  }
  for(const h of houses){
    if(h.porch){
      const {front,aw}=h.porch
      for(const s of sides)obstacle(...lotPosition(h,s*(aw*.5-.214),front+.854),.102,.102,h.yaw,false,'porch post')
    }else if(h.model){
      fitCottage(h)
    }else if(h.type==='shrine'){
      // The treads used to be one impassable box in front of the bell.
      for(let i=0;i<4;i++){
        const z=3.27+.28*i,top=h.y+.6885-.183*i
        registerTread(-1,[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
          const [u,v]=lotPosition(h,a*1.915,z+b*.1835)
          return [u,top,v]
        }))
      }
      low(obstacle(...lotPosition(h,0,2.53),7.96,1.212,h.yaw,false,'shrine deck'),h.y+.759,'wood')
      obstacle(...lotPosition(h,0,2.729),1.66,.851,h.yaw,false,'offering box')
      for(const s of sides){
        low(obstacle(...lotPosition(h,s*2.902,2.928),2.02,.093,h.yaw,false,'shrine rail'),h.y+1.5,'wood')
        for(const a of [1.657,3.45])obstacle(...lotPosition(h,s*a,2.284),.32,.32,0,true,'shrine post')
      }
    }
  }
}

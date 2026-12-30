// Local +Z points over the bow. Everyone can turn their head independently.
const BERTHS=[
  {x:206.81,z:226.33,yaw:0,landX:209.39,landZ:226.33},
  {x:224.31,z:228.99,yaw:PI*.5,landX:224.31,landZ:226.35}
]
const SKIFF_ID=5,CRUISE=4.45,HELM_Z=-.346
// Seat zero is the helm. The offset seats keep the centre aisle and motor clear.
const BOAT_SEATS=[[0,HELM_Z],[-.368,-1.126],[.355,-1.997],[-.355,-1.997]]
const boatSlot=()=>game.party?.me?.seat?.[0]==='@boat'?game.party.me.seat[1]:0
const ridingAlong=()=>game.sailing&&boatSlot()>0
const skiffMoving=()=>abs(skiff.speed)>.18||abs(skiff.turn)>.09
const launchPose=()=>game.party?.world.launch||skiff
const skiff={x:BERTHS[0].x,z:BERTHS[0].z,yaw:0,dock:0,speed:0,turn:0,foam:0,
  helm:0,transfer:null,anchored:false,rocks:[]}
// Navigation markers only. Water continues on both sides of each float.
const buoyArc=x=>264-.00073*sq(x-162)
const buoyLine=[]
// Project onto the same flared hull sections that draw the gunwale.
function hullGap(x,z,a,b,yaw,size){
  const dx=x-a,dz=z-b
  if(abs(dx)>6||abs(dz)>6)return Infinity
  const c=cos(yaw),s=sin(yaw),u=abs(dx*c-dz*s),v=dx*s+dz*c
  let gap=hullSections[0][0]*size-v
  for(let j=1;j<hullSections.length;j++){
    const [l,w]=hullSections[j-1],[r,h]=hullSections[j]
    const rise=(h-w)/(r-l)
    gap=max(gap,(u-w*size-rise*(v-l*size))/sqrt(1+rise*rise))
  }
  return gap
}
function ferryPose(t){
  const a=t*.018
  return [122+116*sin(a),302+31*cos(a),atan2(116*cos(a),-31*sin(a))]
}
const ferry={time:game.tide,pos:ferryPose(game.tide)}
function updateFerry(dt){
  // Slow down for swimmers and anchored boats. A restored position has
  // priority over the fishing boat's unsaved phase on the bay.
  const [x,z]=ferry.pos
  const gap=min(near(x,z)-5,(game.party?.world.nearOthers(x,z)??Infinity)-5,dist(x,z,skiff.x,skiff.z)-8.6)
  if(gap<=0)return
  ferry.time+=min(dt,.15)*step(0,7,gap)
  ferry.pos=ferryPose(ferry.time)
}
function clearFerry(x,z){
  // Only adjust phase before a saved scene becomes visible. Once in
  // play the fishing boat always coasts to a stop at its current pose.
  if(dist(x,z,ferry.pos[0],ferry.pos[1])<10){
    ferry.time+=79;ferry.pos=ferryPose(ferry.time)
  }
}
function boatContact(x,z){
  if(z<211||z>357||x<0||x>254){
    if(dist(x,z,skiff.x,skiff.z)>5)return Infinity
  }
  let d=hullGap(x,z,skiff.x,skiff.z,skiff.yaw,.781)
  for(let i=0;i<moorings.length;i++){
    if(i===SKIFF_ID)continue
    const m=moorings[i]
    d=min(d,hullGap(x,z,m[0],m[1],m[2],m[4]?1:.781))
  }
  return min(d,hullGap(x,z,...ferry.pos,1))
}
function harbourLaunch(){
  skiff.rocks=obstacles.filter(o=>o.rock&&heightAt(o.x,o.z,true)<2.5)
  for(const b of BERTHS){
    const {x,z,yaw}=b
    cell(x,z)
    pose(x,0,z,yaw,()=>{
      // Fixed ladders face into the water. The two landings keep the
      // original deck and leave the full fishing platform unobstructed.
      const dock=b===BERTHS[0]?208.5-x:z-227.27
      for(const a of sides){
        const v=a*.289
        cyl(dock-.091,1.436,v,.035,1.706,0xc2c6c4,7)
        tube([dock-.091,2.278,v],[dock+.231,2.278,v],.035,0xc2c6c4,7)
        cyl(dock+.231,2.147,v,.035,.274,0xc2c6c4,7)
        cyl(dock-.092,2.157,v,.039,.112,0xf8b752,7)
        box(dock+.23,2.051,a*1.194,.366,.022,1.46,0xf6c96a)
      }
      for(let i=0;i<5;i++)tube([dock-.098,.71+i*.277,-.294],[dock-.098,.71+i*.277,.294],.032,0xe8d7a7,8)
      const v=2.55
      cyl(dock+.406,2.736,v,.048,1.399,0x456979,8)
      box(dock+.406,3.277,v,.093,.361,1.12,0xe8d19d)
      const tex=lettering(signText.boats,'#ffebc7','#316678')
      for(const a of sides)panel([dock+.406+a*.05,3.277,v],[0,0,-.519*a],[0,.136,0],WHITE,tex)
      lightAt(dock+.406,3.579,v,.824,0xffb068)
      cyl(dock+.406,3.579,v,.119,.236,0xffda8c,8,.116,GLOW)
      cyl(dock+.406,3.713,v,.151,.059,0x804737,9)
      const p=world([dock+.406,0,v])
      obstacle(p[0],p[2],.114,.114,0,true,'boat sign')
    })
  }
  for(let x=44;x<=274;x+=11.5)buoyLine.push([x,buoyArc(x)+.48])
  for(const x of [44,274])for(let z=buoyArc(x)-10;z>bay(x)+3;z-=10)buoyLine.push([x,z])
  for(const [x,z] of buoyLine){
    cell(x,z)
    // One phase per float, shared by the skirt, stripes, mast and lamp.
    const phase=x*.31+z*.42,body=rect(39,phase,0,0,0),light=rect(39,phase,1,0,0)
    cyl(x,.089,z,.218,.293,0xe57043,9,.18,body)
    cyl(x,.296,z,.176,.139,0xffedbd,9,.137,body)
    cyl(x,.41,z,.134,.094,0xd45538,9,.042,body)
    cyl(x,.581,z,.024,.329,0x624954,6,.024,body)
    cyl(x,.749,z,.059,.09,0xffb35e,7,.051,light)
  }
}
function blankWater(x,z,margin){
  if(!Number.isFinite(x+z))return false
  if(offGrid(x,z))return true
  // Use the sea floor on every coast. One metre of extra clearance
  // in the old south-facing curve used to seal even the opposite shore.
  if(heightAt(x,z,true)>-.21)return false
  if(z<238)for(const a of sides){
    if(heightAt(x+margin*a,z,true)>-.09||heightAt(x,z+margin*a,true)>-.09)return false
  }
  if(x<191||x>235||z<217||z>236){
    if(z<234)for(const rock of skiff.rocks){
      if(sq(x-rock.x)+sq(z-rock.z)<sq(margin+rock.w*1.27))return false
    }
  }
  if(x>203&&x<234&&z>206&&z<238){
    if(sq(max(0,abs(x-210.5)-2.12))+sq(max(0,z-233.55))<sq(margin))return false
    if(sq(max(0,abs(x-220.185)-8.46))+sq(max(0,abs(z-225.29)-2.055))<sq(margin))return false
  }
  // Coarse reject before projecting onto the long axis of each mooring.
  for(let i=0;i<moorings.length;i++){
    if(i===SKIFF_ID)continue
    const m=moorings[i],a=x-m[0],b=z-m[1]
    if(abs(a)>6||abs(b)>6)continue
    const length=m[4]?2.63:2.09,beam=m[4]?1.48:1.19
    const c=cos(m[2]),s=sin(m[2])
    if(sq(a*c-b*s)+sq(max(0,abs(a*s+b*c)-length))<sq(margin+beam))return false
  }
  return true
}
function hullClear(x,z,yaw){
  // Five overlapping discs include flared sides, motor and fenders.
  const c=cos(yaw),s=sin(yaw)
  for(let i=-2;i<=2;i++){
    const u=x+s*i*.978,v=z+c*i*.978
    if(!blankWater(u,v,1.161)||hullGap(u,v,...ferry.pos,1)<1.17)return false
  }
  return true
}
// Back away from a nearby surface when pivoting. Test every candidate
// pose against the entire hull, including the end opposite the contact.
function navigate(h,drive,leftRight){
  const b=skiff
  const power=drive>0?CRUISE:drive<0?-2.16:0
  const f=abs(b.speed)/CRUISE
  const rudder=leftRight*(.94-.24*f)
  b.turn=lerp(b.turn,rudder,1-exp(-h*5.1))
  if(!leftRight&&abs(b.turn)<.002)b.turn=0
  b.speed=lerp(b.speed,power,1-exp(-h*(drive?(drive*b.speed<0?2.36:.894):1.73)))
  if(!drive&&abs(b.speed)<.038)b.speed=0
  const angle=wrap(b.yaw+b.turn*h),c=cos(angle),s=sin(angle)
  const heading=b.yaw,d=b.speed*h,x=b.x+s*d,z=b.z+c*d
  if(d||b.turn){
    if(hullClear(x,z,angle)){
      b.x=x;b.z=z;b.yaw=angle
    }else{
      const push=h*abs(b.turn)*2.65
      let turned=false
      if(push)for(const [u,v] of [[push,0],[-push,0],[0,push],[0,-push]]){
        const a=b.x+u*c+v*s,q=b.z-u*s+v*c
        if(hullClear(a,q,angle)){b.x=a;b.z=q;b.yaw=angle;turned=true;break}
      }
      if(turned)b.speed*=exp(-22*h)
      else if(d&&hullClear(x,z,b.yaw)){b.x=x;b.z=z}
      // A stopped hull should idle, not drive the wake and engine forever.
      // Keep testing the throttle next step so the pilot can back out.
      else b.speed=0
    }
  }
  b.helm=lerp(b.helm,b.turn,1-exp(-h*7))
  b.foam=lerp(b.foam,abs(b.speed)/CRUISE,1-exp(-h*1.6))
  eye.yaw=wrap(eye.yaw+wrap(b.yaw-heading))
}
function boatLevel(b=skiff){
  const t=game.tide
  const heave=.043*sin(t*1.381+b.z*.45)+.024*cos(t*1.73+b.x*.57)
  return [.109+heave,-.018*sin(t*1.37+b.x*.42)-.019*abs(b.speed)/CRUISE,
    .027*cos(t*1.22+b.x*.78)+b.turn*b.speed*.019]
}
function dockPose(a,f){
  const {x,z,dock,from,change,arc}=a
  const out=sin(f*PI)*arc
  return [lerp(x,dock.x,f)-out*cos(dock.yaw),lerp(z,dock.z,f)+out*sin(dock.yaw),wrap(from+change*f)]
}
function dockApproach(){
  const b=skiff
  if(abs(b.speed)>.7||directionHeld()||abs(b.turn)>.18||b.transfer)return null
  for(const [i,dock] of BERTHS.entries()){
    if(dist(b.x,b.z,dock.x,dock.z)>3.29)continue
    let change=wrap(dock.yaw-b.yaw)
    if(abs(change)>PI*.5)change-=Math.sign(change)*PI
    for(const arc of [0,.46,.94,1.34]){
      // A bow-in approach needs a little room to turn broadside. Prefer
      // straight movement and only swing out if a pile is in the way.
      const a={i,dock,x:b.x,z:b.z,from:b.yaw,change,arc}
      let ok=true
      for(let j=1;j<=48;j++)if(!hullClear(...dockPose(a,j/48))){ok=false;break}
      if(ok)return a
    }
  }
  return null
}
function alongside(){
  const b=BERTHS[skiff.dock]
  return dist(skiff.x,skiff.z,b.x,b.z)<.32&&abs(sin(skiff.yaw-b.yaw))<.15&&abs(skiff.speed)<.14&&abs(skiff.turn)<.07
}
function boatAction(){
  if(game.fishing||game.seat||game.ride||gait.air||skiff.transfer)return null
  if(!game.sailing){
    const water=eye.foot<-.1?waterAction():null
    if(water?.id==='ladder')return water
    if(skiffMoving())return null
    if(eye.foot<-.1){
      if(!water)return null
    }else{
      const b=BERTHS[skiff.dock]
      if(!alongside()||!onPier(eye.x,eye.z)||abs(eye.foot-2.04)>.12||near(b.landX,b.landZ)>1.79||!interest(skiff.x,skiff.z,3.62))return null
    }
    if(game.party?.world.pilot!=null)return {id:'passage',label:tr('passage'),act:boardSkiff}
    return water||{id:'sail',label:tr('sail'),act:boardSkiff}
  }
  if(ridingAlong())return alongside()?{id:'ashore',label:tr('ashore'),act:()=>game.party.command('ashore')}:null
  const plan=dockApproach()
  if(plan)return {id:'moor',label:tr('moor'),act:()=>landBoat(plan)}
  return null
}
function boardSkiff(approved=false){
  if(game.party&&!approved)return game.party.command('boat',game.party.world.pose())
  if(!approved&&(game.sailing||!boatAction()))return
  if(eye.foot<0)audio?.swim?.('lift',.38)
  held.clear();cancelFishing();settleStride();gait.swimming=false
  const swap=game.sailing
  game.sailing=true
  if(!ridingAlong())skiff.anchored=false
  skiff.transfer={step:0,x:eye.x,z:eye.z,y:eye.y,yaw:eye.yaw,pitch:eye.pitch,swap}
  touchWalk();remember()
}
function stopSkiff(){
  skiff.speed=skiff.turn=skiff.foam=skiff.helm=0
}
function landBoat(plan){
  if(!game.sailing||!plan||skiff.transfer)return
  const b=skiff
  held.clear();cancelFishing()
  stopSkiff()
  b.transfer={...plan,leaving:true,step:0,yaw:eye.yaw,pitch:eye.pitch}
}
function moorAt(i){
  const b=BERTHS[i]
  Object.assign(skiff,{x:b.x,z:b.z,yaw:b.yaw,speed:0,turn:0,helm:0,foam:0,dock:i,transfer:null,anchored:false})
}
function pierExit(i,slot){
  const b=BERTHS[i],offset=[0,-.71,.71,-1.42][slot]
  return {x:b.landX+offset*sin(b.yaw),z:b.landZ+offset*cos(b.yaw),yaw:b.yaw+PI/2}
}
function stepOnPier(i,heading=BERTHS[i].yaw,slot=0){
  cancelFishing();held.clear()
  game.sailing=false;game.voyage=null
  if(!game.party||skiff.transfer?.leaving){moorAt(i);skiff.yaw=heading}
  skiff.transfer=null
  Object.assign(eye,pierExit(i,slot),{foot:2.04,lift:1.6,y:3.64,pitch:-.127,moving:false})
  settleStride();touchWalk();remember()
}
function skipperView(){
  const slot=boatSlot(),b=slot?launchPose():skiff,[rise,tip,bank]=boatLevel(b),k=prefs.reduced?0:prefs.motion*.01
  const [x,z]=BOAT_SEATS[slot],s=sin(b.yaw),c=cos(b.yaw)
  const foot=.486+(rise-.109)*.69*k
  eye.x=b.x+x*c+z*s;eye.z=b.z-x*s+z*c
  eye.foot=gait.sole=foot;eye.lift=slot?1.14:1.295;eye.y=foot+eye.lift
  eye.moving=abs(b.speed)>.07
  const angle=eye.yaw-b.yaw
  gait.pitch=k*.52*(sin(angle)*bank-cos(angle)*tip)
  gait.roll=k*.57*(sin(angle)*tip+cos(angle)*bank)
  gait.widen=.022*k*b.foam
}
function sailing(dt,drive,turnBy){
  const b=skiff,a=b.transfer
  if(!a){
    if(ridingAlong())return // The passenger camera follows the smoothed hull in sharedVillage.frame.
    if(!game.fishing){
      const count=max(1,ceil(dt*60))
      for(let j=0;j<count;j++)navigate(dt/count,drive,turnBy)
    }
    skipperView()
    return
  }
  const t=a.step+=dt
  if(a.jump){boatDive(a,t);return}
  const reduced=prefs.reduced
  if(a.ashore!=null){
    const f=reduced?1:step(0,.92,t),target=pierExit(a.i,a.ashore)
    eye.x=lerp(a.x,target.x,f);eye.z=lerp(a.z,target.z,f)
    eye.y=lerp(a.y,3.64,f)+.44*sin(PI*f)
    eye.lift=lerp(1.14,1.6,f)
    eye.yaw=wrap(a.yaw+wrap(target.yaw-a.yaw)*f)
    eye.pitch=lerp(a.pitch,-.127,f)-.13*sin(PI*f)
    if(f>=1)stepOnPier(a.i,undefined,a.ashore)
    return
  }
  if(!a.leaving){
    const f=reduced?1:step(0,1.04,t)
    skipperView()
    eye.x=lerp(a.x,eye.x,f);eye.z=lerp(a.z,eye.z,f)
    eye.y=lerp(a.y,eye.y,f)+(a.swap?.09:.51)*sin(PI*f)
    eye.lift=lerp(a.swap?1.14:1.6,eye.lift,f)
    const slot=boatSlot(),look=launchPose().yaw+[0,-.16,.32,-.59][slot]
    eye.yaw=wrap(a.yaw+wrap(look-a.yaw)*f)
    eye.pitch=lerp(a.pitch,slot?-.123:-.187,f)-.12*sin(PI*f)
    if(f>=1)b.transfer=null
  }else{
    const f=reduced?1:step(0,1.28,t),walk=reduced?1:step(1.28,2.28,t)
    const d=a.dock
    const [x,z,yaw]=dockPose(a,f)
    b.x=x;b.z=z;b.yaw=yaw
    skipperView()
    eye.x=lerp(eye.x,d.landX,walk);eye.z=lerp(eye.z,d.landZ,walk)
    eye.y=lerp(eye.y,3.64,walk)+.51*sin(PI*walk)
    eye.lift=lerp(eye.lift,1.6,walk)
    eye.yaw=wrap(a.yaw+wrap(d.yaw+PI/2-a.yaw)*step(0,2.28,reduced?3:t))
    eye.pitch=lerp(a.pitch,-.127,f)-.132*sin(PI*walk)
    if(walk>=1){
      stepOnPier(a.i,b.yaw)
      game.party?.command('moored',game.party.world.boatState())
    }
  }
}
function savedSailing(){
  if(!game.sailing)return game.phase!=='title'&&game.phase!=='preferences'&&gait.swimming&&!gait.crossing?savedSwim():game.voyage
  const b=skiff
  return {v:1,x:b.x,z:b.z,heading:b.yaw,yaw:wrap(eye.yaw),pitch:eye.pitch}
}
function resumeSailing(data){
  if(data.v===2){resumeSwim(data);return}
  const {x,z,heading,pitch,yaw}=data
  if([x,z].every(Number.isFinite))clearFerry(x,z)
  if(data.v!==1||![x,z,heading,pitch,yaw].every(Number.isFinite)||max(abs(x),abs(z))>=1e7||abs(yaw)>PI+.01||
     abs(pitch)>1.45||abs(heading)>PI+.01||!hullClear(x,z,heading)){
    stepOnPier(skiff.dock);return
  }
  moorAt(skiff.dock)
  Object.assign(skiff,{x,z,yaw:heading})
  game.sailing=true
  eye.yaw=yaw;eye.pitch=pitch
  skipperView()
}
function castAfloat(){
  if(skiff.transfer||skiffMoving()||dockApproach())return false
  // From a passenger seat cast outboard so the rod clears the other row.
  if(ridingAlong()&&Math.sign(BOAT_SEATS[boatSlot()][0])*sin(eye.yaw-skiff.yaw)<.66)return false
  const s=sin(eye.yaw),c=cos(eye.yaw)
  for(let i=1;i<=12;i++){
    const x=eye.x+s*i,z=eye.z+c*i
    if(!blankWater(x,z,i<4?1.35:.98))return false
    for(const [u,v] of buoyLine)if(sq(u-x)+sq(v-z)<1.5)return false
  }
  return true
}
// The seats live in the hull mesh. Only the wheel, hands and dials animate.
function launchModel(){
  const teal=0x327278,brass=0xd79953,wood=0xcc8950
  boatShape(teal,false,true,null,true)
  box(0,.658,.652,.903,.529,.378,teal)
  box(0,.925,.656,.966,.081,.43,0xffdd98,PLANKS)
  box(0,.766,.456,.857,.238,.036,0xdb905c,PLANKS)
  for(const s of sides){
    const x=s*.68
    tube([x,.598,-1.844],[s*.718,.747,1.391],.034,wood,9)
    for(let i=0;i<4;i++){
      const z=-1.818+i*1.06
      tube([s*.736,.436,z],[x,.598+i*.049,z],.028,brass,8)
    }
    tube([s*.283,.976,.656],[s*.283,1.016,.656],.087,0xe5b567,16)
    cyl(s*.283,1.02,.656,.073,.021,0x273c47,14)
    cyl(s*.283,1.032,.656,.061,.009,0xffedc2,14)
    for(let i=0;i<9;i++){
      const a=(i-4)*.564
      beam([s*.283+.047*sin(a),1.038,.656+.047*cos(a)],[s*.283+.059*sin(a),1.038,.656+.059*cos(a)],.004,.005,0x533838)
    }
    box(s*.732,.588,1.303,.094,.151,.186,s>0?0x647a6b:0xbd5644)
    cyl(s*.732,.678,1.303,.051,.045,s>0?0xb5f1c0:0xff945a,8,.038,GLOW)
    box(.728*s,.559,-.12,.158,.082,.37,brass)
  }
  box(0,.586,1.928,.899,.184,.423,0xcd8850,PLANKS)
  box(0,.693,1.919,.868,.041,.389,0xffe5bc,PLANKS)
  box(0,.596,1.705,.085,.089,.035,brass)
  for(let j=0;j<4;j++)pose(0,.761,1.907,.12*j,()=>hoop(0,0,0,.162-.014*j,.017,0xecdeb8,null,20),PI/2)
  // Braced column, with a brass collar just behind the wheel.
  tube([0,.948,.557],[0,1.32,.298],.045,IRON,12)
  tube([0,1.254,.344],[0,1.302,.311],.058,brass,12)
  for(const i of [1,2]){
    const [u,z]=BOAT_SEATS[i],x=i===1?u:0,w=i===1?.62:1.32
    box(x,.553,z,w-.066,.338,.337,0x906143,PLANKS)
    box(x,.716,z,w,.061,.403,wood,PLANKS)
    for(const s of i===1?[-1]:sides){
      box(s*abs(u),.765,z,.59,.056,.371,0xa6d6ce)
      box(s*abs(u),.769,z+.132,.592,.057,.023,0x497d83)
    }
  }
  box(0,.991,-2.693,.498,.096,.484,0xd5714b)
  for(const a of sides)box(a*.469,.603,-2.515,.195,.065,.089,0x313f48)
}
function onSkiff(b,draw){
  const [y,p,r]=boatLevel(b)
  pose(b.x,y,b.z,b.yaw,draw,p,r)
}
function atWheel(b,draw){
  pose(0,1.32,.298,0,draw,.54,-b.helm*.96)
}
const wheelGrip=s=>[s*.146,.074,0]
function steeringWheel(view){
  const b=launchPose()
  if(near(b.x,b.z)>27||!visibleLife(view,b.x,.85,b.z,3.4))return
  onSkiff(b,()=>{
    for(const s of sides){
      const a=s<0?wrap(-b.yaw):lerp(-2.11,2.11,abs(b.speed)/CRUISE)
      beam([s*.283,1.043,.656],[s*.283+.053*sin(a),1.043,.656+.053*cos(a)],.009,.01,0xb54535)
      cyl(s*.283,1.048,.656,.01,.012,0x48363b,8)
    }
    atWheel(b,()=>{
      hoop(0,0,0,.164,.018,0x96502f,null,24)
      for(let j=0;j<3;j++){
        const a=j*TAU/3+.52
        tube([0,0,0],[.16*cos(a),.16*sin(a),0],.012,0xeeba74,7)
      }
      tube([0,0,-.032],[0,0,.037],.04,0xffce77,14)
      tube([0,0,-.038],[0,0,-.034],.029,0x27424f,14)
      const transfer=skiff.transfer
      const reach=!transfer?1:transfer.jump?step(.21,0,transfer.step):transfer.leaving?
        step(1.31,.92,transfer.step):transfer.ashore!=null?0:step(.76,1.04,transfer.step)
      if(game.sailing&&!ridingAlong()&&!game.fishing&&reach){
        const skin=game.outfit?walkLooks.fields[0][2][game.outfit[0]]:0xffc49d
        for(const s of sides){
          const [u,v]=wheelGrip(s),x=u+s*.144*(1-reach),y=v-.361*(1-reach)
          // Keep each cuff behind its wrist as the wheel turns.
          const roll=b.helm*.96
          const elbow=[s*.265*cos(roll)+.36*sin(roll),s*.265*sin(roll)-.36*cos(roll),-.284]
          sleeve(elbow,[x,y-.025,-.032])
          oval(x,y,-.019,.042,.053,.032,skin,12,8)
          for(let j=-1;j<=1;j++)oval(x+s*(.017-.008*j),y+.019*j,.003,.023,.014,.026,skin,10,6)
          oval(x-s*.028,y+.021,-.018,.019,.032,.018,skin,10,6)
        }
      }
    })
  })
}

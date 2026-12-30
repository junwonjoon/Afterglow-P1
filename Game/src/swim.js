// A swimmer stays on the surface. The depth thresholds are measured from
// mean water, so a passing wave never changes the active controls.
const WADE_OUT=-1.13,WADE_IN=-1.02
const wideChart=(x,z)=>x<10||x>310||z<3||z>260
// Trace contours on the finished island once, using the same triangles
// as swimming. The offshore chart has a variable scale, the town map
// keeps its hand-drawn shop names and small details.
function islandRing(height){
  const points=[]
  for(let i=0;i<=416;i++){
    const s=sin(TAU*i/416),c=cos(TAU*i/416)
    let lo=0,hi=300
    for(let j=0;j<13;j++){
      const d=(lo+hi)*.5
      if(heightAt(160+d*s,89+d*c,true)>height)lo=d
      else hi=d
    }
    points.push([160+lo*s,89+lo*c])
  }
  return points
}
function waterContact(x,z,force){
  if(prefs.reduced)return
  footWater.push({x,z,t:game.age,force,seed:gait.beats+gait.landings*3+gait.strokes})
  if(footWater.length>4)footWater.shift()
}
function wetLanding(){
  const g=gait
  g.swimming=true;g.stroke=0;g.phase=.56
  g.last={kind:'splash',material:'water',at:game.age}
  for(const side of sides){
    const a=eye.yaw+side*.69
    waterContact(eye.x+.48*sin(a),eye.z+.48*cos(a),1.31)
  }
  audio?.swim?.('enter',1)
}
function swimStep(metres){
  const g=gait
  if(!g.swimming){
    g.swimming=true;g.stroke=0
    // The last wading step becomes the first pull.
    g.weight=0;g.phase=.56
  }
  g.climb=0
  const before=g.stroke
  g.stroke=fract(before+metres/lerp(1.94,2.38,g.run))
  if(before<.32&&g.stroke>=.32){
    g.strokes++
    for(const side of sides){
      const a=eye.yaw+side*.46
      waterContact(eye.x+.643*sin(a),eye.z+.643*cos(a),.56+.23*g.run)
    }
    audio?.swim?.('pull',g.run)
  }
}
function floatView(g,k){
  const t=game.tide,f=g.weight,gentle=waterAt(eye.x,eye.z)*.28
  const lift=sin(TAU*(g.stroke-.125))
  g.rise=k*(gentle+.018*sin(t*1.38)+.027*lift*f)
  g.forward=k*.035*cos(g.stroke*TAU)*f;g.across=0
  g.roll=k*.0051*sin(t*1.11)
  g.pitch=k*(.0037*sin(t*1.49)-.0063*lift*f)
  g.widen=k*g.run*.025
  eye.y=g.sole+1.6+g.rise
}
// A stopped launch doubles as a swimming platform. Choose clear water
// on the side the player is looking at, then try the opposite side.
function canLeaveBoat(){
  const b=skiff
  if(!game.sailing||game.fishing||b.transfer||abs(b.speed)>.09||abs(b.turn)>.06||directionHeld())return null
  if(BERTHS.some(d=>dist(b.x,b.z,d.x,d.z)<3.47))return null
  const side=sin(eye.yaw-b.yaw)<0?-1:1
  const u=ridingAlong()?BOAT_SEATS[boatSlot()][1]:0
  for(const s of [side,-side]){
    const x=b.x+cos(b.yaw)*s*1.94+sin(b.yaw)*u,z=b.z-sin(b.yaw)*s*1.94+cos(b.yaw)*u
    if(heightAt(x,z)<WADE_OUT&&blankWater(x,z,.39)&&hasClearance(x,z)){
      return {x,z}
    }
  }
  return null
}
function leaveBoat(){
  const p=canLeaveBoat()
  if(!p)return
  if(!ridingAlong())stopSkiff()
  skiff.transfer={jump:p,x:eye.x,y:eye.y,z:eye.z,step:0}
  held.clear();touchWalk()
}
function swimAt(x,z){
  game.sailing=false;game.voyage=null
  Object.assign(eye,{x,z,foot:FLOAT_FLOOR,lift:1.6,y:FLOAT_FLOOR+1.6})
  settleStride();held.clear()
}
function boatDive(a,t){
  const f=prefs.reduced?1:clamp(t/.93)
  eye.x=lerp(a.x,a.jump.x,smooth(f));eye.z=lerp(a.z,a.jump.z,smooth(f))
  eye.y=lerp(a.y,FLOAT_FLOOR+1.6,f)+2.25*f*(1-f)
  eye.lift=lerp(ridingAlong()?1.14:1.295,1.6,f)
  if(f===1){
    if(!ridingAlong())skiff.anchored=true
    skiff.transfer=null
    swimAt(a.jump.x,a.jump.z);wetLanding()
    game.party?.command('unboard')
    remember()
  }
}
function waterAction(){
  if(gait.crossing||eye.foot>-.1||game.sailing||game.fishing||game.ride||game.seat)return null
  // The yellow landing remains useful even when the boat is elsewhere.
  for(const d of BERTHS){
    const x=(d.landX+d.x)*.5,z=(d.landZ+d.z)*.5
    if(interest(d.landX,d.landZ,2.72)&&near(x,z)<1.32){
      return {id:'ladder',label:tr('ladder'),act(){
        held.clear();touchWalk()
        gait.crossing={d,t:0,x:eye.x,y:eye.y,z:eye.z}
        audio?.swim?.('lift',.4)
      }}
    }
  }
  if(interest(skiff.x,skiff.z,3.73)&&hullGap(eye.x,eye.z,skiff.x,skiff.z,skiff.yaw,.781)<1.41)
    return {id:'sail',label:tr('reboard'),act:boardSkiff}
  return null
}
function climbLanding(dt){
  const a=gait.crossing,{d}=a,t=a.t+=dt
  // Rise on the water side of the ladder before stepping over its lip.
  const h=prefs.reduced?1:step(0,.97,t),f=prefs.reduced?1:step(.73,1.34,t)
  eye.x=lerp(a.x,d.landX,f);eye.z=lerp(a.z,d.landZ,f)
  eye.y=lerp(a.y,3.64,h)+.077*sin(PI*f)
  if(f===1){
    eye.foot=2.04;eye.lift=1.6;held.clear();settleStride();touchWalk();remember()
  }
}
function savedSwim(){
  return {v:2,x:eye.x,z:eye.z,yaw:wrap(eye.yaw),pitch:eye.pitch,
    anchor:skiff.anchored?[skiff.x,skiff.z,skiff.yaw]:null}
}
function resumeSwim(d){
  const {x,z,yaw,pitch,anchor}=d
  const valid=[x,z,pitch,yaw].every(Number.isFinite)&&abs(yaw)<=PI+.01&&abs(pitch)<=1.45&&
    max(abs(x),abs(z))<1e7&&heightAt(x,z)<=WADE_IN&&hasClearance(x,z,FLOAT_FLOOR+.205)
  if(!valid){stepOnPier(skiff.dock);return}
  moorAt(skiff.dock)
  const hasAnchor=Array.isArray(anchor)&&anchor.length===3&&anchor.every(Number.isFinite)&&abs(anchor[2])<=PI+.01&&
    max(abs(anchor[0]),abs(anchor[1]))<1e7
  // On reload the passing boat has a fresh phase. Clear both saved poses
  // before validating the skiff, even if the swimmer is far from it.
  if(hasAnchor)clearFerry(anchor[0],anchor[1])
  clearFerry(x,z)
  if(hasAnchor&&hullClear(...anchor)){
    Object.assign(skiff,{x:anchor[0],z:anchor[1],yaw:anchor[2],anchored:true})
  }
  if(boatContact(x,z)<-.001){stepOnPier(skiff.dock);return}
  swimAt(x,z);eye.yaw=yaw;eye.pitch=pitch
}
// Two hands reach forward, turn outwards on the pull and recover under
// the surface. Keep them in world depth behind the bow and the pier.
function swimArms(){
  if(gait.crossing)return
  const g=gait
  if(!g.swimming||g.air||prefs.reduced||g.weight<.05||eye.pitch>.12)return
  const a=g.stroke*TAU
  const reach=.5-.5*cos(a+.96),out=.5-.5*cos(a-1.14)
  const d=.207+.363*reach,h=.07-.144*out-.104*(1-g.weight)
  if(h<-.085)return
  pose(eye.x,0,eye.z,eye.yaw,()=>{
    for(const side of sides){
      const x=side*(.098+.282*out)
      const wrist=[x,h,d],elbow=[side*(.279+.159*out),h-.146,d-.265]
      tube([side*.213,-.14,-.118],elbow,.063,0xf4ae85,12,.046)
      tube(elbow,wrist,.045,0xffba91,14,.027)
      pose(...wrist,side*(out-.21),()=>openHand(.21,.41,side),PI/2+.055-.172*out,side*.092)
    }
  })
}

// Vehicle coordinates. The sill, aisle, seats and sliding doors all live
// in this frame, including on the coast's sloped track.
const carDoors=sides.flatMap(a=>sides.map(s=>a*carOffset+s*3.333))
const upholstery=0x498984,trimBlue=0x344b58
const varnish=crop(PLANKS,.02,.412,.96,.15)
// The jambs and the header meet the back of the sliding leaves. The
// leaves overlap the jambs in width, clear of the adjacent window bars.
const DOOR_HALF=.55,DOOR_BACK=1.443,DOOR_TOP=2.928
function slidingDoors(side,leaf){
  const width=DOOR_HALF+.024,seal=.012,low=1.538,high=2.652
  const left=.074,right=.48,depth=.06
  for(const pos of carDoors){
    const u=pos+leaf*(left+right)/2
    // Measure from the meeting edge so the rubber strips touch at rest
    // and travel with their own leaves when the platform side opens.
    function piece(a,b,bottom,top,color=0x387877,d=depth){
      box(pos+leaf*(a+b)/2,(bottom+top)/2,side*(DOOR_BACK+d/2),b-a,top-bottom,d,color)
    }
    piece(0,seal,DOOR_SILL,DOOR_TOP,trimBlue,.064)
    piece(seal,width,DOOR_SILL,low)
    piece(seal,width,high,DOOR_TOP)
    piece(seal,left,low,high)
    piece(right,width,low,high)
    box(u,1.232,side*(DOOR_BACK-.004),.326,.049,.016,0xffe1a6)
    // Recess the pane 2 mm into its surround on all four edges.
    panel([u,(low+high)/2,side*(DOOR_BACK+depth/2)],
      [(right-left)/2+.002,0,0],[0,(high-low)/2+.002,0],WHITE,CABIN,[0,0,side])
  }
}
function commuter(x,complete=true){
  pose(x,railway(x),TRACK,0,()=>{
    for(const a of sides)pose(a*carOffset,0,0,0,()=>{
      box(0,DOOR_SILL-.055,0,12.877,.11,2.833,trimBlue)
      box(0,.314,0,4.576,.246,1.926,0x333a48)
      for(const j of sides){
        box(j*bogieCentre,.375,0,2.68,.238,1.796,0x222a3c)
        for(const s of sides){
          box(j*bogieCentre,.414,s*.957,2.127,.16,.173,0x384154)
          box(j*bogieCentre,.327,s*.948,.9,.108,.204,0x252b3c)
          for(const k of sides){
            box(j*bogieCentre+k*axlePitch,WHEEL_Y,s*.926,.357,.206,.19,0x303746)
            tube([j*bogieCentre+k*axlePitch,WHEEL_Y,s*.979],[j*bogieCentre+k*axlePitch,WHEEL_Y,s*1.065],.086,0x666876,10)
          }
        }
      }
      box(0,3.089,0,12.94,.322,2.86,0x789298)
      box(0,3.291,0,11.86,.17,2.272,0xa5afb3)
      box(0,3.469,0,2.479,.226,1.334,0x75878b)
      for(const s of sides){
        const z=1.347*s
        for(const [u,w] of [[-5.147,2.511],[0,5.554],[5.147,2.511]]){
          box(u,.85,z,w,.616,.12,0x2a807b)
          box(u,1.304,z,w,.292,.119,0xffefcc)
          box(u,1.277,1.417*s,w,.075,.026,0x49a6a3)
          box(u,2.79,z,w,.276,.119,0xffefcc)
        }
        for(let i=-5;i<=5;i++){
          const u=i*1.111
          if(abs(i)===3){
            box(u,DOOR_SILL-.02,s*1.467,1.123,.04,.101,0xe7ded1)
            const depth=.176,jamb=.054,frameZ=s*(DOOR_BACK-depth/2)
            for(const d of sides)box(u+d*(DOOR_HALF+jamb/2),(DOOR_SILL+DOOR_TOP)/2,frameZ,
              jamb,DOOR_TOP-DOOR_SILL,depth,trimBlue)
            box(u,DOOR_TOP-.024,frameZ,DOOR_HALF*2,.048,depth,trimBlue)
            continue
          }
          for(const d of sides)box(u+.511*d,2.052,z,.088,1.205,.151,trimBlue)
          box(u,1.479,z,.94,.058,.151,trimBlue)
          box(u,2.622,z,.94,.065,.151,trimBlue)
          box(u,2.314,z,.94,.039,.119,0x546570)
          panel([u,2.048,z],[.47,0,0],[0,.543,0],WHITE,CABIN,[0,0,s])
        }
        for(const d of sides)box(6.249*d,2.051,z,.299,1.205,.12,0xffefcc)
        // Driver's windows. The opposite end opens onto the gangway.
        box(a*6.387,2.141,s*1.226,.121,1.135,.24,trimBlue)
        panel([a*6.387,2.141,s*.616],[0,0,.495],[0,.569,0],WHITE,CABIN,[a,0,0])
        box(a*6.493,1.03,s*1.003,.109,.192,.271,a===1?0xffe5c5:0xd35c44,GLOW)
        box(-a*6.396,1.731,.993*s,.064,2.383,.68,0xffedc2)
      }
      box(a*6.386,.865,0,.123,.646,2.812,0x2a807b)
      box(a*6.386,1.383,0,.123,.39,2.81,0xffefcc)
      box(a*6.386,2.817,0,.123,.223,2.81,0xffefcc)
      box(a*6.39,2.142,0,.131,1.132,.256,trimBlue)
      box(-a*6.396,2.792,0,.065,.275,1.31,0xffedc2)
      if(complete)passengerRoom(a)
    })
    box(0,DOOR_SILL-.041,0,.488,.082,1.36,0x56606c)
    box(0,2.776,0,.569,.244,1.355,0x464651)
    for(const s of sides){
      box(0,1.6,.741*s,.564,2.12,.144,0x474d58)
      for(let i=-2;i<=2;i++)box(i*.105,1.605,.817*s,.048,2.11,.068,0x333a47)
    }
    if(complete)for(const {side,leaf} of doorLeaves)slidingDoors(side,leaf)
  },0,RAIL_ROLL)
}
// Old varnished timber, sea-green cushions, reading lights and hanging
// straps. An unbroken aisle connects the two saloons.
function passengerRoom(a){
  const wood=0xecc69f,steel=0xb4c4bf
  const floorTex=crop(PLANKS,.03,.03,.94,.915)
  for(let i=-2;i<=2;i++)panel([i*2.57,DOOR_SILL+.002,0],[1.285,0,0],[0,0,1.293],
    0xf1ceae,floorTex,Y,[.72,.72,1,1])
  box(0,2.913,0,12.736,.027,2.616,0xf7efd5)
  for(const s of sides){
    box(0,2.84,s*1.178,12.718,.12,.217,0xe6d6b7)
    for(const i of [-1,0,1]){
      box(i*4.053,2.876,s*.429,3.44,.047,.168,0x999889)
      box(i*4.053,2.839,s*.429,3.369,.032,.118,0xffe9bd,BORE_LIGHT)
      const x=i*5.073,n=i?4:10,w=n*.507
      box(x,.739,s*(i?.866:.988),w,.387,i?.782:.538,0x574c46)
      box(x,.927,s*1.006,w+.03,.073,.563,wood,varnish)
      // Dark backing under the gaps in the upholstered bench.
      box(x,1.212,s*1.255,w,.43,.035,0x305951)
      box(x,1.448,s*1.209,w+.046,.081,.158,wood,varnish)
      box(x,2.719,s*1.21,w+.053,.105,.165,wood,varnish)
      for(let j=0;j<n;j++){
        const p=x+.507*(j-(n-1)/2),c=j%2?upholstery:0x4c8d87
        box(p,.995,s*.985,.504,.109,.516,c)
        pose(p,1.222,s*1.15,0,()=>box(0,0,0,.504,.427,.117,c),s*.134)
        box(p,1.354,s*1.091,.5,.021,.02,0x86b5a7)
      }
      for(const k of sides){
        const b=x+k*(w*.5+.052)
        cyl(b,1.77,s*.72,.022,1.9,steel,7)
        box(b,.982,s*.966,.067,.826,.531,0xd3c6a8)
        box(b,1.404,s*.966,.076,.046,.564,wood,varnish)
        beam([b,2.707,s*.711],[b,2.707,s*1.256],.045,.05,steel)
      }
      for(let j=0;j<3;j++)box(x,2.726,s*(.838+.132*j),w+.078,.029,.049,steel)
    }
    tube([-6.243,2.707,s*.719],[6.243,2.707,s*.719],.028,steel,7)
    for(let j=-5;j<=5;j++){
      if(abs(j)===3)continue
      const u=j*1.111,z=s*.708
      box(u,2.583,z,.045,.242,.028,0x704d45)
      for(let k=0;k<8;k++){
        const p=n=>[u+.087*cos(n*PI/4),2.391+.087*sin(n*PI/4),z]
        beam(p(k),p(k+1),.023,.024,0xffe2b1)
      }
    }
    box(-a*6.341,1.595,s*.661,.097,2.108,.094,trimBlue)
    box(0,DOOR_SILL+.005,s*.531,12.694,.006,.026,0xe7b674)
  }
  box(a*6.14,1.427,0,.44,.184,2.543,wood,varnish)
  box(-a*6.355,2.684,0,.101,.078,1.417,trimBlue)
}
// Both bores are lined from the portal inward. Ease the small difference
// in lamp spacing into the covered section so the two rows meet in phase.
function cabinTunnel(train,out){
  const {x,hill}=train,d=boreDepth(x,hill)
  const sign=x>(hill?HILL_STOP:TRAIN_STOP)?1:-1
  const span=LINK_DEPTH-lampStart
  const offset=span-round(span/lampPitch)*lampPitch
  out[0]=d
  out[1]=sign*(d-lampStart-offset*step(12,LINK_DEPTH-3,d))
  out[2]=railLevel(x,hill)
  out[3]=lampPitch
  return out
}
// Only the passenger is expressed in carriage coordinates. The tracks,
// adjacent platforms, the weather and the world clock stay in world space.
const bySummit=(x,z)=>abs(x-HILL_STOP)<=16.2&&z>=HILL_TRACK+1.54&&z<=18.55
const stopName=hill=>placeLabel(hill?HILL_PLACE:4)
const nearestDoor=u=>carDoors.reduce((a,b)=>abs(b-u)<abs(a-u)?b:a)
const openDoors=train=>train.stopped&&train.doors>=.97
function onTrainLane(train,u,v){
  const a=train.hill?0:RAIL_ROLL,c=cos(a),s=sin(a)
  return [train.x+c*u-s*DOOR_SILL,railLevel(train.x,train.hill)+s*u+c*DOOR_SILL,trackZ(train.hill)+v]
}
// The platform edge is the shared boundary of the two coordinate systems.
// A foot crossing it keeps its exact position, stride, direction and input.
const AISLE=.368,DOOR_ROOM=DOOR_HALF-BODY,INSIDE_WALL=1.10
const platformSide=train=>train.hill?1:-1
const inDoorway=u=>abs(u-nearestDoor(u))<=DOOR_ROOM+1e-7
const onSill=()=>game.ride&&abs(game.ride.v)>INSIDE_WALL
function crossPlatform(x,z,sole){
  const t=actors?.train
  if(!t||abs(x-t.x)>=NOSE||abs(z-trackZ(t.hill))>=PLATFORM_GAP)return
  const side=platformSide(t),rail=trackZ(t.hill)
  if((eye.z-rail)*side<PLATFORM_GAP||!(t.hill?hillPlatform:onPlatform)(eye.x,eye.z)||
     abs(sole-railLevel(x,t.hill)-DOOR_SILL)>.20)return
  // Do not drop onto the railway in the narrow gap beside a closed door.
  if(!openDoors(t)||gait.air||gait.platform?.roof||game.seat)return -1
  const a=t.hill?0:RAIL_ROLL,u=(x-t.x+sin(a)*DOOR_SILL)/cos(a)
  if(!inDoorway(u))return -1
  game.ride={from:t.hill,u,v:z-rail,sitting:false,departed:false}
  const metres=hypot(x-eye.x,z-eye.z)
  eye.x=x;eye.z=z;eye.foot=gait.sole=onTrainLane(t,u,z-rail)[1]
  gait.platform=null;gait.pad=0
  touchWalk();remember()
  return metres
}
function walkCarriage(dx,dz){
  const r=game.ride,t=actors.train
  if(r.sitting||r.adjust)return 0
  const side=platformSide(t),door=nearestDoor(r.u)
  let u=clamp(r.u+dx,-12.34,12.34),v=r.v+dz
  if(abs(r.v)>AISLE){
    // Slide along the jamb instead of stepping sideways through a seat.
    u=clamp(u,door-DOOR_ROOM,door+DOOR_ROOM)
  }
  const space=inDoorway(u)?INSIDE_WALL:AISLE
  const platform=openDoors(t)&&inDoorway(u)
  v=side*clamp(side*v,-space,platform?PLATFORM_GAP+.05:space)
  const [x,y,z]=onTrainLane(t,u,v),leaving=side*v>=PLATFORM_GAP
  if(leaving&&(!(t.hill?hillPlatform:onPlatform)(x,z)||!hasClearance(x,z,y+.205)||!canWalk(x,z,y)))return 0
  const metres=hypot(u-r.u,v-r.v)
  r.u=u;r.v=v
  eye.x=x;eye.z=z;eye.foot=gait.sole=y
  if(leaving){
    game.ride=game.trip=null
    touchWalk();remember()
  }
  return metres
}
function cushionAt(u){
  const centre=carOffset*(u<0?-1:1)
  const pane=round((u-centre)/1.111)
  // There is a door at pane 3 on either side of each centre bench.
  // A walker near a cab or the gangway can use the short end benches.
  const n=abs(pane)===3?(abs(u-centre)>3.333?4:2)*Math.sign(pane):clamp(pane,-5,5)
  return centre+n*1.111
}
// Nine usable panes on each side of both cars. The host reserves indices,
// never arbitrary offsets that could place a friend inside a door.
function cushionSlot(i){
  const pane=[-5,-4,-2,-1,0,1,2,4,5][i%9]
  return {u:(i<18?-1:1)*carOffset+pane*1.111,side:floor(i/9)%2?1:-1}
}
function trainSeat(standOnly=false,assigned){
  const r=game.ride
  if(!r||onSill()||r.adjust||standOnly&&!r.sitting)return
  const side=assigned?.side??(cos(eye.yaw)>=0?-1:1)
  if(game.party&&assigned===undefined){
    if(r.sitting)return game.party.command('stand')
    return game.party.command('cushion',side)
  }
  // Seat backs are aligned with the nine panes. Take the nearest cushion,
  // facing the side the passenger was already looking toward.
  const u=r.sitting?r.u:(assigned?.u??cushionAt(r.u))
  const v=r.sitting?0:side*.906
  r.adjust={time:0,start:r.u,lateral:r.v,u,v,lift:eye.lift,toward:eye.yaw,
    yaw:side<0?0:PI,pitch:eye.pitch}
  r.sitting=!r.sitting
  held.clear();settleStride();remember();refreshHud(true)
}
function toPlatform(hill,u){
  const side=hill?1:-1
  const [x,,z]=onTrainLane({hill,x:hill?HILL_STOP:TRAIN_STOP},u,side*2.47)
  game.ride=game.trip=null
  eye.x=x;eye.z=z;eye.foot=heightAt(x,z);eye.lift=1.6;eye.y=eye.foot+eye.lift
  held.clear();settleStride();touchWalk()
  if(game.phase==='walking')remember()
}
function followCarriage(dt){
  const r=game.ride,train=actors.train
  if(!train.stopped||train.hill!==r.from)r.departed=true
  if(r.adjust){
    const a=r.adjust,approach=r.sitting&&abs(a.lateral)>AISLE?.3:0
    const t=prefs.reduced?1:clamp((a.time+=dt)/(.42+.26*abs(a.start-a.u)+approach))
    const sit=step(approach,1,t),cross=r.sitting?step(.48,1,sit):smooth(t)
    // Clear the end of a bench before moving sideways to a cushion.
    r.u=lerp(a.start,a.u,step(0,.52,sit))
    r.v=lerp(approach?a.lateral*(1-step(0,approach,t)):a.lateral,a.v,cross)
    eye.lift=lerp(a.lift,r.sitting?1.19:1.6,cross)
    if(r.sitting&&!a.free){
      eye.yaw=wrap(a.toward+wrap(a.yaw-a.toward)*smooth(t))
      eye.pitch=lerp(a.pitch,-.025,smooth(t))
    }
    if(t>=1)r.adjust=null
  }
  const [x,y,z]=onTrainLane(train,r.u,r.v)
  eye.x=x;eye.foot=gait.sole=y;eye.z=z
  headMotion(dt)
}
function savedPassage(){
  const r=game.ride
  if(!r)return game.trip
  const a=r.adjust
  return {version:1,from:r.from,departed:r.departed,phase:actors.train.cycle,
    u:a?.u??r.u,v:a?.v??r.v,sitting:r.sitting,
    yaw:eye.yaw,pitch:eye.pitch}
}
function resumePassage(data){
  const {version,from,departed,phase,u,v,sitting,yaw,pitch}=data
  game.trip=null
  const station=Number.isFinite(phase)?trainJourney(FIRST_STOP+phase,{}):null
  const standing=abs(v)<=AISLE||inDoorway(u)&&(abs(v)<=INSIDE_WALL||
    station&&openDoors(station)&&v*platformSide(station)>0&&abs(v)<PLATFORM_GAP)
  const valid=version===1&&typeof from==='boolean'&&typeof departed==='boolean'&&typeof sitting==='boolean'&&
    [phase,u,v,yaw,pitch].every(Number.isFinite)&&phase>=0&&phase<TRAIN_PERIOD&&
    abs(u)<=12.34&&abs(yaw)<PI+.01&&abs(pitch)<=1.45&&
    (sitting?abs(abs(v)-.906)<.001&&abs(u-cushionAt(u))<.001:standing)
  if(!valid){
    toPlatform(from===true,carDoors[1]);eye.yaw=from===true?PI:0
    return
  }
  const t=FIRST_STOP+phase,train=actors.train
  Object.assign(train,{delay:game.age-t,pace:1,yielding:false})
  trainJourney(t,train)
  game.ride={from,departed,u,v,sitting}
  Object.assign(eye,{yaw,pitch,lift:sitting?1.19:1.6})
  settleStride();followCarriage(0)
}

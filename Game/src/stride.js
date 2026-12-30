// Walking, running and jumping use one ground contact clock. Only distance
// actually travelled advances it, so holding a key into a wall stays quiet.
const gait={
  swimming:false,crossing:null,stroke:0,strokes:0,platform:null,upTo:null,takeoff:null,brush:0,rustles:0,phase:.56,side:-1,beats:0,jumps:0,landings:0,weight:0,run:0,speed:0,
  vx:0,vz:0,climb:0,sole:0,pad:0,air:false,altitude:0,vy:0,landAge:10,impact:0,
  rise:0,across:0,forward:0,pitch:0,roll:0,widen:0,rest:0,last:null
}
const footWater=[]
function settleStride(){
  gait.weight=gait.run=gait.speed=gait.vx=gait.vz=gait.climb=0
  eye.foot=max(FLOAT_FLOOR,eye.foot)
  gait.crossing=null
  gait.swimming=eye.foot<=WADE_OUT;gait.stroke=0
  gait.sole=eye.foot;gait.pad=0;gait.phase=.56;gait.platform=null;gait.brush=0;gait.upTo=gait.takeoff=null
  gait.rise=gait.across=gait.forward=gait.pitch=gait.roll=gait.widen=gait.rest=0
  gait.air=false;gait.landAge=10;gait.vy=gait.altitude=gait.impact=0
  eye.moving=false
}
function directionHeld(){
  return held.has('KeyW')!==held.has('KeyS')||held.has('KeyA')!==held.has('KeyD')
}
function runningHeld(){
  return held.has('ShiftLeft')||held.has('ShiftRight')
}
// Same two wave trains as the foamy edge in solid.glsl.
function waterAt(x,z){
  return .135*sin(game.tide*1.29+x*.23+z*.594)+.067*sin(game.tide*1.88+z*.87+x*.74)
}
function surfaceAt(x,z,y=heightAt(x,z)){
  if(roomAt(x,z))return 'wood'
  if(onPlatform(x,z)||hillPlatform(x,z))return 'stone'
  if(onRails(x,z)&&abs(y-trackFloor(x,z))<.01)return 'wood'
  if(treadAt(x,z)>=y)return 'stone'
  if(onPier(x,z)||isDeck(x,z)&&!underDeck(x,z,y))return 'wood'
  if(onQuay(x,z))return 'stone'
  if(y<.36&&y<waterAt(x,z)+.059)return 'water'
  if(laneValue(x,z)>.5)return 'stone'
  if(groundAttribute(fields.sand,x,z)>.48)return 'sand'
  return groundAttribute(fields.edge,x,z)>.012?'grass':'stone'
}
function imprint(x,z,side,yaw){
  const y=heightAt(x,z)
  footprints.push({x,z,y:y+.014,yaw:yaw+side*.072,age:game.age,side,washed:null})
  if(footprints.length>48)footprints.shift()
}
function footContact(kind,force){
  const g=gait,isStep=kind==='step',land=kind==='land'
  if(isStep){g.side*=-1;g.beats++}
  const side=isStep?g.side:0,c=cos(eye.yaw),s=sin(eye.yaw)
  const leftRight=side*(.106-.037*g.run)
  const x=eye.x+c*leftRight,z=eye.z-s*leftRight
  // The shoe offset may hang a few centimetres over the edge. It still
  // strikes the deck, not the water two metres below the player's feet.
  const deck=onPier(eye.x,eye.z)||isDeck(eye.x,eye.z)&&!underDeck(eye.x,eye.z,g.sole)
  const material=game.ride?'wood':g.platform?.material||(deck?'wood':onQuay(eye.x,eye.z)?'stone':surfaceAt(x,z,g.sole))
  const underpass=abs(z-TRACK)<3.2&&g.sole<railway(x)-2.6
  const hit={kind,material,side,force,run:g.run,grade:g.climb,underpass,at:game.age}
  if(kind==='push'&&g.last&&game.age-g.last.at<.115)hit.force*=.44
  g.last=hit
  if(kind!=='push'&&(material==='sand'||material==='water')){
    if(land&&g.sole>-.26){
      for(const d of sides)imprint(x+c*.116*d+s*.042*d,z-s*.116*d+c*.042*d,d,eye.yaw)
    }else if(g.sole>-.26)imprint(x,z,side,eye.yaw)
    if(material==='water')waterContact(x,z,force)
  }
  audio?.step(hit)
}
// The soles remain above the local slope. Vertical speed is in world space,
// so running downhill has a longer flight than jumping up the same stairs.
function jump(){
  if(game.phase!=='walking'||game.hidden||game.seat||game.ride||gait.crossing)return
  if(game.sailing){leaveBoat();return}
  if(gait.swimming||gait.air||gait.landAge<.145)return
  cancelFishing()
  const g=gait
  if(!g.platform)g.sole=supportAt(eye.x,eye.z,eye.foot)
  g.jumps++;g.air=true;g.altitude=g.sole;g.takeoff=g.sole;g.upTo=null
  g.vy=4.71+.286*g.run+clamp(g.climb*g.speed*.36,-.21,.35)
  g.landAge=10
  if(!directionHeld()){g.vx=0;g.vz=0}
  footContact('push',.67+.18*g.run)
  refreshHud(true)
}
function useSeat(){
  if(game.sailing){
    if(ridingAlong()&&!game.fishing&&!skiff.transfer&&game.party.world.pilot===null)game.party.command('helm')
    return
  }
  if(game.seat){stand();return}
  const chair=nearestSeat()
  if(chair)sit(chair)
}
// Only a jump aimed into an exposed edge can catch it. Looking up from
// underneath, walking against a wall or falling past a roof cannot climb.
function catchEave(g){
  const speed=hypot(g.vx,g.vz)
  if(speed<.03||roomAt(eye.x,eye.z,g.sole))return
  const dx=g.vx/speed,dz=g.vz/speed,x=eye.x+.315*dx,z=eye.z+.315*dz
  const set=overheadCells.get(floor(x/8)*100+floor(z/8))
  if(!set)return
  let roof=null,lip=Infinity
  for(const p of set){
    if(!p.roof||p.y>g.takeoff+3.75)continue
    // A narrow porch roof can extend slightly under the next eave. Lean
    // out around that edge, never through the roof from the room below.
    const porch=g.platform?.tag==='awning'&&p.tag==='roof'
    if(tileAt(p,eye.x,eye.z,porch?-.425:0)>-Infinity)continue
    const y=tileAt(p,x,z)
    if(y<=g.takeoff+1.03||y>g.takeoff+4.24||y>=lip)continue
    if(ceilingAt(eye.x,eye.z,g.altitude,p)<y+eye.lift)continue
    lip=y;roof=p
  }
  if(!roof)return
  const rise=lip+.192-g.altitude
  if(rise<.1)return
  g.upTo={roof,start:g.altitude,rise,speed:max(0,g.vy),age:0,time:.373+rise*.137}
  g.takeoff=null
}
function clearEave(p,h){
  const a=eye.x-p.x,b=eye.z-p.z,u=a*p.c-b*p.s,v=a*p.s+b*p.c
  if(tileAt(p,eye.x,eye.z,EAVE_MARGIN)===-Infinity)return false
  const along=p.half-abs(u)<p.depth-abs(v)
  const d=min(1.4*h,EAVE_MARGIN+.014+(along?p.half-abs(u):p.depth-abs(v)))
  const du=along?Math.sign(u)*d:0,dv=along?0:Math.sign(v)*d
  move(du*p.c+dv*p.s,dv*p.c-du*p.s)
  return true
}
function flight(dt){
  const g=gait,gravity=10.45
  if(g.takeoff!==null&&g.vy>-.92&&directionHeld())catchEave(g)
  // On the low side of a retaining wall the coping can be above the
  // jump apex. A deliberate jump into a reachable ledge pulls the feet up
  // the remaining distance. This never triggers during a fall or at a house.
  if(g.takeoff!==null&&g.vy<1.62&&g.vy>-.84&&directionHeld()){
    const probe=platformAt(eye.x+g.vx*.052,eye.z+g.vz*.052,g.takeoff+1.96,g.altitude)
    const apex=g.altitude+sq(max(0,g.vy))*.5/gravity
    if(probe.y>apex-.012&&probe.ob&&(probe.ob.kind||probe.ob.tag==='garden wall')){
      const rise=probe.y+.087-g.altitude
      g.upTo={start:g.altitude,rise,speed:max(0,g.vy),age:0,time:.204+rise*.247}
      g.takeoff=null
    }
  }
  if(g.upTo){
    const lift=g.upTo
    const u=clamp((lift.age+=dt)/lift.time)
    g.altitude=lift.start+lift.rise*smooth(u)+lift.speed*lift.time*u*sq(1-u)
    g.vy=6*lift.rise*u*(1-u)/lift.time+lift.speed*(1-u)*(1-3*u)
    if(u===1)g.upTo=null
  }else{
    g.altitude+=dt*(g.vy-gravity*dt*.5)
    g.vy-=gravity*dt
  }
  // Allow for the low beams under the railway, including an approach from
  // outside the underpass. The timber footbridge above is a different floor.
  if(abs(eye.z-TRACK)<3&&g.sole<railway(eye.x)-1.4&&g.altitude<railway(eye.x)-1&&!isDeck(eye.x,eye.z)){
    const limit=railway(eye.x)-1.15-eye.lift
    const cap=max(g.sole,limit+max(0,abs(eye.z-TRACK)-2.05))
    if(g.altitude>cap){g.altitude=cap;g.vy=min(0,g.vy)}
  }
  // An uphill approach can leave only a few centimetres to a beam.
  // Apply the clearance from takeoff, including the first substep.
  if(g.altitude>g.sole){
    const headroom=max(g.sole,ceilingAt(eye.x,eye.z,g.altitude,g.upTo?.roof)-eye.lift)
    if(g.altitude>headroom){g.altitude=headroom;g.vy=min(0,g.vy)}
  }
  if(g.altitude<=g.sole+.00001){
    g.impact=clamp((g.sole-g.altitude)/max(.002,dt)*.036+abs(g.vy)*.244,.5,1.33)
    g.air=false;g.upTo=g.takeoff=null;g.landAge=0;g.altitude=g.sole;g.vy=0;g.pad=g.sole-eye.foot
    g.phase=.04;g.weight*=.28;g.landings++
    if(g.sole<=WADE_OUT)wetLanding()
    else footContact('land',.96+.32*g.impact)
  }
}
function trackStep(metres){
  const g=gait,pace=prefs.speed
  // A sprint lengthens the stride as well as increasing cadence. A small
  // repeatable variation keeps both feet in sync without a metronomic loop.
  const interval=lerp(.711*sqrt(pace/1.4),runSpeed()/2.93,g.run)
  const stride=interval*(1-.084*step(.075,.34,abs(g.climb)))*(.98+.04*hash(g.beats,39))
  g.phase+=metres/stride
  if(g.phase>=1){
    g.phase-=1
    const effort=clamp(g.speed/pace,.18,1)
    footContact('step',(.61+.35*effort+.145*g.run)*(g.side<0?.98:1.02))
  }
}
// Collision and camera look remain independent. The softened, centimetre-scale
// head movement never changes player position, aiming, or the saved view.
function headMotion(dt){
  const g=gait,k=prefs.reduced?0:prefs.motion*.01
  if(g.swimming&&!g.air)return floatView(g,k)
  const phase=g.phase*PI,beat=2*phase-.36
  const swing=g.weight*k,rock=sin(phase+.037)*g.side
  // One compression, with a peak at 65 ms and a flat return at 260 ms.
  // The normalised curve also bounds camera motion on a long drop.
  const u=clamp(g.landAge/.26)
  const land=u<1?k*min(1,g.impact/1.15)*(256/27)*u*(1-u)**3:0
  // Feet stand on the actual stone. Ease the small change in eye level
  // at each riser, keeping ballistic height independent of that smoothing.
  const lift=g.air?max(0,g.altitude-g.sole):0
  const tilt=g.air?k*step(0,.4,lift)*clamp(g.vy*.001,-.004,.004):0
  g.rise=lift-swing*(.031+.019*g.run)*(cos(beat)+.103*cos(beat*2))-.040*land
  g.across=swing*(.031+.008*g.run)*rock
  g.forward=swing*(.008+.012*g.run)*sin(beat)-land*.006
  g.pitch=-swing*(.0027+.0018*g.run)*cos(beat-.31)-.0026*land+tilt
  g.roll=-swing*(.0031+.0027*g.run)*rock
  g.widen=k*g.run*.056
  // A quiet, slightly asymmetric breath after the last step. No change
  // to the saved heading, feet, focal length or input coordinates.
  const still=!g.air&&!eye.moving&&g.landAge>.55&&g.weight<.05
  g.rest=lerp(g.rest,still?1:0,1-exp(-dt*(still?1.35:10)))
  const a=game.age*1.397+.17*sin(game.age*.414)
  const breath=k*g.rest*(game.seat?.76:1)
  g.rise+=breath*(.0056*sin(a)-.00082*sin(2*a))
  g.forward+=breath*.0026*sin(a-.53)
  g.pitch+=breath*.00063*sin(a-.34)
  const train=actors?.train
  if(k&&!g.air&&train?.speed){
    const jolt=k*max(railPulse(train,0),railPulse(train,1))
    if(jolt){
      const phase=(game.ride?train.distance:train.x)*TAU*.79
      const vibration=.76*sin(phase)+.24*sin(phase*1.57+.51)
      g.rise+=jolt*.0086*vibration
      g.across+=jolt*.0031*cos(phase)
      g.pitch+=jolt*.00168*sin(phase+.92)
      g.roll+=jolt*.00057*cos(phase*.73)
    }
  }
  eye.y=(g.air?g.sole:eye.foot+g.pad)+eye.lift+g.rise
}
function runSpeed(){return clamp(2.64+prefs.speed*.96,3.52,5.15)}
// Resolve a single footprint before committing its new support. A failed
// trial leaves both the camera and the previous contact completely intact.
function placeFoot(dx,dz){
  const g=gait,sole=g.air?g.altitude:g.sole
  const limit=sole+(g.air?.001:.205)
  let tx=eye.x+dx,tz=eye.z+dz
  if(actors?.passer)[tx,tz]=passNeighbour(tx,tz,sole)
  let [x,z]=resolve(tx,tz,BODY,limit)
  if(x!==tx||z!==tz){
    // A shoe can meet several faces at one corner. Only refine a step
    // that actually touched something. Never eject a landing player to
    // the outer edge of a sloping cap or an entire rounded boulder.
    const budget=(dx*dx+dz*dz)*1.04+1e-10
    for(let n=0;n<5;n++){
      if(sq(x-eye.x)+sq(z-eye.z)>budget)return -1
      const [u,v]=resolve(x,z,BODY,limit)
      if(sq(u-x)+sq(v-z)<1e-11)break
      if(n===4)return -1
      x=u;z=v
    }
    if(!hasClearance(x,z,limit,BODY-.00001))return -1
  }
  const crossing=crossPlatform(x,z,sole)
  if(crossing!==undefined)return crossing
  const y=walkFloor(x,z,sole,limit)
  if(max(sole,y)+eye.lift>bridgeCeiling(x,z,sole)){
    // If already caught at the outer lip, allow a retreat away from the
    // beam. Entry from below still requires full headroom.
    if(isDeck(x,z)||sole+eye.lift<=bridgeCeiling(eye.x,eye.z,sole)||
        abs(x-bridgeX(z))<=abs(eye.x-bridgeX(eye.z)))return -1
  }
  if(!canWalk(x,z,y)||rollingStock(x,z,sole))return -1
  if(y<0){
    const d=boatContact(x,z)
    if(d<BODY&&d<boatContact(eye.x,eye.z)-1e-7)return -1
  }
  // Approach a beam from the side without snapping the camera downward.
  const grip=g.upTo?.roof
  // A diagonal climb can move along a rising verge. Use the same padded
  // edge as the ceiling and do not slip below the tiles already reached.
  if(grip&&sole<tileAt(grip,x,z,EAVE_MARGIN)&&sole>=tileAt(grip,eye.x,eye.z,EAVE_MARGIN))return -1
  if((g.air||g.platform?.roof)&&sole+eye.lift>ceilingAt(x,z,limit,g.upTo?.roof)+.0001)return -1
  const surface=platformAt(x,z,limit,supportAt(x,z,y))
  if(surface.y-sole>.311||y-eye.foot>.22&&y>sole+.12)return -1
  if(!g.air&&g.sole-surface.y>.284){
    // Stepping off a wall starts a short fall from its actual height.
    g.air=true;g.upTo=g.takeoff=null;g.vy=0;g.altitude=g.sole
  }
  const dy=g.air?0:surface.y-g.sole
  if(!g.air&&(surface.ob?.roof||g.platform?.roof||roomAt(eye.x,eye.z)||roomAt(x,z)))g.pad+=eye.foot-y
  g.sole=surface.y;g.platform=surface.ob
  const metres=hypot(x-eye.x,z-eye.z,dy)
  // The abutment is a continuation of the rail bed. Looking down from
  // the cap must not ease the eye up from the pavement three metres below.
  eye.x=x;eye.z=z;eye.foot=surface.ob?.tag==='underpass'?surface.y:y
  return metres
}
// Keep tangential movement along the shore and the faces of the pier.
function slideFoot(dx,dz){
  if(eye.foot<0){
    const {x,z}=eye,e=.042
    const u=heightAt(x+e,z)-heightAt(x-e,z),v=heightAt(x,z+e)-heightAt(x,z-e)
    const n=u*u+v*v,d=u*dx+v*dz
    if(n>1e-8&&d<0){
      const a=dx-u*d/n,b=dz-v*d/n
      const along=hypot(a,b)
      if(along<.0001)return 0
      const inset=along*.003/sqrt(n)
      const shore=placeFoot(a+u*inset,b+v*inset)
      if(shore>=0)return shore
    }
  }
  // Piers, low beams and the village perimeter have straight boundaries.
  if(abs(dx)<1e-7||abs(dz)<1e-7)return 0
  const first=abs(dx)>=abs(dz)
  const a=first?placeFoot(dx,0):placeFoot(0,dz)
  if(a>0)return a
  return max(0,first?placeFoot(0,dz):placeFoot(dx,0))
}
function move(dx,dz){
  if(!game.ride&&!gait.platform)gait.sole=supportAt(eye.x,eye.z,eye.foot)
  const n=max(1,ceil(hypot(dx,dz)/.045))
  let travelled=0
  for(let i=0;i<n;i++){
    if(game.ride){travelled+=walkCarriage(dx/n,dz/n);continue}
    const result=placeFoot(dx/n,dz/n)
    travelled+=result>=0?result:slideFoot(dx/n,dz/n)
  }
  return travelled
}
function walking(dt){
  const key=s=>Number(held.has(s)),g=gait
  turn((key('ArrowRight')-key('ArrowLeft'))*dt*1.82,(key('ArrowUp')-key('ArrowDown'))*dt*1.24)
  const u=key('KeyD')-key('KeyA'),v=key('KeyW')-key('KeyS')
  if(game.sailing){sailing(dt,v,u);return}
  if(g.crossing){climbLanding(dt);return}
  const wants=(u!==0||v!==0)&&!game.party?.play?.locked&&!game.seat&&!game.ride?.sitting&&!game.ride?.adjust
  const s=sin(eye.yaw),c=cos(eye.yaw)
  if(!game.ride&&!g.platform)g.sole=game.seat?eye.foot:supportAt(eye.x,eye.z,eye.foot)
  // Substep steep slopes and airborne travel even in the 30 Hz mode.
  const n=max(1,ceil(dt*90)),h=dt/n
  for(let j=0;j<n;j++){
    g.landAge+=h
    if(!g.air){
      const jog=wants&&!game.ride&&runningHeld()&&g.speed>.18
      g.run=lerp(g.run,jog?1:0,1-exp(-h*(jog?6.4:9.8)))
      if(g.run<.0002)g.run=0
    }
    const pace=g.swimming?lerp(1.38,2.56,g.run):game.ride?min(prefs.speed,1.82):lerp(prefs.speed,runSpeed(),g.run)
    const scale=wants?pace/hypot(u,v):0
    let vx=(u*c+v*s)*scale,vz=(v*c-u*s)*scale
    if(g.swimming){
      const stroke=1+.102*sin(TAU*(g.stroke-.21))
      const drag=1-exp(-h*(wants?7.8:9.5))
      vx=lerp(g.vx,vx*stroke,drag);vz=lerp(g.vz,vz*stroke,drag)
    }
    if(g.air){
      const steer=1-exp(-h*(wants?4.45:1.81))
      g.vx=lerp(g.vx,vx,steer);g.vz=lerp(g.vz,vz,steer)
      const edge=g.upTo?.roof
      if(!edge||g.altitude>=tileAt(edge,eye.x,eye.z,EAVE_MARGIN)||!clearEave(edge,h))move(g.vx*h,g.vz*h)
      flight(h)
    }else if(wants||g.swimming&&hypot(vx,vz)>.02){
      const x=eye.x,z=eye.z,y=eye.foot,start=g.sole
      const ahead=game.ride||g.platform?.roof?y:walkFloor(x+vx*h,z+vz*h,start,start+.205)
      // A sheer edge isn't a walkable incline. Keep the tangential
      // component at walking pace and let the footprint test the edge.
      const k=abs(ahead-y)>.22?1:pace*h/hypot(pace*h,ahead-y)
      const metres=move(vx*k*h,vz*k*h)
      g.vx=(eye.x-x)/h;g.vz=(eye.z-z)/h
      g.speed=metres/h
      if(!g.air&&g.sole<=(g.swimming?WADE_IN:WADE_OUT))swimStep(metres)
      else{
        g.swimming=false
        if(g.speed>.035&&!g.air){
          g.climb=lerp(g.climb,(g.platform?.roof?g.sole-start:eye.foot-y)/metres,1-exp(-h*14))
          trackStep(metres)
        }
      }
    }else g.vx=g.vz=g.speed=g.climb=0
    if(!g.air)g.pad=lerp(g.pad,g.sole-eye.foot,1-exp(-h*(wants?10:19)))
    const strength=!g.air&&wants?step(.05,.9,g.speed/pace):0
    g.weight=lerp(g.weight,strength,1-exp(-h*(g.air?20:13)))
    if(strength===0&&g.weight<.001){g.weight=0;g.phase=.56}
  }
  eye.moving=wants&&g.speed>.035&&!g.air
  // Leaf contact is based on swept distance, so standing still in a
  // hydrangea or jumping cleanly over one makes no continuous noise.
  const speed=g.air?hypot(g.vx,g.vz):g.speed
  if(!g.swimming&&!game.ride&&!game.seat&&speed>.03){
    const touch=brushing(eye.x,eye.z,g.air?g.altitude:g.sole)
    if(touch.sound>.025&&g.brush<=.025)g.rustles++
    g.brush=touch.sound
    if(g.brush>.01)audio?.rustle(g.brush,speed,touch.side)
  }else g.brush=0
  if(game.ride)return // headMotion follows the train after it advances
  const a=seatShift
  if(a&&!prefs.reduced){
    const t=(game.age-a.at)/a.duration
    eye.lift=lerp(a.lift,game.seat?1.14:1.6,game.seat?step(.18,1,t):step(0,.81,t))
  }else eye.lift=lerp(eye.lift,game.seat?1.14:1.6,prefs.reduced?1:1-exp(-9*dt))
  headMotion(dt)
}

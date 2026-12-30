// A cast belongs to the pier or a stopped skiff. A glance never steers the line.
// All durations use active play seconds, including when daylight is held.
const CAST_TIME=1.24,BITE_TIME=3.65,REEL_TIME=1.16,CRADLE_TIME=2.24,RELEASE_TIME=1.12
function fishingAction(){
  const r=game.fishing
  if(!r){
    if(game.seat||game.ride||gait.air||directionHeld())return null
    if(game.sailing?!castAfloat():!onPier(eye.x,eye.z)||eye.z<231.75||cos(eye.yaw)<.48||abs(eye.foot-2.04)>.1)return null
    return {id:'cast',label:tr('cast'),act:()=>castLine()}
  }
  if(r.phase!=='bite'&&r.phase!=='wait'&&r.phase!=='cast')return null
  return {id:'reel',label:tr(r.phase==='bite'?'bite':'reel'),act(){
    if(directionHeld()||gait.air){cancelFishing();return}
    r.hook=fishingRig(r).float
    r.caught=r.phase==='bite'
    r.phase='reel';r.t=0
    audio?.reel?.(r.caught)
    if(r.caught)fishSplash(r.hook,.27,'tug')
  }}
}
function nextNibble(r){
  r.wait=4.8+5.4*hash(r.seed,3*r.attempt+817)
  const species=hash(r.seed,3*r.attempt+913)
  r.species=r.boat&&species<.35?'horseMackerel':species<(r.boat?.641:.5)?'mackerel':'bream'
}
function castLine(seed=floor(Math.random()*1e7)){
  const angle=game.sailing?eye.yaw:clamp(eye.yaw,-.48,.48)
  if(game.sailing&&!ridingAlong())stopSkiff()
  const r=game.fishing={x:eye.x,z:eye.z,yaw:angle,boat:game.sailing,seed,attempt:0,phase:'cast',t:0,
    yaw0:eye.yaw,pitch0:eye.pitch,free:false,range:9.61+1.48*hash(seed,708)}
  nextNibble(r)
  settleStride();touchWalk()
  audio?.swing?.()
}
function cancelFishing(completed=false){
  if(!game.fishing)return
  if(!completed)audio?.cancelLine?.()
  game.fishing=null;touchWalk()
}
const fishRing={x:0,z:0,start:-20,power:0}
function fishSplash(p,power,kind,ring=fishRing){
  Object.assign(ring,{x:p[0],z:p[2],start:game.tide,power})
  // The bite and reel cues belong to the angler holding this rod.
  if(ring===fishRing)audio?.splash?.(p,power,kind)
}
function updateFishing(dt){
  const r=game.fishing
  if(!r)return
  // Cancellation wins over a bite on this same tick. The movement code
  // consumes the original key press and can take a stride immediately.
  if(directionHeld()||gait.air||game.seat||game.ride){cancelFishing();return}
  r.t+=dt
  if(r.phase==='cast'){
    if(!r.free){
      const ease=prefs.reduced?1:step(0,.76,r.t)
      eye.yaw=lerp(r.yaw0,r.yaw,ease);eye.pitch=lerp(r.pitch0,-.253,ease)
    }
    if(r.t>=CAST_TIME){
      r.phase='wait';r.t-=CAST_TIME
      fishSplash(fishingRig(r).float,.19,'land')
    }
  }else if(r.phase==='wait'&&r.t>=r.wait){
    r.phase='bite';r.t-=r.wait
    fishSplash(fishingRig(r).float,.27,'bite')
  }else if(r.phase==='bite'&&r.t>=BITE_TIME){
    r.phase='wait';r.t-=BITE_TIME;r.attempt++;nextNibble(r)
  }else if(r.phase==='reel'&&r.t>=REEL_TIME){
    if(!r.caught){cancelFishing(true);return}
    r.phase='hold';r.t-=REEL_TIME
  }else if(r.phase==='hold'&&r.t>=CRADLE_TIME){
    r.phase='release';r.t-=CRADLE_TIME
  }else if(r.phase==='release'&&r.t>=RELEASE_TIME){
    fishSplash(fishingRig(r).fish,.24,'release');cancelFishing(true)
  }
}
function fishingRig(r){
  const t=r.t,s=sin(r.yaw),c=cos(r.yaw)
  const at=(x,y,z)=>[r.x+c*x+s*z,y,r.z-s*x+c*z]
  const cast=r.phase==='cast',pull=r.phase==='reel',caught=r.caught
  const back=cast?step(.05,.285,t)*step(.69,.29,t):0
  const reel=pull?clamp(t/REEL_TIME):0
  const show=r.phase==='hold'||r.phase==='release'
  const land=show?1:pull?step(.33,1,reel):0
  const twitch=r.phase==='bite'?step(0,.2,t)*step(BITE_TIME,BITE_TIME-.46,t)*(.64+.36*cos(t*9)):0
  const breeze=prefs.reduced?0:sin(game.tide*1.27)
  const ease=cast?step(0,.22,t):1
  const lift=(prefs.reduced?.36:1)*(back+.54*sin(reel*PI))
  const lower=step(.68,1,reel)
  const handsY=r.handsY??(r.boat?eye.y+.052:3.64)
  const hand=at(.298+(r.handsY?.095:.35)*land,handsY-.392+.089*lift-.28*land-.26*(1-ease)+breeze*.004,.565-.088*lift-(r.handsY?.14:0))
  const bend=.087+.09*twitch+.39*sin(reel*PI)
  const slope=.043+.79*lift-.048*twitch+.009*breeze-(r.boat?.114:.215)*lower
  const along=norm(sub(at(.565+.62*land+2.26*lower,slope*2.16,2.16-1.05*lower),at(0,0,0)))
  // A flexible rod curves down more under tension. Keep the arc length
  // constant as each section rotates, from the grip up to the last guide.
  const rod=[hand]
  for(let j=0;j<12;j++){
    const d=norm(add(along,[0,-bend*sq((j+.5)/12),0]))
    rod.push(add(rod[j],mul(d,.195)))
  }
  const tip=rod[12],drift=.076*sin(game.tide*.73)
  let float=at(drift-.206*twitch,0,r.range+.146*cos(game.tide*.55))
  float[1]=.63*waterAt(float[0],float[2])-.105*twitch
  if(cast){
    const f=step(.29,CAST_TIME,t)
    float=mix(tip,float,f)
    float[1]+=.848*sin(PI*f)
  }else if(pull||show){
    const f=show?1:smooth(reel)
    float=mix(r.hook,tip,f)
    float[1]+=.48*sin(PI*f)
  }
  const flight=RELEASE_TIME-.1
  const release=r.phase==='release'?clamp((t-.1)/flight):0
  // Let the wrist lead the release, without taking control of the view.
  const push=r.phase==='release'?step(.02,.21,t):0
  const palm=at(-.046,handsY-.174+.005*breeze+.036*push,.551+.073*push)
  const water=at(-.61,.01,5.46)
  water[1]=waterAt(water[0],water[2])
  let fish=null
  if(caught){
    fish=show?mix(palm,water,release):mix(r.hook,palm,smooth(reel))
    // Free flight keeps horizontal speed through the splash.
    fish[1]+=show?4.905*sq(flight)*release*(1-release):.706*sin(PI*reel)
  }
  // Draw to the mouth while lifting. The float rides the same taut
  // trace instead of flying up beside the fish on a separate trajectory.
  let end=add(float,[0,.083,0])
  if(pull&&caught){
    const {yaw,roll}=fishPose(r,0)
    end=add(fish,[.137*cos(yaw),.137*sin(roll),-.137*sin(yaw)])
  }
  const line=[],slack=pull&&caught?.014:.106*(1-.72*twitch)
  const sag=slack*hypot(...sub(tip,end))
  for(let i=0;i<=20;i++){
    const f=i/20,p=mix(tip,end,f)
    p[1]-=sag*f*(1-f)
    line.push(p)
  }
  if(pull&&caught){
    // Stop the float at the top guide as the leader comes to hand.
    const k=lerp(19.63,1.28,step(.09,.84,reel)),i=floor(k)
    float=add(mix(line[i],line[i+1],k-i),[0,-.064,0])
  }
  const hold=caught?(show?1-step(0,.6,release):step(.57,1,reel)):0
  return {tip,hand,along,rod,line,float,fish,palm,hold,land,twitch,release}
}

// In the same depth buffer as the pier and the water. The line is a
// narrow, feathered ribbon, so it reads against glints without sparkling
// on and off as a subpixel cylinder would.
const monoLine=rect(37,0,0,1,1)
function traceLine(points,view){
  let last
  for(let i=0;i<points.length;i++){
    const p=points[i],v=sub(p,view.eye)
    const tangent=sub(points[min(points.length-1,i+1)],points[max(0,i-1)])
    const width=max(.0033,dot(view.fw,v)*view.lens[1]*2.6/canvas.height)
    const across=mul(norm(cross(v,tangent)),width)
    const pair=[sub(p,across),add(p,across)]
    if(last)face([last[0],last[1],pair[1],pair[0]],0xfff5d8,monoLine,Y)
    last=pair
  }
}
function fishingRod(r,rig){
  const {rod,hand,along}=rig
  const brass=0xf2bc65,blue=0x263b4a
  pose(...hand,atan2(along[0],along[2]),()=>{
    tube([0,0,-.262],[0,0,.156],.0215,0xcd8744,12,.0162)
    for(const z of [-.238,-.212,-.144,.069,.144])cylBand(z,.023,.013,blue)
    function cylBand(z,r,w,color){
      tube([0,0,z-w/2],[0,0,z+w/2],r,color,12)
    }
    for(const z of [-.222,.086,.129])cylBand(z,.0201,.007,brass)
    if(!r.handsY)grip()
    function grip(){
      const wrist=[.044,-.021,-.041]
      sleeve([.293,-.292,-.318],wrist,[.35,-.39,-.362])
      oval(...wrist,.031,.031,.032,0xf9b996,12,8)
      // Fingers close around the cork. The thumb rests above the grip.
      oval(.026,-.009,-.006,.036,.038,.064,0xffbf98,12,8)
      for(let i=0;i<4;i++){
        const z=.035-.024*i,w=.0129-i*.0006
        const a=[.024,-.022,z-.009],b=[-.015,-.027,z],c=[-.023,.001,z+.001]
        tube(a,b,w,0xf9b18b,9,w*.98);oval(...b,w,w,w,0xf5aa87)
        tube(b,c,w*.98,0xffbc96,9,w*.91);oval(...c,w,.014,w*.92,0xffc19d)
      }
      pose(.008,.021,.019,-.26,()=>{
        oval(0,0,0,.016,.015,.057,0xffc5a2,13,8)
        oval(0,.013,.033,.009,.0026,.016,0xffdcc6)
      },.026)
    }
    // Small spinning reel below the foregrip.
    box(0,-.036,.101,.014,.063,.025,blue)
    oval(0,-.077,.094,.037,.036,.048,blue)
    cylBand(.178,.014,.037,brass)
    tube([0,-.077,.112],[0,-.077,.186],.038,0x517084,12,.037)
    for(const z of [.14,.18])tube([0,-.077,z],[0,-.077,z+.01],.042,brass,12)
    tube([-.058,-.079,.089],[.04,-.079,.089],.014,0x788d93,8)
    const phase=r.phase==='reel'?r.t*20:0
    const end=[-.064,-.071-.045*cos(phase),.092+.045*sin(phase)]
    tube([-.058,-.079,.089],end,.0069,brass,7)
    tube(end,add(end,[-.042,0,0]),.012,blue,9)
    if(r.handsY)rig.crank=world(add(end,[-.028,0,0]))
  },-asin(along[1]))
  for(let j=1;j<rod.length;j++){
    const a=rod[j-1],b=rod[j],w=.0134-(j-1)*.00079
    tube(a,b,w,j<8?0x83432f:blue,8,w-.00072)
    if(j%3===0){
      tube(mix(a,b,.84),b,w+.0012,brass,8)
      tube(mix(a,b,.89),mix(a,b,.953),w+.0016,blue,8)
    }
  }
}
function drawFloat(r,rig){
  const {float,twitch}=rig
  const bob=sin(game.tide*2.43)
  pose(...float,r.yaw,()=>{
    cyl(0,.142,0,.012,.316,0xfff0c2,8)
    oval(0,.053,0,.066,.089,.066,0xffe1b0,12,7)
    oval(0,.097,0,.063,.064,.063,0xf94e29,12,7)
    cyl(0,.063,0,.067,.022,0x344459,12)
    cyl(0,.247,0,.019,.134,0xff6636,9)
    cyl(0,.206,0,.020,.023,0xffefc8,8)
    oval(0,.323,0,.037,.052,.037,0xffc359,10,6,BORE_LIGHT)
  },.104*bob+.29*twitch,-.086*bob+.5*twitch)
}

function fishPose(r,release){
  const twitch=(prefs.reduced?.48:1)*sin(16*game.tide)*(.63+.37*cos(game.tide*7))
  const arc=release?1.69*step(0,.91,release):r.phase==='reel'?.31*(1-step(.35,.79,r.t)):0
  return {twitch,yaw:r.yaw+.063*twitch-arc,roll:.065*twitch-1.01*release}
}
// Cross sections are in metres. The darker back, narrow caudal peduncle,
// forked tail and the two bands of fins are visible from either shore.
function littleFish(r,rig){
  const gold=r.species==='horseMackerel',silver=r.species!=='bream',p=rig.fish
  const sea=gold?0x397774:silver?0x306686:0xc25f54,side=gold?0xcbd59a:silver?0x8ecace:0xffad86
  const fin=gold?0xe5b552:silver?0x426e86:0xc96047,lip=silver?0xb6c2be:0xf49277
  const {twitch,yaw,roll}=fishPose(r,rig.release)
  pose(...p,yaw,()=>{
    const h=silver?.041:.056,d=silver?.032:.037
    const width=x=>sqrt(max(0,1-sq((x-.016)/.128)))
    const bend=x=>twitch*.012*sq(min(0,x)/.124)
    const section=(x,t)=>[x,h*width(x)*cos(t),bend(x)+d*width(x)*sin(t)]
    const n=16,m=16
    for(let i=0;i<m;i++){
      const x=.016-.126*cos(i*PI/m),u=.016-.126*cos((i+1)*PI/m)
      for(let j=0;j<n;j++){
        const a=j*TAU/n,b=(j+1)*TAU/n,v=cos((a+b)/2)
        const col=v<0?mix(rgb(side),rgb(0xfff2d2),-v):mix(rgb(side),rgb(sea),v*v)
        const normal=norm([(x+u-.032)/.25,v,1.19*sin((a+b)/2)])
        face([section(x,a),section(u,a),section(u,b),section(x,b)],col,PLAIN,normal)
      }
    }
    oval(.139,-.004,0,.008,.008,.011,lip,8,5)
    const tail=bend(-.11)
    pose(-.099,0,tail,.36*twitch,()=>{
      for(const s of sides){
        const a=[-.005,0,0],c=[-.077,.046*s,0],e=[-.052,0,0]
        face([a,[-.034,.016*s,0],c,e],fin,PLAIN,Z)
        tube(a,c,.0032,side,6,.0012)
      }
    })
    for(const s of sides){
      const top=[-.012,h*.88,s*.006]
      face([[-.092,h*.53,0],[-.053,h*1.37,0],top,[.044,h*.82,0]],fin,PLAIN,[0,1,s])
      for(let j=0;j<5;j++){
        const a=-.067+.014*j
        tube([a,h*width(a)*.89,s*.006],[a-.002,h*(1.09+.13*sin(j)),s*.002],.0014,side,5,.0006)
      }
      // A broken lateral line of silvery scales picks up the light.
      for(let i=0;i<15;i++){
        const x=-.082+i*.0091
        const b=section(x,s*(1.54+.067*sin(i*.43)))
        oval(...b,.0031,.00124,.00069,i%2?0xffedb4:0xe0e9d5,5,3)
      }
      for(let j=0;j<8;j++){
        const x=-.087+j*.017
        if(silver){
          const a=section(x,s*.45),b=section(x+.005,s*.8),c=section(x-.003,s*1.16)
          tube(a,b,.0025,sea,5);tube(b,c,.0024,sea,5,.0009)
        }else{
          const a=section(x,s*(.88+(j%2)*.32))
          oval(...a,.0029,.0027,.0026,0x84b8d2,6,4)
        }
      }
      // Gill cover, pectoral fin and a single highlight in each eye.
      const a=section(.067,1.35*s)
      pose(...a,.24*s,()=>{
        oval(0,-.009,0,.017,.024,.004,side,9,6)
        face([[-.009,0,.005*s],[-.056,-.021,.011*s],[-.027,-.021,.013*s],[-.007,-.011,.003*s]],fin,PLAIN,[0,0,s])
      })
      const e=section(.102,1.285*s)
      oval(...e,.0126,.0126,.005,0xffdaa0,11,6)
      oval(...add(e,[.001,0,.002*s]),.0098,.01,.005,0x1e3643,11,6)
      oval(...add(e,[.003,.004,.006*s]),.003,.003,.002,0xf5ffff,8,4)
    }
  },.13*rig.hold,roll)
}
function fishingScene(view,r=game.fishing,rig=fishingRig(r)){
  if(rig.land<1){
    fishingRod(r,rig)
    if(hypot(...sub(rig.tip,rig.float))>.075){
      drawFloat(r,rig)
      traceLine(rig.line,view)
    }
  }
  if(rig.fish){
    if(rig.hold>0&&!r.handsY){
      pose(...rig.palm,r.yaw,()=>{
        const wrist=[-.011,(r.species==='bream'?-.074:-.059)-(1-rig.hold)*.37,-.073]
        sleeve([-.26,-.315,-.419],wrist)
        oval(...wrist,.027,.021,.028,0xf9b996,12,7)
        pose(...wrist,PI+.17,()=>openHand(.46,.48),-PI/2+.127,.013)
      })
    }
    littleFish(r,rig)
  }
}

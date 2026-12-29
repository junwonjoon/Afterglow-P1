// A few quiet encounters. There are no deadlines, counters or rewards.
const people=[
  {x:138.113,z:119.354,yaw:-.587,job:'tea',coat:0x415e83,top:0xece3be,hair:0x493941,phase:3.28},
  {x:STATION_X+2.144,z:STATION_Z+.824,yaw:.292,job:'reader',coat:0xbd6651,top:0x91b6b7,hair:0x383547,phase:11.26},
  {x:226.326,z:211.342,yaw:-.462,job:'port',coat:0x375472,top:0xc3d2cd,hair:0xada293,phase:22.07}
]
const shrineBell={x:47.292,z:78.581,last:-10}
const cups=[
  {id:'celadonCup',clay:0x79b7a5,edge:0xe8f3cc},
  {id:'plumCup',clay:0xffe6cf,edge:0xda7477},
  {id:'seaCup',clay:0x385c92,edge:0xdef3ee}
]
let teaTime=-30,teaVisit=null
function sharedTeaAction(){
  const seat=game.party.me.seat
  if(!seat)return null
  if(teaVisit&&game.age-teaTime<18){
    if(teaVisit.inside!==(seat[0]==='tea-window'))return null
    const i=seat[1]
    if(teaVisit.order[i]>=0){
      return teaVisit.inside&&game.age-teaVisit.sips[i]>3.4&&game.age-teaTime<14?
        {id:'sip',label:bayLabel('Sip tea','차 한 모금'),act:()=>game.party.command('sip')}:null
    }
    if(game.age-teaTime>=13)return null
  }
  return {id:'tea',label:tr('tea')+' · '+tr(cups[prefs.cup].id),act:()=>game.party.command('tea',prefs.cup)}
}
function sharedTea(inside,cup,time){
  const chair=seats.find(b=>b.id===(inside?'tea-window':'tea'))
  const [x,z]=inside?lotPosition(visitorRooms.find(r=>r.tea).h,2.49,.528):
    [chair.cat[0]+sin(chair.yaw)*.26,chair.cat[2]+cos(chair.yaw)*.26]
  teaTime=time
  teaVisit={x,y:chair.cat[1],z,yaw:chair.yaw+(inside?0:PI),inside,cup,served:game.age-time>3.6,
    order:[-1,-1,-1,-1],sips:[0,0,0,0],chair}
}
function orderTea(seat,id,sip){
  if(!seat||!['tea','tea-window'].includes(seat[0]))return
  const inside=seat[0]==='tea-window',i=seat[1]
  if(!sip&&(!Number.isInteger(id)||!cups[id]))return
  if(!teaVisit||game.age-teaTime>=18){
    if(sip)return
    sharedTea(inside,id,game.age)
  }
  const v=teaVisit
  if(inside!==v.inside)return
  if(sip){
    if(inside&&v.order[i]>=0&&game.age-v.sips[i]>3.4&&game.age-teaTime<14)v.sips[i]=game.age
  }else if(v.order[i]<0&&game.age-teaTime<13){
    v.order[i]=id;v.sips[i]=max(teaTime+4.76,game.age+1.22)
  }
}
function clearTea(seat){
  if(seat&&teaVisit?.chair?.id===seat[0])teaVisit.order[seat[1]]=-1
}
// Use one cup transform for the drinker's hands and everyone's view.
function sipping(i){
  const v=teaVisit
  if(!v?.inside||!v.order||v.order[i]<0||!v.served||game.age-teaTime>=18)return null
  const t=game.age-v.sips[i]
  const reach=step(0,.44,t)*step(3.12,2.67,t),lift=step(.44,1.17,t)*step(2.67,1.95,t)
  const tilt=step(1.16,1.46,t)*step(1.93,1.67,t)
  return {reach,lift,tilt,y:.492+.432*lift,z:.657-.314*lift}
}
function teaSet(){
  const v=teaVisit
  box(0,.019,0,.494,.036,.41,0x854b39,PLANKS)
  for(const s of sides)box(s*.244,.041,0,.012,.022,.41,0xe1ae6c)
  if(!v.served)for(const [i,cup] of v.order.entries()){
    if(cup>=0)pose(i%2?.113:-.113,-.014,i<2?.1:-.1,0,()=>teaCup(cup))
  }
}
function sharedCups(age){
  const v=teaVisit
  pose(v.x,v.y+.003,v.z,v.yaw,teaSet)
  for(const [i,slot] of v.chair.slots.entries()){
    const sip=sipping(i)
    if(!sip)continue
    const {reach,lift,tilt,z}=sip,cup=v.order[i]
    const own=game.party.me.seat?.[0]===v.chair.id&&game.party.me.seat[1]===i
    // Leave the opposite guest's face in view above the near rim.
    const y=sip.y-(own?.084*lift:0)
    const place=step(3.33,4.11,age),s=sin(slot.yaw),c=cos(slot.yaw)
    const [u,w]=lotPosition({x:v.x,z:v.z,c:cos(v.yaw),s:sin(v.yaw)},i%2?.113:-.113,i<2?.1:-.1)
    const x=lerp(u,slot.x+s*z,place),a=lerp(w,slot.z+c*z,place)
    pose(x,v.chair.y+y+.083*sin(PI*place)-.014*(1-place),a,slot.yaw,()=>teaCup(cup),-.29*tilt)
    if(reach&&own){
      const skin=walkLooks.fields[0][2][game.party.me.look[0]]
      pose(slot.x,v.chair.y,slot.z,slot.yaw,()=>{
        for(const side of sides){
          const hand=mix([side*.156,.49,.247],[side*.105,y+.126,z],reach)
          sleeve([side*.25,.55+.18*lift,.146],hand)
          oval(...hand,.05,.057,.071,skin,12,8)
          oval(hand[0],hand[1]+.043,hand[2]-.027,.021,.032,.042,skin,9,6)
        }
      })
    }
  }
}
function meetingPlaces(){
  for(const p of [...people,{x:106.1,z:59.16}])p.block=obstacle(p.x,p.z,.477,.477,0,true,'neighbour')
  cell(221.06,211.83,1)
  box(221.06,2.27,211.83,.786,.549,.574,0xcad0c2,PLANKS)
  low(obstacle(221.06,211.83,.82,.6,0,false,'fishing gear'),2.578,'wood')
  for(let i=0;i<3;i++){
    const x=220.77+i*.326
    oval(x,2.651,211.83,.135,.149,.139,i===1?0xf3dec2:0xd6723f,9,5)
  }
}
function nearbyLife(){
  if(canRekindle()&&nearFire())return {id:'rekindle',label:tr('rekindle'),act:rekindle}
  if(interest(shrineBell.x,shrineBell.z,3.836)&&game.age-shrineBell.last>6.31){
    return {id:'bell',label:tr('bell'),act(){audio?.chime();shrineBell.last=game.age}}
  }
  if(!game.party&&game.seat?.id==='tea'&&game.age-teaTime>18&&!actors.host?.serving){
    return {id:'tea',label:tr('tea')+' · '+tr(cups[prefs.cup].id),act(){
      const chair=game.seat,[x,y,z]=chair.cat
      teaTime=game.age
      teaVisit={x:x+sin(chair.yaw)*.26,y,z:z+cos(chair.yaw)*.26,
        yaw:chair.yaw+PI,cup:prefs.cup,served:false,look:!prefs.reduced,
        startYaw:eye.yaw,startPitch:eye.pitch}
      audio?.cup()
    }}
  }
  for(const p of actors.folk)if(!p.home&&!(p.job==='tea'&&!teaVisit?.inside&&game.age-teaTime<6.25)&&interest(p.x,p.z,3.35)&&game.age-p.last>9){
    return greeting(p)
  }
  return null
}
// Keep the tray level while the shopkeeper walks up and bends down.
// At hand-off the tray has the exact same world transform on the bench.
function bringTea(p,t){
  const v=teaVisit,home=p.home||people[0]
  const walk=step(0,2.64,t)*step(6.18,3.93,t)
  const x=lerp(home.x,v.x-.57*sin(v.yaw),walk)-(v.inside?0:.423*sin(walk*PI))
  const z=lerp(home.z,v.z-.57*cos(v.yaw),walk)
  if(v.inside&&!v.order){
    if(near(x,z)<PERSONAL_SPACE&&near(x,z)<near(p.x,p.z)&&abs(eye.foot-p.ground)<1.69)return
    // Waiting for a guest to pass should not shorten their visit.
    teaTime+=max(0,game.age-teaTime-t)
    v.elapsed=t
  }
  p.x=x;p.z=z
  const bend=step(2.56,3.33,t)*step(4.03,3.42,t)
  const reach=step(2.27,3.33,t)*step(4.02,3.42,t)
  const toGuest=step(.02,.61,t)*step(6.23,5.66,t)
  const facing=lerp(v.inside?v.yaw+.487:.128,v.yaw,step(1.1,2.55,t)*step(5.14,3.9,t))
  p.yaw=lerp(home.yaw,facing,toGuest);p.turn=0;p.tilt=0;p.bow=0
  if(v.look&&game.phase==='walking'&&game.seat?.id===(v.inside?'tea-window':'tea')&&!prefs.reduced){
    // Ease towards the cup. Any manual look immediately takes priority.
    const target=atan2(v.x-eye.x,v.z-eye.z)
    const lean=step(.21,3.35,t)
    eye.yaw=wrap(v.startYaw+wrap(target-v.startYaw)*lean)
    eye.pitch=lerp(v.startPitch,-.39,step(.62,3.53,t))
    if(t>=3.54)v.look=false
  }else v.look=false
  if(p.block){
    p.block.x=p.x;p.block.z=p.z
    p.block.soft=near(p.x,p.z)<BODY+p.block.w+.017&&!game.seat
  }
  const stride=sin(PI*walk)
  p.serving={reach,bend,stride:stride*sin(t*10.52),lift:.031*stride*abs(cos(t*10.52))}
  if(t>=3.33&&!v.served){
    v.served=true
    if(near(v.x,v.z)<4.6)audio?.cup()
  }
  if(t>=6.23)p.serving=null
}
function lifeMoments(dt){
  const t=game.age
  actors.passer=null
  for(const p of actors.folk){
    if(p.home&&near(p.x,p.z)<2.1)actors.passer=p
    if(p.job==='tea'&&teaVisit&&!!p.home===!!teaVisit.inside&&(p.serving||t-teaTime<=6.23||!teaVisit.served)){
      bringTea(p,p.home&&!teaVisit.order?teaVisit.elapsed+dt:t-teaTime)
      continue
    }
    if(p.home&&!roomAt(eye.x,eye.z,eye.foot)){
      p.met=false;p.turn=0;p.bow=0;continue
    }
    if(p.route!==undefined){
      stroll(p,dt)
      if(near(p.x,p.z)<2.05){
        p.ground=heightAt(p.x,p.z)
        actors.passer=p
      }
    }
    if(p.block?.soft&&near(p.x,p.z)>.63)p.block.soft=false
    const d=near(p.x,p.z)
    if(d>11){p.met=false;p.turn=0;p.bow=0;continue}
    const yaw=atan2(eye.x-p.x,eye.z-p.z),turn=wrap(yaw-p.yaw)
    const known=game.friends.includes(p.id)
    if(!p.met&&d<(known?6.41:4.94)&&abs(turn)<1.638&&interest(p.x,p.z,6.46)){
      p.met=true;p.when=t+(known?.085:.273)
    }
    const pause=t-p.when
    const facing=p.met&&pause<3.792
    p.bow=step(.12,.47,pause)*step(1.354,.758,pause)
    p.turn=lerp(p.turn,facing?clamp(turn,-2.21,2.21):0,1-exp(-dt*3.82))
    p.tilt=lerp(p.tilt,facing?0:1,1-exp(-dt*2.74))
  }
}
// Neighbours outside and behind the paper screens share the same
// proportions, colours and facial features, down to the painted cheeks.
// Position the painted details on the same ellipsoid as the face.
function cheekDepth(x,y,gardener=false){
  if(gardener)return .062+.145*sqrt(1-sq(x/.17)-sq((y+.004)/.181))
  return .038+.16*sqrt(1-sq(x/.158)-sq((y+.013)/.184))
}
function expression(s,blink,hair,blush,gardener=false){
  const point=(x,y)=>[s*x,y,cheekDepth(x,y,gardener)]
  const stroke=(a,b,c,w,color)=>{
    beam(a,b,w,.011,color)
    beam(b,c,w,.011,color)
  }
  if(blink){
    stroke(point(.043,-.026),point(.064,-.017),point(.086,-.026),.009,0x4d3740)
  }else{
    const y=gardener?-.012:-.021,z=cheekDepth(.064,y,gardener)
    oval(s*.064,y,z,.015,.022,.012,0x46313c,8,6)
    oval(s*.061,y+.007,z+.01,.004,.005,.003,WHITE,6,4)
  }
  stroke(point(.042,.035),point(.065,.041),point(.09,.035),.007,hair)
  if(blush)pose(...point(.095,-.056),s*.68,()=>oval(0,0,0,.027,.013,.006,blush,8,5),.235)
  stroke(point(0,-.085),point(.019,-.082),point(.034,-.072),.0075,0xa85448)
}
function residentHead(p,skin,far,blink,profile=false){
  const tea=p.job==='tea',port=p.job==='port'
  oval(0,.039,-.029,.189,.215,.181,p.hair,12,8)
  oval(0,-.013,.038,.158,.184,.16,skin,far?14:20,far?9:14)
  for(const s of sides){
    oval(s*.153,-.006,.019,.033,.052,.042,skin,7,5)
    oval(s*.091,.125,.132,.088,.061,.061,p.hair)
  }
  if(!far)for(const s of sides)expression(s,blink,p.hair,port?0:0xea9e8b)
  if(tea){
    if(p.ribbon){
      oval(0,-.091,-.199,.087,.136,.088,p.hair)
      for(const s of sides)oval(.052,.011+s*.036,-.21+s*.019,.038,.045,.039,p.ribbon)
    }else oval(0,.124,-.177,.091,.099,.097,p.hair)
    cyl(0,.176,-.01,.193,.031,p.ribbon||0xc2c3b2,16)
    oval(.151,.141,.128,.035,.032,.029,0xfedbb1,6,4)
  }else if(port){
    if(!profile){
      oval(0,.149,0,.215,.131,.223,0x2d4956,12,6)
      oval(0,.111,.17,.213,.022,.147,0x324d5e,10,4)
    }
    oval(0,-.134,.056,.131,.082,.114,0xb4a59d,9,6)
  }else{
    const cropped=p.job==='post'||p.job==='camera'||p.job==='shells'
    if(p.job==='reader'||p.job==='lantern')oval(0,.113,-.201,.087,.099,.086,p.hair)
    else if(!cropped)oval(0,-.054,-.081,.198,.153,.149,p.hair,12,7)
    for(const s of sides)oval(s*.158,cropped?.066:-.01,.063,.04,cropped?.074:.131,.051,p.hair)
    if(p.job==='flowers'||p.job==='fruit'){
      oval(0,.019,-.196,.077,.072,.081,p.top)
      oval(0,-.104,-.216,.103,.168,.085,p.hair,10,6)
    }
    if(!far&&(p.job==='lantern'||p.job==='camera')){
      for(const s of sides){
        hoop(s*.069,-.02,.204,.051,.006,0x594449,null,12)
        beam([s*.12,-.02,.204],[s*.164,.018,.039],.01,.01,0x594449)
      }
      box(0,-.022,.203,.044,.009,.007,0x594449)
    }
  }
}
function residentCoat(p,w,skin,far){
  const c=p.coat,tea=p.job==='tea'
  oval(0,.266,0,w,.339,.152,c,13,8)
  cyl(0,.139,0,w*.834,.323,c,12,w*.68)
  cyl(0,.573,0,.074,.166,skin)
  if(!far){
    beam([-.129,.518,.051],[.053,.235,.169],.062,.037,p.top)
    beam([.122,.52,.059],[.014,.311,.155],.061,.034,p.top)
    if(tea){
      cyl(0,.127,0,.217,.141,0xbd7856,12)
      box(0,.273,.148,.216,.239,.039,0xddceb4)
    }
  }
}
function residentArm(a,b,hand,c,skin,longSleeve){
  tube(a,b,.096,c,10,.092)
  oval(...a,.089,.097,.099,c)
  tube(b,hand,.057,skin,8,.051)
  oval(...hand,.055,.058,.058,skin)
  if(longSleeve){
    tube(b,mix(b,hand,.54),.095,c,9,.074)
    oval(...b,.091,.091,.083,c,7,5)
  }
}
function resident(p,far){
  const y=p.home?p.ground:heightAt(p.x,p.z),tea=p.job==='tea',port=p.job==='port'
  const t=game.tide+p.phase
  const pulse=sin(t*1.862),rest=sin(t*.563)
  const skin=port?0xe2a57f:0xffc7a4
  const serve=p.serving,reach=serve?.reach||0,lift=serve?.lift||0
  const bend=serve ? .59*serve.bend : (port?.14+.13*sin(t*.463):tea?.037:.107)*p.tilt+p.bow*(game.age-p.last<2.32?.138:.342)
  const walker=p.route!==undefined,walk=p.walk||0
  const stride=walker?walk*sin(p.step):serve?.stride||0
  const hip=.77+(walker?.067*sin(p.phase):0)
  const height=hip+lift+.004*pulse*(1-reach)+.023*abs(stride)
  const trayY=lerp(height+.239,serve?teaVisit.y-y:.49,reach)
  const depth=lerp(.322,.57,reach)
  const phase=.13*sin(t*.293)*p.tilt
  contact(p.x,y,p.z,.534,.394,p.yaw)
  pose(p.x,y,p.z,p.yaw+p.turn*.74+phase,()=>{
    for(const s of sides){
      const dx=s*(port?.145:.108),dz=s*(.044+.154*stride)
      const foot=walker?.084*walk*max(0,s*cos(p.step)):serve?.05*max(0,s*serve.stride):0
      oval(dx,.066+foot,dz+.041,.085,.069,.146,0x453742,8,5)
      const top=[s*.112,hip+lift,0],base=[dx,.103+foot,dz]
      const knee=mix(base,top,.51)
      if(walker)knee[2]+=.028+.11*foot
      const shorts=p.job==='shells'||p.job==='music'
      const pants=port?0x353f4f:p.job==='camera'?0x425a63:p.job==='post'?0x2e415b:0x484353
      tube(base,knee,.081,shorts?skin:pants,8,.079)
      tube(knee,top,.09,pants,8,.111)
      if(shorts)tube(base,mix(base,knee,.42),.083,p.top,8,.087)
      if(port)cyl(dx,.21,dz,.1,.272,0x3e474b,8,.094)
    }
    if(p.job==='flowers'||p.job==='lantern'||p.job==='fruit'){
      const fabric=p.job==='flowers'?0x714958:p.job==='fruit'?0x577367:0x394858
      cyl(0,hip-.177,0,.271,.548,fabric,14,.196)
      cyl(0,hip-.427,0,.271,.031,p.top,14,.269)
      cyl(0,hip+.042,0,.214,.11,p.top,12)
    }
    if(tea){
      cyl(0,.565,0,.25,.659,p.home?0x3e696f:0x485473,14,.187)
      face([[-.149,.85,.167],[.149,.85,.167],[.168,.278,.252],[-.168,.278,.252]],0xdfd5b6,PLAIN,Z,[.95,.95,.83,.83])
    }
    pose(0,height,0,0,()=>{
      const c=p.coat,w=port?.251:.217
      residentCoat(p,w,skin,far)
      if(walker)streetDetail(p,far)
      for(const s of sides){
        const a=[s*w*.828,.47,0],b=[s*(w+.049),.18,.062+p.tilt*.034]
        const u=port?.166:.126
        const hand=[s*u,.226+(tea?.037:.091)*p.tilt+.017*pulse,.269+rest*.029]
        if(walker){
          hand[0]=s*.29;hand[1]=.013+.02*abs(stride);hand[2]=.154-s*.135*stride
          b[1]=.209;b[2]=.028-s*.096*stride
          atRest(p,s,b,hand)
          if(s<0)heldGoods(p,hand)
        }
        if(serve){
          const h=trayY-height+.014
          hand[0]=s*.234;hand[1]=cos(bend)*h+sin(bend)*depth;hand[2]=cos(bend)*depth-sin(bend)*h
          b[1]=.154;b[2]=.091+.211*reach
        }
        if(!serve&&s>0&&waveBack(p,a,b,hand,c,skin))continue
        if(s<0&&tea)hand[0]+=.085*wavePose(game.age-p.last-.283).up
        residentArm(a,b,hand,c,skin,tea||walker)
      }
      pose(0,.735,.051,.23*p.turn+.13*rest,()=>{
        residentHead(p,skin,far,p.bow>.093||sin(t*1.734)>.994)
        if(walker)streetHat(p)
      },(walker?.071+(p.job==='camera'?-.118:p.job==='music'?-.186:p.job==='flowers'?.197:.29)*p.pause:port?.257:tea?.124:.393)*p.tilt+p.bow*(game.age-p.last<2.32?.068:.19))
      if(walker)return
      pose(0,.238+(tea?.037:.091)*p.tilt+.017*pulse,.272+rest*.029,0,()=>{
        if(tea){
          if(serve||p.home||(!teaVisit?.inside&&game.age-teaTime<18))return
          box(0,.023,.017,.449,.03,.291,0x75402e)
          for(const s of sides)cyl(s*.104,.102,.016,.04,.119,0xf8e5c7,11,.06)
        }else if(port){
          for(let i=0;i<5;i++){
            pose(.004*i,0,0,.2,()=>hoop(0,0,0,.151,.019,0xc19769,null,12),.053*i,.6*i)
          }
        }else{
          for(const s of sides){
            pose(s*.076,.01,0,0,()=>{
              box(0,0,.013,.164,.009,.216,0x26585d)
              box(0,.013,.011,.151,.021,.212,0xffeed3)
            },.596,s*.27)
          }
        }
      })
    },bend)
    if(serve&&!teaVisit.served)pose(0,trayY,depth,0,teaVisit.inside&&teaVisit.order?teaSet:()=>teaTray(teaVisit.cup))
  })
}
function teaCup(id){
  const {clay,edge}=cups[id]
  cyl(0,.061,0,.048,.019,edge,16)
  cyl(0,.129,0,.061,.122,clay,22,.085)
  cyl(0,.192,0,.086,.008,edge,22)
  cyl(0,.197,0,.077,.004,0x868d49,22)
  for(let j=0;j<12;j++){
    const a=TAU*j/12,x=cos(a),z=sin(a)
    if(id===1&&j%3===1){
      for(let k=0;k<5;k++){
        const b=TAU*k/5,h=.014*cos(b),r=.075+.003*sin(b)
        oval(r*x+h*z,.142+.014*sin(b),r*z-h*x,.01,.011,.01,edge,6,3)
      }
    }else if(id!==1){
      const h=id===0?.133:.141+.011*cos(3*a),r=.073+(h-.13)*.2
      oval(x*r,h,z*r,.006,.009,.006,edge,6,3)
    }
  }
}
function teaTray(id,withCup=true){
  box(0,.019,0,.49,.035,.314,0x813e30,PLANKS)
  for(const s of sides){
    box(0,.041,s*.152,.49,.011,.012,0xc27d55)
    box(s*.241,.041,0,.012,.011,.30,0xc27d55)
  }
  cyl(0,.045,0,.112,.014,0xffeacf,20)
  if(withCup)teaCup(id)
  for(let j=0;j<3;j++)oval(-.17,.071,j*.077-.072,.043,.036,.044,[0x99af5f,0xf4dfc4,0xe3a393][j],8,5)
}
// Keep the shop assistant's low ponytail and the other three head shapes
// distinct in profile. Fine facial features cannot cast a separate shadow.
const indoorFolk=[
  {...people[0],ribbon:0x8dd4cb},people[1],people[2],{...people[1],job:'bob'}
]
function windowResident(id,sway){
  const p=indoorFolk[id],port=p.job==='port'
  const skin=port?0xe2a57f:0xffc7a4,w=port?.251:.217
  pose(0,0,0,-1.295,()=>{
    cyl(0,.551,0,.246,.64,port?0x353f4f:0x485473,14,.18)
    pose(0,.77,0,.043*sway,()=>{
      residentCoat(p,w,skin,false)
      pose(0,.735,.051,.153-.032*sway,()=>{
        residentHead(p,skin,true,false,true)
      },.076+sway*.027)
      // The hand nearest us cups the side, the far palm supports the
      // base. Both follow the cup, which stays level with each step.
      const y=.232+sway*.009,z=.334-.008*sway
      for(const s of sides){
        const shoulder=[s*w*.828,.47,0],elbow=[s*(w+.027),.195+.012*sway,.101]
        const palm=s>0?[.103,y+.115,z-.015]:[-.04,y+.005,z]
        residentArm(shoulder,elbow,palm,p.coat,skin,p.job==='tea'||p.job==='bob')
      }
      pose(0,y,z,0,()=>teaCup(id%cups.length),-.043)
    },.043)
  })
}
function dailyLife(view,light){
  for(const p of actors.folk){
    const gap=near(p.x,p.z)
    if(gap<49&&visibleLife(view,p.x,heightAt(p.x,p.z)+.956,p.z,1.5)){
      if(p.home)interior(()=>resident(p,gap>14))
      else resident(p,gap>14)
    }
  }
  const age=game.age-teaTime
  if(teaVisit?.served&&age<18&&near(teaVisit.x,teaVisit.z)<20){
    if(teaVisit.order&&teaVisit.inside)return interior(()=>sharedCups(age))
    if(teaVisit.order&&teaVisit.order[0]<0)return
    const {x,y,z,yaw,cup}=teaVisit
    if(teaVisit.inside)interior(()=>pose(x,y,z,yaw,()=>teaTray(cup)))
    else pose(x,y,z,yaw,()=>teaTray(cup))
  }
}
function teaSteam(view){
  const age=game.age-teaTime,v=teaVisit
  if(!v?.served||age>=18||near(v.x,v.z)>15)return
  if(v.inside&&v.order){
    if(age<4.11)return
    for(const [i,slot] of v.chair.slots.entries()){
      const sip=sipping(i)
      if(!sip||sip.lift)continue
      steam(slot.x+sin(slot.yaw)*sip.z,v.y,slot.z+cos(slot.yaw)*sip.z,5)
    }
  }else if(!v.order||v.order[0]>=0)steam(v.x,v.y,v.z,11)
  function steam(x,y,z,count){
    const t=game.tide
    const wind=(sin(z*.56+x*.213+t*1.4)+.52*sin(y*.78+t*2.13)+sin(z*.46+t*.56))*.215
    for(let i=0;i<count;i++){
      const f=fract(t*(prefs.reduced?.16:.39)+i*.618),u=i*3.71+t*.9
      const r=(.018+.033*f)*step(18,15,age)*sin(PI*f)
      const dx=wind*f*.32
      const p=[x+dx+.027*sin(u),y+.207+f*.26,z+.46*dx+.024*cos(u)]
      if(r>.001)panel(p,mul(view.rightV,r),mul(view.upV,r*1.49),0xfff7e9,rect(35,0,0,1,1),Y)
    }
  }
}
function fireflies(view,light){
  if(prefs.reduced)return
  for(const [cx,cz] of [[67,75],[98.1,70.421],[119.03,87],[116,117],[185,101],[239,126],[210,71],[192,53],[261,192]]){
    if(light.night<.17||near(cx,cz)>34)continue
    for(let i=0;i<23;i++){
      const a=i*.866+cx,t=game.tide*.5+a*.7
      const x=cx+sin(a)*5.8+.77*cos(t),z=cz+cos(a*7)*5.1+.8*sin(t*.96)
      const y=heightAt(x,z)+.59+.65*hash(i,cx)+.31*sin(t*1.88)
      const k=light.night*pow(.5+.5*cos(3.17*a+game.tide*(1.04+hash(i,cz))),3)*step(25,8,near(x,z))
      if(k<.04)continue
      const p=[x,y,z]
      const r=.074+.088*k
      panel(p,mul(view.rightV,r),mul(view.upV,r),tint(0xebff88,k))
      panel(p,mul(view.rightV,.032),mul(view.upV,.032),tint(0xffeda6,k))
    }
  }
  const d=game.age-teaTime
  if(game.seat?.id==='tea'&&!teaVisit?.inside&&d<18){
    const [x,y,z]=game.seat.cat
    for(let j=0;j<11;j++){
      const k=fract(d*.46+j/11)
      const p=[x+.041*sin(d+k*6.2),y+.2+k*.31,z+.013*cos(k*5.2+d)]
      panel(p,mul(view.rightV,.072),mul(view.upV,.081),tint(0xfff5f0,.22*(1-k)))
    }
  }
}

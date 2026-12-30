// Movement uses elapsed active seconds, never the time-of-day slider.
// The neighbourhood cat has a small connected territory by the cottage.
function residents(){
  const seat=seats.find(s=>s.id==='hydrangea')
  const kitten=[100.44,61.03],shade=[104.19,61.64],wall=[98.22,59.92],landing=[98.925,60.557]
  const start=game.familiar?shade:kitten
  const feet=[seat.cat[0]+sin(seat.yaw)*1.066-cos(seat.yaw)*.428,seat.cat[2]+cos(seat.yaw)*1.066+sin(seat.yaw)*.428]
  actors={
    scenes:localScenes(),
    flights:[flightLevel(bayFlight),flightLevel(hillFlight)],
    cat:{x:start[0],z:start[1],y:heightAt(...start),yaw:.79,target:null,wait:17,step:0,
      goal:game.familiar?'shade':'garden',rest:.81,petAt:-12,walk:0,look:0,seat,
      visit:null,companion:null,settled:0,stretch:0,nap:0,
      spots:{garden:kitten,shade,wall,up:landing,down:landing,porch:[101.09,63.76],step:[102.63,64.22],
        bench:[seat.cat[0],seat.cat[2]],feet}},
    neighbour:{x:106.1,z:59.16,yaw:1.26,bow:0,met:false,when:-8,last:-8,pose:0},
    folk:people.map(p=>({...p,id:'local-'+p.job,met:false,bow:0,when:-20,last:-30,turn:0,tilt:0})),
    train:trainJourney(game.age,{pace:1,delay:0,yielding:false})
  }
  actors.cats=[actors.cat,...courtyards.map(courtyardCat)]
  actors.folk.push(...villageRounds.map(wanderer))
  actors.host=teaHost()
  if(actors.host)actors.folk.push(actors.host)
}
function interest(x,z,d=2.3){
  const a=atan2(x-eye.x,z-eye.z)
  return near(x,z)<d&&abs(wrap(eye.yaw-a))<1.14
}
function interaction(){
  if(!actors||game.ride||gait.air||gait.crossing||gait.platform?.roof)return null
  const berth=boatAction()
  if(berth||gait.swimming)return berth
  const cast=fishingAction()
  if(cast||game.fishing||game.sailing)return cast
  const visit=roomAction()
  if(visit||roomAt(eye.x,eye.z,eye.foot))return visit
  const a=closestCat(),n=actors.neighbour
  const companion=game.seat===a.seat&&(a.goal==='bench'||a.goal==='feet')
  if(abs(eye.foot-a.y)<1.25&&!a.target&&a.rest>.64&&game.age-a.petAt>3.5&&(companion||interest(a.x,a.z,1.92))){
    return {id:'pet',label:tr('pet'),act(){
      a.petAt=game.age;a.wait=max(a.wait,11);beginPat(a)
      if(a.id)befriend(a.id)
      else{game.familiar=true;remember()}
      audio?.meow(true,a)
    }}
  }
  if(interest(n.x,n.z,3.44)&&game.age-n.last>9){
    return greeting(n)
  }
  return nearbyLife()||pastimeAction()
}
function catLife(a,dt){
  const t=game.age,familiar=a.id?game.friends.includes(a.id):game.familiar
  const invited=game.seat===a.seat
  const elapsed=t-(game.rested||0)
  const desire=invited&&elapsed>(familiar?.87:2.34)
  if(!invited)a.visit=null
  else if(a.visit!==game.rested){
    a.visit=game.rested
    a.companion=familiar?(Math.random()<.5?'nap':'stretch'):'sit'
    a.settled=t
  }
  const resting=t-max(a.settled,a.petAt+3.2)
  const atSeat=a.goal==='bench'||a.goal==='feet'
  const nap=invited&&a.companion==='nap'&&a.goal==='bench'&&resting>5
  const stretch=invited&&a.companion==='stretch'&&a.goal==='bench'&&!a.target
  a.stretch=lerp(a.stretch,stretch?step(2,3.04,resting)*step(5.12,3.81,resting):0,1-exp(-dt*10))
  a.nap=lerp(a.nap,a.goal==='feet'&&!a.target&&invited?step(.85,3.14,resting):0,1-exp(-dt*7))
  a.wait-=dt
  if(!a.target&&t-a.petAt>3.66&&((desire&&!atSeat)||nap||a.wait<0)){
    let goal
    // Both directions go through the foot of the wall. Joining a visitor
    // never turns the walk from the wall to the porch into one long jump.
    if(a.goal==='wall')goal='down'
    else if(a.goal==='down')goal='garden'
    else if(a.goal==='up')goal=desire?'garden':'wall'
    else if(nap)goal='feet'
    else if(a.goal==='feet')goal='bench'
    else if(desire)goal=a.goal==='step'?'bench':a.goal==='porch'?'step':'porch'
    else if(a.goal==='bench')goal='step'
    else if(a.goal==='step')goal='porch'
    else if(a.goal==='porch'||a.goal==='shade')goal='garden'
    else goal=a.id?'shade':pick(['shade','up','shade'])
    if(atSeat&&invited&&!nap)a.wait=16
    else{
      const [x,z]=a.spots[goal]
      const jump=goal==='bench'||a.goal==='bench'||goal==='wall'||a.goal==='wall'
      a.target={x,z,y:goal==='bench'?a.seat.cat[1]:heightAt(x,z)+(goal==='wall'?.415:0),goal,
        from:[a.x,a.y,a.z],duration:jump?.604:dist(a.x,a.z,x,z)/1.12,
        age:0,jump}
    }
  }
  if(a.target){
    a.rest=lerp(a.rest,0,1-exp(-dt*5.5))
    const b=a.target
    const look=atan2(b.x-a.x,b.z-a.z)
    a.yaw+=wrap(look-a.yaw)*(1-exp(-dt*6))
    if(a.rest<.33){
      b.age+=dt
      const k=clamp(b.age/max(.25,b.duration)),f=b.jump?smooth(k):k
      a.x=lerp(b.from[0],b.x,f);a.z=lerp(b.from[2],b.z,f)
      a.y=b.jump?lerp(b.from[1],b.y,k)+1.64*k*(1-k):heightAt(a.x,a.z)
      a.step+=dt*11.7;a.walk=min(1,a.walk+dt*8)
      if(k===1){
        a.goal=b.goal;a.target=null;a.wait=['porch','step','up','down'].includes(a.goal)?.08:range(14,34)
        a.settled=t
      }
    }
  }else{
    a.walk=max(0,a.walk-dt*4)
    a.rest=lerp(a.rest,1,1-exp(-dt*3.45))
    let yaw=a.goal==='bench'?(invited?a.seat.yaw-1.12:a.seat.yaw):a.goal==='shade'?-.45:.64
    if(a.goal!=='bench'&&near(a.x,a.z)<4.3)yaw=atan2(eye.x-a.x,eye.z-a.z)
    if(a.goal==='feet'&&a.nap)yaw+=.84*a.nap
    a.yaw+=wrap(yaw-a.yaw)*(1-exp(-dt*2.1))
    if(a.goal==='bench'&&invited&&a.rest>.92&&!familiar){
      if(a.id)befriend(a.id)
      else{game.familiar=true;remember()}
    }
  }
}
function updateLife(dt){
  updateRooms(dt)
  updateFerry(dt)
  const n=actors.neighbour,t=game.age
  if(!game.party||game.party.host)for(const a of actors.cats)catLife(a,dt)
  const gap=near(n.x,n.z)
  if(!n.met&&gap<(game.known?7.91:5.9)&&interest(n.x,n.z,8.01)){
    n.met=true;n.when=t+(game.known?.08:.29);game.known=true
  }
  if(gap>12&&t-n.when>10)n.met=false
  n.bow=step(0,.42,t-n.when)*step(1.34,.66,t-n.when)
  const see=n.met&&gap<8.31&&t-n.when<4.8
  const work=step(.1,.22,fract((game.tide+6)*.034))*step(.73,.58,fract((game.tide+6)*.034))
  n.yaw+=wrap((see?atan2(eye.x-n.x,eye.z-n.z):1.79+.58*work)-n.yaw)*(1-exp(-dt*2.45))
  n.pose=lerp(n.pose,see?0:work,1-exp(-dt*2.7))
  lifeMoments(dt)
  runTrain(actors.train,t,dt)
  villageScenes(dt)
  washSand(t)
  while(footWater.length&&t-footWater[0].t>1.12)footWater.shift()
}
// Marks at the same height can disappear at different times along the
// wave front. Once filled with water, a print cannot reappear at low tide.
const shell={at:-40,x:0,z:0,yaw:0}
function washSand(t){
  while(footprints.length&&t-footprints[0].age>22)footprints.shift()
  for(const p of footprints){
    if(p.washed!==null||p.y>.258||p.y>waterAt(p.x,p.z)+.056)continue
    p.washed=t
    if(p.y<-.02||t-shell.at<17||Math.random()>.176)continue
    const dx=heightAt(p.x+.24,p.z)-heightAt(p.x-.24,p.z)
    const dz=heightAt(p.x,p.z+.24)-heightAt(p.x,p.z-.24)
    shell.at=t;shell.x=p.x;shell.z=p.z;shell.yaw=atan2(dx,dz)
  }
}
function washedShell(){
  const age=game.age-shell.at
  if(age<0||age>9||near(shell.x,shell.z)>12)return
  const roll=step(0,1.37,age),u=prefs.reduced?1:roll
  const x=shell.x+.56*u*sin(shell.yaw),z=shell.z+.56*u*cos(shell.yaw)
  const ground=heightAt(x,z),y=ground+.035-.115*step(5.7,9,age)
  if(y<ground-.059)return
  contact(x,ground,z,.096,.081,shell.yaw)
  pose(x,y,z,shell.yaw,()=>{
    oval(0,0,0,.077,.043,.054,0xffd39c,10,6)
    for(let i=0;i<6;i++){
      const f=i/6
      oval(-.008+.091*f,.004*f,0,.032-.019*f,.053-.039*f,.058-.04*f,
        i%2?0xfcc696:0xd98d66,9,6)
    }
    oval(-.043,.012,.038,.042,.023,.029,0xffefda,9,5)
    oval(-.045,.014,.049,.032,.019,.024,0xbd7170,9,5)
  },u*TAU+.17,-.12)
}
// The two branches join deep inside each tunnel. At the splice even the
// last axle is out of sight. Wheel travel and the timetable never reset.
const TRAIN_SPEED=6.57,DWELL=12,BRAKE=6,LINK_DEPTH=33
const FIRST_STOP=(TRAIN_STOP+37)/TRAIN_SPEED+BRAKE/2-10
function serviceLeg(from,to,east,west){
  const splice=east.x-from+LINK_DEPTH,length=splice+to-west.x+LINK_DEPTH
  return {from,to,splice,length,seconds:DWELL+BRAKE+length/TRAIN_SPEED}
}
const uphill=serviceLeg(TRAIN_STOP,HILL_STOP,tunnels[1],hillTunnels[0])
const downhill=serviceLeg(HILL_STOP,TRAIN_STOP,hillTunnels[1],tunnels[0])
const TRAIN_PERIOD=uphill.seconds+downhill.seconds
function trainJourney(age,train){
  const rounds=floor((age-FIRST_STOP)/TRAIN_PERIOD)
  const cycle=age-FIRST_STOP-rounds*TRAIN_PERIOD
  const upper=cycle>=uphill.seconds,leg=upper?downhill:uphill
  const time=upper?cycle-uphill.seconds:cycle,t=max(0,time-DWELL),left=leg.seconds-time
  const travel=t<BRAKE?TRAIN_SPEED*t*t/(2*BRAKE):
    left<BRAKE?leg.length-TRAIN_SPEED*left*left/(2*BRAKE):TRAIN_SPEED*(t-BRAKE/2)
  const across=travel>=leg.splice
  train.cycle=cycle
  train.distance=rounds*(uphill.length+downhill.length)+(upper?uphill.length:0)+travel
  train.hill=across?!upper:upper
  train.nextHill=!upper
  train.x=across?leg.to-(leg.length-travel):leg.from+travel
  train.speed=TRAIN_SPEED*min(1,t/BRAKE,left/BRAKE)
  train.stopped=time<DWELL
  train.doors=step(.17,1.08,time)*step(.2,1.15,DWELL-time)
  train.until=train.stopped?DWELL-time:left
  return train
}
function platformWait(train,hill){
  if(train.stopped&&train.hill===hill)return 0
  const t=(hill?uphill.seconds:0)-train.cycle
  return t<0?t+TRAIN_PERIOD:t
}
// Delay the timetable itself. After a stop, the cars must never jump
// forward to catch up with the village clock.
function runTrain(train,age,dt){
  if(game.party&&!game.party.host){
    train.delay+=dt*(1-train.pace)
    trainJourney(age-train.delay,train);train.speed*=train.pace
    return train
  }
  const other=game.party?.world.hazard(train)
  if(game.ride&&game.phase!=='walking'&&!game.party||(onSill()||other?.sill)&&train.until<1.47+dt){
    train.delay+=dt
    return train
  }
  const feet=gait.air?gait.altitude:game.seat?eye.foot:max(gait.sole,eye.foot)
  const hazard=!game.ride&&inTrainPath(eye.x,eye.z,feet)
  const aheadX=min(hazard&&train.hill===hillLine(eye.z)&&eye.x>=train.x+NOSE-.001?eye.x:Infinity,other?.nearest??Infinity)
  if(!dt||!hazard&&aheadX===Infinity&&train.pace===1){
    train.yielding=false
    return trainJourney(age-train.delay,train)
  }
  // Substep a slow frame. Cap travel by the remaining clear distance even
  // if the player steps out immediately in front of the cab.
  const n=ceil(dt*30),h=dt/n
  for(let i=1;i<=n;i++){
    const gap=aheadX-train.x-NOSE
    const ahead=aheadX!==Infinity&&gap>=-.001
    const room=ahead?(gap<2.60001?0:gap-2.6):Infinity
    const pace=min(1,train.pace+h*.32,sqrt(room/14),room/(TRAIN_SPEED*h))
    train.delay+=h*(1-pace)
    train.pace=pace
    trainJourney(age-(n-i)*h-train.delay,train)
    train.speed*=pace
    train.yielding=ahead&&room<14
  }
}
const SHADOW=rect(11,0,0,1,1)
function contact(x,y,z,w,d,yaw=0){
  const c=cos(yaw),s=sin(yaw)
  panel([x,y+.013,z],[c*w,0,-s*w],[s*d,0,c*d],0x211d39,SHADOW,Y)
}
function catModel(a,view){
  const t=game.age,rest=a.rest,walking=a.walk,st=sin(a.step),elapsed=t-a.petAt
  const stretch=a.stretch,nap=a.nap,crouch=stretch+nap
  const pet=step(.26,.66,elapsed)*step(2.94,2.19,elapsed)
  const nuzzle=pet*sin(TAU*(elapsed-.64)/.805)
  const fur=a.fur||0xf5a34f,rust=a.rust||0xc56b36,bib=a.bib||0xfff3d2,nose=0xbe6966
  const bob=abs(st)*.023*walking+.0038*sin(t*2.1)
  const y=a.y
  if(y-heightAt(a.x,a.z)<.04||!a.target)contact(a.x,y,a.z,.325,.473,a.yaw)
  pose(a.x,y,a.z,a.yaw,()=>{
    oval(0,.235-.052*rest+bob+.093*stretch-.049*nap,-.115,.13,.136+.015*rest,.192,fur)
    oval(0,.249+.065*rest+bob-.143*crouch,.008,.123,.14+.043*rest-.063*crouch,.197-.075*rest+.058*crouch,fur)
    oval(0,.246+.07*rest+bob-.17*crouch,.109,.104,.117+.04*rest-.052*crouch,.097,bib)
    for(const s of sides){
      const k=s*st*walking
      oval(s*.092,.135-rest*.017+.042*stretch,-.123-k*.062,.067,.119+.046*stretch,.084,fur,8,5)
      oval(s*.096,.045,-.119-k*.104,.056,.044,.091,bib,8,4)
      pose(s*.063,.142+rest*.041-.099*crouch,.128+k*.05+.076*stretch,0,()=>{
        oval(0,0,0,.045,.143+.025*rest-.051*nap,.044,bib,8,5)
      },-1.22*stretch-.82*nap)
      oval(s*.065,.037+max(0,-k)*.026,.166+k*.096+.184*stretch,.051,.041,.074,bib,8,4)
      for(let i=0;i<3;i++){
        oval(s*.121,.267-.022*rest+.071*stretch-.066*nap,-.167+.072*i,.015,.036,.018,rust,6,4)
      }
    }
    let tail=[0,.206-.041*rest+.126*stretch,-.274]
    for(let i=1;i<=11;i++){
      const k=i/11
      const p=[-.245*rest*sin(k*2.37)+.093*k*sin(k*3.4+t*2.16),.206+(.317*k-.042*sin(k*6.2))*(1-rest)-rest*(.144*sin(k*1.71)+.042)+.033*k*cos(t*2.37),-.276-.163*sin(k*2.91)+.157*k*rest]
      p[1]=max(.035,p[1]+stretch*(.124+.356*k))
      p[0]=lerp(p[0],-.22*sin(k*2.23),nap)
      p[2]=lerp(p[2],-.271+.437*k*k,nap)
      tube(tail,p,.034-.007*k,i===11?bib:i%3===0?rust:fur,7,.034-.007*k)
      tail=p
    }
    pose(0,.401+.089*rest+bob+.019*pet+.006*nuzzle-.257*stretch-.302*nap,.187-.054*rest+.094*stretch+.021*nap,.164*sin(t*.74)*(1-nap),()=>{
      const close=near(a.x,a.z)<8
      oval(0,0,0,.16,.137,.133,fur,close?20:14,close?14:9)
      for(const s of sides){
        const u=s*.089
        const ear=[s*.128,.203,-.01]
        face([[s*.029,.083,.06],ear,[s*.155,.045,.026]],fur,PLAIN,Z)
        face([[s*.029,.083,.06],ear,[u,.082,-.096]],rust)
        face([[u,.082,-.096],ear,[s*.155,.045,.026]],fur)
        face([[s*.051,.085,.065],[s*.124,.177,.008],[s*.137,.077,.046]],0xf6a695,PLAIN,Z)
        oval(s*.037,-.041,.103,.063,.048,.046,bib,8,5)
        const blink=crouch>.32||pet>.14||sin(t*1.356+.21)>.997
        if(blink){
          const eyePoint=(x,y)=>[s*x,y,.133*sqrt(1-sq(x/.16)-sq(y/.137))]
          const mid=eyePoint(.068,.024)
          beam(eyePoint(.04,.012),mid,.01,.011,0x553338)
          beam(mid,eyePoint(.092,.011),.009,.011,0x553338)
        }else{
          oval(s*.067,.016,.12,.021,.026,.017,0x332631,9,6)
          oval(s*.061,.027,.134,.006,.007,.004,WHITE,6,4)
        }
        for(let j=0;j<3;j++)beam([s*.063,-.04-.01*j,.137],[s*.197,-.019-.035*j,.164],.0021,.0021,0xffe6b8)
        for(let j=0;j<2;j++)oval(s*.129,.033-.035*j,.066,.021,.009,.032,rust,6,4)
      }
      for(let i=-1;i<=1;i++)oval(.033*i,.09,.092,.011,.029,.014,rust,6,4)
      oval(0,-.027,.149,.017,.011,.011,nose,8,4)
      beam([0,-.032,.15],[0,-.053,.149],.004,.004,0x73403d)
      if(view.pat&&pat?.target===a)petHand(view)
    },-.27*rest-.32*pet-.051*nuzzle+.03*sin(t*1.48)+.58*crouch,.13*pet+.052*nuzzle-.22*nap)
    cyl(0,.354+.045*rest-.219*crouch,.111,.104,.03,a.collar||0xce483e,10)
    oval(0,.316+.048*rest-.235*crouch,.215,.026,.025,.02,0xfbd87d)
  })
}

function gardener(n){
  const x=n.x,z=n.z,y=heightAt(x,z),t=game.age
  const skin=0xffc39c,hair=0x493540,shirt=0xf8e9d4,apron=0x487e8e,hat=0xdca769
  const breathe=.007*sin(t*2.46),lean=.124*n.pose+(t-n.last<2.32?.147:.386)*n.bow
  contact(x,y,z,.511,.41)
  pose(x,y,z,n.yaw,()=>{
    for(const s of sides){
      const u=s*.124
      oval(u,.079,s*.053,.083,.076,.132,0x523b43)
      cyl(u,.313,s*.041,.058,.498,0x32374e,9,.084)
    }
    cyl(0,.546,0,.278,.556,0x485271,14,.168)
    cyl(0,.576,0,.288,.401,apron,14,.189)
    pose(0,.815,0,0,()=>{
      oval(0,.201+breathe,0,.219,.296,.149,shirt,12,8)
      cyl(0,.104,0,.196,.243,apron,13,.182)
      box(0,.283,.114,.279,.182,.067,apron)
      for(const s of sides){
        beam([s*.107,.341,.133],[s*.14,.438,.014],.045,.031,apron)
        const shoulder=[s*.181,.367,0],mid=[s*.285,.155,.067+n.pose*.124]
        const hand=[s*.173,.076+n.pose*.128,.26+n.pose*.133]
        if(s>0&&waveBack(n,shoulder,mid,hand,shirt,skin))continue
        tube(shoulder,mid,.104,shirt,10,.084)
        oval(...shoulder,.09,.087,.102,shirt)
        tube(mid,hand,.055,skin,8,.046)
        oval(...hand,.057,.063,.056,skin)
      }
      cyl(0,.461,0,.075,.177,skin)
      pose(0,.628+breathe,.043,-.055,()=>{
        oval(0,.066,-.021,.208,.226,.186,hair,12,8)
        oval(0,-.004,.062,.17,.181,.145,skin,20,14)
        oval(0,-.029,-.181,.127,.129,.098,hair)
        for(const s of sides){
          oval(s*.163,.022,.077,.046,.117,.056,hair)
          oval(s*.067,.124,.156,.099,.056,.054,hair)
          expression(s,n.bow>.1||sin(t*1.53)>.996,hair,0xf29b87,true)
        }
        cyl(0,.189,-.031,.346,.038,hat,19,.382)
        oval(0,.222,-.037,.223,.139,.211,0xedc98b,16,8)
        cyl(0,.238,-.03,.222,.043,0xb75442,15,.219)
      },.099+n.pose*.33+n.bow*(t-n.last<2.32?.055:.13))
      pose(0,-.106+n.pose*.132,.332+n.pose*.132,0,()=>{
        cyl(0,0,0,.155,.215,0x88ad98,14,.136)
        cyl(0,.111,0,.14,.012,0x486c71,14)
        tube([.077,-.043,0],[.396,.17,.034],.052,0x739b89,8,.025)
        tube([.379,.149,.034],[.421,.197,.034],.074,0x96babc,9,.079)
        for(const a of sides)beam([a*.117,.087,0],[a*.169,.191,0],.022,.022,0x48645c)
        beam([-.179,.191,0],[.179,.191,0],.027,.027,0x48645c)
        if(n.pose>.79&&n.bow===0){
          for(let j=0;j<9;j++){
            const u=fract(.118*j+t*1.85)
            const d=.24*u
            oval(.431+d+.07*u*u,.182+.13*u-.59*u*u,.032+.06*sin(j*2.31),.009,.022,.009,0xb8deee,4,3)
          }
        }
      },0,-n.pose*.754)
    },lean)
  })
}
function drawLife(view,light){
  if(!actors)return
  const n=actors.neighbour
  if(near(shrineBell.x,shrineBell.z)<37&&visibleLife(view,shrineBell.x,29.26,shrineBell.z,2.04)){
    pose(44.7,27,78.22,1.432,()=>{
      const t=game.age-shrineBell.last
      const movement=.214*sin(t*8.86)*exp(-t*1.19)*(prefs.reduced?.08:1)
      pose(0,3.487,2.571,0,()=>{
        cyl(0,-.157,0,.185,.408,0xd7944b,13,.132)
        for(let i=0;i<16;i++){
          const p=j=>[.035*cos(j*.63),-.377-.119*j,.023+.035*sin(j*.63)]
          tube(p(i),p(i+1),.046,i%3===0?0xb94936:0xf2d6b3,6)
        }
      },0,movement)
    })
  }
  revolvingHarbour(view)
  skippingStone()
  roomDoors(view)
  steeringWheel(view)
  dailyLife(view,light)
  drawCampfire(view)
  washedShell()
  coastLife(view,light)
  seaLife()
  for(const a of actors.cats)if(near(a.x,a.z)<42&&visibleLife(view,a.x,a.y+.26,a.z,.91))catModel(a,view)
  if(near(n.x,n.z)<59&&visibleLife(view,n.x,heightAt(n.x,n.z)+.96,n.z,1.68))gardener(n)
  if(!prefs.reduced)for(const splash of footWater){
    const t=game.age-splash.t
    if(t>.44)continue
    for(let j=0;j<13;j++){
      const a=j*2.4+splash.seed,u=hash(j,splash.seed),d=.039+t*(.49+.82*u)*splash.force
      const x=splash.x+d*sin(a),z=splash.z+d*cos(a)
      const y=.022+t*(.77+.946*hash(j+17,splash.seed))*splash.force-4.905*t*t
      if(y<.012)continue
      const r=(.005+.008*u)*step(.45,.11,t)
      panel([x,y,z],mul(view.rightV,r),mul(view.upV,r*1.49),0xe6f8fc,PLAIN,Y)
    }
  }
  for(const p of footprints){
    if(near(p.x,p.z)>17)continue
    const f=step(22,10,game.age-p.age)*(p.washed===null?1:step(.85,0,game.age-p.washed))
    if(f<.1)continue
    const x=p.x,z=p.z,c=cos(p.yaw),s=sin(p.yaw)
    function end(u,v){
      const a=x+c*u+s*v,b=z-s*u+c*v
      return [a,heightAt(a,b)+.016,b]
    }
    for(const a of [-.069,.053]){
      const w=.065*f,d=.097*f
      face([end(-w,a+d),end(w,a+d),end(w,a-d),end(-w,a-d)],0x5e432b,SHADOW,Y)
    }
  }
}

// The rail head, axle centre and wheels share the same inclined frame.
const carOffset=6.68
const doorLeaves=sides.flatMap(side=>sides.map(leaf=>({side,leaf})))
// Keep both wheels under the end benches. The space under the open
// doors and between the seat plinths must be completely clear.
const bogieCentre=5.075,axlePitch=.585
const wheelOffsets=sides.flatMap(a=>sides.flatMap(j=>sides.map(k=>a*carOffset+j*bogieCentre+k*axlePitch)))
// The same passing wheelsets excite the low sound and the standing camera.
// Axle distance includes height, so it falls off across a cutting or bridge.
function railPulse(train,i){
  const local=eye.x-train.x,dz=eye.z-trackZ(train.hill)
  if(!train.speed||abs(dz)>=18||abs(local)>31)return 0
  let dx=Infinity
  for(let j=0;j<4;j++)dx=min(dx,abs(local-wheelOffsets[4*i+j]*(train.hill?1:cos(RAIL_ROLL))))
  const d=hypot(dx,eye.foot-railLevel(eye.x,train.hill),dz)
  const rate=train.speed/TRAIN_SPEED
  const axle=.56+.44/(1+sq(dx/1.46))
  return sqrt(rate)*step(0,.16,rate)*step(18,3,d)*axle/(1+sq(d/8.25))
}
function wheelset(){
  tube([0,0,-.936],[0,0,.936],.086,0x293146,10)
  for(const s of sides){
    const z=s*RAIL_CENTRE
    // A slight overlap covers the chord error between 32 facets at contact.
    tube([0,0,z-.091],[0,0,z+.091],WHEEL_RADIUS+.0018,0x414857,32)
    tube([0,0,z-s*.092],[0,0,z-s*.112],WHEEL_RADIUS+.027,0x272c38,24)
    tube([0,0,z+s*.09],[0,0,z+s*.12],.292,0x222836,24)
    tube([0,0,z+s*.115],[0,0,z+s*.156],.122,0x59616a,16)
    for(let j=0;j<6;j++){
      const a=TAU*j/6,x=.211*cos(a),y=.211*sin(a)
      tube([x,y,z+s*.117],[x,y,z+s*.128],.024,0x555766,6)
    }
  }
}


// Small wooden boats are built in sections, with a flared bow and a narrow
// chine. Their rotations, heave and specular streaks have individual phases.
const moorings=[
  [203.3,219.63,1.38,0x508294,true],[216.72,229.05,1.644,0xc1553c,true],
  [218.09,220.91,-1.451,0x386584,false],[225.32,221.58,1.514,0x497775,true],
  [230.81,223.823,-.14,0xca7241,false],[206.81,226.33,0,0x327278,false],
  [181.98,218.398,1.78,0x477591,true],[246.56,239.49,-2.01,0x578281,false],
  [105.72,248.59,-1.82,0x517892,true],[63.77,239.18,-.394,0x88493f,false],
  [162.38,288.24,1.55,0xa54834,true],[132.59,351.713,-1.1,0x4b747e,true]
]
const LINE_RADIUS=.025,HAWSER=0xb69a75
// A cleat and its line share a point in hull space. Only the short
// flexible span is rebuilt, using the same pose as the boat this frame.
const quayTies=[{boat:0,x:201.11,side:1},{boat:2,x:222.64,side:-1}]
const mooringPhase=(t,i)=>t*.81+4.88*i
function cleat(tie){
  const d=moorings[tie.boat][4]?1:.781
  return [tie.side*1.073*d,(.734-.075)*d+.118,-2.614*d]
}
function moorLine(tie){
  const [u,v,w]=cleat(tie),k=tie.boat*16
  const b=[0,1,2].map(j=>matrices[k+j]*u+matrices[k+j+4]*v+matrices[k+j+8]*w+matrices[k+j+12])
  const a=[tie.x+.131,2.26,212.75],lip=QUAY_TOP+LINE_RADIUS+.003
  const guide=(z,y)=>[lerp(a[0],b[0],(z-a[2])/(b[2]-a[2])),y,z]
  // Keep the rope tangent to the stone until the full cross-section
  // clears it, then let it drape down towards the moving gunwale.
  const edge=guide(QUAY_EDGE+.041,lip-.004)
  const points=[a,guide(QUAY_EDGE-.215,lip+.019),guide(QUAY_EDGE-.056,lip),guide(QUAY_EDGE,lip),edge]
  const sag=(b[2]-edge[2])*.055
  for(let j=1;j<=12;j++){
    const t=j/12,p=mix(edge,b,t)
    p[1]-=4*sag*t*(1-t)
    points.push(p)
  }
  let prev
  for(let i=0;i<points.length;i++){
    const axis=norm(sub(points[min(i+1,points.length-1)],points[max(i-1,0)]))
    const across=norm(cross(axis,Y))
    prev=tubeSection(points[i],across,cross(axis,across),LINE_RADIUS,HAWSER,8,prev)
  }
}
const hullSections=[[-3.575,.834,.853],[-2.614,1.073,.734],[-.149,1.149,.646],[1.634,1.017,.741],[2.81,.588,.938],[3.598,0,1.167]]
function boatShape(c,cabin,full,tie,launch=false){
  const d=cabin?1:.781
  {
    const sections=hullSections
    const corner=(i,s,h)=>{
      const [u,v,w]=sections[i]
      return [v*s*(.757+.243*h)*d,(w*h-.075)*d,u*d*(.927+.073*h)]
    }
    for(let j=1;j<sections.length;j++){
      for(const s of sides){
        face([corner(j-1,s,1),corner(j,s,1),corner(j,s,.52),corner(j-1,s,.52)],0xffedd1,PLAIN,norm([s,.17,0]))
        face([corner(j-1,s,.52),corner(j,s,.52),corner(j,s,-.35),corner(j-1,s,-.35)],c,PLAIN,norm([s,.17,0]))
        if(full)beam(corner(j-1,s,1),corner(j,s,1),.09,.092,c)
      }
      face([corner(j-1,1,.784),corner(j,1,.784),corner(j,-1,.784),corner(j-1,-1,.784)],0x947468,PLANKS,Y)
    }
    face([corner(0,-1,1),corner(0,1,1),corner(0,1,-.35),corner(0,-1,-.35)],c,PLAIN,[0,0,-1])
    if(tie){
      const [x,y,z]=cleat(tie)
      box(x,y-.069,z,.157,.05,.219,IRON)
      cyl(x,y-.006,z,.042,.097,0x849199,10)
      box(x,y+.049,z,.214,.035,.08,0xa6acaa)
    }
    if(cabin){
      // Meet the glazing at its sill and lintel. A solid white core behind
      // the panes used to break through their faces at long distances.
      box(0,.74725,.112,1.751,.9945,2.536,0xffedca)
      box(0,1.586,.112,1.802,.683,2.612,0x284860)
      box(0,1.96125,.112,1.751,.0675,2.536,0xffedca)
      box(0,2.097,.112,2.173,.204,2.716,c)
      tube([0,2.175,.296],[0,4.682,.296],.044,IRON,6)
      beam([-.751,3.23,.296],[.751,3.23,.296],.038,.061,IRON)
      box(0,3.252,.32,.14,.173,.14,0xffc886,GLOW)
      if(full){
        for(const a of sides){
          for(const i of [-1,0,1])box(.89*a,1.651,.112+i*1.214,.069,.782,.078,0xffe6c7)
          box(a*.421,1.589,-1.202,.056,.752,.057,CREAM)
          tube([.73*a,.527,-2.14],[.746*a,2.77,-2.94],.032,0x31374a,6)
        }
        box(0,.825,-2.363,1.24,.575,.869,0x74928d)
      }
    }else{
      if(!launch)for(let i=0;i<3;i++)box(0,.431,i*.916-1.087,1.439,.078,.243,0xeab493,PLANKS)
      box(0,.635,-2.71,.493,.93,.455,0x344254)
    }
    if(full)for(const s of sides)for(let i=0;i<3;i++){
      oval(d*1.09*s,.374,(i-1)*1.331,.134,.295,.139,i===0?0xf1965d:0xffeae0,7,5)
    }
  }
}
// Set the glide level once for the whole route, including the far edge of
// a turning wing. No sudden height corrections when a bird clears a ridge.
const bayFlight={x:146,z:218,rx:71,rz:23,swell:2.01,min:12}
const hillFlight={x:133,z:78,rx:43,rz:37,swell:1.66,min:47}
function flightLevel(path){
  let level=path.min
  for(const h of houses){
    const reach=1.65+hypot(h.w,h.d)*.5
    if(abs(h.x-path.x)>path.rx+reach||abs(h.z-path.z)>path.rz+reach)continue
    level=max(level,h.top+4.32+path.swell)
  }
  return level
}
// Both renderer and acoustic model read this flight path and its velocity.
function gullPosition(i,t){
  const u=t+i*.69+7.77*(i%3),p=bayFlight
  return {u,x:p.x+p.rx*sin(u*.071),z:p.z+p.rz*cos(u*.073),y:actors.flights[0]+p.swell*sin(u*.417)+.47*i,
    vx:p.rx*.071*cos(u*.071),vz:-p.rz*.073*sin(u*.073),vy:p.swell*.417*cos(u*.417)}
}
function hillBirdPosition(i,t){
  const u=t+i*.87,p=hillFlight
  return {u,x:p.x+p.rx*sin(u*.123),z:p.z+p.rz*cos(u*.137),y:actors.flights[1]+p.swell*sin(u*.412)+i*.68}
}
function seabirds(t,x,z,h,scale=1){
  pose(x,h,z,1.27+.41*cos(t*.219),()=>{
    const s=.383*scale
    for(const a of sides){
      const y=.316*sin(t*5.644)*step(.48,.97,cos(t*.871))
      const b=[s*a,s*(.321+y),.021],tip=[s*a*1.95,s*(.212+2.52*y),-.119]
      face([[0,.034,.106],b,[b[0],b[1],-.131],[0,0,-.122]],0xfff9e7,PLAIN,Y)
      face([b,tip,[b[0],b[1],-.131]],0xf0ecd9,PLAIN,Y)
    }
    oval(0,.012,0,.069,.052,.207,0xfff9ee,6,4)
  })
}
function coastLife(view,light){
  swallows(view)
  const t=game.tide
  for(const tie of quayTies)if(near(tie.x,215)<98&&visibleLife(view,tie.x,1.43,216.4,4.25))moorLine(tie)
  for(let i=0;i<9;i++){
    const {u,x,y,z}=gullPosition(i,t)
    if(visibleLife(view,x,y,z,1))seabirds(u,x,z,y)
  }
  for(let i=0;i<5;i++){
    const {u,x,y,z}=hillBirdPosition(i,t)
    if(visibleLife(view,x,y,z,1.26))seabirds(u,x,z,y,1.26)
  }
  if(light.night>.2){
    const h=t*.67
    const a=254.69,z=209.47
    const x=a+1.432*sin(h),v=z+1.432*cos(h)
    if(visibleLife(view,x,16.88,v,.4))oval(x,16.88,v,.161,.336,.161,0xfffec6,8,5,GLOW)
  }
  if(near(148,73)<72&&light.night<.81){
    for(let i=0;i<8;i++){
      const f=t+i*.614
      const x=98.51+i*1.36+sin(f*.285),z=58.83+1.104*sin(f*.52)
      const y=heightAt(x,z)+1.02+.14*sin(f*2.1)
      if(!visibleLife(view,x,y,z,.16))continue
      pose(x,y,z,f*.63,()=>{
        for(const s of sides){
          const q=cos(f*14.51)
          face([[0,0,.041],[.076*s,.059*q,.081],[.058*s,.054*q,-.046],[0,0,-.024]],0xffe6aa,PLAIN,Y)
        }
      })
    }
  }
}

// Static geometry, animated transforms for the boats, train and eight axles.
const matrices=new Float32Array((14+wheelOffsets.length+doorLeaves.length)*16)
function fleetGeometry(){
  const mesh=new Mesh()
  mesh.sections=[]
  function model(id,draw){
    const first=mesh.count
    buildInto(mesh,draw)
    let r2=0
    for(let i=first;i<mesh.count;i++){
      mesh.b[i*28+27]=-1-id
      if(id<13)r2=max(r2,sq(mesh.f[7*i])+sq(mesh.f[7*i+1])+sq(mesh.f[7*i+2]))
    }
    if(id<=13)mesh.sections.push({id,radius:sqrt(r2)+.013,end:mesh.size})
    else mesh.sections[13].end=mesh.size
  }
  moorings.forEach((m,i)=>model(i,i===SKIFF_ID?launchModel:()=>boatShape(m[3],m[4],i<10,quayTies.find(t=>t.boat===i))))
  model(12,()=>boatShape(0x467697,true,false))
  model(13,()=>commuter(0,false))
  wheelOffsets.forEach((_,i)=>model(14+i,wheelset))
  doorLeaves.forEach(({side,leaf},i)=>model(22+i,()=>{
    pose(0,railway(0),TRACK,0,()=>slidingDoors(side,leaf),0,RAIL_ROLL)
  }))
  // Pack opaque bodywork, seats and glass into three adjacent ranges.
  // Glass keeps each leaf's own transform. No per-frame pane geometry.
  const train=mesh.sections[13],panes=[]
  let write=mesh.sections[12].end
  for(let i=write;i<mesh.size;i++){
    const index=mesh.idx[i]
    if(mesh.b[index*28+23]===CABIN[0])panes.push(index)
    else mesh.idx[write++]=index
  }
  mesh.size=mesh.roomStart=write
  model(26,()=>pose(0,railway(0),TRACK,0,()=>{
    for(const a of sides)pose(a*carOffset,0,0,0,()=>passengerRoom(a))
  },0,RAIL_ROLL))
  mesh.glassStart=train.end
  mesh.ensure(0,panes.length)
  mesh.idx.set(panes,mesh.size)
  mesh.size+=panes.length
  return mesh
}
function transit(t){
  function matrix(id,x,y,z,yaw,pitch,roll){
    const c=cos(yaw),s=sin(yaw),a=cos(pitch),b=sin(pitch),d=cos(roll),e=sin(roll)
    const k=16*id
    matrices[k]=c*d+s*b*e;matrices[k+1]=a*e;matrices[k+2]=-s*d+c*b*e
    matrices[k+4]=-c*e+s*b*d;matrices[k+5]=a*d;matrices[k+6]=s*e+c*b*d
    matrices[k+8]=s*a;matrices[k+9]=-b;matrices[k+10]=c*a
    matrices[k+12]=x;matrices[k+13]=y;matrices[k+14]=z;matrices[k+15]=1
  }
  for(let i=0;i<=12;i++){
    if(i===SKIFF_ID){
      const b=launchPose(),[y,tip,roll]=boatLevel(b)
      matrix(i,b.x,y,b.z,b.yaw,tip,roll)
      continue
    }
    const f=mooringPhase(t,i),rock=sin(f*.783)
    const y=.114+.064*sin(f)+.031*cos(f*2.18)
    const pos=moorings[i]||ferry.pos
    matrix(i,pos[0],y,pos[1],pos[2]+.047*rock,.016*sin(f*1.12),.043*rock)
  }
  const {x,hill,distance,doors}=actors.train
  const roll=hill?0:RAIL_ROLL,c=cos(roll),s=sin(roll)
  const y=railLevel(x,hill),z=trackZ(hill),turn=roll-RAIL_ROLL
  const dx=x+sin(turn)*railway(0),dy=y-cos(turn)*railway(0)
  matrix(13,dx,dy,z-TRACK,0,0,turn)
  const spin=roll-(distance??x)/WHEEL_RADIUS
  for(let i=0;i<wheelOffsets.length;i++){
    const u=wheelOffsets[i]
    matrix(14+i,x+c*u-s*WHEEL_Y,y+s*u+c*WHEEL_Y,z,0,0,spin)
  }
  for(let i=0;i<doorLeaves.length;i++){
    const {side,leaf}=doorLeaves[i]
    const slide=side===(hill?1:-1)?leaf*.568*(doors||0):0
    matrix(22+i,dx+c*slide,dy+s*slide,z-TRACK,0,0,turn)
  }
  return matrices
}

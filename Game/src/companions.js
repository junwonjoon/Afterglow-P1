// The movement stream is disposable. A sequence number prevents late poses
// from rewinding a friend. Train riders use car coordinates through the tunnel.
const companionNumber=n=>Number.isFinite(n)&&Math.abs(n)<=1e7
const finiteRow=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(companionNumber)
const rounded=n=>Math.round(n*1000)/1000
const linePhases=['cast','wait','bite','reel','hold','release'],catchNames=['mackerel','bream','horseMackerel']
function companionPose(){
  const r=game.ride,f=game.fishing,view=seatView()
  const slot=game.seat&&benchSlots(game.seat)[game.party?.me?.seat?.[1]]
  const top=r ? .475 : ridingAlong() ? .413 : slot?.top??game.seat?.top??seatShift?.top??0
  const fold=top?clamp((1.6-eye.lift)/(r?.41:.46)):0
  const stroke=patPose(),stone=pastimes.skip
  const facing=r?.sitting?(r.v>0?PI:0):slot?.yaw??game.seat?.yaw??seatShift?.facing??view.yaw
  const body=f?.yaw??(game.sailing?launchPose().yaw:view.yaw+fold*wrap(facing-view.yaw)+(stroke?.yaw||0))
  const flags=(r?1:0)|(r?.sitting?2:0)|(onSill()?4:0)|(gait.swimming?8:0)|
    (gait.air?16:0)|(game.sailing?64:0)|(f?32:stroke?128:stone?256:0)
  const stride=gait.side*cos(gait.phase*PI)*gait.weight
  // Swim phase, airborne tuck and landing compression never overlap.
  const phase=gait.swimming?gait.stroke:gait.air?step(5.4,.33,abs(gait.vy)):
    sin(PI*clamp(gait.landAge/.24))*min(1,gait.impact)
  const foot=game.sailing?eye.y-eye.lift:gait.air?gait.altitude:eye.foot
  const berth=game.sailing&&!skiff.transfer?boatSlot()+1:0
  const row=[view.x,foot,view.z,wrap(view.yaw),view.pitch,
    stride,flags,clamp(game.age-wavedAt,0,2),r?.u??berth,r?.v||0,phase,gait.weight,
    fold,top,wrap(body)]
  if(f)row.push(linePhases.indexOf(f.phase),f.t,f.range,catchNames.indexOf(f.species),Number(!!f.caught),...f.hook||[f.x,0,f.z])
  else if(stroke)row.push(actors.cats.indexOf(pat.target),stroke.reach,max(0,stroke.t))
  else if(stone)row.push(stone.x,stone.y,stone.z,wrap(stone.yaw),stone.hops.length,stone.t)
  return row.map(rounded)
}
function validPose(r){
  if(!Array.isArray(r))return false
  const flags=r[6]
  if(!Number.isInteger(flags)||flags<0||flags>=512)return false
  if(flags&64&&(flags&~(64|32)||!Number.isInteger(r[8])||r[8]<0||r[8]>BOAT_SEATS.length))return false
  const size=flags&32?23:flags&128?18:flags&256?21:15
  if(!finiteRow(r,size)||abs(r[0])>=10000||abs(r[2])>=10000||r[1]<-6||r[1]>=200||
    abs(r[3])>=3.15||abs(r[4])>=1.6||abs(r[5])>1.2||r[7]<0||r[7]>2||abs(r[8])>13||
    abs(r[9])>2||r[10]<0||r[10]>1||r[11]<0||r[11]>1.2||r[12]<0||r[12]>1||
    r[13]<0||r[13]>.6||abs(r[14])>=3.15)return false
  if(flags&32)return !(flags&384)&&Number.isInteger(r[15])&&!!linePhases[r[15]]&&r[16]>=0&&r[16]<13&&
    r[17]>0&&r[17]<13&&Number.isInteger(r[18])&&!!catchNames[r[18]]&&[0,1].includes(r[19])&&
    dist(r[20],r[22],r[0],r[2])<16&&abs(r[21])<9
  if(flags&128)return !(flags&256)&&Number.isInteger(r[15])&&!!actors.cats[r[15]]&&r[16]>=0&&r[16]<=1&&r[17]>=0&&r[17]<=3.1
  if(flags&256)return dist(r[15],r[17],r[0],r[2])<20&&abs(r[16])<4&&abs(r[18])<.8&&
    [3,4,5].includes(r[19])&&r[20]>=0&&r[20]<4
  return true
}
function remoteLine(row,x,y,z,t){
  const boat=!!(row[6]&64)
  return {x,z,yaw:row[14],boat,handsY:y+(boat?row[8]>1?1.192:1.347:1.6),phase:linePhases[row[15]],t,
    range:row[17],species:catchNames[row[18]],caught:!!row[19],hook:row.slice(20)}
}
function lineImpact(p,prev,row){
  // Rebuild a single water contact per phase change, never per walk packet.
  const before=prev[6]&32?linePhases[prev[15]]:null,after=row[6]&32?linePhases[row[15]]:null
  if(before===after||!before)return
  let point
  if(after==='wait'&&before==='cast'||after==='bite'){
    point=fishingRig(remoteLine(row,row[0],row[1],row[2],0)).float
  }else if(after==='reel'&&row[19])point=row.slice(20)
  else if(before==='release'&&!after&&prev[16]>.7&&prev[19]){
    point=fishingRig(remoteLine(prev,prev[0],prev[1],prev[2],RELEASE_TIME)).fish
  }
  if(point)fishSplash(point,.23,null,p.fishRing??={})
}
function drawCompanions(party,view){
  const now=wallClock()
  for(const p of party.visitors.values()){
    if(p.id===party.myId||!p.point)continue
    const next=p.point,last=p.last||next
    const f=clamp((now-p.when)/p.span)
    const blend=i=>lerp(last[i],next[i],f)
    const turn=(i,k=1)=>last[i]*k+wrap((next[i]-last[i])*k)*f
    const flags=next[6],yaw=turn(14),fold=blend(12),lift=next[13]||last[13]
    const sip=p.seat?.[0]==='tea-window'?sipping(p.seat[1]):null
    const seat=flags&64&&p.seat?.[0]==='@boat'&&next[8]===p.seat[1]+1?BOAT_SEATS[p.seat[1]]:null
    const b=launchPose()
    let [x,y,z]=flags&1?onTrainLane(actors.train,blend(8),blend(9)):[blend(0),blend(1),blend(2)]
    if(seat){
      const [u,v]=seat
      x=b.x+u*cos(b.yaw)+v*sin(b.yaw)
      z=b.z-u*sin(b.yaw)+v*cos(b.yaw)
    }
    const d=near(x,z)
    if(d>144)continue
    if(p.stone&&d<39)skippingStone(p.stone)
    const line=flags&32&&d<45?remoteLine(next,x,y,z,(last[6]&32)&&last[15]===next[15]?blend(16):next[16]):null
    const rig=line&&fishingRig(line)
    if(rig)fishingScene(view,line,rig)
    if((d<.39&&abs(y-eye.foot)<1.9)||!visibleLife(view,x,y+.88,z,1.23))continue
    const wave=wavePose(next[7]+max(0,now-p.when-.067))
    const blink=fract(game.tide*.263+p.id*.39)>.965
    if(fold<.3&&!(flags&89)&&d<34)contact(x,y,z,.305,.212,yaw)
    const aboard=!!(flags&1),cat=flags&128&&actors.cats[next[15]]
    const pet=cat&&dist(x,z,cat.x,cat.z)<2.25?{cat,reach:next[16],t:next[17]}:null
    const stroke=flags&8?{angle:last[6]&8?turn(10,TAU):TAU*next[10],weight:blend(11)}:null
    const jump=lerp(last[6]&16?last[10]:0,flags&16?next[10]:0,f)
    const land=lerp(last[6]&24?0:last[10],flags&24?0:next[10],f)
    const play=party.play.gesture(p.id)
    const aim=play?.aim
    const reach=aim?clamp(wrap(atan2(aim[0]-x,aim[2]-z)-yaw),-1.3,1.3)*play.strength:0
    const walker=(angle,grips)=>dressWalker(p.look,angle+reach,grips||rig||p.stone||play?0:wave.up,wave.wrist,blink,d>19,
      {lift,fold,stride:blend(5),pitch:clamp(blend(4)*.44,-.47,.48),jump,land,
        headTurn:clamp(wrap(turn(3)-yaw),-.94,.94),play,rig,sip,pet,stroke,toss:p.stone?.t,grips,steer:grips?b.helm:0})
    const draw=()=>pose(x,y,z,0,()=>walker(yaw),0,aboard&&!actors.train.hill?RAIL_ROLL:0)
    if(seat){
      onSkiff(b,()=>{
        let grips
        if(!p.seat[1]&&!(flags&32))atWheel(b,()=>{grips=sides.map(s=>world(wheelGrip(s)))})
        pose(seat[0],p.seat[1]?.38:.342,seat[1],0,()=>walker(flags&32?yaw-b.yaw:0,grips))
      })
    }else if(aboard||roomAt(x,z,y))interior(draw,aboard)
    else draw()
    if(party.play.state?.at&&party.play.state.mode==='tag'&&party.play.state.leader===p.id){
      cyl(x,y+2.12,z,.012,.165,0xffd984,6,.101,BORE_LIGHT)
    }
  }
}
function companionSeat(id,n){
  const b=seats.find(b=>b.id===id)
  return b&&Number.isInteger(n)&&benchSlots(b)[n]?b:null
}
function sharedVillage(s){
  const now=()=>performance.now()
  let voyage=0,heldAt=0,lastGroup=0,remoteSeat=null,launch=null
  const pose=companionPose
  const onBoat=p=>p?.seat?.[0]==='@boat'
  function pilot(){
    for(const p of s.visitors.values())if(onBoat(p)&&p.seat[1]===0)return p.id
    return null
  }
  const validSeat=a=>Array.isArray(a)&&a.length===2&&(a[0]==='@train'||a[0]==='@boat'?
    Number.isInteger(a[1])&&a[1]>=0&&a[1]<(a[0]==='@train'?36:BOAT_SEATS.length):!!companionSeat(a[0],a[1]))
  const eachOther=fn=>{
    for(const p of s.visitors.values())if(p.id!==s.myId&&p.point)fn(p.point,p)
  }
  function receivePose(p,n,row,boat){
    if(!Number.isSafeInteger(n)||n<=(p.seq||0)||!validPose(row))return
    const prior=p.point,t=wallClock(),gap=t-p.when
    p.seq=n
    const sameFrame=prior&&((prior[6]^row[6])&1)===0&&((row[6]&1)||dist(prior[0],prior[2],row[0],row[2])<4)
    p.last=sameFrame&&gap<.4?prior:row
    p.span=clamp(gap||1/15,.04,.125)
    p.point=row;p.when=t
    if(s.host){
      s.play.sample(p.id,row,n)
      if(boat&&p.id===pilot()&&row[6]&64)steer(boat)
    }
    if(sameFrame&&prior[6]&32)lineImpact(p,prior,row)
    if(row[6]&256){
      if(!p.stone||row[20]<p.stone.t-.4)p.stone=makeSkip(...row.slice(15,20))
      advanceSkip(p.stone,max(0,row[20]-p.stone.t))
    }else if(p.stone?.t<WINDUP)p.stone=null
  }
  function receiveGroup(seq,members,boat){
    if(!Number.isSafeInteger(seq)||seq<=lastGroup||!Array.isArray(members)||members.length>4)return
    lastGroup=seq
    if(boat&&pilot()!==s.myId&&validBoat(boat)&&boat[9]===voyage)applyBoat(boat)
    for(const row of members){
      if(!Array.isArray(row)||row.length!==2)continue
      const p=s.visitors.get(row[0])
      if(p&&p!==s.me)receivePose(p,seq,row[1])
    }
  }
  function adjustSeat(){
    const seat=s.me?.seat
    if(seat){
      if(remoteSeat&&remoteSeat[0]===seat[0]&&remoteSeat[1]===seat[1])return
      if(onBoat(s.me)){
        const swap=remoteSeat?.[0]==='@boat'
        if(!swap&&(game.ride||game.fishing||game.seat||gait.air||gait.crossing||near(skiff.x,skiff.z)>5.2)){
          s.command('unboard');return
        }
        remoteSeat=seat
        boardSkiff(true)
        return
      }
      if(seat[0]==='@train'){
        const r=game.ride,slot=cushionSlot(seat[1])
        if(!r||r.sitting||r.adjust||onSill()||abs(r.u-slot.u)>3.3){s.command('stand');return}
        remoteSeat=seat
        trainSeat(false,slot)
        return
      }
      const b=companionSeat(...seat)
      if(!b||near(b.x,b.z)>3.3||game.ride||game.sailing||game.fishing||gait.air||gait.swimming){
        s.command('stand');return
      }
      remoteSeat=seat
      const slot=benchSlots(b)[seat[1]],before={...seatView()}
      sit(b,false,slot)
      eye.yaw=wrap((slot.yaw??b.yaw)+(slot.look||0));eye.pitch=slot.top?-.165:-.093
      moveToSeat(before,slot.top??b.top)
    }else if(remoteSeat){
      const [kind,i]=remoteSeat
      remoteSeat=null
      if(kind==='@boat'){
        if(game.sailing){
          held.clear();cancelFishing()
          skiff.transfer={ashore:i,i:skiff.dock,step:0,x:eye.x,y:eye.y,z:eye.z,yaw:eye.yaw,pitch:eye.pitch}
        }
        return
      }
      if(game.ride?.sitting)trainSeat(true,null)
      else if(game.seat){
        const slot=benchSlots(game.seat)[i],before={...seatView(),facing:slot.yaw??game.seat.yaw}
        const top=slot.top??game.seat.top
        stand(true);moveToSeat(before,top)
      }
    }
  }
  function sitDown(b){s.command('sit',b.id)}
  function hazard(train){
    let nearest=Infinity,sill=false
    eachOther(([x,y,z,,,,flags])=>{
      if(flags&1){
        if(flags&4&&train.stopped&&abs(x-train.x)<15&&abs(z-trackZ(train.hill))<2.1)sill=true
      }else if(hillLine(z)===train.hill&&x>=train.x+NOSE-.001&&inTrainPath(x,z,y))nearest=min(x,nearest)
    })
    return {nearest,sill}
  }
  function nearOthers(x,z){
    let gap=Infinity
    eachOther(point=>{gap=min(gap,dist(x,z,point[0],point[2]))})
    return gap
  }
  function occupied(r){
    let yes=false
    eachOther(([x,y,z])=>{
      const a=x-r.knob[0],b=z-r.knob[1],h=r.h
      if(abs(a*h.s+b*h.c)<BODY+.167&&abs(a*h.c-b*h.s)<h.porch.doorW*.5+BODY&&y<r.y+2.05)yes=true
    })
    return yes
  }
  function tell(p,...data){
    if(p===s.me)event(data)
    else s.send(p.id,['event',...data])
  }
  function event([kind]){
    if(kind==='full')s.event('seatFull')
    else if(kind==='busy')s.event('boatBusy')
    else if(kind==='bell'&&game.age-shrineBell.last>6){
      shrineBell.last=game.age
      if(near(shrineBell.x,shrineBell.z)<40)audio?.chime(soundPath({...shrineBell,y:29.26},4,40))
    }
  }
  // A seat change on the ordered channel starts a new helm generation.
  // The 15 Hz pose lane may drop or reorder frames, but never change seats.
  function boatState(){
    const b=skiff
    return [b.x,b.z,b.yaw,b.dock,b.speed,b.turn,b.foam,b.helm,Number(b.anchored),voyage].map(rounded)
  }
  function validBoat(a){
    return finiteRow(a,10)&&abs(a[2])<=3.15&&[0,1].includes(a[3])&&
      abs(a[4])<=4.46&&abs(a[5])<=.95&&a[6]>=0&&a[6]<=1&&abs(a[7])<=.95&&
      [0,1].includes(a[8])&&Number.isSafeInteger(a[9])&&a[9]>=0
  }
  function applyBoat(a){
    ;[skiff.x,skiff.z,skiff.yaw,skiff.dock,skiff.speed,skiff.turn,skiff.foam,skiff.helm]=a
    skiff.anchored=!!a[8]
    if(game.fishing&&ridingAlong()&&skiffMoving())cancelFishing()
  }
  function syncBoat(a,first=false){
    if(!validBoat(a)||!first&&a[9]<=voyage)return
    voyage=a[9]
    applyBoat(a)
    launch=null
  }
  function steer(a){
    if(!validBoat(a)||a[9]!==voyage||a[8]||a[3]!==skiff.dock)return
    const dt=clamp((now()-heldAt)*.001,.1,3)
    if(dist(skiff.x,skiff.z,a[0],a[1])>dt*5+.64||abs(wrap(skiff.yaw-a[2]))>dt+.24)return
    applyBoat(a);heldAt=now()
  }
  function check(){
    const driver=pilot()
    if(s.host&&driver!==null&&driver!==s.myId&&now()-heldAt>1600)stopSkiff()
  }
  function release(p){
    clearTea(p.seat)
    if(p.id===pilot()){
      stopSkiff();skiff.anchored=!alongside()
      voyage++;launch=null
    }
    p.seat=null
  }
  function crewChanged(p){
    if(p===s.me)adjustSeat()
    s.changed()
  }
  function command(p,[kind,id,value]){
    if(!s.host||!p||s.play.playing(p.id))return
    // Reboarding can beat the first walking sample on the unordered channel.
    if(kind==='boat'&&!validPose(id))return
    const point=kind==='boat'?id:p===s.me?pose():p.point
    if(onBoat(p)){
      const driver=p.seat[1]===0
      if(kind==='helm'&&!driver&&pilot()===null){
        p.seat=['@boat',0];skiff.anchored=false;heldAt=now();voyage++;launch=null
      }else if(kind==='moored'&&driver&&validBoat(id)&&id[9]===voyage){
        const b=BERTHS[id[3]]
        if(dist(skiff.x,skiff.z,b.x,b.z)>3.5||dist(id[0],id[1],b.x,b.z)>.02||abs(sin(id[2]-b.yaw))>.01)return
        applyBoat(id);release(p)
      }else if(kind==='ashore'&&!driver){
        if(!alongside())return tell(p,'busy')
        release(p)
      }else if(kind==='unboard'){
        release(p)
      }else if(kind==='return'){
        release(p)
        if(![...s.visitors.values()].some(onBoat)){moorAt(skiff.dock);voyage++}
      }else return
      crewChanged(p)
      return
    }
    if(kind==='return'&&skiff.anchored&&![...s.visitors.values()].some(onBoat)){
      moorAt(skiff.dock);voyage++;s.changed();return
    }
    if(kind==='stand'){
      clearTea(p.seat);p.seat=null
      crewChanged(p);return
    }
    if(!point)return
    const [x,y,z,,,,flags]=point
    const gap=(a,b)=>dist(a,b,x,z)
    if(kind==='bell'&&gap(shrineBell.x,shrineBell.z)<4.1&&abs(y-27)<2&&game.age-shrineBell.last>6.31){
      for(const member of s.visitors.values())tell(member,'bell')
    }else if(kind==='tea'||kind==='sip'){
      orderTea(p.seat,id,kind==='sip')
    }else if(kind==='cushion'){
      if(p.seat||!(flags&1)||flags&6||![1,-1].includes(id))return
      const at=point[8]
      let best=Infinity,slot
      for(let n=0;n<36;n++){
        const {u,side}=cushionSlot(n)
        if(abs(u-at)>2.95||u*at<0)continue
        const cost=abs(u-at)+(side===id?0:.42)
        if(cost>=best||[...s.visitors.values()].some(v=>v.seat?.[0]==='@train'&&v.seat[1]===n))continue
        slot=n;best=cost
      }
      if(slot==null)return tell(p,'full')
      p.seat=['@train',slot]
      if(p===s.me)adjustSeat()
      s.changed()
    }else if(kind==='sit'){
      const b=seats.find(b=>b.id===id)
      if(!b||p.seat||gap(b.x,b.z)>2.8||abs(y-b.y)>1.48||flags&121||b.room!==roomAt(x,z,y)?.id)return
      const slots=benchSlots(b)
      const order=slots.map((_,i)=>i).sort((a,b)=>gap(slots[a].x,slots[a].z)-gap(slots[b].x,slots[b].z))
      p.seat=RoomRules.chooseSeat(s.visitors,p.id,id,slots.length,order)
      if(!p.seat){tell(p,'full');return}
      if(p===s.me)adjustSeat()
      s.changed()
    }else if(kind==='boat'){
      const pier=BERTHS[skiff.dock]
      const swim=flags&8&&y<0&&y>=FLOAT_FLOOR-.1&&hullGap(x,z,skiff.x,skiff.z,skiff.yaw,.781)<1.7
      const quay=alongside()&&abs(y-2.04)<.16&&gap(pier.landX,pier.landZ)<2.08&&onPier(x,z)
      if(p.seat||flags&113||(!swim&&!quay)||skiffMoving())return tell(p,'busy')
      p.seat=RoomRules.chooseSeat(s.visitors,p.id,'@boat',BOAT_SEATS.length,[0,1,2,3])
      if(!p.seat)return tell(p,'full')
      if(p.seat[1]===0){heldAt=now();skiff.anchored=false;voyage++;launch=null}
      crewChanged(p)
    }else if(kind==='fire'&&gap(camp.x,camp.z)<4.4&&canRekindle()){
      weather.doused=false;weather.fire=max(.16,weather.fire);camp.kindled=game.tide
    }else if(kind==='door'&&Number.isInteger(id)&&[0,1].includes(value)){
      const r=visitorRooms[id]
      if(r&&gap(...r.knob)<3.25&&(value||!inThreshold(r)&&!occupied(r)))r.target=value
    }else if(kind==='flowers'&&Number.isInteger(id)&&bouquets[id]&&visitorRooms.some(r=>gap(...r.vase)<3.1)){
      prefs.flowers=id;pastimes.flowerTime=0
    }else if(kind==='art'){
      const r=visitorRooms.find(a=>!a.tea)
      if(r&&gap(...r.easel)<3.4)r.page=(r.page+1)%r.pictures.length
    }else if(kind==='music'&&gap(pastimes.box.x,pastimes.box.z)<3.1){
      if(id===true&&!pastimes.box.playing)Object.assign(pastimes.box,{note:0,t:0,playing:true})
      if(id===false)stopMusicBox()
    }else if((kind==='pet'||kind==='greet')&&Number.isInteger(id)){
      const who=(kind==='pet'?actors.cats:[actors.neighbour,...actors.folk])[id]
      if(!who||gap(who.x,who.z)>4.25)return
      if(kind==='pet'){who.petAt=game.age;who.wait=11}
      else{who.last=game.age;who.when=game.age+.16;who.met=true}
    }
  }
  function interact(){
    const action=interaction()
    if(!action)return
    const kind=action.id
    if(kind==='bell')return s.command('bell')
    action.act()
    if(s.host)return
    if(kind==='flowers')s.command('flowers',prefs.flowers)
    if(kind==='musicBox')s.command('music',pastimes.box.playing)
    if(kind==='sketch')s.command('art')
    if(kind==='pet')s.command('pet',actors.cats.indexOf(closestCat()))
    if(kind==='greet')s.command('greet',[actors.neighbour,...actors.folk].findIndex(p=>p.last===game.age))
    if(['closeDoor','openDoor','openStudio','openTea'].includes(kind)){
      const k=visitorRooms.findIndex(r=>interest(...r.knob,2.16))
      if(k>=0)s.command('door',k,visitorRooms[k].target)
    }
  }
  const scene=sharedScene(s)
  function frame(dt){
    for(const p of s.visitors.values())if(p.stone&&!advanceSkip(p.stone,dt))p.stone=null
    scene.follow(dt)
    // Only smooth the visible hull. Steering, collisions and relayed snapshots
    // keep the authoritative position, even on a spectator's slow connection.
    const helm=pilot(),heading=launch?.yaw
    if(helm===null||helm===s.myId)launch=null
    else{
      const k=1-exp(-dt*9)
      if(!launch||dist(launch.x,launch.z,skiff.x,skiff.z)>4)launch={...skiff}
      for(const key of ['x','z','helm','turn','speed','foam'])launch[key]=lerp(launch[key],skiff[key],k)
      launch.yaw=wrap(launch.yaw+wrap(skiff.yaw-launch.yaw)*k)
    }
    if(ridingAlong()&&!skiff.transfer){
      if(heading!=null)eye.yaw=wrap(eye.yaw+wrap(launchPose().yaw-heading))
      skipperView()
    }
    s.play.frame(dt)
  }
  return {pose,receivePose,receiveGroup,sitDown,adjustSeat,validSeat,check,release,command,event,
    draw:view=>drawCompanions(s,view),hazard,occupied,nearOthers,interact,frame,
    snapshot:scene.snapshot,restore:scene.restore,boatState,validBoat,syncBoat,get pilot(){return pilot()},get launch(){return launch}}
}

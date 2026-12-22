// The movement stream is disposable. A sequence number prevents late poses
// from rewinding a friend. Train riders use car coordinates through the tunnel.
const companionNumber=n=>Number.isFinite(n)&&Math.abs(n)<=1e7
const finiteRow=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(companionNumber)
const rounded=n=>Math.round(n*1000)/1000
function companionPose(){
  const r=game.ride,f=game.fishing
  const flags=(r?1:0)|(r?.sitting?2:0)|(onSill()?4:0)|(gait.swimming?8:0)|
    (gait.air?16:0)|(f?32:0)|(game.sailing?64:0)
  const stride=gait.side*cos(gait.phase*PI)*gait.weight
  return [eye.x,gait.air?gait.altitude:eye.foot,eye.z,wrap(eye.yaw),eye.pitch,
    stride,flags,clamp(game.age-wavedAt,0,2),r?.u||0,r?.v||0,f?.yaw||0,f?.range||0].map(rounded)
}
function validPose(r){
  return finiteRow(r,12)&&abs(r[0])<10000&&abs(r[2])<10000&&r[1]>=-6&&r[1]<200&&
    abs(r[3])<3.15&&abs(r[4])<1.6&&abs(r[5])<=1.2&&Number.isInteger(r[6])&&r[6]>=0&&r[6]<128&&
    r[7]>=0&&r[7]<=2&&abs(r[8])<=13&&abs(r[9])<=2&&abs(r[10])<3.16&&r[11]>=0&&r[11]<13
}
function drawCompanions(party,view){
  const now=wallClock()
  for(const p of party.visitors.values()){
    if(p.id===party.myId||!p.point)continue
    const next=p.point,last=p.last||next
    const f=clamp((now-p.when)*15)
    const blend=i=>lerp(last[i],next[i],f)
    const flags=next[6],chair=p.seat&&seats.find(b=>b.id===p.seat[0])
    let x=blend(0),y=blend(1),z=blend(2),yaw=last[3]+wrap(next[3]-last[3])*f
    let sitting=!!(flags&2),lift=.475
    if(chair){
      const slot=benchSlots(chair)[p.seat[1]]
      x=slot.x;y=chair.y;z=slot.z;yaw=chair.yaw
      sitting=true;lift=chair.top
    }else if(flags&1){
      ;[x,y,z]=onTrainLane(actors.train,blend(8),blend(9))
      if(sitting)yaw=next[9]>0?PI:0
    }
    const d=near(x,z)
    if(d>144||(d<.39&&abs(y-eye.foot)<1.9)||!visibleLife(view,x,y+.88,z,1.23))continue
    const wave=wavePose(next[7]+max(0,now-p.when-.067))
    const blink=fract(game.tide*.263+p.id*.39)>.965
    if(!sitting&&!(flags&89)&&d<34)contact(x,y,z,.305,.212,yaw)
    pose(x,y,z,0,()=>dressWalker(p.look,yaw,wave.up,wave.wrist,blink,d>19,
      sitting?lift:0,blend(5),clamp(blend(4)*.44,-.47,.48),!!(flags&16),!!(flags&32)))
    if(flags&32&&d<45){
      const dx=sin(next[10]),dz=cos(next[10])
      const hand=[x+.24*dz+.31*dx,y+1,z-.24*dx+.31*dz],tip=[hand[0]+2.4*dx,y+1.42,hand[2]+2.4*dz]
      const bob=[x+dx*next[11],.064,z+dz*next[11]]
      tube(hand,tip,.018,0x855843,6,.006);tube(tip,bob,.003,0xd5d9d6,5)
      oval(...bob,.046,.087,.046,VERM,8,5)
    }
  }
}
function companionSeat(id,n){
  const b=seats.find(b=>b.id===id)
  return b&&Number.isInteger(n)&&benchSlots(b)[n]?b:null
}
function sharedVillage(s){
  const now=()=>performance.now()
  let helm=null,heldAt=0,lastGroup=0,boatTick=0,remoteSeat=null
  const pose=companionPose
  const validSeat=a=>Array.isArray(a)&&a.length===2&&(a[0]==='@train'?
    Number.isInteger(a[1])&&a[1]>=0&&a[1]<36:!!companionSeat(a[0],a[1]))
  const eachOther=fn=>{
    for(const p of s.visitors.values())if(p.id!==s.myId&&p.point)fn(p.point,p)
  }
  function receivePose(p,n,row){
    if(!Number.isSafeInteger(n)||n<=(p.seq||0)||!validPose(row))return
    const prior=p.point
    p.seq=n
    p.last=prior&&dist(prior[0],prior[2],row[0],row[2])<4&&prior[6]===row[6]?prior:row
    p.point=row;p.when=wallClock()
  }
  function receiveGroup(seq,members){
    if(!Number.isSafeInteger(seq)||seq<=lastGroup||!Array.isArray(members)||members.length>4)return
    lastGroup=seq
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
      sit(b,false,benchSlots(b)[seat[1]])
      eye.yaw=b.yaw;eye.pitch=-.093
    }else if(remoteSeat){
      remoteSeat=null
      if(game.ride?.sitting)trainSeat(true,null)
      else if(game.seat)stand(true)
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
    else if(kind==='pilot'){
      if(!game.sailing&&boatAction()?.id==='sail'){
        helm=s.myId;heldAt=now();boardSkiff(true)
      }else s.command('moored',boatState())
    }
  }
  function boatState(){
    const b=skiff
    return [b.x,b.z,b.yaw,b.dock,b.speed,b.turn,b.foam,b.helm,Number(b.anchored)].map(rounded)
  }
  function applyBoat(a,guest=false){
    if(!finiteRow(a,9)||abs(a[0])>10000||abs(a[1])>10000||abs(a[2])>3.15||
      ![0,1].includes(a[3])||abs(a[4])>5||abs(a[5])>1.6||abs(a[6])>1.1||abs(a[7])>1.6||![0,1].includes(a[8]))return false
    if(guest&&dist(skiff.x,skiff.z,a[0],a[1])>max(4,min(18,(now()-heldAt)*.006)))return false
    ;[skiff.x,skiff.z,skiff.yaw,skiff.dock,skiff.speed,skiff.turn,skiff.foam,skiff.helm]=a
    skiff.anchored=!!a[8]
    return true
  }
  function check(){
    if(helm===s.myId){
      if(!game.sailing){s.command('moored',boatState());helm=null}
      else if(!s.host)s.command('steer',boatState())
    }else if(s.host&&helm!==null&&now()-heldAt>12000){
      helm=null;moorAt(skiff.dock)
    }
  }
  function release(p){
    if(p.id===helm){helm=null;moorAt(skiff.dock)}
  }
  function command(p,[kind,id,value]){
    if(!s.host||!p)return
    const point=p===s.me?pose():p.point
    if(kind==='stand'){
      p.seat=null
      if(p===s.me)adjustSeat()
      s.changed();return
    }
    if(kind==='steer'||kind==='moored'){
      if(p.id!==helm)return
      if(applyBoat(id,p!==s.me)){
        heldAt=now()
        if(kind==='moored')helm=null
      }
      return
    }
    if(!point)return
    const [x,y,z,,,,flags]=point
    const gap=(a,b)=>dist(a,b,x,z)
    if(kind==='cushion'){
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
      if(!b||p.seat||gap(b.x,b.z)>2.8||abs(y-b.y)>1.48||flags&121)return
      const slots=benchSlots(b)
      const order=slots.map((_,i)=>i).sort((a,b)=>gap(slots[a].x,slots[a].z)-gap(slots[b].x,slots[b].z))
      p.seat=RoomRules.chooseSeat(s.visitors,p.id,id,slots.length,order)
      if(!p.seat){tell(p,'full');return}
      if(p===s.me)adjustSeat()
      s.changed()
    }else if(kind==='boat'){
      if(helm!==null||p.seat||gap(skiff.x,skiff.z)>4.6||flags&49)return tell(p,'busy')
      helm=p.id;heldAt=now();tell(p,'pilot')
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
  const scene=sharedScene(s,()=>helm,h=>{helm=h},boatState,applyBoat)
  function frame(dt){
    if(s.myId===helm&&!s.host&&game.sailing&&(boatTick+=dt)>=.095){
      boatTick=0;s.command('steer',boatState())
    }
    scene.follow(dt)
  }
  return {pose,receivePose,receiveGroup,sitDown,adjustSeat,validSeat,check,release,command,event,
    draw:view=>drawCompanions(s,view),hazard,occupied,nearOthers,interact,frame,
    snapshot:scene.snapshot,restore:scene.restore,get pilot(){return helm}}
}

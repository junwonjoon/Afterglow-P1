// The host owns admission, occupancy, shared events and the world clock.
// The joiner sees no village data until control + pose lanes pass the handshake.
function seaParty({name,mode,invite,notify}){
  const host=!invite,online=mode==='online',version=3,door=RoomRules.door()
  const visitors=new Map(),links=new Map(),sound=voiceMix()
  const ticket=Invitations.randomId(),now=()=>performance.now()
  const digits=String(crypto.getRandomValues(new Uint32Array(1))[0]%10000).padStart(4,'0')
  let myId=host?0:null,bus=null,epoch=0,ready=false,active=false,ended=false,lockedRoom=false
  let joinTime=0,allowedAt=0,retryAt=0,attempt=null,waiting=false,spatial=false,beat=0,nextScene=0
  let media=null,outgoing=null,asking=false,consent=0,timer=0,studioFrame=0
  const self=()=>visitors.get(myId)
  const event=(...args)=>{if(!ended)notify(...args)}
  const local=()=>({id:myId,name,look:closet.look,mic:false,volume:1,seat:null})
  const live=()=>!ended&&active
  const send=(id,data,fast=false)=>links.get(id)?.send(data,fast)
  const publish=(data,fast=false)=>{
    for(const p of visitors.values())if(p.id!==myId)send(p.id,data,fast)
  }
  const command=(...args)=>host?world.command(self(),args):send(0,['use',...args])
  function list(){
    return ['members',spatial,Array.from(visitors.values(),p=>[p.id,p.name,p.look,p.mic,p.seat]),world.boatState()]
  }
  function changed(){
    if(host&&live())publish(list())
    event('members')
  }
  const inviteSend=(peer,msg)=>bus?.send(peer,msg).catch(()=>event('relay',false))
  const reply=(entry,type,...args)=>inviteSend(entry.key,[type,entry.ticket,...args])
  function clearPeer(id){
    const person=visitors.get(id)
    if(person&&host){world.release(person);play.leave(id)}
    links.get(id)?.close()
    links.delete(id);sound.forget(id);visitors.delete(id)
  }
  function reject(p,why='denied'){
    const member=p.until===Infinity
    if(!member)reply(p,why)
    if(p.id!=null){
      send(p.id,['end',why])
      clearPeer(p.id)
    }
    door.remove(p)
    if(member)event('left',p.name)
    changed()
  }
  function cancelPending(reason){
    for(const p of [...door.pending.values(),...door.reserved.values()])if(p.until!==Infinity)reject(p,reason)
    door.rotate()
  }
  function end(reason){
    if(ended)return
    if(host){
      cancelPending('ended')
      publish(['end','ended'])
    }else if(active)send(0,['bye'])
    else if(bus)inviteSend(bus.here,['cancel',ticket])
    ended=true;epoch++
    clearInterval(timer)
    mute()
    for(const link of links.values())link.close()
    links.clear();sound.close()
    const old=bus;bus=null
    // Give a final encrypted denial/cancellation time to leave the outbox.
    if(old)setTimeout(()=>old.close(),150)
    notify('end',reason,active)
  }
  function micUpdate(){
    const me=self()
    if(!live()||!me)return
    me.mic=!!media
    if(!host)send(0,['mic',me.mic])
    changed()
  }
  function mute(){
    consent++;asking=false
    const prior=media;media=null
    sound.stopMic();outgoing=null
    prior?.getTracks().forEach(t=>{t.enabled=false;t.stop()})
    for(const link of links.values())link.transmit(null).catch(()=>{})
    micUpdate()
  }
  function connectMic(link){
    if(!live()||!media||!link?.ready)return
    const current=media
    link.transmit(outgoing).catch(()=>{
      if(media===current&&live()){mute();event('audioError')}
    })
  }
  async function mic(){
    if(!live()||document.hidden||play.quiet)return
    if(asking||media){mute();return}
    sound.enable()
    const id=++consent
    asking=true;event('members')
    try{
      const stream=await navigator.mediaDevices.getUserMedia({
        audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false
      })
      if(!live()||id!==consent||document.hidden){
        stream.getTracks().forEach(t=>t.stop())
        if(id===consent)mute()
        return
      }
      const track=stream.getAudioTracks()[0]
      if(!track||track.readyState!=='live'){stream.getTracks().forEach(t=>t.stop());throw Error('No microphone')}
      media=stream;asking=false
      outgoing=sound.capture(stream)
      track.onended=()=>{if(media===stream)mute()}
      for(const [key,link] of links)if(visitors.has(key))connectMic(link)
      micUpdate()
    }catch{
      if(live()&&id===consent){mute();event('audioError')}
    }
  }
  function receiveMembers(data){
    const [,space,rows,boat]=data
    if(!world.validBoat(boat)||typeof space!=='boolean'||!Array.isArray(rows)||rows.length>4||!rows.length)return
    const ids=new Set(),taken=new Set()
    for(const row of rows){
      if(!Array.isArray(row)||row.length!==5)return
      const [id,n,look,mic,seat]=row
      if(ids.has(id)||!RoomRules.memberId(id)||!n||n!==RoomRules.name(n)||!walkLooks.valid(look)||typeof mic!=='boolean')return
      if(seat!==null){
        if(!world.validSeat(seat)||taken.has(seat.join('/')))return
        taken.add(seat.join('/'))
      }
      ids.add(id)
    }
    if(!ids.has(0)||!ids.has(myId))return end('ended')
    for(const id of visitors.keys())if(!ids.has(id)){
      event('left',visitors.get(id).name)
      clearPeer(id)
    }
    spatial=space
    for(const [id,n,look,mic,seat] of rows){
      const prior=visitors.get(id)
      if(!prior&&id!==myId&&active)event('arrived',n)
      const p=prior||{id,volume:1}
      Object.assign(p,{name:n,look,mic:id===myId?!!media:mic,seat})
      visitors.set(id,p)
    }
    if(active){world.syncBoat(boat);world.adjustSeat()}
    for(const id of ids)if(id&&id!==myId&&!links.has(id))createLink(id,null,true)
    event('members')
    return true
  }
  function onGuest(p,m,fast){
    const id=p.id,type=m[0],val=m[1]
    if(door.reserved.get(id)!==p)return
    if(p.until!==Infinity){
      if(fast||type!=='ready'||val!==version||!links.get(id)?.ready||!door.admit(p))return
      visitors.set(id,{id,name:p.name,look:p.look,mic:false,volume:1,seat:null})
      send(id,['enter',list(),world.snapshot()])
      if(play.state)send(id,['round',play.state])
      connectMic(links.get(id))
      changed();event('arrived',p.name)
      return
    }
    const person=visitors.get(id)
    if(!person)return
    if(type==='walk')return world.receivePose(person,val,m[2],m[3])
    if(fast)return
    if(type==='bye')reject(p,'left')
    else if(type==='outfit'&&walkLooks.valid(val)){person.look=val;changed()}
    else if(type==='mic'&&typeof val==='boolean'){person.mic=val;changed()}
    else if(type==='round')play.input(id,val,m[2],m[3])
    else if(type==='use')world.command(person,m.slice(1))
    else if(type==='voice'&&val!==0&&val!==id&&visitors.has(val)&&typeof m[2]==='string'&&m[2].length<=15000){
      // Forward only to another admitted guest. The sender is bound to the link.
      send(val,['voice',id,m[2]])
    }
  }
  function onHost(m,fast){
    const [type,val,arg,spot]=m
    if(fast){
      if(!active)return
      if(type==='walk')world.receiveGroup(val,arg,spot)
      if(type==='scene')world.restore(val)
      return
    }
    if(type==='end'){end(['removed','locked','ended','late'].includes(val)?val:'ended');return}
    if(!active){
      if(type==='hello'&&val===version&&RoomRules.memberId(arg)&&arg>0&&Number.isInteger(spot)&&spot>=1&&spot<=3){
        myId=arg;attempt.spot=spot
        if(links.get(0)?.ready)send(0,['ready',version])
      }else if(type==='enter'&&myId&&Array.isArray(val)&&receiveMembers(val)){
        active=true;bus?.close();bus=null
        event('ready',attempt.spot)
        world.syncBoat(val[3],true)
        world.restore(arg,true)
        connectMic(links.get(0))
        changed()
      }
      return
    }
    if(type==='members')receiveMembers(m)
    else if(type==='round')play.receive(val)
    else if(type==='miss')play.miss(val)
    else if(type==='voice'&&val&&visitors.has(val)&&val!==myId)links.get(val)?.accept(arg)
    else if(type==='event')world.event(m.slice(1))
  }
  function createLink(id,p,voiceOnly=false){
    if(ended||links.has(id))return
    const caller=voiceOnly?myId<id:host
    const current=()=>!ended&&links.get(id)===link
    const link=villageLink({
      online,caller,channels:!voiceOnly,
      description(sdp){
        if(!current())return
        if(voiceOnly)return send(0,['voice',id,sdp])
        if(host){p.sdp=sdp;reply(p,'offer',sdp)}
        else{attempt.sdp=sdp;inviteSend(bus.here,['answer',ticket,sdp])}
      },
      receive(m,fast){
        if(!current()||voiceOnly)return
        if(host)onGuest(p,m,fast)
        else onHost(m,fast)
      },
      onAudio(track){if(current())sound.listen(id,track)},
      onReady(){
        if(!current())return
        if(voiceOnly)connectMic(link)
        else if(host)send(id,['hello',version,id,p.spot])
        else if(myId)send(0,['ready',version])
      },
      interrupted(pause){
        if(!current())return
        if(pause&&(asking||media))mute()
        if(!pause)connectMic(link)
        event(pause?'interrupt':'back')
      },
      failed(){
        if(!current())return
        if(voiceOnly){
          link.close();sound.forget(id);event('voiceFailed')
        }else if(host)reject(p,'late')
        else end('late')
      }
    })
    links.set(id,link)
    if(caller)link.start()
    return link
  }
  function decide(p,approve){
    if(!host||!live()||door.pending.get(p.key)!==p)return
    if(!approve||lockedRoom)return reject(p)
    if(!door.take(p))return reject(p,door.open()?'expired':'full')
    reply(p,'allow')
    try{createLink(p.id,p)}catch{reject(p,'late')}
    if(!door.open())for(const v of door.pending.values())reject(v,'full')
    changed()
  }
  function signal(peer,msg){
    if(!bus||ended)return
    const [type,stamp,a,b,c]=msg
    if(!RoomRules.token(stamp))return
    if(host){
      if(lockedRoom)return
      if(type==='knock'){
        const state=door.knock(peer,stamp,a,b,c)
        if(state==='new'){event('knock',RoomRules.name(a));changed()}
        if(state!=='repeat'&&state!=='invalid')inviteSend(peer,[state==='new'?'waiting':state,stamp])
        return
      }
      const p=door.pending.get(peer)||[...door.reserved.values()].find(x=>x.key===peer)
      if(!p||p.ticket!==stamp||p.until===Infinity)return
      if(type==='cancel'){reject(p,'cancel');return}
      if(type==='answer'&&p.id){p.answered=true;links.get(p.id)?.accept(a)}
      return
    }
    if(stamp!==ticket||active)return
    if(['denied','expired','locked','rotated','full','late','ended'].includes(type)){end(type);return}
    if(type==='waiting'&&!allowedAt&&!waiting){waiting=true;event('waiting',digits)}
    if((type==='allow'||type==='offer')&&!allowedAt){
      allowedAt=now();event('approved')
    }
    if(type==='offer'&&!attempt){
      attempt={}
      try{createLink(0,null).accept(a)}catch{end('late')}
    }
  }
  function knock(){
    if(!bus||host||active||!ready)return
    if(attempt?.sdp)inviteSend(bus.here,['answer',ticket,attempt.sdp])
    else if(!allowedAt)inviteSend(bus.here,['knock',ticket,name,closet.look,digits])
  }
  async function connect(){
    const turn=++epoch
    ready=false
    let before
    const status=ok=>{
      if(ended||turn!==epoch)return
      if(!bus){before=ok;return}
      ready=ok;event('relay',ready)
      if(ok)knock()
    }
    try{
      const opened=await Invitations.open(mode,invite,(key,m)=>{
        if(turn===epoch)signal(key,m)
      },status)
      if(ended||turn!==epoch){opened.close();return}
      bus=opened
      if(host&&!active){
        visitors.set(0,local());active=true;event('ready',0)
      }
      if(before!==undefined)status(before)
      changed()
    }catch{if(turn===epoch)end('unavailable')}
  }
  async function rotate(lock=false){
    if(!host||!live())return
    lockedRoom=lock;epoch++
    cancelPending(lock?'locked':'rotated')
    const old=bus;bus=null;ready=false
    if(old)setTimeout(()=>old.close(),150)
    changed()
    if(!lock)await connect()
  }
  function tick(){
    if(ended)return
    const t=now()
    if(host)door.sweep(reject)
    else if(!active&&((allowedAt&&t-allowedAt>15000)||(!allowedAt&&t-joinTime>(waiting?120000:25000)))){
      end(allowedAt?'late':waiting?'expired':'absent');return
    }
    if(t>=retryAt){
      retryAt=t+(allowedAt||host?1550:waiting?6250:2150)
      if(host){
        for(const p of door.reserved.values())if(p.until!==Infinity&&!p.answered&&p.sdp)reply(p,'offer',p.sdp)
      }else knock()
    }
    if(!active)return
    const point=world.pose()
    self().point=point
    beat++
    if(host)play.sample(myId,point,beat)
    if(host){
      if(visitors.size>1){
        publish(['walk',beat,Array.from(visitors.values(),p=>[p.id,p.point]).filter(x=>x[1]),world.pilot===null?null:world.boatState()],true)
        if(t>=nextScene){nextScene=t+240;publish(['scene',world.snapshot()],true)}
      }
    }else send(0,['walk',beat,point,world.pilot===myId?world.boatState():null],true)
    for(const [id,v] of visitors)if(id!==myId)sound.place(id,v.point,spatial,v.mic&&!play.quiet?v.volume:0)
    if(media&&$('social').open&&$('voiceSettings').open)$('micLevel').value=sound.peak()
    if(studioFrame++%6===0)world.check()
    if(studioFrame%15===0&&!$('atlas').hidden)paintMap()
  }
  const session={
    host,online,visitors,door,links,mode,end,decide,mic,mute,rotate,command,send,changed,
    levels:sound.levels,setLevel:sound.setLevel,
    // Send a jump on the ordered interaction channel. A door can be used before the next walk tick.
    arrived(){if(!host&&live())send(0,['walk',++beat,world.pose(),null])},
    get me(){return self()},get myId(){return myId},get spawnSlot(){return attempt?.spot??0},get live(){return live()},
    get locked(){return lockedRoom},get spatial(){return spatial},get asking(){return asking},
    get link(){return ready&&host&&bus&&!lockedRoom?location.href.split('#')[0]+bus.fragment:''},
    async begin(){
      sound.enable();joinTime=now();timer=setInterval(tick,1000/15)
      await connect()
    },
    resume:()=>sound.enable(),
    setSpace(value){if(host&&live()){spatial=value===true;changed()}},
    remove(id){
      if(!host||!live()||!id||!visitors.has(id))return
      reject(door.reserved.get(id),'removed')
      rotate(lockedRoom)
    },
    wear(look){
      if(!live()||!walkLooks.valid(look))return
      self().look=look
      if(!host)send(0,['outfit',look])
      changed()
    },
    event:(...args)=>event(...args)
  }
  const world=sharedVillage(session),play=sharedGames(session,publish)
  session.world=world
  session.play=play
  return session
}

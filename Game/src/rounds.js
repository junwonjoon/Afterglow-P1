// Round messages use the reliable room channel. Positions still use the walk
// stream. Only the host decides tags, finds and the finish line.
const playgrounds={
  hide:{bounds:[226,115,266,153],start:[247,134]},
  tag:{bounds:[118,111,150,131],start:[135,121]},
  freeze:{bounds:[56,197,92,208],start:[88,202]}
}
function roundTitle(mode){
  return $('gameKind').querySelector('[value="'+mode+'"]').text
}
function roundSpot(mode,i){
  const [x,z]=playgrounds[mode].start
  if(mode==='freeze')return [x,z-3+2*i,-PI/2]
  const offset=[[-1.8,0],[1.8,0],[0,-1.8],[0,1.8]][i]
  return [x+offset[0],z+offset[1],atan2(-offset[0],-offset[1])]
}
function arriveOnFoot([x,z,yaw,pitch=-.102]){
  const foot=heightAt(x,z)
  seatShift=pat=pastimes.skip=null;wavedAt=-10
  Object.assign(eye,{x,z,yaw,foot,lift:1.6,y:foot+1.6,pitch})
  clearInput();settleStride();touchWalk()
}
function inField(mode,x,z){
  const [a,b,c,d]=playgrounds[mode].bounds
  return x>=a&&x<=c&&z>=b&&z<=d
}
function roundSight(a,b,seeking){
  const dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y-.37,d=hypot(dx,dz)
  if(seeking&&(abs(wrap(atan2(dx,dz)-a.yaw))>.46||abs(atan2(dy,d)-a.pitch)>.41))return false
  for(let i=.11;i<d-.09;i+=.105){
    const f=i/d,x=a.x+dx*f,z=a.z+dz*f,y=a.y+1.56+dy*f
    if(heightAt(x,z)>y||!hasClearance(x,z,y,.06))return false
  }
  return true
}
function validRound(r){
  const ids=list=>Array.isArray(list)&&list.length<=4&&new Set(list).size===list.length&&list.every(RoomRules.memberId)
  return !!r&&Number.isSafeInteger(r.id)&&r.id>0&&typeof r.mode==='string'&&Object.hasOwn(playgrounds,r.mode)&&
    [25,40].includes(r.wait)&&[r.at,r.guard,r.until].every(Number.isSafeInteger)&&r.at>=0&&r.until>=r.at&&r.until-r.at<=130000&&
    ids(r.players)&&r.players.includes(0)&&r.players.includes(r.leader)&&(!r.at||r.players.length>=2)&&
    [r.found,r.slips].every(a=>ids(a)&&a.every(id=>r.players.includes(id)))&&
    (r.cue===null||Array.isArray(r.cue)&&r.cue.length===3&&r.cue.every(Number.isFinite)&&r.mode==='freeze'&&
      Number.isSafeInteger(r.cue[0])&&r.cue[0]>0&&r.cue[1]>=r.at&&r.cue[1]<=r.until+4000&&
      r.cue[2]-r.cue[1]>=900&&r.cue[2]-r.cue[1]<=2900)&&(!r.slips.length||!!r.cue)&&
    ['','walk','together','time','finish'].includes(r.end)
}
function sharedGames(s,publish){
  const t=bayLabel,now=()=>Math.round(game.age*1000)
  let state=null,engine=null,serial=0,request=0,consent=0,entered=0,ack=0,penalty=0,stepLeft=0,signal=''
  const outside=new Map(),stumbles=new Map()
  const playing=id=>!!state?.at&&state.players.includes(id)
  const active=()=>playing(s.myId)&&entered===state.id
  const quiet=()=>active()&&state.mode==='hide'
  const counting=()=>quiet()&&state.leader===s.myId&&now()<state.at+state.wait*1000
  const stopped=()=>!!state?.cue&&now()>=state.cue[1]&&now()<state.cue[2]
  const available=()=>!game.seat&&!game.ride&&!game.sailing&&!game.fishing&&!gait.air&&!gait.swimming&&
    !gait.crossing&&!skiff.transfer&&!document.hidden&&!$('wardrobe').open&&$('atlas').hidden
  const name=id=>s.visitors.get(id)?.name||'…'
  function send(kind,value){
    const id=state?.id
    if(s.host)input(0,id,kind,value)
    else s.send(0,['round',id,kind,value])
  }
  function update(next=state){
    publish(['round',next])
    receive(next)
  }
  function propose(mode,wait){
    if(!s.host||state||!Object.hasOwn(playgrounds,mode)||![25,40].includes(wait)||!available())return false
    consent=++serial
    state={id:serial,mode,wait,players:[0],at:0,until:0,leader:0,guard:0,found:[],cue:null,slips:[],end:''}
    update()
    return true
  }
  function join(){
    if(!state||state.at||!available())return false
    consent=state.id
    send('join')
    return true
  }
  function start(){
    if(!s.host||!state||state.at||state.players.length<2||!available())return false
    const {players,mode,id,wait}=state
    for(const n of players){
      const p=s.visitors.get(n)
      if(!p||p.seat||!p.point||(p.point[6]&121)||n&&wallClock()-p.when>.8)return false
    }
    const at=now()+3000
    const leader=mode==='freeze'?0:players[(id-1)%players.length]
    engine=VillagePlay.start({id,mode,party:players,host:0,leader,ready:players,now:at,hideSeconds:wait,
      visible:(a,b)=>roundSight(a,b,mode==='hide')})
    if(!engine)return false
    Object.assign(state,{at,leader,until:engine.until,guard:at})
    update()
    return true
  }
  function leave(id){
    if(!state?.players.includes(id))return
    engine?.leave(id)
    if(id===0||engine?.over)state.end=engine?.over||'walk'
    else{
      for(const key of ['players','found','slips'])state[key]=state[key].filter(n=>n!==id)
      outside.delete(id)
    }
    update()
  }
  function withdraw(){
    consent=0
    send('leave')
  }
  function input(from,id,kind,value){
    if(!s.host||!state||state.id!==id||!s.visitors.has(from))return
    if(kind==='leave')return leave(from)
    if(!engine){
      if(kind==='join'&&!state.players.includes(from)){
        state.players.push(from)
        state.players.sort((a,b)=>a-b)
        update()
      }
      return
    }
    if(!playing(from))return
    if(kind==='ack')engine.acknowledge(from,value,now())
    if(kind==='touch'&&state.players.includes(value)){
      const stamp=now()
      if(!engine.enqueue(from,{round:id,to:value,n:++request,t:stamp-50},stamp))miss(id,from)
    }
  }
  function miss(id,to=s.myId){
    if(!state||id!==state.id)return
    if(to!==s.myId)return s.send(to,['miss',id])
    bayNotice(state.mode==='hide'?t('Keep them in sight for a moment.','친구를 잠깐 더 바라봐 주세요.'):t('Move closer to tag.','조금 더 가까이 다가가세요.'))
  }
  function touch(){
    if(!active()||state.leader!==s.myId||state.mode==='freeze'||counting()||now()<state.guard)return
    const seeker=state.mode==='hide'
    let best=seeker?12.01:1.26,id=null
    for(const n of state.players){
      if(n===s.myId||state.found.includes(n))continue
      const p=s.visitors.get(n)?.point
      if(!p)continue
      const d=near(p[0],p[2])
      if(d<best&&roundSight({...eye,y:eye.foot},{x:p[0],y:p[1],z:p[2]},seeker)){best=d;id=n}
    }
    if(id===null)miss(state.id)
    else send('touch',id)
  }
  // Compare confirmed results on both sides of the room. A late joiner
  // sees the current role, without replaying an old tag or discovery.
  let exchange=null
  function gesture(id){
    const t=now()
    if(exchange){
      const age=t-exchange.at
      if(age>=1350)exchange=null
      else if(id===exchange.from||id===exchange.to){
        const reaching=id===exchange.from
        return {kind:reaching?'reach':exchange.kind,aim:reaching?s.visitors.get(exchange.to)?.point:null,
          strength:step(0,210,age)*step(reaching?790:1350,reaching?415:870,age)}
      }
    }
    if(!playing(id))return null
    if(state.mode==='hide'&&id===state.leader){
      const left=state.at+state.wait*1000-t
      if(left>0)return {kind:'count',strength:step(0,360,left)}
    }
    if(stopped()){
      const age=t-stumbles.get(id)
      const strength=step(0,140,t-state.cue[1])*step(0,180,state.cue[2]-t)
      if(age>=0&&age<760)return {kind:'stumble',strength,progress:age/760}
      return {kind:'freeze',strength}
    }
    return null
  }
  function receive(next){
    if(!validRound(next)||next.id<serial||!state&&next.id===serial)return
    if(state&&(state.id!==next.id||state.mode!==next.mode||state.wait!==next.wait||state.at&&state.at!==next.at))return
    serial=next.id
    const invited=!state||state.id!==next.id
    if(invited||!next.at)exchange=null
    else if(state.at&&next.mode==='tag'&&state.leader!==next.leader){
      exchange={from:state.leader,to:next.leader,kind:'tagged',at:next.guard-VillagePlay.protection}
    }else if(state.at&&next.found.length>state.found.length){
      const win=next.mode==='freeze'
      exchange={from:win?null:next.leader,to:next.found.at(-1),kind:win?'finish':'found',at:now()}
    }
    if(next.cue){
      if(!next.slips.length)stumbles.clear()
      for(const id of next.slips)if(!stumbles.has(id))stumbles.set(id,now())
    }
    state=next
    if(next.end||entered&&!playing(s.myId)){
      if(entered){
        const result=next.end==='finish'?name(next.found[0])+t(' reached the flags!',' 님이 깃발에 도착했어요.'):
          next.end==='together'?t('Everyone found!','모두 찾았어요!'):
          next.end==='time'?t('Time’s up.','시간이 다 됐어요.'):t('Back to the walk.','산책으로 돌아왔어요.')
        bayNotice(result+(next.mode==='hide'?t(' Mic stays off.',' 마이크는 꺼져 있어요.'):''))
        $('roundHUD').hidden=true
        clearInput()
      }
      consent=entered=ack=penalty=stepLeft=0;signal=''
      if(next.end){state=engine=null;outside.clear();stumbles.clear()}
      s.event('round')
      return
    }
    if(invited&&!next.at&&!s.host)bayNotice(roundTitle(next.mode)+t(' · Press G to join',' · G를 눌러 참여해요'))
    if(playing(s.myId)&&entered!==next.id){
      // A host can't move or silence someone who didn't accept this round.
      if(consent!==next.id||!available())return withdraw()
      entered=next.id
      if(quiet()&&(s.me.mic||s.asking))s.mute()
      s.event('playStart')
      arriveOnFoot(roundSpot(next.mode,next.players.indexOf(s.myId)))
      refreshHud(true)
    }
    if(active()&&next.cue&&next.cue[0]!==ack){
      ack=next.cue[0]
      if(!s.host)send('ack',ack)
    }
    if(active()&&next.slips.includes(s.myId)&&penalty!==ack){
      penalty=ack
      stepLeft=1
    }
    s.event('round')
  }
  function sample(id,row,n){
    if(!engine||!playing(id))return
    const stamp=now()
    if(stamp<state.at)return
    const [x,y,z,yaw,pitch]=row
    if(!inField(state.mode,x,z)){
      if(!outside.has(id))outside.set(id,stamp)
      if(stamp-outside.get(id)>=3000)leave(id)
      return
    }
    outside.delete(id)
    const result=engine.pose(id,{round:state.id,n,t:stamp,x,y,z,yaw,pitch},stamp)
    if(result==='one-step'){
      state.slips.push(id)
      update()
    }else if(result==='accepted'&&state.mode==='freeze'&&x<=60&&!stopped()){
      update({...state,found:[id],end:'finish'})
    }
  }
  function judge(){
    const clock=now()
    if(!engine.playing(clock)){
      if(engine.over){state.end=engine.over;update()}
      return
    }
    if(state.mode==='freeze'){
      if(!state.cue||clock>=state.cue[2]){
        const cue=engine.beginStop(clock,clock+2050+Math.random()*1400,1260+Math.random()*1080)
        if(cue){
          state.cue=[cue.serial,cue.start,cue.end];state.slips=[]
          update()
        }
      }
      return
    }
    const claim=engine.resolve(clock)
    if(!claim)return
    if(!claim.ok)return miss(state.id,claim.from)
    if(state.mode==='tag')update({...state,leader:engine.leader,guard:clock+VillagePlay.protection,end:engine.over})
    else update({...state,found:[...state.found,claim.to],end:engine.over})
  }
  function status(){
    const el=$('roundHUD'),clock=now(),remaining=at=>Math.max(0,ceil((at-clock)/1000))
    const blind=counting(),red=stopped(),leader=s.myId===state.leader
    let cue='',message='',detail='',time=remaining(state.until)
    if(!inField(state.mode,eye.x,eye.z)){
      message=t('Return to the play area','놀이 장소로 돌아오세요')
      detail=t('After 3 seconds outside you’ll leave the game.','3초 동안 밖에 있으면 놀이에서 빠져요.')
    }else if(clock<state.at){
      message=roundTitle(state.mode)
      detail=t('Starting in ','시작까지 ')+remaining(state.at)+t('s','초')
    }else if(state.mode==='freeze'){
      cue=red?'stop':'go'
      const slipped=state.slips.includes(s.myId)
      message=red?(slipped?t('One step back','한 걸음 뒤로'):t('Stop!','멈춰요!')):t('Walk to the flags','깃발까지 걸어요')
      detail=ceil(max(0,eye.x-60))+' m · '+time+t('s','초')
    }else if(state.mode==='tag'){
      message=leader?t('You’re it','내가 술래'):t('It’s ','술래는 ')+name(state.leader)
      detail=(state.guard>clock?t('Safe for ','보호 시간 ')+remaining(state.guard)+t('s','초'):
        leader?t('E · Tag a friend','E · 친구 잡기'):t('Stay out of reach','술래를 피하세요'))+' · '+time+t('s','초')
    }else{
      const seek=state.at+state.wait*1000
      if(clock<seek){
        message=blind?t('Close your eyes','눈을 감아요'):t('Find a hiding spot','숨을 곳을 찾아요')
        detail=t('Seeking starts in ','찾기 시작까지 ')+remaining(seek)+t('s','초')
      }else{
        message=leader?t('Look, then press E','바라보고 E로 찾기'):state.found.includes(s.myId)?
          t('You were found','술래가 찾았어요'):t('Stay hidden','꼭꼭 숨어요')
        detail=state.found.length+' / '+(state.players.length-1)+t(' found · ','명 찾음 · ')+time+t('s','초')
      }
    }
    if(cue!==signal){
      signal=cue
      if(cue)audio?.playSignal(cue==='go')
    }
    const summary=message+' · '+detail
    if(el.textContent!==summary)el.textContent=summary
    el.hidden=false
    el.classList.toggle('counting',blind)
    el.classList.toggle('red',red)
  }
  function frame(dt){
    if(engine)judge()
    if(!active())return
    if(stepLeft>0){
      const back=min(dt*3.35,stepLeft)
      move(back,0)
      stepLeft-=back
    }
    status()
  }
  function draw(){
    if(!state?.at||!active()&&state.mode==='hide')return
    if(state.mode!=='freeze'){
      const [l,b,r,t]=playgrounds[state.mode].bounds
      for(let x=l;x<=r;x+=2)for(const z of [b,t])if(near(x,z)<9)marker(x,z)
      for(let z=b+2;z<t;z+=2)for(const x of [l,r])if(near(x,z)<9)marker(x,z)
      return
    }
    function marker(x,z){
      const y=heightAt(x,z)
      if(hasClearance(x,z,y+.02,.13))oval(x,y+.023,z,.094,.044,.094,0xffe5ac,8,4,BORE_LIGHT)
    }
    const color=stopped()?0xf67556:0x5bdbb1,cream=0xfff1d0
    // Leave enough headroom to run and jump through the finish.
    for(const z of [197,208]){
      const y=heightAt(60,z)
      cyl(60,(y+5.96)/2,z,.046,5.96-y,0x876244)
      oval(60,5.97,z,.113,.113,.113,cream,10,6,BORE_LIGHT)
    }
    const point=i=>[60,5.84-.41*sin(PI*i/14),197+11*i/14]
    for(let i=0;i<14;i++){
      const a=point(i),b=point(i+1),c=point(i+.5)
      c[0]+=.075*sin(game.tide*2.2+i*.64);c[1]-=.58
      tube(a,b,.014,0x975f39,5)
      face([a,b,c],i%2?color:cream,BORE_LIGHT)
      face([b,a,c],i%2?color:cream,BORE_LIGHT)
    }
  }
  return {propose,join,start,withdraw,leave,input,receive,sample,miss,touch,frame,draw,playing,gesture,
    get state(){return state},get active(){return active()},get quiet(){return quiet()},
    get locked(){return active()&&(now()<state.at||counting()||stopped()&&state.slips.includes(s.myId))}}
}

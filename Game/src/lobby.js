let bayTimeout
function bayNotice(text){
  const el=$('seaNotice')
  clearTimeout(bayTimeout)
  el.textContent=text;el.hidden=false
  bayTimeout=setTimeout(()=>{el.hidden=true},4600)
}
// Retire the bearer fragment before a player can share a screenshot, open
// external content, or navigate the game. Merely opening it never phones home.
const walkInvite=(()=>{
  const read=()=>{
    if(!location.hash.startsWith('#walk-'))return null
    const value=Invitations.parse(location.hash)
    try{history.replaceState(null,'',location.href.split('#')[0])}catch{}
    return value||false
  }
  return {initial:read(),read}
})()
function bindLobby(){
  const t=bayLabel,dialog=$('social')
  let invitation=null,party=null,finished=false,confirmation='',tipTimer,relayTimer
  const text=(id,value)=>$(id).textContent=value
  function button(id,action){$(id).onclick=action}
  function note(str){
    if(!dialog.open)return bayNotice(str)
    clearTimeout(tipTimer)
    text('bayStatus',str)
    tipTimer=setTimeout(()=>text('bayStatus',''),6500)
  }
  function stage(id){
    for(const k of ['quay','connecting','gathered'])$(k).hidden=k!==id
    $('selectLink').hidden=true;text('bayStatus','')
    dialog.scrollTop=0
  }
  function close(){
    if(finished)return location.reload()
    confirmation=''
    if(party&&!party.live)party.end('cancel')
    dialog.close()
    if(game.party&&game.phase==='menu')resumeGame()
  }
  function privacy(){
    const online=(invitation?.mode||$('linkMode').value)==='online'
    text('privacy',online?
      t('Online beta uses EMQX for encrypted introductions and Cloudflare STUN for direct connections. They see your IP. Friends can see your network address. Invite people you trust. Mic starts off.',
        '온라인 베타는 암호화한 초대 정보를 EMQX에서 교환하고 Cloudflare STUN으로 연결 주소를 찾아요. 두 서비스와 친구에게 IP가 보일 수 있어요. 믿는 사람과만 링크를 나누세요. 마이크는 꺼진 채 시작해요.'):
      t('Only tabs in this browser profile can meet. No external introduction service. Mic starts off.',
        '같은 브라우저 프로필의 다른 탭에서만 열 수 있어요. 외부 중개를 사용하지 않아요. 마이크는 꺼진 채 시작해요.'))
  }
  function openInvite(value){
    if(party||game.phase!=='title')return
    if(value===false){
      bayNotice(t('This invitation is incomplete. Ask for a new link.','링크가 온전하지 않아요. 친구에게 다시 받으세요.'))
      return
    }
    invitation=value||null
    stage('quay')
    $('newVisit').hidden=$('pasteLink').hidden=!!invitation
    $('pasteLink').open=false;$('visitLink').value=''
    const label=invitation?t('Join a friend','친구와 만나기'):t('Walk together','함께 걷기')
    text('roomTitle',label)
    text('socialIntro',invitation?
      t('Choose a name and ask the host to let you in. Your solo walk stays as you left it.','이름을 고르고 방장에게 입장을 요청하세요. 혼자 걷던 산책 기록은 그대로 남아요.'):
      t('Meet at the lookout, catch the local train, or share a bench at sunset. Up to four walkers.','전망대에서 만나 전철을 타거나 노을 지는 벤치에 함께 앉아 봐요. 네 명까지 함께 걸을 수 있어요.'))
    text('startRoom',invitation?t('Ask to join','입장 요청'):t('Create a room','방 만들기'))
    if(!$('nickname').value)$('nickname').value=pick(prefs.language==='ko'?['윤','하루','여름','솔','모래','소라']:['Sora','Rei','Nori','Ari','Yuki','Kai'])
    privacy()
    dialog.showModal()
    $('nickname').focus({preventScroll:true});$('nickname').select()
  }
  function node(tag,content,action,cls){
    const el=document.createElement(tag)
    if(content!=null)el.textContent=content
    if(action)el.onclick=action
    if(cls)el.className=cls
    return el
  }
  function requests(){
    const count=party.door.pending.size
    $('partyPanel').classList.toggle('pending',!!count)
    text('partyCount',count?t(count+' waiting','대기 '+count+'명'):party.visitors.size+' / 4')
    const box=$('knocks')
    const rows=[]
    for(const p of party.door.pending.values()){
      const row=node('div',null,null,'request')
      row.append(node('span',p.name+' · '+p.code),
        node('button',t('Decline','거절'),()=>party.decide(p,false),'bayText'),
        node('button',t('Admit','승인'),()=>party.decide(p,true),'smallOutline'))
      rows.push(row)
    }
    if(count)rows.unshift(node('p',t('Check the four digits with your friend before admitting.','승인하기 전에 친구와 네 자리 번호를 확인하세요.'),null,'note'))
    box.replaceChildren(...rows)
  }
  function level(input,value,change){
    input.value=round(value*100)
    const paint=()=>{
      input.nextElementSibling.textContent=input.value+'%'
      input.setAttribute('aria-valuetext',input.value+'%')
      input.style.setProperty('--level',100*input.value/input.max+'%')
    }
    input.oninput=()=>{change(Number(input.value)/100);paint()}
    paint()
  }
  function gamePanel(){
    if(!party?.live)return
    const {play,host,myId}=party,r=play.state,mode=r?.mode||$('gameKind').value
    const joined=r?.players.includes(myId),running=!!r?.at
    text('gameTitle',r?play.title(mode)+(running?t(' · In play',' · 놀이 중'):t(' · Invitation',' · 참여 모집 중')):t('Play a game','한 판 놀기'))
    $('chooseGame').hidden=!host||!!r
    $('hideTime').hidden=!host||!!r||mode!=='hide'
    const rule=mode==='tag'?t('75 seconds at the well. Press E within 1.25 m to tag. After a tag, everyone gets 3 seconds to move.',
      '우물 광장에서 75초 동안 놀아요. 1.25m 안에서 E로 잡으면 술래가 바뀌고 3초간 잡히지 않아요.'):
      mode==='hide'?t('Hide in the alleys for '+(r?.wait||$('hideSeconds').value)+'s. Seek for 90s. Look at a friend, then press E within 12 m. No map pins or voice. Turn your mic back on after the round.',
        '저녁 골목에서 '+(r?.wait||$('hideSeconds').value)+'초 동안 숨고 90초 동안 찾아요. 12m 안에서 친구를 잠깐 바라보고 E를 누르세요. 지도와 음성은 잠시 쉬어요. 마이크는 끝나고 직접 켜 주세요.'):
        t('Reach the beach flags in 90 seconds. Move on green and freeze on red. Move too late and take one step back.',
          '90초 안에 해변 깃발까지 가세요. 초록 신호에 걷고 빨강 신호에 멈춰요. 늦게 멈추면 한 걸음 물러나요.')
    text('gameRules',!host&&!r?t('The host can invite you to play. Join any round you like.','방장이 놀이를 제안하면 원하는 판에 참여할 수 있어요.'):
      rule+(running?'':t(' Only players who join will move there.',' 참여한 사람만 놀이 장소로 이동해요.')))
    text('gameReady',r?(running?t('Playing · ','참여 중 · '):t('Ready · ','준비 · '))+r.players.map(id=>party.visitors.get(id)?.name).join(', '):
      host?t('You need at least two players.','둘 이상 모이면 시작할 수 있어요.'):'')
    $('offerGame').hidden=!host||!!r
    $('joinGame').hidden=host||!r||running||joined
    $('beginGame').hidden=!host||!r||running
    $('beginGame').disabled=!r||r.players.length<2
    $('quitGame').hidden=!joined
    text('quitGame',host?(running?t('End game','놀이 끝내기'):t('Cancel','제안 취소')):running?t('Leave game','놀이 나가기'):t('Withdraw','참여 취소'))
    for(const id of ['toggleMic','partyMic'])$(id).disabled=play.quiet
  }
  function members(){
    if(!party?.live)return
    const p=party,muted=!p.me?.mic
    const label=p.asking?t('Cancel mic','요청 취소'):muted?t('Mic off','마이크 꺼짐'):t('Mic on','마이크 켜짐')
    for(const id of ['toggleMic','partyMic']){
      const btn=$(id)
      btn.querySelector('span').textContent=label
      btn.querySelector('use').setAttribute('href',muted?'#micOff':'#micOn')
      btn.setAttribute('aria-pressed',String(!muted))
      btn.setAttribute('aria-label',p.asking?label:muted?t('Turn on mic','마이크 켜기'):t('Turn off mic','마이크 끄기'))
    }
    requests()
    $('hostPanel').hidden=!p.host
    $('copyLink').disabled=!p.link
    $('renew').hidden=p.locked
    text('copyLink',p.locked?t('Room locked','잠긴 방'):!p.link?t('Connecting…','연결 중…'):t('Copy invite link','초대 링크 복사'))
    text('invitationState',p.locked?t('Old links have expired.','이전 링크는 만료됐어요.'):
      !p.door.open()?t('Room full','정원이 찼어요'):p.online?t('Valid until locked or replaced','잠그거나 바꿀 때까지 유효'):t('This browser only','이 브라우저 전용'))
    text('toggleLock',p.locked?t('Unlock','열기'):t('Lock','잠그기'))
    if($('selectLink').value!==p.link){$('selectLink').value='';$('selectLink').hidden=true}
    for(const key of ['micGain','voiceVolume'])level($(key),p.levels[key],value=>p.setLevel(key,value))
    $('micLevel').hidden=muted
    if(muted)$('micLevel').value=0
    const focus=document.activeElement?.closest('#roster input')?.id
    $('roster').replaceChildren(...Array.from(p.visitors.values(),person=>{
      const row=node('div',null,null,'guest'),i=node('i')
      i.style.backgroundColor='#'+walkLooks.fields[6][2][person.look[6]].toString(16).padStart(6,'0')
      const suffix=person.id===0?t(' · Host',' · 방장'):person.id===p.myId?t(' · You',' · 나'):''
      row.append(i,node('b',person.name+suffix),node('small',person.mic?t('On','켜짐'):t('Off','꺼짐')))
      if(person.id!==p.myId){
        const volume=node('input')
        volume.type='range';volume.min='0';volume.max='100';volume.id='friendVolume'+person.id
        volume.setAttribute('aria-label',person.name+t(' volume',' 소리 크기'))
        const output=node('output')
        output.setAttribute('for',volume.id)
        row.append(volume,output)
        level(volume,person.volume,value=>{person.volume=value})
        if(p.host){
          const key='remove'+person.id
          const kick=node('button',confirmation===key?t('Confirm','확인'):t('Remove','내보내기'),()=>{
            if(confirmation!==key){confirmation=key;members();return}
            confirmation='';p.remove(person.id)
          },'bayText')
          row.append(kick)
        }
      }
      return row
    }))
    if(focus)$(focus)?.focus({preventScroll:true})
    gamePanel()
    $('voiceMode').disabled=!p.host
    $('voiceMode').value=p.spatial?'space':'room'
    text('voiceDetail',p.spatial?t('Distant friends sound quieter. The host sets the range.','멀리 있는 친구는 작게 들려요. 방장이 설정을 바꿀 수 있어요.'):
      t('Hear everyone anywhere, even on the train. The host sets the range.','전철 안을 포함해 마을 어디서나 들려요. 방장이 설정을 바꿀 수 있어요.'))
    text('leaveRoom',confirmation==='end'?(p.host?t('Confirm ending for everyone','모두의 산책 끝내기 확인'):t('Confirm leaving','나가기 확인')):
      p.host?t('End walk for everyone','모두의 산책 끝내기'):t('Leave the room','방 나가기'))
  }
  function panel(){
    if(!party?.live||!$('atlas').hidden||$('wardrobe').open)return
    party.resume();confirmation=''
    if(game.phase==='walking')openMenu()
    $('menu').hidden=true
    stage('gathered')
    text('roomTitle',t('Walking together','함께 걷는 중'))
    members()
    dialog.showModal()
    if(party.play.state){
      $('games').open=true
      $('gameTitle').focus()
    }else (party.host&&!$('copyLink').disabled?$('copyLink'):$('toWalk')).focus({preventScroll:true})
  }
  const reasons=()=>({
    denied:t('The host declined this visit.','방장이 이번 입장을 거절했어요.'),
    expired:t('The request expired. Ask to join again.','요청 시간이 지났어요. 다시 요청해 주세요.'),
    absent:t('No host answered. Ask for a fresh link or check your network.','방장과 연결되지 않아요. 새 링크를 받거나 네트워크를 확인해 주세요.'),
    rotated:t('This link has been replaced. Ask for the new one.','링크가 바뀌었어요. 새 링크를 받으세요.'),
    late:t('The direct connection failed. Try another network or request a new link.','직접 연결하지 못했어요. 다른 네트워크나 새 링크로 다시 시도해 주세요.'),
    locked:t('The host locked this room.','방장이 방을 잠갔어요.'),
    removed:t('The host ended your visit.','방장이 내 방문을 종료했어요.'),
    full:t('Four walkers are already on their way.','이미 네 명이 함께 걷고 있어요.'),
    ended:t('The host has closed the room.','방장이 산책을 끝냈어요.'),
    unavailable:t('This browser could not connect. Try the HTTPS site in a recent desktop browser.','연결할 수 없어요. 최신 데스크톱 브라우저에서 HTTPS 주소를 열어 주세요.'),
    left:t('Your solo walk is waiting for you.','혼자 걷던 마을이 기다리고 있어요.')
  })
  function notify(kind,arg,wasLive){
    if(kind==='end'){
      $('roundHUD').hidden=true
      clearTimeout(relayTimer)
      $('partyHUD').hidden=true;$('seaNotice').hidden=true
      $('selectLink').value='';$('selectLink').hidden=true
      if(arg==='pagehide')return
      const reason=reasons()[arg]||reasons().left
      if(wasLive){
        finished=true
        if(['left','cancel'].includes(arg)){location.reload();return}
        $('wardrobe').close();stopCard();stopFrames();clearInput();game.phase='departure';unlock();audio?.pause()
        $('menu').hidden=true;stage('connecting')
        text('roomTitle',t('Walk ended','산책을 마쳤어요'));text('waitingText',reason)
        text('stopWaiting',t('Return to title','시작 화면으로'));dialog.showModal()
      }else{
        party=null
        if(arg!=='cancel'){openInvite(invitation);note(reason)}
      }
      return
    }
    if(kind==='ready'){
      game.party=party
      setTeaTable()
      dialog.close();start(false)
      const spot=[[146.57,26.92,-.26],[146.74,30.18,-3.08],[145.55,29.98,2.89],[144.4,29.46,2.48]][arg]
      Object.assign(eye,{x:spot[0],z:spot[1],yaw:spot[2],pitch:arg===0?-.18:-.17,foot:heightAt(spot[0],spot[1])})
      eye.y=eye.foot+1.6;settleStride()
      $('partyHUD').hidden=false
      if(!party.host){
        for(const el of document.querySelectorAll('#weather,#slider,#moments button,#hold,#flow'))el.disabled=true
        $('hold').hidden=$('flow').hidden=true
      }
      if(party.host)panel()
      else bayNotice(t('You’re in. G for friends · V for mic · R to wave','함께 걷기 시작 · 친구 G · 마이크 V · 손 흔들기 R'))
      return
    }
    if(kind==='relay'){
      members()
      if(!arg)note(t('Invitation service offline. Retrying…','초대 서비스에 다시 연결하고 있어요.'))
      else clearTimeout(relayTimer)
      return
    }
    if(kind==='playStart'){
      $('seaNotice').hidden=true
      if(dialog.open)close()
      return
    }
    if(kind==='round'){
      gamePanel()
      if(party.play.state)$('games').open=true
      return
    }
    if(kind==='members'){members();return}
    if(kind==='waiting')text('waitingText',t('Waiting for approval. Check these digits with your host · ','방장의 승인을 기다려요. 방장과 번호를 확인하세요 · ')+arg)
    if(kind==='approved')text('waitingText',t('Approved. Connecting directly…','승인됐어요. 직접 연결하는 중…'))
    if(kind==='knock')note(arg+t(' wants to join · G',' 님이 입장을 요청했어요 · G'))
    if(kind==='arrived')note(arg+t(' joined the walk.',' 님이 함께 걸어요.'))
    if(kind==='left')note(arg+t(' left the walk.',' 님이 산책을 마쳤어요.'))
    if(kind==='interrupt')note(t('Connection interrupted. Microphone off.','연결이 불안정해 마이크를 껐어요.'))
    if(kind==='back')note(t('Connection restored.','다시 연결됐어요.'))
    if(kind==='audioError')note(t('Mic unavailable. You can still listen and walk.','마이크를 열 수 없어요. 듣기와 산책은 계속할 수 있어요.'))
    if(kind==='voiceFailed')note(t('One voice connection failed. Rejoin to retry.','일부 음성 연결에 실패했어요. 재입장하면 다시 시도해요.'))
    if(kind==='seatFull')note(t('That seat was just taken.','먼저 앉은 친구가 있어요.'))
    if(kind==='boatBusy')note(t('A friend is at the helm.','친구가 배를 운전 중이에요.'))
  }
  button('together',()=>openInvite(null))
  button('startRoom',()=>{
    if(party)return
    const name=RoomRules.name($('nickname').value)
    if(!name){note(t('Choose a name first.','먼저 이름을 골라 주세요.'));return}
    const mode=invitation?.mode||$('linkMode').value
    if(!isSecureContext||!crypto.subtle||!window.RTCPeerConnection||mode==='device'&&!window.BroadcastChannel){
      note(reasons().unavailable);return
    }
    stage('connecting')
    text('waitingText',invitation?t('Finding your host…','방장을 찾고 있어요…'):t('Opening the village…','마을을 열고 있어요…'))
    party=seaParty({name,mode,invite:invitation,notify})
    relayTimer=setTimeout(()=>note(t('Still connecting. Check your network or try the browser-only option.','연결이 늦어지고 있어요. 네트워크를 확인하거나 브라우저 전용 방으로 시도해 보세요.')),10500)
    party.begin()
  })
  $('nickname').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('startRoom').click()}}
  $('linkMode').onchange=privacy
  button('followLink',()=>{
    const str=$('visitLink').value.trim()
    let value=null
    try{
      const url=new URL(str,location.href)
      if(url.origin===location.origin&&url.pathname===location.pathname)value=Invitations.parse(url.hash)
    }catch{}
    if(value)openInvite(value)
    else note(t('Paste the full P1 invitation link.','P1 초대 링크 전체를 붙여넣어 주세요.'))
  })
  button('copyLink',async()=>{
    const link=party?.link
    if(!link)return
    try{await navigator.clipboard.writeText(link);note(t('Link copied. Share it privately.','링크를 복사했어요. 친구에게만 보내세요.'))}
    catch{
      if(!party?.live||link!==party.link)return
      const el=$('selectLink');el.value=link;el.hidden=false;el.select()
      note(t('Copy the selected link with Ctrl or ⌘ + C.','선택한 링크를 Ctrl 또는 ⌘ + C로 복사하세요.'))
    }
  })
  button('toggleLock',()=>party.rotate(!party.locked))
  button('renew',()=>party.rotate())
  button('changeOutfit',()=>closet.open(true,look=>party.wear(look)))
  button('leaveRoom',()=>{
    if(confirmation!=='end'){confirmation='end';members();return}
    party.end('left')
  })
  $('voiceMode').onchange=()=>party.setSpace($('voiceMode').value==='space')
  button('partyPanel',panel)
  for(const id of ['stopWaiting','toWalk','hideSocial'])button(id,close)
  for(const id of ['partyMic','toggleMic'])button(id,()=>party?.mic())
  $('gameKind').onchange=$('hideSeconds').onchange=gamePanel
  const prepare=()=>note(t('Everyone joining needs to be standing on land.','참가자 모두 땅 위에 서 있어야 해요.'))
  button('offerGame',()=>{if(!party.play.propose($('gameKind').value,Number($('hideSeconds').value)))prepare()})
  button('joinGame',()=>{if(!party.play.join())prepare()})
  button('beginGame',()=>{if(!party.play.start())prepare()})
  button('quitGame',()=>party.play.withdraw())
  dialog.oncancel=e=>{e.preventDefault();close()}
  dialog.onkeydown=e=>{
    if(!party?.live||e.metaKey||e.altKey||e.ctrlKey||e.target.matches('input:not([type=range]),select'))return
    if(e.code==='KeyG'||e.code==='KeyV'){
      e.preventDefault();e.stopPropagation()
      if(!e.repeat)e.code==='KeyG'?close():party.mic()
    }
  }
  window.addEventListener('pagehide',()=>party?.end('pagehide'))
  window.addEventListener('pageshow',e=>{if(e.persisted&&party)location.reload()})
  window.addEventListener('hashchange',()=>{
    const value=walkInvite.read()
    if(value!==null)openInvite(value)
  })
  game.openFriends=panel
  game.refreshFriends=members
  if(walkInvite.initial!==null)openInvite(walkInvite.initial)
}

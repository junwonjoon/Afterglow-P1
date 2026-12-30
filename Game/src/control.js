// Light time can be held or previewed independently of wind, water and life.
const STORE='afterglow.p1.walk.v1', held=new Set(),pressed=new Set()
let storageOK=true, dragging=false, locked=false, dragFallback=false, lastX=0,lastY=0
let queuedFrame=null,lastSave=-5,lastHud=-10
let transient=0,showTill=0,previous='',placeUntil=0,hideMenuHint=0
let quiet=false,lightUntil=0,lastLight=''
function loadStay(){
  prefs.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  try{
    const data=localStorage.getItem(STORE)
    if(!data)return
    let item
    try{item=JSON.parse(data)}catch{return}
    if(!item||typeof item!=='object')return
    quiet=item.quiet===true
    const p=item.prefs||{}
    if(p.language==='ko')prefs.language='ko'
    if(['ja','en','ko'].includes(p.signs))prefs.signs=p.signs
    if(Number.isInteger(p.flowers)&&bouquets[p.flowers])prefs.flowers=p.flowers
    if(Number.isInteger(p.cup)&&cups[p.cup])prefs.cup=p.cup
    if(typeof p.weather==='string'){
      weather.doused=item.doused===true&&['cloud','mist'].includes(p.weather)
      selectWeather(p.weather,true)
    }
    if(['brief','always','off'].includes(p.hudMode))prefs.hudMode=p.hudMode
    for(const k of ['reduced','drag','sleeves','showFps'])if(typeof p[k]==='boolean')prefs[k]=p[k]
    for(const [k,lo,hi] of [['speed',.9,2.8],['sensitivity',.3,2.5],['ambient',0,100],['music',0,100],['steps',0,100],['motion',0,100]]){
      if(Number.isFinite(p[k]))prefs[k]=clamp(p[k],lo,hi)
    }
    if(!item.mixVersion&&Number.isFinite(p.ambient)){
      if(prefs.ambient<=10)prefs.ambient*=5
      else if(prefs.ambient<=68)prefs.ambient=50
    }
    if(['eco','auto','high'].includes(p.quality))prefs.quality=p.quality
    // Earlier low-power saves used an implicit 30 FPS limit.
    if([0,30,60,120].includes(p.fpsLimit))prefs.fpsLimit=p.fpsLimit
    else if(p.fpsLimit===undefined&&p.quality==='eco')prefs.fpsLimit=30
    if(Number.isFinite(item.clock))game.clock=clamp(item.clock,0,2399.999)
    game.fixed=item.fixed===true
    game.familiar=item.familiar===true
    game.known=item.known===true
    if(Array.isArray(item.friends)){
      const known=new Set(['local-host',...people.map(p=>'local-'+p.job),...villageRounds.map(p=>'walk-'+p[0]),...courtyards.map(p=>'cat-'+p[0])])
      game.friends=[...known].filter(id=>item.friends.includes(id))
    }
    if(item.trip&&typeof item.trip==='object')game.trip=item.trip
    if(item.dock===1)moorAt(1)
    if(!game.trip&&item.voyage&&typeof item.voyage==='object')game.voyage=item.voyage
    const p0=item.memory
    if(p0&&typeof p0.id==='string'&&Number.isFinite(p0.yaw)&&Number.isFinite(p0.pitch)){
      game.memory={id:p0.id,yaw:wrap(p0.yaw),pitch:clamp(p0.pitch,-1.448,1.438)}
    }
    game.visited=!!item.visited
  }catch{storageOK=false}
}
function verifySavedSeat(){
  const saved=game.memory
  if(!saved||seats.some(s=>s.id===saved.id))return
  // Retire a room to its last public bench, never to stale coordinates.
  const fallback={'studio-window':'hydrangea','tea-window':'tea'}[saved.id]
  const chair=seats.find(s=>s.id===fallback)
  game.memory=chair?{id:chair.id,yaw:chair.yaw,pitch:-.07}:null
}
function remember(){
  if(game.party)return
  if(game.seat)game.memory={id:game.seat.id,yaw:eye.yaw,pitch:eye.pitch}
  if(!storageOK||!game.ready)return
  try{
    // The time slider lives only in game.preview, never in the saved clock.
    const {memory,clock,fixed,familiar,known,visited}=game
    localStorage.setItem(STORE,JSON.stringify({memory,trip:savedPassage(),dock:skiff.dock,voyage:savedSailing(),clock,fixed,familiar,known,friends:game.friends,visited,prefs,quiet,mixVersion:2,doused:weather.doused}))
  }catch{storageOK=false}
  lastSave=game.age
}
function message(key,duration=2.25){
  $('message').dataset.key=key
  $('message').textContent=tr(key)
  $('message').classList.add('on')
  transient=game.age+duration
}
const HILL_PLACE=places.length,LINE_PLACE=HILL_PLACE+1,PIER_PLACE=LINE_PLACE+1
function placeLabel(i){
  if(i===HILL_PLACE)return tr('hillStation')
  if(i===LINE_PLACE)return tr('trainName')
  if(i===PIER_PLACE)return tr('fishingPier')
  if(i===PIER_PLACE+1)return tr('teahouse')
  if(i===PIER_PLACE+2)return tr('studio')
  if(i===PIER_PLACE+3)return tr('bayName')
  if(i===PIER_PLACE+4)return tr('openSea')
  return places[i].name
}
function locationAt(x,z,radius=9.3){
  if(game.ride)return LINE_PLACE
  if(game.sailing||gait.swimming)return PIER_PLACE+(wideChart(x,z)?4:3)
  const inside=roomAt(x,z,gait.platform?.roof?gait.sole:eye.foot)
  if(inside)return PIER_PLACE+(inside.tea?1:2)
  if(bySummit(x,z))return HILL_PLACE
  if(besideTrack(x,z))return 4
  if(z>227.28&&onPier(x,z))return PIER_PLACE
  if(dist(x,z,camp.x,camp.z)<min(13,radius))return 5
  let best=radius,index=-1
  for(const p of places){
    const a=dist(p.x,p.z,x,z)
    if(a<best){best=a;index=p.id}
  }
  return index
}
function besideTrack(x,z){
  return x>=103&&x<=TRAIN_STOP+11&&z>157&&z<=PLATFORM_EDGE
}
function nearestSeat(){
  if(gait.air||gait.swimming||gait.crossing||gait.platform?.roof||game.ride||game.sailing||game.fishing)return null
  let d=2.14,seat=null
  const room=roomAt(eye.x,eye.z,eye.foot)?.id
  for(const p of seats){
    if(p.room!==room)continue
    const gap=near(p.x,p.z)
    if(gap<d&&abs(eye.foot-p.y)<1.25){seat=p;d=gap}
  }
  return seat
}
function showLocation(index){
  game.place=index
  if(index<0){
    $('locale').classList.remove('on')
    placeUntil=0
    return
  }
  $('locationText').textContent=placeLabel(index)
  $('locale').classList.add('on')
  placeUntil=game.age+3.64
  lightUntil=game.age+5
}
function lightHud(force){
  const always=prefs.hudMode==='always'
  const phase=phaseName(game.clock)
  const icon=weather.rain>.3?'rain':game.clock>=1650&&game.clock<2160?'moon':'sunmark'
  const label=always?placeLabel(locationAt(eye.x,eye.z,Infinity)):''
  const key=phase+icon+game.fixed+label
  if(force||lastLight!==key){
    if(!lastLight.startsWith(phase+icon+game.fixed)||force)lightUntil=game.age+5
    lastLight=key
    $('lightInfo').querySelector('use').setAttribute('href','#'+icon)
    $('skyLabel').textContent=phase
    $('lightInfo').querySelector('i').hidden=!game.fixed
    $('nearby').textContent=label
  }
  $('lightInfo').classList.toggle('shown',always||game.age<lightUntil)
}
function refreshHud(force=false){
  const hide=game.phase!=='walking'||!game.hud
  if($('hud').hidden!==hide)$('hud').hidden=hide
  if($('settings').hidden!==locked)$('settings').hidden=locked
  if(game.phase!=='walking')return
  if(placeUntil&&game.age>placeUntil){
    $('locale').classList.remove('on')
    placeUntil=0
  }
  if(transient&&game.age>transient){
    $('message').classList.remove('on')
    transient=0
  }
  if(!force&&game.age-lastHud<.16)return
  lastHud=game.age
  let k=locationAt(eye.x,eye.z)
  if(k!==game.place&&(k>=0||!places[game.place]||near(places[game.place].x,places[game.place].z)>13))showLocation(k)
  lightHud(force)
  let parts=[]
  const seat=game.seat||nearestSeat(),action=interaction()
  if(game.seat||game.ride?.sitting)parts.push('<kbd>F</kbd> / <kbd>Space</kbd>'+tr('stand'))
  else if(game.ride&&!onSill())parts.push('<kbd>F</kbd>'+tr('sit'))
  else if(seat)parts.push('<kbd>F</kbd>'+tr(seat===camp.seat&&!weather.doused?'byFire':'sit'))
  if(game.sailing&&!game.fishing&&!skiff.transfer){
    if(ridingAlong()){
      if(game.party.world.pilot===null)parts.push('<kbd>F</kbd>'+tr('takeHelm'))
      else if(!action)parts.push(tr('aboard'))
    }else if(!action||action.id==='moor'){
      parts.push('<kbd>W S</kbd>'+tr('throttle'),'<kbd>A D</kbd>'+tr('steer'))
      if(!action&&BERTHS.some(b=>near(b.x,b.z)<4.85))parts.push(tr('slowBoat'))
      else if(!action&&abs(skiff.speed)<.12&&!directionHeld())parts.push(tr('faceWater'))
    }
    if(canLeaveBoat())parts.push('<kbd>Space</kbd>'+tr('swimOut'))
  }else if(gait.swimming&&!gait.crossing&&!action){
    parts.push('<kbd>WASD</kbd>'+tr('swim'),'<kbd>Shift</kbd>'+tr('swimFast'),'<kbd>M</kbd>'+tr('chartMap'))
  }
  if(weather.doused&&!canRekindle()&&nearFire())parts.push(tr('fireRain'))
  if(action?.id==='reel'&&game.fishing.phase!=='bite')parts.push(tr('watchFloat'))
  if(action)parts.push('<kbd>E</kbd>'+action.label)
  if(game.fishing?.phase==='hold')parts.push(tr(game.fishing.species))
  if(action?.id==='tea')parts.push('<kbd>C</kbd>'+tr('chooseCup'))
  if(game.seat&&canMakeCard()&&!cardJob)parts.push('<kbd>O</kbd>'+tr('soundCard'))
  if(actors?.train.yielding)parts.push(tr('waiting'))
  else if(actors&&(game.ride||besideTrack(eye.x,eye.z)||bySummit(eye.x,eye.z))){
    const train=actors.train,hill=game.ride?train.hill:bySummit(eye.x,eye.z)
    const time=platformWait(train,hill)
    if(game.ride&&time>0)parts.push(tr('nextStop')+stopName(train.nextHill))
    else{
      if(!time&&openDoors(train)){
        if(!game.ride&&!action&&!game.seat)parts.push(tr('board')+' · '+stopName(!hill))
        else if(game.ride&&!game.ride.sitting)parts.push(tr(onSill()?'clearDoor':'alight'))
      }
      if(!onSill())parts.push(tr(time?'due':'depart')+ceil(time||train.until)+tr('seconds'))
    }
  }
  if(!parts.length&&!game.sailing&&game.age<hideMenuHint)parts.push('<kbd>WASD</kbd>'+tr('walk'),tr(locked?'look':'drag'),'<kbd>Esc</kbd>'+tr('menu'))
  if(game.party?.play?.active)parts=[]
  const visible=parts.map(part=>'<span>'+part+'</span>').join(' ')
  if(previous!==visible||force){
    previous=visible
    $('hint').innerHTML=visible
    showTill=game.age+4.5
  }
  $('hint').classList.toggle('on',!!visible&&(game.age<showTill||prefs.hudMode==='always'||!!game.fishing))
}
function sit(chair,returning=false,slot=null){
  if(game.party&&!slot)return game.party.world.sitDown(chair)
  held.clear();settleStride()
  game.seat=chair;game.seatExit=slot?.exit||null
  game.rested=game.age
  eye.x=slot?.x??chair.x;eye.z=slot?.z??chair.z
  eye.foot=chair.y
  if(chair.room&&!returning){eye.yaw=chair.yaw;eye.pitch=-.06}
  if(chair===camp.seat&&!returning){eye.yaw=chair.yaw;eye.pitch=-.298}
  if(returning){eye.lift=1.14;eye.y=eye.foot+eye.lift}
  if(game.phase==='title'||game.phase==='preferences')return
  remember()
  refreshHud(true)
}
function stand(authorized=false){
  if(!game.seat)return
  if(game.party&&!authorized)return game.party.command('stand')
  remember()
  const [x,z]=game.seatExit||game.seat.exit
  game.seatExit=null
  game.seat=null
  settleStride()
  eye.x=x;eye.z=z;eye.foot=heightAt(x,z)
  held.clear();refreshHud(true)
}
function turn(dx,dy){
  if(game.phase!=='walking'||game.hidden)return
  if(dx||dy){
    touchWalk()
    if(seatShift&&!seatShift.free){
      const view=seatView()
      eye.yaw=view.yaw;eye.pitch=view.pitch
      if(seatShift)seatShift.free=true
    }
    if(game.ride?.adjust)game.ride.adjust.free=true
    if(game.fishing)game.fishing.free=true
  }
  if(teaVisit&&(dx||dy))teaVisit.look=false
  if(pat&&(dx||dy))steerPat()
  eye.yaw=wrap(eye.yaw+dx)
  eye.pitch=clamp(eye.pitch+dy,-1.448,1.438)
}
function unlock(){
  if(document.pointerLockElement===canvas)document.exitPointerLock()
  locked=false;dragging=false
}
function lock(){
  if(prefs.drag||dragFallback||!canvas.requestPointerLock)return
  try{canvas.requestPointerLock()?.catch(()=>{dragFallback=true;refreshHud(true)})}
  catch{dragFallback=true}
}
function enableAudio(){
  // A muted walk does not need to unpack samples or run an audio graph.
  if(quiet||!(prefs.ambient||prefs.steps||prefs.music))return
  if(!audio)audio=makeAudio()
  audio?.play()
}
// A returning walk gets one still of the actual saved view. The title
// never advances the train, daylight, encounters or weather.
function startView(resume){
  const chair=resume&&game.memory?seats.find(p=>p.id===game.memory.id):null
  game.seat=null;game.sailing=false
  moorAt(skiff.dock)
  eye.x=144.84;eye.z=27.65
  eye.foot=heightAt(eye.x,eye.z)
  eye.lift=1.6;eye.y=eye.foot+eye.lift;eye.yaw=-.389;eye.pitch=-.101
  settleStride()
  if(resume&&game.trip)resumePassage(game.trip)
  else if(resume&&game.voyage)resumeSailing(game.voyage)
  else if(chair){
    eye.yaw=game.memory.yaw;eye.pitch=game.memory.pitch
    sit(chair,true)
  }
}
function titleView(){
  const still=game.visited||game.memory||game.trip||game.voyage||game.clock!==960||weather.mode!=='clear'
  $('title').classList.toggle('returning',!!still)
  if(!still)return
  const previous={trip:game.trip,ride:game.ride,seat:game.seat,rested:game.rested,voyage:game.voyage,sailing:game.sailing}
  const train={...actors.train}
  try{
    startView(true)
    renderer.draw()
  }finally{
    Object.assign(game,previous)
    Object.assign(actors.train,train)
  }
}
let fadeTitle=null
function leaveTitle(){
  const title=$('title')
  title.inert=true
  if(prefs.reduced){title.hidden=true;return}
  fadeTitle=title.animate([{opacity:1},{opacity:0}],{duration:540,easing:'ease-in-out'})
  fadeTitle.onfinish=()=>{title.hidden=true;fadeTitle=null}
}
function start(resume){
  wavedAt=-10;pat=null;beginSeaWatch();beginStillness()
  enableAudio()
  const back=game.visited
  game.phase='walking';game.visited=true;game.preview=null
  startView(resume)
  game.trip=null;game.voyage=null
  if(!back)hideMenuHint=game.age+6
  else hideMenuHint=0
  leaveTitle();$('menu').hidden=true
  showLocation(locationAt(eye.x,eye.z))
  clearInput();canvas.focus({preventScroll:true});if(!game.party)lock()
  resetPacing();game.hud=prefs.hudMode!=='off'
  transient=0;$('message').classList.remove('on')
  remember();refreshHud(true);scheduleFrame()
}
function startLabel(){
  return game.trip?'resumeRide':game.voyage?.v===2?'resumeSwim':game.voyage?'returnBoat':game.memory?'continue':'begin'
}
function updateTitle(){
  fadeTitle?.cancel();fadeTitle=null
  titleView()
  const action=startLabel()
  const symbol={resumeRide:'trainMark',returnBoat:'boatMark',resumeSwim:'swimMark'}[action]||'walk'
  $('startText').textContent=tr(action)
  $('start').querySelector('use').setAttribute('href','#'+symbol)
  $('title').inert=false
  $('coverTools').hidden=false
  $('again').hidden=!game.memory&&!game.trip&&!game.voyage
  $('title').hidden=false
  $('hud').hidden=true
  $('menu').hidden=true
  $('status').hidden=true
  $('start').hidden=false
}
function goHome(){
  if(game.party){game.openFriends();return}
  stopCard()
  cancelFishing();clearPastimes()
  game.trip=savedPassage();game.ride=null
  game.voyage=savedSailing();game.sailing=false
  remember();game.phase='title';game.preview=null
  stopFrames();clearInput();unlock();audio?.pause()
  updateTitle()
}
function clearInput(){
  held.clear();pressed.clear();dragging=false;eye.moving=false
  gait.vx=gait.vz=gait.speed=gait.run=0
}
function menuPage(id){
  const atTitle=game.phase==='preferences'
  if($('menu').dataset.page!==id)$('menu').querySelector('main').scrollTop=0
  $('menu').dataset.page=id
  $('menuTitle').textContent=tr(atTitle?'settings':'pause')
  $('backHome').hidden=atTitle
  $('unfold').hidden=atTitle||!!game.party?.play?.quiet
  const personal=game.party&&[...game.party.visitors.values()].some(p=>p!==game.party.me&&p.seat?.[0]==='@boat')
  $('toPier').hidden=atTitle||!!skiff.transfer||!(game.sailing||gait.swimming||!personal&&skiff.anchored&&!game.ride&&!game.seat&&!game.fishing)
  $('toPier').textContent=!personal&&(game.sailing||skiff.anchored)?tr('returnWithBoat'):tr('returnPier')
  $('menu').classList.toggle('atTitle',atTitle)
  document.querySelectorAll('[data-tab]').forEach(button=>{
    const on=button.dataset.tab===id
    button.hidden=atTitle&&button.dataset.tab==='time'
    $(button.dataset.tab).hidden=!on
    button.classList.toggle('selected',on)
    button.setAttribute('aria-pressed',String(on))
  })
  $('saving').textContent=game.party?bayLabel('G · Friends   V · Mic   R · Wave. Solo progress stays at home.','친구 G · 마이크 V · 손 흔들기 R. 혼자 걷던 기록은 유지돼요.'):tr(storageOK?'saved':'noStorage')
  if(game.party)$('backHome').textContent=bayLabel('Friends and invitations','친구와 초대')
  $('resumeText').textContent=tr(game.phase==='preferences'?'done':game.preview===null?'resume':'cancel')
}
function showTime(){
  const t=nowLight()
  const digits=v=>String(floor(v)).padStart(2,'0')
  $('skyName').textContent=phaseName(t)
  $('stamp').textContent=digits(t/60)+':'+digits(t%60)+' / 40:00'
  $('slider').value=String(min(2395,round(t/5)*5))
  const stamp=prefs.language==='ko'?floor(t/60)+'분 '+floor(t%60)+'초':floor(t/60)+' min '+floor(t%60)+' sec'
  $('slider').setAttribute('aria-valuetext',phaseName(t)+' '+stamp)
  $('previewState').textContent=game.party&&!game.party.host?bayLabel('The host controls time and weather.','시간과 날씨는 방장이 설정해요.'):tr(game.preview!==null?'preview':game.fixed?'fixed':'flowing')
  $('resumeText').textContent=tr(game.phase==='preferences'?'done':game.preview===null?'resume':'cancel')
  document.querySelectorAll('#moments button').forEach(b=>b.classList.toggle('active',phaseName(Number(b.dataset.at))===phaseName(t)))
}
function preview(t){
  game.preview=clamp(t,0,2395);showTime()
}
function titleOptions(){
  if(game.phase!=='title')return
  game.phase='preferences'
  $('title').inert=true
  $('menu').hidden=false
  menuPage('options')
  settingsValues()
  $('language').focus()
}
function openMenu(){
  if(game.phase!=='walking')return
  game.phase='menu'
  interruptSeaWatch()
  resetPacing()
  clearInput();unlock()
  game.preview=null;remember()
  $('menu').hidden=false;$('hud').hidden=true
  menuPage('time');showTime();settingsValues()
  $('dismiss').focus({preventScroll:true})
  audio?.update()
}
function resumeGame(apply=null,fromKey=false){
  if(game.phase==='preferences'){
    game.phase='title'
    remember();updateTitle()
    $('titleSettings').focus({preventScroll:true})
    return
  }
  if(game.phase!=='menu')return
  if(apply!==null){
    game.clock=nowLight()
    game.fixed=apply
    message(game.fixed?'held':'released')
  }
  game.preview=null;game.phase='walking'
  $('menu').hidden=true
  clearInput();canvas.focus({preventScroll:true})
  if(!fromKey)lock()
  else{
    hideMenuHint=game.age+3.4
    if(!dragFallback&&!prefs.drag&&canvas.requestPointerLock)lock()
  }
  resetPacing();remember();refreshHud(true)
}
const controls=[['soundFX','ambient','%'],['steps','steps','%'],['song','music','%'],['motion','motion','%'],['pace','speed',' m/s'],['sense','sensitivity','×']]
function settingsValues(){
  for(const [id,k,suffix] of controls){
    const input=$(id),output=document.querySelector('output[for="'+id+'"]')
    // Display the effective setting without overwriting a saved preference.
    input.value=id==='motion'&&prefs.reduced?0:prefs[k]
    const value=input.valueAsNumber
    const label=(suffix==='%'?value:value.toFixed(1))+suffix
    if(output.textContent===label)continue
    output.textContent=label
    input.setAttribute('aria-valuetext',label)
    input.style.setProperty('--level',100*(value-input.min)/(input.max-input.min)+'%')
  }
  for(const id of ['reduced','drag','showFps'])$(id).checked=prefs[id]
  $('sleeves').checked=prefs.sleeves&&!prefs.reduced
  $('sleeves').disabled=prefs.reduced
  $('hudMode').value=prefs.hudMode
  $('quality').value=prefs.quality
  $('fpsLimit').value=prefs.fpsLimit
  $('weather').value=prefs.weather
  $('motion').disabled=prefs.reduced
  document.body.classList.toggle('reduced',prefs.reduced)
  $('mute').querySelector('use').setAttribute('href',quiet?'#muted':'#speaker')
  $('mute').setAttribute('aria-label',$('mute').title=tr(quiet?'unmute':'mute'))
}

function bindControls(){
  game.hidden=document.hidden
  $('start').onclick=()=>start(true)
  $('again').onclick=()=>start(false)
  $('mute').onclick=()=>{quiet=!quiet;audio?.update();settingsValues();remember()}
  $('settings').onclick=openMenu
  $('titleSettings').onclick=titleOptions
  $('weather').onchange=e=>{selectWeather(e.target.value);remember()}
  $('signs').onchange=e=>{
    prefs.signs=e.target.value
    repaintSigns()
    renderer.syncSigns()
    remember()
  }
  $('language').onchange=e=>{
    prefs.language=e.target.value==='ko'?'ko':'en'
    localizePage()
    if(game.party)game.refreshFriends()
    settingsValues()
    if($('message').dataset.key)$('message').textContent=tr($('message').dataset.key)
    if(game.phase==='menu')showTime()
    remember()
    menuPage($('menu').dataset.page)
  }
  $('unfold').onclick=()=>openMap(true)
  $('fold').onclick=()=>closeMap()
  $('restToggle').onchange=paintMap
  $('mapStops').onchange=paintMap
  $('chart').onclick=pickPin
  $('goSpot').onclick=visitSpot
  $('atlas').onclick=e=>{if(e.target===$('atlas'))closeMap()}
  $('dismiss').onclick=$('resume').onclick=()=>resumeGame()
  $('backHome').onclick=goHome
  $('toPier').onclick=()=>{
    if(game.phase!=='menu'||$('toPier').hidden)return
    stepOnPier(skiff.dock,undefined,boatSlot())
    game.party?.command('return')
    resumeGame()
  }
  $('menu').addEventListener('click',e=>{if(e.target===$('menu'))resumeGame()})
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>menuPage(b.dataset.tab))
  document.querySelectorAll('[data-at]').forEach(b=>b.onclick=()=>preview(Number(b.dataset.at)))
  $('slider').oninput=e=>preview(Number(e.target.value))
  $('hold').onclick=()=>resumeGame(true)
  $('flow').onclick=()=>resumeGame(false)
  for(const [id,k] of controls)$(id).oninput=e=>{
    prefs[k]=Number(e.target.value)
    if(k==='ambient'||k==='steps'||k==='music'){
      quiet=false
      // A walk started at zero volume can still own a suspended context.
      // Resume from the user's gesture, including on a returning walk.
      if(game.phase==='menu')enableAudio()
    }
    settingsValues();audio?.update();remember()
  }
  $('hudMode').onchange=e=>{
    prefs.hudMode=e.target.value
    game.hud=prefs.hudMode!=='off'
    remember()
  }
  for(const id of ['drag','reduced','sleeves','showFps','quality','fpsLimit'])$(id).onchange=e=>{
    if(id==='fpsLimit')prefs.fpsLimit=Number(e.target.value)
    else if(id==='quality')prefs.quality=e.target.value
    else prefs[id]=e.target.checked
    if(id==='drag')dragFallback=false
    if(id==='quality'||id==='fpsLimit')resetPacing()
    if(id==='quality'){perf.scale=1;resize()}
    settingsValues();remember()
  }
  window.addEventListener('keydown',e=>{
    if($('wardrobe').open||$('social').open)return
    if(game.phase==='walking'){pressed.add(e.code);touchWalk()}
    if(e.metaKey||e.ctrlKey||e.altKey)return
    const k=e.code
    if(game.party?.play?.quiet&&['KeyM','KeyP','KeyO'].includes(k)){e.preventDefault();return}
    if(!$('atlas').hidden){
      if(k==='Tab'){
        const last=$('goSpot').disabled?$('mapStops').querySelector(':checked'):$('goSpot')
        if(e.shiftKey&&document.activeElement===$('fold')){e.preventDefault();last.focus()}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();$('fold').focus()}
      }
      if(k==='Escape'||k==='KeyM'){e.preventDefault();if(!e.repeat)closeMap(true)}
      return
    }
    if(game.party&&['KeyG','KeyV','KeyR'].includes(k)){
      e.preventDefault()
      if(e.repeat)return
      if(k==='KeyG')game.openFriends()
      if(k==='KeyV')game.party.mic()
      if(k==='KeyR'&&game.phase==='walking'&&!game.fishing&&!game.sailing){pat=null;wavedAt=game.age}
      return
    }
    if(k==='KeyM'&&['menu','walking'].includes(game.phase)){
      e.preventDefault();if(!e.repeat)openMap(game.phase==='menu');return
    }
    if(game.phase==='menu'||game.phase==='preferences'){
      if(k==='Escape'){e.preventDefault();if(!e.repeat)resumeGame(null,true)}
      if(k==='Tab'){
        const buttons=Array.from($('menu').querySelectorAll('button, input, select, summary')).filter(b=>!b.disabled&&b.getClientRects().length)
        const first=buttons[0],last=buttons.at(-1)
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
      }
      return
    }
    if(game.phase!=='walking')return
    if(!/^(Key[WASDFTEPHOC]|Space|Shift(Left|Right)|Arrow(Up|Down|Left|Right)|Escape)$/.test(k))return
    e.preventDefault();if(e.repeat)return
    if(k==='Escape'){openMenu();return}
    if(game.party?.play.active){
      if(k==='KeyE')return game.party.play.touch()
      if(k==='KeyF'||k==='KeyC'||game.party.play.locked&&k==='Space')return
    }
    if(k==='KeyT'){
      if(game.party&&!game.party.host){bayNotice(bayLabel('Only the host can change time.','시간은 방장만 바꿀 수 있어요.'));return}
      game.fixed=!game.fixed
      remember();message(game.fixed?'held':'released')
    }else if(k==='KeyH'){game.hud=!game.hud;refreshHud(true)}
    else if(k==='KeyP')picture()
    else if(k==='KeyO')postcard()
    else if(k==='KeyC'){
      if(interaction()?.id!=='tea')return
      prefs.cup=(prefs.cup+1)%cups.length
      remember();refreshHud(true)
    }
    else if(k==='KeyE'){if(game.party)game.party.world.interact();else interaction()?.act();refreshHud(true)}
    else if(game.ride&&(k==='KeyF'||k==='Space'))trainSeat(k==='Space')
    else if(k==='KeyF')useSeat()
    else if(k==='Space'){if(game.seat)stand();else jump()}
    else{
      if(/^Key[WASD]$/.test(k))cancelFishing()
      held.add(k)
    }
  })
  window.addEventListener('keyup',e=>{held.delete(e.code);pressed.delete(e.code)})
  document.addEventListener('pointerlockchange',()=>{
    const was=locked
    locked=document.pointerLockElement===canvas
    if(locked&&game.phase!=='walking'){unlock();return}
    if(!locked&&was&&game.phase==='walking')openMenu()
    refreshHud(true)
  })
  document.addEventListener('pointerlockerror',()=>{dragFallback=true;refreshHud(true)})
  canvas.addEventListener('pointerdown',e=>{
    if(game.phase!=='walking')return
    touchWalk()
    if(locked)return
    if(!prefs.drag&&!dragFallback&&canvas.requestPointerLock){lock();return}
    dragging=true;lastX=e.clientX;lastY=e.clientY
    canvas.setPointerCapture(e.pointerId)
  })
  document.addEventListener('mousemove',e=>{
    if(locked&&abs(e.movementX)<680&&abs(e.movementY)<570)
      turn(e.movementX*prefs.sensitivity*.00217,-e.movementY*prefs.sensitivity*.00217)
  })
  canvas.addEventListener('pointermove',e=>{
    if(!dragging||locked)return
    const f=prefs.sensitivity*.00367
    turn((e.clientX-lastX)*f,(lastY-e.clientY)*f)
    lastX=e.clientX;lastY=e.clientY
  })
  for(const evt of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(evt,()=>{dragging=false})
  canvas.oncontextmenu=e=>e.preventDefault()
  // An untouched title or invitation tab may hold an older copy of the save
  // than another active solo tab. Only gameplay owns an interruption save.
  const interruptedWalk=()=>{
    if(game.phase==='walking'||game.phase==='menu')remember()
  }
  window.addEventListener('blur',()=>{clearInput();interruptedWalk()})
  window.addEventListener('pagehide',()=>{interruptedWalk();audio?.pause()})
  document.addEventListener('visibilitychange',()=>{
    game.hidden=document.hidden
    clearInput()
    if(game.hidden){game.party?.mute();interruptSeaWatch();stopCard();stopFrames();interruptedWalk();audio?.pause()}
    else if(inVillage()){
      enableAudio()
      resetPacing()
      scheduleFrame()
    }
  })
  window.addEventListener('resize',()=>{
    resetPacing(.5);resize()
    if(!$('atlas').hidden)revealStop()
    if(game.phase==='title'||game.phase==='preferences')titleView()
  })
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();stopFrames();interruptedWalk();unlock();game.party?.end('ended')
    fail(Error(tr('graphicsLost')))
  })
}
// The static cover and its settings need no frame callbacks. Keep a single
// loop alive for the village, including the live time preview in its menu.
function inVillage(){
  return !game.hidden&&(game.phase==='walking'||game.phase==='menu')
}
function scheduleFrame(){
  if(queuedFrame===null&&inVillage())queuedFrame=requestAnimationFrame(animate)
}
function stopFrames(){
  if(queuedFrame!==null)cancelAnimationFrame(queuedFrame)
  queuedFrame=null
  resetPacing()
}
function advance(seconds){
  if(!inVillage()||seconds<=0)return
  game.tide+=seconds
  game.age+=seconds
  if(!game.fixed&&(game.phase==='walking'||game.party))game.clock=(game.clock+seconds)%2400
  if(game.phase==='walking'){
    if(!game.ride)updateFishing(seconds)
    walking(min(.12,seconds))
    updatePastimes(seconds)
    if(!game.ride){
      seaWatch(seconds)
      if(!game.party?.play?.active&&!game.fishing&&!game.sailing&&!gait.swimming&&!roomAt(eye.x,eye.z,gait.sole))quietTime(seconds)
      else if(stillness.active)stillness.active=null
    }
  }else if(game.party&&game.sailing)sailing(min(.12,seconds),0,0)
  updateLife(seconds)
  // Shared cars keep rolling while the passenger looks at a map or opens
  // the friends panel. The remote voice and camera stay in the same car.
  if(game.ride&&(game.phase==='walking'||game.party))followCarriage(min(.12,seconds))
  if(game.phase==='walking'){
    if(!game.party&&game.age-lastSave>6)remember()
    refreshHud()
  }
  const wasDoused=weather.doused
  advanceWeather(seconds)
  game.party?.world.frame(seconds)
  // The sky keeps changing while the map is open. Redraw only on the
  // transition between the flame and the wet logs, using the cached map.
  if(wasDoused!==weather.doused&&game.phase==='menu'&&!$('atlas').hidden)paintMap()
  audio?.update()
}

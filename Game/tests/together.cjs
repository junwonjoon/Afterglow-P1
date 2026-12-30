// Independent browser contexts in online mode. No operating-system clipboard,
// hardware microphone, accounts, or saved player profiles are used.
'use strict'
const {chromium}=require('playwright'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),http=require('node:http')
const people=Number(process.env.WALKERS||(process.argv.includes('--four')?4:2))
const online=process.argv.includes('--online'),published=process.argv.includes('--release')||!!process.env.WALK_SITE
const out=process.env.SHOTS
const names=['Aki','Sora','Yuna','Haru']
const errorText=e=>String(e?.message||e).replace(/#walk-[a-zA-Z0-9_.\-]+/g,'[private]').slice(0,450)
function testDevices(i){
  const seen=window.checks={calls:0,tracks:[],pcs:[],meters:[],levels:[],invitation:'',writes:0,connections:0}
  const storage=Storage.prototype.setItem
  // Deliberately start with different solo walks in different profiles.
  if(!localStorage.getItem('afterglow.p1.walk.v1')){
    storage.call(localStorage,'afterglow.p1.walk.v1',JSON.stringify({clock:960+i*100,fixed:true,
      prefs:{weather:i?'cloud':'clear',flowers:i%2,drag:true},testSentinel:'solo-'+i}))
  }
  seen.postcardInputs=[]
  seen.volumes=[]
  seen.labels=new Set()
  // Count distinct water impacts that actually reach each browser's shader.
  const gl=WebGL2RenderingContext.prototype,locationOf=gl.getUniformLocation,upload=gl.uniform3fv
  const waves=new WeakSet()
  seen.impacts=new Set()
  gl.getUniformLocation=function(program,name){
    const loc=locationOf.call(this,program,name)
    if(loc&&name==='fishWave[0]')waves.add(loc)
    return loc
  }
  gl.uniform3fv=function(loc,data){
    if(waves.has(loc))for(let j=0;j<data.length&&data[j+2]>=0;j+=3){
      if(data[j+2]<1.9)seen.impacts.add(data[j].toFixed(1))
    }
    return upload.apply(this,arguments)
  }
  const paint=CanvasRenderingContext2D.prototype.fillText
  CanvasRenderingContext2D.prototype.fillText=function(...args){
    if(this.canvas.id==='chart')seen.labels.add(args[0])
    return paint.apply(this,args)
  }
  Storage.prototype.setItem=function(key,value){
    if(key==='afterglow.p1.walk.v1')seen.writes++
    return storage.call(this,key,value)
  }
  const Native=window.RTCPeerConnection
  window.RTCPeerConnection=class extends Native{
    constructor(...args){super(...args);seen.pcs.push(this)}
  }
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(...args){
    if(args[0] instanceof MediaStreamAudioDestinationNode)seen.postcardInputs.push(this.context)
    if(this instanceof MediaStreamAudioSourceNode&&!seen.tracks.includes(this.mediaStream.getAudioTracks()[0])){
      const meter=this.context.createAnalyser()
      connect.call(this,meter)
      seen.meters.push(meter)
    }else if(this instanceof GainNode&&args[0] instanceof DynamicsCompressorNode&&seen.meters.some(m=>m.context===this.context)){
      seen.volumes.push(this.gain)
    }else if(this instanceof DynamicsCompressorNode&&args[0]===this.context.destination){
      const meter=this.context.createAnalyser()
      connect.call(this,meter)
      seen.levels.push(meter)
    }
    return connect.apply(this,args)
  }
  seen.energy=node=>{
    const a=new Float32Array(2048)
    node.getFloatTimeDomainData(a)
    return Math.sqrt(a.reduce((v,x)=>v+x*x,0)/a.length)
  }
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async constraints=>{
    if(constraints.video!==false||!constraints.audio)throw Error('Unexpected capture request')
    seen.calls++
    if(seen.deny)throw new DOMException('Denied','NotAllowedError')
    if(seen.pending)await new Promise(r=>{seen.grant=r})
    const ctx=new AudioContext(),osc=ctx.createOscillator(),gain=ctx.createGain()
    osc.frequency.value=319+177*i;gain.gain.value=.23
    const target=ctx.createMediaStreamDestination()
    osc.connect(gain);gain.connect(target);osc.start()
    const track=target.stream.getAudioTracks()[0]
    seen.tracks.push(track)
    return target.stream
  }})
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{seen.invitation=s}}})
  const Socket=window.WebSocket
  window.WebSocket=class extends Socket{
    constructor(...args){super(...args);seen.connections++}
  }
}
async function main(){
  assert(Number.isInteger(people)&&people>=2&&people<=4)
  const google='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  const browser=await chromium.launch({executablePath:process.env.CHROME||(fs.existsSync(google)?google:undefined),args:['--autoplay-policy=no-user-gesture-required']})
  const list=[],errors=[]
  let server
  const shot=async(page,name)=>{
    if(!out)return
    fs.mkdirSync(out,{recursive:true})
    await page.screenshot({path:path.join(out,name+'.jpg'),quality:91})
  }
  try{
    let base=process.env.WALK_SITE
    if(!base){
      const body=fs.readFileSync(path.resolve(__dirname,published?'../../docs/index.html':'../index.html'))
      server=http.createServer((req,res)=>{
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(body)
      })
      await new Promise((ok,fail)=>server.on('error',fail).listen(0,'127.0.0.1',ok))
      base='http://127.0.0.1:'+server.address().port+'/'
    }
    const pageFor=async(i,url=base)=>{
      const context=online||!i?await browser.newContext({viewport:{width:960,height:640}}):list[0].context()
      const p=await context.newPage()
      list.push(p)
      p.setDefaultTimeout(13500)
      p.on('pageerror',e=>{errors.push(errorText(e));console.log(i,'browser',errorText(e))})
      p.on('console',m=>{if(m.type()==='error')console.log('console',i,errorText(m.text()))})
      await p.addInitScript(testDevices,i)
      await p.goto(published?url:base+'#studio',{timeout:45000})
      await p.locator('#together').waitFor({timeout:25000})
      assert.equal(await p.evaluate(()=>!!window.studio),!published)
      assert.equal(await p.evaluate(()=>checks.pcs.length+checks.calls+checks.connections),0)
      const saved=await p.evaluate(()=>localStorage.getItem('afterglow.p1.walk.v1'))
      p.saved=saved
      if(!published||i===0){
        await p.click('#together')
        if(i){
          await p.click('#pasteLink summary')
          await p.fill('#visitLink',url);await p.click('#followLink')
        }
      }else assert.equal(await p.evaluate(()=>location.hash),'')
      await p.locator('#nickname').waitFor()
      await p.fill('#nickname',names[i]||'Mei')
      if(!i)await p.selectOption('#linkMode',online?'online':'device')
      if(i&&i<4){
        await p.click('#chooseLook')
        await p.selectOption('#preset',String(i))
        await p.click('#keepLook')
      }
      return p
    }
    const host=await pageFor(0)
    await host.click('#startRoom')
    const getInvite=async()=>{
      await host.waitForFunction(()=>!document.querySelector('#copyLink').disabled&&document.querySelector('#social').open)
      await host.click('#copyLink')
      const link=await host.evaluate(()=>checks.invitation)
      assert(link.startsWith(base+'#walk-1'))
      return link
    }
    const url=await getInvite()
    console.log('Opened',online?'online':'browser','room. No devices requested.')
    for(let i=1;i<people;i++){
      const p=await pageFor(i,url)
      await p.click('#startRoom')
      await host.locator('.request').waitFor({timeout:28000})
      await p.waitForFunction(()=>/\d{4}/.test(document.querySelector('#waitingText').textContent))
      const digits=(await p.locator('#waitingText').textContent()).match(/\d{4}/)[0]
      assert((await host.locator('.request span').textContent()).endsWith(digits))
      if(i===1){
        await host.click('.request .bayText')
        await p.locator('#nickname').waitFor()
        await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
        assert.equal(await p.evaluate(()=>checks.writes+checks.pcs.length+checks.calls),0)
        await p.click('#startRoom')
        await host.locator('.request').waitFor({timeout:28000})
        console.log('Entry declined and requested again without opening a peer connection.')
      }
      assert.equal(await p.evaluate(()=>checks.pcs.length+checks.calls),0)
      assert.equal(await host.evaluate(()=>checks.pcs.length),i-1)
      if(i===1)await shot(host,'approval')
      await host.click('.request .smallOutline')
      await p.locator('#partyHUD').waitFor({timeout:18000})
      await host.waitForFunction(n=>document.querySelectorAll('.guest').length===n,i+1)
      console.log('Admitted walker',i+1)
    }
    if(people===4){
      const extra=await pageFor(4,url)
      await extra.click('#startRoom')
      await extra.waitForFunction(()=>document.querySelector('#bayStatus').textContent.includes('Four walkers'))
      await extra.evaluate(()=>window.dispatchEvent(new Event('blur')))
      assert.equal(await extra.evaluate(()=>checks.pcs.length+checks.calls+checks.writes),0)
      assert.equal(await host.locator('.request').count(),0)
      await extra.close()
      list.pop()
      assert.equal(await host.evaluate(()=>localStorage.getItem('afterglow.p1.walk.v1')),host.saved)
      console.log('Fifth guest denied. Closing the tab leaves the solo save unchanged.')
    }
    for(const p of list){
      await p.waitForFunction(n=>checks.pcs.filter(pc=>pc.connectionState==='connected').length===n,nPeers(),{timeout:17000})
      assert.equal(await p.evaluate(()=>checks.calls),0)
      assert.equal(await p.evaluate(()=>checks.connections>0),online)
    }
    function nPeers(){return people-1}
    assert(await host.locator('#roster output').evaluateAll(values=>
      values.length>0&&values.every(v=>getComputedStyle(v).color===getComputedStyle(v.closest('.guest')).color)
    ),'Volume percentages should use the same ink as the member names')
    await shot(host,'members')
    await host.selectOption('#voiceMode','space')
    await list[1].waitForFunction(()=>document.querySelector('#voiceMode').value==='space'&&document.querySelector('#voiceMode').disabled)
    await host.selectOption('#voiceMode','room')
    await host.click('#toWalk')
    await host.waitForTimeout(650)
    await shot(host,'first-meeting')
    await host.keyboard.press('m')
    await host.waitForFunction(others=>others.every(n=>checks.labels.has(n)),names.slice(1,people))
    await host.waitForTimeout(275)
    await shot(host,'friends-chart')
    await host.keyboard.press('m')
    console.log('All',people*(people-1)/2,'direct connections are up. Mic off.')
    for(const p of list)await p.keyboard.press('v')
    for(const p of list){
      await p.waitForFunction(n=>checks.meters.filter(x=>checks.energy(x)>.01).length===n,nPeers(),{timeout:16000})
      await p.waitForFunction(()=>checks.levels.some(x=>x.context===checks.meters[0].context&&checks.energy(x)>.01))
      assert.equal(await p.evaluate(()=>checks.calls),1)
    }
    console.log('Each listener gets all',nPeers(),'synthetic voice tracks and an audible mix.')
    await host.waitForFunction(n=>checks.volumes.length===n&&checks.volumes.every(v=>v.value>.99),nPeers())
    if(!published){
      assert(await host.evaluate(()=>{
        const channel=studio.cardAudio()
        const gameBus=studio.soundMix().coast.context
        const isolated=channel?.track.readyState==='live'&&checks.postcardInputs.at(-1)===gameBus&&
          checks.meters.every(m=>m.context!==gameBus)&&!checks.tracks.includes(channel.track)
        channel?.close()
        return isolated&&channel.track.readyState==='ended'
      }),'postcard audio taps the environment separately from voice and mic')
    }
    await host.keyboard.press('g')
    const slider=host.locator('.guest input[type=range]').first()
    await slider.press('Home')
    await host.waitForFunction(()=>checks.volumes.filter(v=>v.value<.001).length===1)
    assert.equal(await host.locator('#roster output').first().textContent(),'0%')
    await slider.press('End')
    await host.waitForFunction(()=>checks.volumes.every(v=>v.value>.99))
    await host.click('#voiceSettings summary')
    await host.waitForFunction(()=>document.querySelector('#micLevel').value>.1)
    await host.locator('#voiceVolume').press('Home')
    await host.waitForFunction(()=>checks.volumes.every(v=>v.value<.001))
    await list[1].waitForFunction(()=>checks.volumes.every(v=>v.value>.99))
    await host.locator('#voiceVolume').press('End')
    await host.locator('#micGain').press('Home')
    await list[1].waitForFunction(()=>checks.meters.filter(x=>checks.energy(x)<.003).length===1)
    await host.locator('#micGain').press('End')
    await list[1].waitForFunction(()=>checks.meters.some(x=>checks.energy(x)>.23))
    await shot(host,'voice-controls')
    if(!published){
      await host.setViewportSize({width:390,height:740})
      for(const language of ['ko','en']){
        const fits=await host.evaluate(language=>{
          studio.prefs.language=language
          studio.localizePage();studio.game.refreshFriends()
          const dialog=document.querySelector('#social')
          document.querySelector('#voiceSettings').scrollIntoView({block:'center'})
          return dialog.scrollWidth<=dialog.clientWidth&&[...document.querySelectorAll('#roster input')].every(v=>v.clientWidth>=54)
        },language)
        assert(fits,'voice sliders on phone: '+language)
        await shot(host,'phone-voice-'+language)
      }
      await host.setViewportSize({width:960,height:640})
    }
    await host.evaluate(()=>{
      const slider=document.querySelector('#micGain')
      slider.value=100;slider.dispatchEvent(new Event('input'))
    })
    await list[1].waitForFunction(()=>checks.meters.every(x=>checks.energy(x)>.06&&checks.energy(x)<.21))
    assert.equal(await host.evaluate(()=>checks.calls),1)
    await host.click('#voiceSettings summary')
    console.log('Mic gain 0/100/200% heard by a peer, local all-voice and individual levels isolated.')
    if(!published){
      const friend=list[1]
      const old=await friend.evaluate(()=>{
        const {eye,heightAt,settleStride}=studio
        const p=[eye.x,eye.z]
        Object.assign(eye,{x:125.37,z:163.4,foot:heightAt(125.37,163.4)})
        settleStride()
        return p
      })
      await host.waitForFunction(()=>studio.game.party.visitors.get(1).point[2]>145)
      assert(await host.evaluate(()=>checks.volumes.every(v=>v.value>.99)))
      await host.selectOption('#voiceMode','space')
      await host.waitForFunction(()=>checks.volumes.some(v=>Math.abs(v.value-10**(-4/20))<.002))
      await friend.waitForFunction(()=>checks.volumes.every(v=>Math.abs(v.value-10**(-4/20))<.002))
      await host.selectOption('#voiceMode','room')
      await friend.waitForFunction(()=>checks.volumes.every(v=>v.value>.99))
      await friend.evaluate(([x,z])=>{
        const {eye,heightAt,settleStride}=studio
        Object.assign(eye,{x,z,foot:heightAt(x,z)});settleStride()
      },old)
      console.log('Checked 100+ metre room speech and 4 dB spatial limit in both directions.')
    }
    await host.click('#toWalk')
    if(people>2){
      // Exercise the same visibility events in headless profiles where
      // Chrome otherwise emulates focus in every tab.
      await host.evaluate(()=>{
        Object.defineProperty(document,'hidden',{configurable:true,value:true})
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await host.waitForFunction(()=>checks.tracks.every(t=>t.readyState==='ended'))
      await host.evaluate(()=>{
        delete document.hidden
        document.dispatchEvent(new Event('visibilitychange'))
      })
      assert.equal(await host.evaluate(()=>document.querySelector('#partyMic').ariaPressed),'false')
    }else await host.keyboard.press('v')
    if(people>2){
      for(const p of list.slice(1))await p.waitForFunction(n=>checks.meters.filter(x=>checks.energy(x)>.01).length===n,people-2)
      assert(await host.evaluate(()=>checks.meters.every(x=>checks.energy(x)>.01)))
    }
    for(const p of list.slice(1))await p.keyboard.press('v')
    for(const p of list)await p.waitForFunction(()=>checks.tracks.every(x=>x.readyState==='ended')&&checks.meters.every(x=>checks.energy(x)<.001))
    await host.evaluate(()=>{checks.deny=true})
    await host.keyboard.press('v')
    await host.waitForFunction(()=>checks.calls===2&&document.querySelector('#partyMic').ariaPressed==='false')
    await host.evaluate(()=>{checks.deny=false;checks.pending=true})
    await host.keyboard.press('v')
    await host.waitForFunction(()=>!!checks.grant)
    await host.keyboard.press('v')
    await host.evaluate(()=>checks.grant())
    await host.waitForFunction(()=>checks.tracks.length===2&&checks.tracks.every(x=>x.readyState==='ended'))
    console.log('Muted tracks, permission refusal, and late permission cleanup passed.')
    if(!published)await worldChecks(list,shot)
    await mapChecks(list,shot)
    await roundChecks(list,shot)
    if(!published){
      await activityChecks(list,shot)
      await travelChecks(list,shot)
    }
    await host.keyboard.press('g')
    await host.locator('#gathered').waitFor()
    await host.click('#toggleLock')
    assert(await host.isDisabled('#copyLink'))
    await host.click('#toggleLock')
    const fresh=await getInvite()
    assert.notEqual(fresh,url)
    await host.click('#changeOutfit')
    await host.selectOption('#preset','3')
    await host.click('#keepLook')
    await list[1].waitForFunction(()=>document.querySelector('.guest i')?.style.backgroundColor==='rgb(248, 230, 194)')
    await host.click('.guest button >> nth=0')
    await host.click('.guest button >> nth=0')
    await list[1].waitForFunction(()=>document.querySelector('#partyHUD').hidden)
    for(const p of list){
      assert.equal(await p.evaluate(()=>checks.writes),0)
      assert.equal(await p.evaluate(()=>localStorage.getItem('afterglow.p1.walk.v1')),p.saved)
    }
    console.log('Invite renewal, live outfits, removal and save isolation passed.')
    await host.click('#leaveRoom')
    await host.click('#leaveRoom')
    await host.locator('#together').waitFor({timeout:25000})
    for(const p of list.slice(1))await p.waitForFunction(()=>checks.pcs.every(c=>c.connectionState==='closed')&&checks.tracks.every(t=>t.readyState==='ended'))
    assert.deepEqual(errors,[])
    console.log('Room closed. All RTC connections released.')
  }catch(e){
    for(const [i,p] of list.entries()){
      try{
        console.log(i,await p.evaluate(()=>[document.querySelector('#waitingText')?.textContent,document.querySelector('#bayStatus')?.textContent,
          document.querySelector('#partyCount')?.textContent,checks.pcs.map(c=>[c.connectionState,c.signalingState]),
          checks.calls,checks.meters.map(checks.energy),checks.levels.map(checks.energy)]))
        await shot(p,'failed-'+i)
      }catch{}
    }
    throw e
  }finally{await browser.close();server?.close()}
}
async function worldChecks(list,shot){
  const [host,friend]=list
  await friend.waitForFunction(()=>studio.game.party.visitors.get(0)?.point)
  await friend.keyboard.down('w');await friend.waitForTimeout(480);await friend.keyboard.up('w')
  const [x,z]=await friend.evaluate(()=>[studio.eye.x,studio.eye.z])
  await host.waitForFunction(([x,z])=>{
    const a=studio.game.party.visitors.get(1).point
    return Math.hypot(a[0]-x,a[2]-z)<.26
  },[x,z])
  await host.evaluate(()=>{studio.game.clock=1790;studio.game.fixed=true;studio.selectWeather('rain',true)})
  await friend.waitForFunction(()=>studio.game.fixed&&studio.game.clock===1790&&studio.weather.rain>.92)
  await friend.keyboard.press('t')
  assert(await friend.evaluate(()=>studio.game.fixed))
  await host.evaluate(()=>{studio.game.clock=875;studio.selectWeather('clear',true)})
  await Promise.all(list.map(p=>p.evaluate(()=>{
    const {seats,eye,heightAt,settleStride}=studio,b=seats.find(x=>x.id==='lookout')
    const [x,z]=b.exit
    Object.assign(eye,{x,z,foot:heightAt(x,z),yaw:b.yaw,pitch:0})
    settleStride()
  })))
  await host.waitForTimeout(290)
  await Promise.all(list.map(p=>p.keyboard.press('f')))
  for(const p of list)await p.waitForFunction(n=>studio.game.seat?.id==='lookout'&&new Set([...studio.game.party.visitors.values()].map(x=>x.seat?.[1]).filter(Number.isInteger)).size===n,list.length)
  await host.waitForTimeout(600)
  await host.evaluate(()=>{studio.eye.yaw=1.4})
  await host.waitForTimeout(200)
  await shot(host,'shared-bench')
  await Promise.all(list.map((p,i)=>p.keyboard.press(i%2?'Space':'f')))
  for(const p of list)await p.waitForFunction(()=>!studio.game.seat&&[...studio.game.party.visitors.values()].every(x=>!x.seat))
  console.log('Real positions, time, host-only weather, concurrent sitting and standing passed.')
}
main().catch(e=>{console.error(errorText(e),String(e.stack).split('\n').filter(x=>x.includes('together.cjs:')).slice(-3));process.exitCode=1})

async function mapChecks(list,shot){
  const visit=async(p,id)=>{
    await p.keyboard.press('m')
    await p.check('#mapStops input[value="'+id+'"]')
    await p.click('#goSpot')
    await p.waitForFunction(()=>document.querySelector('#atlas').hidden&&document.querySelector('#hud').hidden===false)
  }
  // Moving a single guest must not pull the rest of the room along.
  const [host,friend]=list
  await visit(friend,'stone')
  await friend.waitForFunction(()=>document.querySelector('#hint').textContent.includes('Skip a stone'))
  if(!published){
    await host.waitForFunction(()=>studio.game.party.visitors.get(1).point[2]>207)
    assert((await host.evaluate(()=>studio.eye.z))<100)
  }
  // Use the door immediately, before the next periodic location update.
  await visit(friend,'tea')
  await friend.keyboard.press('e')
  await visit(host,'tea')
  await host.waitForFunction(()=>document.querySelector('#hint').textContent.includes('Slide door shut'))
  await host.keyboard.press('e')
  await friend.waitForFunction(()=>document.querySelector('#hint').textContent.includes('Open the teahouse'))
  await Promise.all(list.map(p=>visit(p,'fish')))
  await Promise.all(list.map(p=>p.waitForFunction(()=>document.querySelector('#hint').textContent.includes('Cast a line'))))
  if(!published)await Promise.all(list.map(p=>p.waitForFunction(n=>{
    const rows=[...studio.game.party.visitors.values()].map(v=>v.point)
    return rows.every(r=>r&&Math.abs(r[2]-232.62)<.04)&&new Set(rows.map(r=>r[0])).size===n
  },list.length)))
  await host.keyboard.press('m')
  await host.evaluate(()=>checks.labels.clear())
  await host.waitForFunction(others=>others.every(n=>checks.labels.has(n)),names.slice(1,list.length))
  await shot(host,'pier-map')
  await host.keyboard.press('m')
  await Promise.all(list.map(p=>p.keyboard.press('e')))
  await Promise.all(list.map(p=>p.waitForFunction(n=>checks.impacts.size===n,list.length,{timeout:5000})))
  await shot(friend,'casting-together')
  await Promise.all(list.map(p=>p.keyboard.press('e')))
  await Promise.all(list.map(p=>p.waitForFunction(()=>document.querySelector('#hint').textContent.includes('Cast a line'))))
  console.log('Independent map travel, group arrival and',list.length,'distinct fishing splashes in every viewport passed.')
}
async function roundChecks(list,shot){
  const [host,friend]=list
  // Record poses consumed by visible avatar draws, independently of HUD text.
  if(!published)await Promise.all(list.map(p=>p.evaluate(()=>{
    const play=studio.game.party.play,pose=play.gesture
    checks.moves=new Set()
    play.gesture=id=>{
      const move=pose(id)
      if(move?.strength>.3)checks.moves.add(id+' '+move.kind)
      return move
    }
  })))
  const seen=async(p,move)=>{
    if(!published)await p.waitForFunction(move=>checks.moves.has(move),move,{timeout:2800})
  }
  const invite=async(mode,players=list)=>{
    await host.keyboard.press('g')
    await host.evaluate(()=>document.querySelector('#games').open=true)
    await host.selectOption('#gameKind',mode)
    await host.click('#offerGame')
    await host.locator('#beginGame').waitFor()
    assert(await host.isDisabled('#beginGame'))
    await Promise.all(players.slice(1).map(async p=>{
      await p.waitForFunction(()=>!document.querySelector('#joinGame').hidden)
      await p.keyboard.press('g')
      await p.click('#joinGame')
    }))
    await host.waitForFunction(n=>document.querySelector('#gameReady').textContent.split(', ').length===n,players.length)
    await shot(host,'offer-'+mode)
    await host.click('#beginGame')
    await Promise.all(players.map(p=>p.locator('#roundHUD').waitFor()))
    for(const p of list)if(!players.includes(p))assert(await p.isHidden('#roundHUD'))
    console.log(mode,'started with',players.length,'volunteers')
  }
  const stop=async()=>{
    await host.keyboard.press('g')
    await host.click('#quitGame')
    await Promise.all(list.map(p=>p.locator('#roundHUD').waitFor({state:'hidden'})))
    await host.click('#toWalk')
  }
  await invite('tag')
  await friend.keyboard.press('m')
  assert(await friend.isDisabled('#goSpot'))
  await friend.keyboard.press('m')
  await host.waitForFunction(()=>document.querySelector('#roundHUD').textContent.includes('1.25')||document.querySelector('#roundHUD').textContent.includes('Tag a friend'))
  await friend.keyboard.down('w')
  if(published)await friend.waitForTimeout(2260)
  else await friend.waitForFunction(()=>studio.eye.x<134.19)
  await friend.keyboard.up('w')
  await host.waitForTimeout(325)
  await shot(host,'tag')
  await host.keyboard.press('e')
  await friend.waitForFunction(()=>document.querySelector('#roundHUD').textContent.includes('You’re it'))
  await friend.keyboard.press('e')
  assert((await friend.textContent('#roundHUD')).includes('Safe for'))
  await Promise.all([seen(host,'1 tagged'),seen(friend,'0 reach')])
  await shot(list.at(-1),'tag-touch')
  await stop()
  console.log('Tag transferred the role with a three-second guard.')
  await friend.keyboard.press('v')
  await friend.waitForFunction(()=>document.querySelector('#partyMic').ariaPressed==='true')
  await invite('hide',[host,friend])
  await friend.locator('#roundHUD.counting').waitFor()
  await friend.waitForFunction(()=>document.querySelector('#partyMic').disabled&&checks.tracks.every(x=>x.readyState==='ended'))
  await seen(host,'1 count')
  await shot(host,'hiding')
  const calls=await friend.evaluate(()=>checks.calls)
  await friend.keyboard.press('v')
  await friend.keyboard.press('m')
  await friend.keyboard.down('w')
  await friend.waitForTimeout(380)
  await friend.keyboard.up('w')
  assert.equal(await friend.evaluate(()=>checks.calls),calls)
  assert(await friend.isHidden('#atlas'))
  await friend.keyboard.press('Escape')
  assert(await friend.isHidden('#unfold'))
  await friend.keyboard.press('Escape')
  if(list.length===4){
    const observer=list[2]
    await observer.evaluate(()=>checks.labels.clear())
    await observer.keyboard.press('m')
    await observer.waitForFunction(()=>checks.labels.has('Haru'))
    assert(await observer.isDisabled('#goSpot'))
    assert(await observer.evaluate(()=>!checks.labels.has('Aki')&&!checks.labels.has('Sora')))
    await observer.keyboard.press('m')
  }
  if(!published){
    assert.deepEqual(await friend.evaluate(()=>[studio.eye.x,studio.eye.z]),[248.8,134])
    await host.evaluate(()=>{studio.game.age=studio.game.party.play.state.at/1000+25.06})
  }
  await friend.waitForFunction(()=>document.querySelector('#roundHUD').textContent.includes('Look, then'),null,{timeout:33000})
  await friend.waitForTimeout(900)
  await shot(friend,'hide')
  await friend.keyboard.press('e')
  for(const p of list)await p.locator('#roundHUD').waitFor({state:'hidden'})
  await Promise.all([seen(friend,'0 found'),seen(host,'1 reach')])
  await shot(friend,'found')
  assert.equal(await friend.getAttribute('#partyMic','aria-pressed'),'false')
  assert(await friend.isEnabled('#partyMic'))
  console.log('Hide and seek protected the count, stopped outgoing audio, found the hider and left the mic off.')
  await invite('freeze')
  await friend.waitForFunction(()=>document.querySelector('#roundHUD').textContent.includes('Walk to'))
  await friend.keyboard.down('w')
  await shot(friend,'green')
  await friend.locator('#roundHUD.red').waitFor()
  await friend.waitForFunction(()=>document.querySelector('#roundHUD').textContent.includes('One step back'),null,{timeout:7500})
  await friend.keyboard.up('w')
  await Promise.all([seen(host,'1 stumble'),seen(host,'1 freeze')])
  await shot(host,'freeze-reaction')
  await shot(friend,'red')
  await host.waitForFunction(()=>document.querySelector('#roundHUD').textContent.includes('Walk to'))
  assert(!(await host.textContent('#roundHUD')).includes('One step back'))
  console.log('Freeze: green and red cues agreed and only the moving player stepped back.')
  if(list.length<4)return stop()
  await friend.keyboard.down('Shift')
  for(let i=0;i<8&&!await friend.isHidden('#roundHUD');i++){
    await friend.waitForFunction(()=>document.querySelector('#roundHUD').textContent.includes('Walk to'))
    await friend.keyboard.down('w')
    await friend.waitForFunction(()=>document.querySelector('#roundHUD:is([hidden],.red)'))
    await friend.keyboard.up('w')
  }
  await friend.keyboard.up('Shift')
  await Promise.all(list.map(p=>p.waitForFunction(()=>document.querySelector('#roundHUD').hidden&&
    document.querySelector('#seaNotice').textContent.includes('Sora reached the flags'))))
  await seen(host,'1 finish')
  await shot(host,'winner')
  await shot(friend,'finish')
  console.log('All four saw the same runner reach the flags and returned to walking.')
}
async function placeWalker(p,x,z,yaw=0,pitch=-.21,foot){
  await p.evaluate(([x,z,yaw,pitch,foot])=>{
    const {eye,heightAt,settleStride,refreshHud}=studio
    foot??=heightAt(x,z)
    Object.assign(eye,{x,z,foot,y:foot+1.6,lift:1.6,yaw,pitch})
    settleStride();refreshHud(true)
  },[x,z,yaw,pitch,foot])
}
async function activityChecks([host,friend],shot){
  const key=k=>friend.keyboard.press(k)
  const observe=fn=>host.waitForFunction(fn)
  const use=async action=>{
    await friend.waitForFunction(id=>studio.interaction()?.id===id,action)
    await key('e')
  }
  await placeWalker(host,212.9,232.84,-1.48,-.23,2.04)
  await placeWalker(friend,210.5,233,0,-.27,2.04)
  await observe(()=>studio.game.party.visitors.get(1).point[2]>232)
  await key('r')
  await observe(()=>studio.game.party.visitors.get(1).point[7]<1.1)
  await host.waitForTimeout(550)
  await shot(host,'friend-wave')
  await friend.waitForTimeout(1300)
  await use('cast')
  const phase=n=>host.waitForFunction(n=>studio.game.party.visitors.get(1).point[15]===n,n)
  await phase(0)
  await shot(host,'friend-cast')
  await phase(1)
  await friend.evaluate(()=>studio.game.fishing.wait=.05)
  await phase(2)
  await use('reel')
  await phase(3)
  await phase(4)
  await shot(host,'friend-fish')
  await phase(5)
  await observe(()=>!(studio.game.party.visitors.get(1).point[6]&32))
  await placeWalker(friend,83,211.97,-.11,-.243)
  await placeWalker(host,85,211,-.86,-.195)
  await use('skip')
  await observe(()=>studio.game.party.visitors.get(1).stone?.next>=1)
  await shot(host,'friend-stone')
  await observe(()=>!studio.game.party.visitors.get(1).stone)
  await placeWalker(friend,47.292,80.5,Math.PI)
  await observe(()=>studio.game.party.visitors.get(1).point[2]<81)
  await use('bell')
  await observe(()=>studio.game.age-studio.shrineBell.last<2)
  const cat=await host.evaluate(()=>{
    const cat=studio.actors.cat
    Object.assign(cat,{rest:.98,wait:50,nap:0,target:null})
    return [cat.x,cat.z,cat.y]
  })
  await placeWalker(friend,cat[0],cat[1]-1.03,0,-.54,cat[2])
  await placeWalker(host,cat[0]+2.2,cat[1]-.39,-Math.PI/2,-.27)
  // The host must have received the approach before the guest pets the cat.
  await observe(()=>{
    const {actors,game}=studio,p=game.party.visitors.get(1).point
    return Math.hypot(p[0]-actors.cat.x,p[2]-actors.cat.z)<2
  })
  await use('pet')
  await observe(()=>{
    const p=studio.game.party.visitors.get(1).point
    return !!(p[6]&128)&&p[16]>.88&&studio.game.age-studio.actors.cat.petAt<3.1
  })
  await shot(host,'friend-cat')
  await observe(()=>!(studio.game.party.visitors.get(1).point[6]&128))
  await placeWalker(host,78,201,0,-.147)
  await placeWalker(friend,78,205,Math.PI/2,-.1)
  await key('Space')
  await observe(()=>{
    const p=studio.game.party.visitors.get(1).point
    return !!(p[6]&16)&&p[10]>.8
  })
  await shot(host,'friend-jump')
  await observe(()=>!(studio.game.party.visitors.get(1).point[6]&16))
  await placeWalker(host,116,219,0,-.129)
  await placeWalker(friend,115.4,222,Math.PI/2,-.12)
  await friend.keyboard.down('w')
  await observe(()=>{
    const p=studio.game.party.visitors.get(1).point
    return !!(p[6]&8)&&p[10]>.22&&p[10]<.4&&p[11]>.8
  })
  await shot(host,'friend-swim')
  await friend.keyboard.up('w')
  console.log('Remote wave, fishing, skipping stones, bell, petting, jump and swim reached the host.')
}
async function travelChecks(list,shot){
  const [host,friend]=list,pair=[host,friend]
  // Reach both interior doors from the outside. The guest initiates each
  // visit. Wait for the host to see it so a local prediction cannot pass.
  for(const tea of [false,true]){
    await friend.evaluate(tea=>{
      const {eye,visitorRooms,heightAt,settleStride}=studio
      const r=visitorRooms.find(q=>q.tea===tea),{h}=r
      const x=r.knob[0]+h.s*1.58,z=r.knob[1]+h.c*1.58
      Object.assign(eye,{x,z,yaw:h.yaw+Math.PI,pitch:-.15,foot:heightAt(x,z),y:heightAt(x,z)+1.6})
      settleStride()
    },tea)
    await friend.waitForFunction(()=>studio.interaction()?.id.startsWith('open'))
    await host.waitForFunction(tea=>{
      const a=studio.game.party.visitors.get(1).point
      const [x,z]=studio.visitorRooms.find(q=>q.tea===tea).knob
      return Math.hypot(a[0]-x,a[2]-z)<2
    },tea)
    await friend.keyboard.press('e')
    for(const p of pair)await p.waitForFunction(t=>studio.visitorRooms.find(q=>q.tea===t).open>.995,tea)
    await friend.keyboard.down('w')
    await friend.waitForFunction(()=>studio.roomAt(studio.eye.x,studio.eye.z))
    await friend.keyboard.up('w')
    await host.waitForFunction(()=>{
      const [x,y,z]=studio.game.party.visitors.get(1).point
      return !!studio.roomAt(x,z,y)
    })
  }
  console.log('Guest opened both sliding doors and entered the same rooms on the host.')
  await teaChecks(list,shot)
  // Stop just beyond the nose of the moving train, then step off the track.
  const rail=await host.evaluate(()=>{
    const {actors,game,FIRST_STOP,trainJourney,NOSE,trackZ}=studio
    game.age=FIRST_STOP+21
    const t=actors.train
    t.delay=0;t.pace=1
    trainJourney(game.age,t)
    return [t.x+NOSE+6,trackZ(t.hill)]
  })
  await friend.evaluate(([x,z])=>{
    const {eye,settleStride,trackFloor}=studio
    Object.assign(eye,{x,z,yaw:-Math.PI/2,pitch:-.03,foot:trackFloor(x,z),y:trackFloor(x,z)+1.6})
    settleStride()
  },rail)
  for(const p of pair)await p.waitForFunction(()=>studio.actors.train.yielding&&studio.actors.train.pace===0)
  const gap=await host.evaluate(x=>x-studio.actors.train.x-studio.NOSE,rail[0])
  assert(gap>0&&gap<3.1,'remote walker clear of moving train')
  await friend.evaluate(()=>{const {eye,settleStride,heightAt}=studio
    eye.z-=5;eye.foot=heightAt(eye.x,eye.z);settleStride()})
  await host.waitForFunction(()=>!studio.actors.train.yielding&&studio.actors.train.pace>.2)
  console.log('One train stopped before a remote walker, then resumed.')
  await host.evaluate(()=>{
    const {game,actors,FIRST_STOP,trainJourney}=studio,t=actors.train
    t.delay=0;t.pace=1;game.age=FIRST_STOP+2
    trainJourney(game.age,t)
  })
  await Promise.all(list.map(async p=>{
    await p.waitForFunction(()=>studio.openDoors(studio.actors.train)&&!studio.actors.train.hill)
    await p.evaluate(()=>{
      const {eye,heightAt,settleStride}=studio,x=125.37,z=163.4
      Object.assign(eye,{x,z,yaw:0,pitch:-.116,foot:heightAt(x,z),y:heightAt(x,z)+1.6})
      settleStride()
    })
    await p.keyboard.down('w')
    await p.waitForFunction(()=>studio.game.ride?.v>-.12)
    await p.keyboard.up('w')
  }))
  await host.waitForFunction(()=>[...studio.game.party.visitors.values()].every(p=>(p.point[6]&1)&&!(p.point[6]&4)))
  await Promise.all(list.map(p=>p.keyboard.press('f')))
  for(const p of list)await p.waitForFunction(n=>studio.game.ride?.sitting&&!studio.game.ride.adjust&&
    new Set([...studio.game.party.visitors.values()].filter(p=>p.seat?.[0]==='@train').map(p=>p.seat[1])).size===n,list.length)
  const assigned=await Promise.all(list.map(p=>p.evaluate(()=>[studio.game.ride.u,studio.game.ride.v].join('/'))))
  assert.equal(new Set(assigned).size,list.length)
  await host.waitForFunction(()=>{
    const point=studio.game.party.visitors.get(1).point
    return (point[6]&2)&&Math.abs(Math.abs(point[9])-.906)<.002
  })
  const {face,frames}=await host.evaluate(save=>{
    const {game,eye,gl,actors,renderer,trainJourney,onTrainLane,FIRST_STOP,uphill}=studio
    const t=actors.train,old={...t},before={...eye}
    const [u,v]=game.party.visitors.get(1).point.slice(8,10)
    const sample=[],frames=[]
    for(const offset of [-.3,.3]){
      trainJourney(FIRST_STOP+15+uphill.splice/6.57+offset,t)
      const [x,foot,z]=onTrainLane(t,u,-Math.sign(v)*.3)
      Object.assign(eye,{x,foot,z,y:foot+1.30,yaw:v>0?0:Math.PI,pitch:0})
      renderer.draw()
      if(save)frames.push(gl.canvas.toDataURL('image/jpeg',.91).split(',')[1])
      const pixels=new Uint8Array(24*24*4)
      gl.readPixels(gl.drawingBufferWidth/2-12,gl.drawingBufferHeight/2-12,24,24,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      sample.push(pixels.filter((_,i)=>i%4===0).reduce((n,x)=>n+x,0)/576)
    }
    Object.assign(t,old);Object.assign(eye,before)
    return {face:sample,frames}
  },!!out)
  frames.forEach((frame,i)=>fs.writeFileSync(path.join(out,'tunnel-'+i+'.jpg'),Buffer.from(frame,'base64')))
  console.log('Passenger face red channel, both sides of the tunnel',face)
  assert(face.every(red=>red>65),'passenger lost reading light in tunnel '+face)
  await friend.keyboard.press('m')
  await host.evaluate(()=>{
    const {game,actors,FIRST_STOP,uphill,trainJourney}=studio
    game.age=FIRST_STOP+15+uphill.splice/6.57-.84
    trainJourney(game.age,actors.train)
  })
  await friend.waitForFunction(()=>!studio.actors.train.hill&&studio.actors.train.x>240)
  for(const p of list)await p.waitForFunction(()=>studio.actors.train.hill&&studio.eye.z<40&&studio.game.ride?.sitting)
  await friend.keyboard.press('m')
  await host.evaluate(()=>{
    const {game,actors,FIRST_STOP,uphill,trainJourney}=studio
    game.age=FIRST_STOP+uphill.seconds+2
    trainJourney(game.age,actors.train)
  })
  for(const p of list)await p.waitForFunction(()=>studio.actors.train.hill&&studio.openDoors(studio.actors.train)&&studio.game.ride.sitting&&studio.eye.z<40)
  if(list.length===4){
    assert.equal(assigned.filter(x=>Number(x.split('/')[1])>0).length,2)
    await friend.waitForFunction(()=>[...studio.game.party.visitors.values()].every(p=>p.point[6]&2))
  }
  await friend.waitForTimeout(285)
  await shot(friend,'train-friends')
  await Promise.all(list.map(p=>p.keyboard.press('Space')))
  for(const p of list)await p.waitForFunction(()=>!studio.game.ride.sitting&&!studio.game.ride.adjust&&[...studio.game.party.visitors.values()].every(x=>!x.seat))
  await friend.evaluate(()=>{
    const {game,eye,followCarriage,carDoors}=studio
    game.ride.u=carDoors.find(q=>q>0);game.ride.v=0;eye.yaw=0;followCarriage(.02)
  })
  await friend.keyboard.down('w')
  await friend.waitForFunction(()=>!studio.game.ride)
  await friend.keyboard.up('w')
  await host.waitForFunction(()=>!!studio.game.ride&&!(studio.game.party.visitors.get(1).point[6]&1))
  console.log('Walked aboard, claimed',list.length,'separate cushions, crossed the tunnel and disembarked independently.')
  await boatChecks(list,shot)
}
async function boatChecks(list,shot){
  const [host,friend]=list
  const all=fn=>Promise.all(list.map(p=>p.waitForFunction(fn)))
  const ride=()=>studio.game.sailing&&!studio.skiff.transfer
  await Promise.all(list.map(async p=>{
    await p.evaluate(()=>{studio.game.ride=null})
    await placeWalker(p,209.39,226.33,-Math.PI/2,-.724,2.04)
  }))
  await host.waitForFunction(()=>[...studio.game.party.visitors.values()].every(p=>p.point[2]>220))
  await friend.waitForFunction(()=>studio.interaction()?.id==='sail')
  await friend.keyboard.press('e')
  await friend.waitForFunction(ride)
  await all(()=>studio.game.party.world.pilot===1)
  await host.waitForFunction(()=>studio.game.party.visitors.get(1).point[8]===1)
  await host.waitForTimeout(180)
  await shot(host,'boat-pilot')
  await shot(friend,'boat-helm')
  const others=list.filter(p=>p!==friend)
  await Promise.all(others.map(async p=>{
    await p.waitForFunction(()=>studio.interaction()?.id==='passage')
    await p.keyboard.press('e')
  }))
  await all(ride)
  await all(()=>[...studio.game.party.visitors.values()].every(p=>p.seat?.[0]==='@boat'&&p.point[6]&64&&p.point[8]===1+p.seat[1]))
  const seats=await Promise.all(list.map(p=>p.evaluate(()=>studio.game.party.me.seat[1])))
  assert.equal(new Set(seats).size,list.length)
  assert.equal(seats[1],0)
  assert(await host.evaluate(()=>studio.interaction()?.id==='ashore'))
  await host.keyboard.press('e')
  await host.waitForFunction(()=>!studio.game.sailing&&!studio.game.party.me.seat&&!studio.skiff.transfer&&studio.eye.foot===2.04)
  await host.evaluate(()=>{studio.eye.yaw=-Math.PI/2})
  await host.keyboard.press('e')
  await host.waitForFunction(ride)
  await host.keyboard.down('w');await host.keyboard.down('d')
  await host.waitForTimeout(380)
  await host.keyboard.up('w');await host.keyboard.up('d')
  for(const p of list)assert(await p.evaluate(()=>studio.skiff.speed===0&&studio.skiff.turn===0&&studio.game.party.world.pilot===1))
  await shot(host,'boat-passenger')
  await friend.keyboard.press('e')
  await friend.waitForFunction(()=>!studio.game.sailing&&!studio.game.party.me.seat)
  await all(()=>studio.game.party.world.pilot===null)
  await host.waitForFunction(ride)
  await friend.evaluate(()=>{studio.eye.yaw=-Math.PI/2})
  await friend.waitForFunction(()=>studio.interaction()?.id==='sail')
  await friend.keyboard.press('e')
  await friend.waitForFunction(ride)
  await all(()=>studio.game.party.world.pilot===1)
  await friend.keyboard.down('w')
  await all(()=>studio.skiff.z>238)
  await friend.keyboard.down('a')
  await host.waitForFunction(()=>Math.abs(studio.game.party.world.launch?.yaw)>.26)
  await shot(friend,'boat-turn')
  const drift=await host.evaluate(function pilotDrift(){
    const {game,Mesh,buildInto,transit,SKIFF_ID,HELM_Z}=studio
    const s=game.party,mesh=new Mesh()
    const m=transit(game.tide),j=SKIFF_ID*16
    buildInto(mesh,()=>s.world.draw({lines:[]}))
    // Compare the two soles to the rendered deck, even on banked turns.
    let left=Infinity,right=Infinity
    for(let i=0;i<mesh.count*7;i+=7){
      const x=mesh.f[i]-m[j+12],y=mesh.f[i+1]-m[j+13],z=mesh.f[i+2]-m[j+14]
      const axis=k=>x*m[j+k]+y*m[j+k+1]+z*m[j+k+2]
      const u=axis(0),v=axis(4)-.342,w=axis(8)-HELM_Z-.04
      left=Math.min(left,Math.hypot(u+.116,v,w+.038))
      right=Math.min(right,Math.hypot(u-.116,v,w-.038))
    }
    return Math.max(left,right)
  })
  assert(drift<.002,'pilot slipping off the deck '+drift)
  await friend.keyboard.up('a')
  await friend.keyboard.up('w')
  await all(()=>studio.skiff.speed===0&&studio.skiff.turn===0)
  await all(()=>{
    const {game,skiff,eye,BOAT_SEATS}=studio,s=game.party
    const b=s.world.launch||skiff,[x,z]=BOAT_SEATS[s.me.seat[1]]
    const dx=eye.x-b.x,dz=eye.z-b.z,c=Math.cos(b.yaw),sn=Math.sin(b.yaw)
    return Math.hypot(dx*c-dz*sn-x,dx*sn+dz*c-z)<.001
  })
  // A passenger can cast outward while stopped. The line must come in even
  // if their settings are open when the pilot sets off.
  await host.evaluate(()=>{
    const {game,eye,skiff,BOAT_SEATS}=studio
    eye.yaw=skiff.yaw+Math.sign(BOAT_SEATS[game.party.me.seat[1]][0])*Math.PI/2
  })
  await host.waitForFunction(()=>studio.interaction()?.id==='cast')
  await host.keyboard.press('e')
  await friend.waitForFunction(()=>studio.game.party.visitors.get(0).point[6]&32)
  await host.keyboard.press('Escape')
  await host.waitForFunction(()=>studio.game.phase==='menu'&&studio.game.fishing)
  await friend.keyboard.down('w')
  await host.waitForFunction(()=>studio.skiff.speed>.3&&!studio.game.fishing)
  await friend.keyboard.up('w')
  await host.keyboard.press('Escape')
  await all(()=>studio.skiff.speed===0)
  await host.keyboard.press('Space')
  await host.waitForFunction(()=>studio.gait.swimming&&!studio.game.party.me.seat)
  await friend.waitForFunction(()=>studio.game.party.world.pilot===1&&!studio.skiff.anchored)
  await host.evaluate(()=>{const {eye,skiff}=studio;eye.yaw=Math.atan2(skiff.x-eye.x,skiff.z-eye.z)})
  await host.waitForFunction(()=>studio.interaction()?.id==='passage')
  await host.keyboard.press('e')
  await host.waitForFunction(ride)
  await friend.keyboard.press('Space')
  await friend.waitForFunction(()=>studio.gait.swimming&&!studio.game.party.me.seat)
  await host.waitForFunction(()=>studio.skiff.anchored&&studio.game.party.world.pilot===null)
  await host.keyboard.press('f')
  await all(()=>studio.game.party.world.pilot===0)
  await host.waitForFunction(ride)
  await friend.evaluate(()=>{const {eye,skiff}=studio;eye.yaw=Math.atan2(skiff.x-eye.x,skiff.z-eye.z)})
  await friend.waitForFunction(()=>studio.interaction()?.id==='passage')
  await friend.keyboard.press('e')
  await all(ride)
  await host.keyboard.down('w')
  await all(()=>studio.skiff.speed>1.4)
  await host.keyboard.up('w')
  console.log(list.length,'aboard. Distinct seats, wheel, mooring, diver re-entry and helm handover passed.')
}
async function teaChecks(list,shot){
  const [host,friend]=list
  await Promise.all(list.map((p,i)=>p.evaluate(i=>{
    const {eye,visitorRooms,settleStride,refreshHud,prefs}=studio
    const r=visitorRooms.find(r=>r.tea)
    const seat=r.stools[[0,2,1,3][i]],[x,z]=seat.exit
    Object.assign(eye,{x,z,foot:r.y,y:r.y+1.6,lift:1.6,yaw:seat.yaw,pitch:-.24})
    prefs.cup=i%3;settleStride();refreshHud(true)
  },i)))
  await host.waitForFunction(()=>[...studio.game.party.visitors.values()].every((p,i)=>{
    const seat=studio.visitorRooms.find(r=>r.tea).stools[[0,2,1,3][i]]
    return Math.hypot(p.point[0]-seat.exit[0],p.point[2]-seat.exit[1])<.03
  }))
  await host.evaluate(()=>{
    checks.sitting=[]
    const sample=()=>{
      const guest=studio.game.party.visitors.get(1)
      checks.sitting.push([guest.point[12],guest.point[0],guest.point[2]])
      if(guest.point[12]<.995&&checks.sitting.length<120)requestAnimationFrame(sample)
    }
    sample()
  })
  await Promise.all(list.map(p=>p.keyboard.press('f')))
  for(const p of list)await p.waitForFunction(n=>studio.game.seat?.id==='tea-window'&&
    new Set([...studio.game.party.visitors.values()].map(x=>x.seat?.[1]).filter(Number.isInteger)).size===n,list.length)
  await friend.keyboard.press('c')
  await Promise.all(list.map(p=>p.keyboard.press('e')))
  const seats=await host.evaluate(()=>[...studio.game.party.visitors.values()].map(p=>p.seat[1]))
  for(const p of list){
    await p.waitForFunction(n=>studio.tea()?.order.filter(i=>i>=0).length===n&&studio.actors.host.serving,list.length)
    const cups=await p.evaluate(()=>studio.tea().order)
    assert.deepEqual(seats.map(i=>cups[i]),list.map((_,i)=>i===1?2:i%3))
  }
  await host.waitForFunction(()=>studio.actors.host.serving?.reach>.8)
  const folds=await host.evaluate(()=>checks.sitting.map(row=>row[0]))
  assert(folds.some(x=>x>.02&&x<.98)&&folds.at(-1)>.99,'seat transition '+folds)
  assert(folds.every((x,i)=>!i||x>=folds[i-1]-.01),'backwards seat motion '+folds)
  await shot(host,'tea-serving')
  await host.waitForFunction(()=>studio.tea().served&&studio.game.age>studio.tea().sips[0]-.58)
  await shot(host,'tea-table')
  await friend.waitForFunction(()=>studio.sipping(studio.game.party.me.seat[1])?.lift>.95)
  await Promise.all([shot(host,'tea-friends'),shot(friend,'tea-reverse')])
  for(const p of list)await p.waitForFunction(()=>studio.interaction()?.id==='sip')
  await friend.keyboard.press('e')
  await host.waitForFunction(()=>studio.sipping(studio.game.party.visitors.get(1).seat[1])?.lift>.86)
  await shot(host,'tea-second-sip')
  await Promise.all(list.map((p,i)=>p.keyboard.press(i%2?'Space':'f')))
  for(const p of list)await p.waitForFunction(()=>!studio.game.seat&&studio.tea().order.every(i=>i===-1))
  console.log(list.length,'distinct teahouse stools, cup selection, handoff, drinking and cleanup agreed.')
}

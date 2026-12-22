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
    if(this instanceof MediaStreamAudioSourceNode){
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
    await slider.press('End')
    await host.waitForFunction(()=>checks.volumes.every(v=>v.value>.99))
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
    if(!published){
      await worldChecks(list,shot)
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
  await Promise.all(pair.map(p=>p.evaluate(()=>{
    const {eye,game,BERTHS,settleStride}=studio,d=BERTHS[0]
    game.ride=null
    Object.assign(eye,{x:d.landX,z:d.landZ,y:3.64,foot:2.04,lift:1.6,yaw:-Math.PI/2,pitch:-.724})
    settleStride()
  })))
  await host.waitForFunction(()=>studio.game.party.visitors.get(1).point[2]>220)
  await friend.waitForFunction(()=>studio.interaction()?.id==='sail')
  await friend.keyboard.press('e')
  await friend.waitForFunction(()=>studio.game.sailing&&!studio.skiff.transfer)
  await host.waitForFunction(()=>studio.game.party.world.pilot===1)
  await host.keyboard.press('e')
  await friend.keyboard.down('w')
  await host.waitForFunction(()=>studio.skiff.z>229)
  await friend.keyboard.up('w')
  assert(await host.evaluate(()=>!studio.game.sailing&&studio.game.party.world.pilot===1))
  console.log('One guest at the helm. The host observes the launch and cannot take its controls.')
}

// Browser-only integration checks of actions and audio, no microphone or device recording.
const {run}=require('./studio.cjs'),assert=require('node:assert/strict')
run(async(page,shot,dir,url)=>{
  await page.addInitScript(()=>{
    const original=AudioNode.prototype.connect
    const probes=window.soundTaps=[]
    AudioNode.prototype.connect=function(target,...args){
      if(target instanceof AudioDestinationNode){
        const probe=this.context.createAnalyser()
        probe.fftSize=8192;probes.push(probe)
        original.call(this,probe)
      }
      return original.call(this,target,...args)
    }
    window.meter=()=>{
      const probe=probes[0],wave=new Float32Array(probe.fftSize)
      probe.getFloatTimeDomainData(wave)
      return {contexts:probes.length,state:probe.context.state,t:probe.context.currentTime,
        rms:Math.sqrt(wave.reduce((a,b)=>a+b*b,0)/wave.length),peak:wave.reduce((a,b)=>Math.max(a,Math.abs(b)),0)}
    }
  })
  await page.reload()
  await page.waitForFunction(()=>window.studio)
  const key=code=>page.keyboard.press(code)
  const position=async(x,z,yaw,pitch=-.107)=>{
    await page.evaluate(({x,z,yaw,pitch})=>{
      const {eye,game,stand,heightAt,refreshHud}=studio
      stand()
      const y=heightAt(x,z)
      Object.assign(eye,{x,z,foot:y,y:y+1.6,lift:1.6,yaw,pitch});refreshHud(true)
    },{x,z,yaw,pitch})
  }
  const action=()=>page.evaluate(()=>studio.interaction()?.id)
  const data=[]
  const level=async name=>{
    const value=await page.evaluate(()=>meter())
    assert.equal(value.contexts,1)
    assert(value.peak<1)
    data.push({name,...value})
    return value.rms
  }
  await page.evaluate(()=>{studio.prefs.drag=true;studio.game.fixed=true;studio.game.tide=15})
  await page.locator('#start').click()
  await page.waitForFunction(()=>soundTaps.length===1&&meter().t>.8)
  assert(await level('outlook')>.00001)
  await key('h')
  await position(50.57,79.1,-1.724,.134)
  assert.equal(await action(),'bell')
  await key('e')
  assert.equal(await action(),undefined)
  await page.waitForTimeout(180)
  await shot('shrineBell')
  await level('bell')
  for(const [i,s] of [[0,'tea'],[1,'station'],[2,'harbour']]){
    const p=await page.evaluate(i=>studio.actors.folk[i],i)
    await position(p.x+Math.sin(p.yaw)*2.5,p.z+Math.cos(p.yaw)*2.5,p.yaw-Math.PI,-.197)
    assert.equal(await action(),'greet')
    await key('e')
    await page.waitForFunction(i=>studio.actors.folk[i].bow>.65,i,{timeout:3500})
    await shot(s+'Bow')
    assert.notEqual(await action(),'greet')
  }
  await position(106,62.8,3.114,-.14)
  await page.waitForFunction(()=>studio.game.known&&studio.actors.neighbour.bow>.57)
  await shot('neighbourBow')
  await page.evaluate(()=>studio.sit(studio.seats.find(p=>p.id==='tea'),true))
  assert.equal(await action(),'tea')
  await key('e')
  await page.evaluate(()=>{
    const {eye,game}=studio
    const [x,y,z]=game.seat.cat
    eye.yaw=Math.atan2(x-eye.x,z-eye.z);eye.pitch=-.372
  })
  await page.waitForTimeout(400)
  await shot('matcha');await level('tea')
  await position(116.4,161.35,.4,-.035)
  await page.evaluate(()=>{studio.game.age=Math.ceil(studio.game.age/studio.TRAIN_PERIOD)*studio.TRAIN_PERIOD+16.55})
  await page.waitForFunction(()=>studio.actors.train.stopped)
  await page.waitForTimeout(350)
  assert(await page.evaluate(()=>studio.actors.train.x===122&&studio.actors.train.speed===0))
  assert.match(await page.locator('#hint').innerText(),/Departs in/)
  await shot('enoden');await level('station')
  await position(105.47,203,.013,-.088)
  await page.waitForTimeout(1400)
  assert(await level('surf')>.00001)
  await key('Escape')
  await page.locator('[data-tab=options]').click()
  for(const k of ['soundFX','song']){
    await page.locator('#'+k).focus()
    await key('Home')
  }
  await page.waitForTimeout(2080)
  assert(await level('silent')<.00001)
  await page.locator('#soundFX').focus();await key('End')
  await page.waitForTimeout(760)
  assert(await level('surf only')>.0001)
  await page.locator('[data-tab=help]').click()
  await page.locator('#backHome').click()
  await page.waitForFunction(()=>meter().state==='suspended')
  await page.locator('#start').click()
  await page.waitForFunction(()=>meter().state==='running')
  await page.waitForTimeout(350);await level('resume')
  assert(await page.evaluate(()=>studio.game.known))
  console.table(data)
  console.log('Three neighbours, gardener, shrine, tea, train, ambient mix, mute + one audio graph on return OK')
}).catch(e=>{console.error(e);process.exitCode=1})

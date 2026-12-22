// Observe the game's own Web Audio graph. No access to the microphone or
// system audio. The counter checks when sounds are actually started.
const {run}=require('./studio.cjs'),assert=require('node:assert/strict')
run(async(page,shot)=>{
  await page.addInitScript(()=>{
    const native=AudioBufferSourceNode.prototype.start
    window.hits=[]
    window.envelopes=0
    const ramp=AudioParam.prototype.setTargetAtTime
    AudioParam.prototype.setTargetAtTime=function(...args){
      window.envelopes++
      return ramp.apply(this,args)
    }
    AudioBufferSourceNode.prototype.start=function(...args){
      const b=this.buffer
      if(b&&!this.loop){
        const label=b.length===9600?'shoe':b.length===28800?'voice':
          b.length===9960?'joint':b.length===16320?'vent':args[2]<.57?'brush':'sea'
        const meter=this.context.createAnalyser(),e={label,peak:0}
        hits.push(e);meter.fftSize=4096;this.connect(meter)
        const data=new Float32Array(meter.fftSize)
        const sample=()=>{
          meter.getFloatTimeDomainData(data)
          for(const n of data)e.peak=Math.max(e.peak,Math.abs(n))
          if(e.peak<.08&&this.context.currentTime<args[0]+1.5)requestAnimationFrame(sample)
          else this.disconnect(meter)
        }
        requestAnimationFrame(sample)
      }
      return native.apply(this,args)
    }
  })
  await page.reload()
  await page.waitForFunction(()=>window.studio)
  const key=k=>page.keyboard.press(k)
  const wait=fn=>page.waitForFunction(fn,null,{timeout:7000}).catch(async err=>{
    console.error(await page.evaluate(()=>({hits,live:studio.soundState(),gait:studio.gait})))
    throw err
  })
  const place=(x,z,yaw,pitch=-.12)=>page.evaluate(([x,z,yaw,pitch])=>{
    const {eye,heightAt,settleStride,refreshHud,stand}=studio
    stand()
    const y=heightAt(x,z)
    Object.assign(eye,{x,z,y:y+1.6,foot:y,lift:1.6,yaw,pitch})
    settleStride();refreshHud(true)
  },[x,z,yaw,pitch])
  await page.evaluate(()=>{studio.prefs.drag=true;studio.game.fixed=true})
  await page.locator('#mute').click()
  await page.locator('#start').click()
  await wait(()=>studio.perf.frames>6)
  assert.equal(await page.evaluate(()=>studio.soundState()),undefined)
  await key('Escape')
  await page.locator('[data-tab=options]').click()
  await page.locator('#steps').focus();await key('ArrowRight')
  await page.locator('#resume').click()
  await wait(()=>studio.soundState()?.cars.length===2)
  await place(116.18,202.62,Math.PI/2)
  await page.keyboard.down('w')
  await wait(()=>studio.gait.beats>=2&&hits.some(p=>p.label==='shoe'&&p.peak>.01))
  assert.equal(await page.evaluate(()=>studio.gait.last.material),'sand')
  assert(await page.evaluate(()=>Math.abs(studio.gait.pitch)+Math.abs(studio.gait.across)>.0001))
  await page.keyboard.down('Shift')
  await wait(()=>studio.gait.run>.94)
  assert(await page.evaluate(()=>studio.gait.speed>3.67&&studio.gait.widen>.02))
  await key('Space')
  await wait(()=>studio.gait.air&&studio.gait.altitude-studio.gait.sole>.84)
  await key('Space')
  assert.equal(await page.evaluate(()=>studio.gait.jumps),1)
  await page.keyboard.up('Shift');await page.keyboard.up('w')
  await wait(()=>studio.gait.landings===1)
  assert.equal(await page.evaluate(()=>studio.gait.last.kind),'land')
  await wait(()=>studio.soundState().gulls>0&&hits.some(p=>p.label==='voice'&&p.peak>.01))
  const gull=await page.evaluate(()=>studio.soundState().gull)
  assert(gull?.gain>0&&gull.delay>0&&Math.abs(gull.pan)<=1)
  const calls=await page.evaluate(()=>hits.filter(h=>h.label==='voice').length)
  const cat=await page.evaluate(()=>studio.actors.cat)
  await place(cat.x+.6,cat.z+1.37,Math.PI+.413)
  // A test jump from the beach can precede the next spatial audio tick.
  // Check the near-field sample, then verify the actual call and its gain.
  await wait(()=>studio.soundState().cat?.distance<3)
  assert.equal(await page.evaluate(()=>studio.interaction()?.id),'pet')
  await key('e')
  await page.waitForFunction(n=>hits.filter(h=>h.label==='voice'&&h.peak>.01).length>n,calls)
  assert(await page.evaluate(()=>studio.soundState().calls===1&&studio.soundState().cat.gain>.32))
  const b=await page.evaluate(()=>studio.brushes.find(b=>b.power>.68&&b.r>.71&&
    [-.5,0,.5].every(k=>Math.hypot(...studio.resolve(b.x+k,b.z).map((u,j)=>u-[b.x+k,b.z][j]))<.001)))
  await place(b.x-.36,b.z,Math.PI/2)
  await page.keyboard.down('w')
  await wait(()=>studio.gait.rustles>0&&hits.some(p=>p.label==='brush'&&p.peak>.004))
  await page.keyboard.up('w')
  await wait(()=>studio.gait.brush===0)
  const leaves=()=>page.evaluate(()=>hits.filter(p=>p.label==='brush').length)
  const silent=await leaves()
  await page.waitForTimeout(430);assert.equal(await leaves(),silent)
  const p=await page.evaluate(()=>studio.actors.folk[0])
  await place(p.x+Math.sin(p.yaw)*2.5,p.z+Math.cos(p.yaw)*2.5,p.yaw-Math.PI,-.157)
  assert.equal(await page.evaluate(()=>studio.renderer.gesture.size),0)
  await page.evaluate(()=>{
    // The wrist repeats the same pose twice. Two arbitrary frame samples
    // can coincide, so measure the full raised part of the gesture.
    window.wrist=[]
    const start=studio.game.age
    function sample(){
      const t=studio.game.age-studio.actors.folk[0].last
      const hand=studio.renderer.gesture
      if(t>.44&&t<1.32&&hand.size)wrist.push(hand.x)
      if(studio.game.age<start+2.4)requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await key('e')
  await wait(()=>studio.renderer.gesture.size&&studio.game.age-studio.actors.folk[0].last>.51)
  await shot('welcome')
  await wait(()=>!studio.renderer.gesture.size)
  const arc=await page.evaluate(()=>Math.max(...wrist)-Math.min(...wrist))
  assert(arc>.02,'hand did not wave')
  await place(105,160.36,-.06,.11)
  await page.evaluate(()=>{studio.game.age=studio.TRAIN_PERIOD+9.72})
  await wait(()=>studio.soundState().cars[1].x>96&&studio.soundState().cars[1].x<102)
  const incoming=await page.evaluate(()=>studio.soundState().cars[1])
  assert(incoming.rumble>0&&incoming.rolling>.34,'no nearby axle or motor sound')
  await wait(()=>studio.soundState().cars[1].x>111)
  const outgoing=await page.evaluate(()=>studio.soundState().cars[1])
  assert(incoming.pan<0&&outgoing.pan>0&&incoming.pitch>1&&outgoing.pitch<1)
  assert(await page.evaluate(()=>studio.soundState().clacks>=3&&hits.some(p=>p.label==='joint'&&p.peak>.01)))
  const attenuate=await page.evaluate(()=>{
    const {eye,soundPath}=studio,standing={...eye}
    try{
      Object.assign(eye,{x:292,z:161,y:5})
      return [290,310].map(x=>soundPath({x,z:166,y:3},14.8,113,true))
    }finally{Object.assign(eye,standing)}
  })
  assert(attenuate[1].gain<attenuate[0].gain*.12&&attenuate[1].lowpass<attenuate[0].lowpass)
  // The train is still moving. Muting ambient sounds should stop both
  // audio scheduling and the position updates, without silencing steps.
  await key('Escape')
  await page.locator('[data-tab=options]').click()
  await page.locator('#soundFX').focus();await key('Home')
  await page.locator('#resume').click()
  await page.waitForTimeout(230)
  const sound=()=>page.evaluate(()=>({
    joints:studio.soundState().clacks,train:studio.actors.train.x,ear:studio.soundState().cars[0].x,envelopes,
    shoes:hits.filter(p=>p.label==='shoe').length
  }))
  const off=await sound()
  await page.keyboard.down('a')
  await page.waitForTimeout(840)
  await page.keyboard.up('a')
  const quiet=await sound()
  assert(quiet.train>off.train+3&&quiet.shoes>off.shoes,JSON.stringify({off,quiet,eye:await page.evaluate(()=>studio.eye)}))
  assert.equal(quiet.ear,off.ear)
  assert.equal(quiet.joints,off.joints)
  assert.equal(quiet.envelopes,off.envelopes)
  await key('Escape')
  await page.locator('[data-tab=options]').click()
  await page.locator('#soundFX').focus();await key('End')
  await page.locator('#resume').click()
  await page.waitForFunction(n=>studio.soundState().clacks>n,quiet.joints,{timeout:3000})
  const on=await sound()
  assert(on.ear>quiet.ear&&on.envelopes>quiet.envelopes)
  // Approach the platform at low speed, then listen through the stop.
  await place(124,163.14,0,0)
  const count=await page.evaluate(()=>{
    studio.game.age=studio.TRAIN_PERIOD+15.1
    return studio.soundState().vents
  })
  await wait(()=>studio.soundState().cars.every(c=>c.brake>.085&&c.brake<.16))
  await wait(()=>studio.actors.train.stopped&&studio.soundState().vents>0&&hits.some(p=>p.label==='vent'&&p.peak>.01))
  await page.waitForTimeout(520)
  const stopped=await page.evaluate(()=>({vents:studio.soundState().vents,cars:studio.soundState().cars}))
  assert.equal(stopped.vents,count+1,'expected one pressure release per stop')
  assert(stopped.cars.every(c=>c.brake===0&&c.rolling===0&&c.rumble===0),'stationary train kept braking')
  console.log('Muted ambience: 0 new rail sounds or filter updates. Footsteps continued and train recovered.')
  console.log('Walk, run, landing, meow, gull, passing bushes, greeting, rail joints and tunnel OK',
    await page.evaluate(()=>hits.reduce((a,e)=>(a[e.label]=(a[e.label]||0)+1,a),{})),
    [incoming.pitch,outgoing.pitch].map(p=>p.toFixed(4)))
}).catch(e=>{console.error(e);process.exitCode=1})

// Observe the stereo signal after the compressor, including the rest of
// the station. Narrow bands distinguish the two door notes from the wind.
const assert=require('node:assert/strict')
const {run}=require('./studio.cjs'),{tap,analyse,sample}=require('./audio-probe.cjs')
const fs=require('node:fs'),path=require('node:path')
const bands=[554.365,740]
// Wind has energy in both bands. An opening cue has a specific order and
// spacing as well. Also count scheduled notes, even below the noise floor.
function opening([low,high]){
  const gap=high.time-low.time
  return low.peak>.004&&high.peak>.004&&gap>=.14&&gap<=.34
}
function note(pcm,rate,hz){
  const energy=[0,0],width=Math.floor(rate*.08)
  let peak=0,time=0
  for(let off=0;off+width<=pcm.length/2;off+=Math.floor(width/2)){
    for(const ch of [0,1]){
      let re=0,im=0
      for(let i=0;i<width;i++){
        const a=2*Math.PI*i*hz/rate,v=pcm[2*(off+i)+ch]*(1-Math.cos(2*Math.PI*i/width))
        re+=v*Math.cos(a);im+=v*Math.sin(a)
      }
      const value=2*Math.hypot(re,im)/width
      if(value>peak){peak=value;time=off/rate}
      energy[ch]=Math.max(energy[ch],value)
    }
  }
  return {energy,peak,time}
}
run(async(page,shot,dir)=>{
  const report=[],faults=[],expected=[]
  await page.evaluate(bands=>{
    window.cues=[]
    const set=AudioParam.prototype.setValueAtTime
    AudioParam.prototype.setValueAtTime=function(value,when){
      if(bands.includes(value))cues.push({value,when})
      return set.call(this,value,when)
    }
  },bands)
  // The player reaches the open train before ever enabling the sound graph.
  // Moving the ambience slider must not trigger a late opening announcement.
  await page.evaluate(()=>Object.assign(studio.prefs,{drag:true,ambient:0,music:0,steps:0}))
  await page.click('#start')
  await page.evaluate(()=>{
    const {eye,game,FIRST_STOP,settleStride,heightAt}=studio
    const x=119,z=163.2,foot=heightAt(x,z)
    Object.assign(eye,{x,z,foot,y:foot+1.6,yaw:0,pitch:0})
    settleStride()
    game.age=FIRST_STOP+3
  })
  await page.waitForFunction(()=>studio.actors.train.doors>.99)
  assert(await page.evaluate(()=>!studio.soundMix()))
  await page.keyboard.press('Escape')
  await page.click('[data-tab=options]')
  await page.focus('#soundFX')
  await page.keyboard.press('End')
  const {capture,rate}=await tap(page,['out','feet','objects'])
  const early=(await capture(810)).out
  const notes=bands.map(hz=>note(early,rate,hz))
  console.log('First sound enabled at open train',notes.map(n=>n.peak))
  assert(analyse(early).rms>.0003)
  assert(!opening(notes),'opening chime replayed on first unmute')
  assert.equal(await page.evaluate(()=>cues.length),0,'chime scheduled while enabling sound')
  await page.click('#resume')
  await page.evaluate(()=>{studio.prefs.ambient=68})
  const inspect=(name,data)=>{
    const row={name,...analyse(data)}
    sample(dir,name.replaceAll(' ','-'),data,rate)
    report.push(row)
    return row
  }
  await page.evaluate(()=>{
    const {visitorRooms,eye,heightAt,settleStride,refreshHud}=studio
    const {h}=visitorRooms.find(r=>!r.tea)
    const x=h.x-.37*h.c-.23*h.s,z=h.z+.37*h.s-.23*h.c,y=heightAt(x,z)
    Object.assign(eye,{x,z,foot:y,y:y+1.6,yaw:h.yaw+Math.PI,pitch:0})
    settleStride();refreshHud(true)
    // Only the object and footsteps buses remain for this routing test.
    studio.soundMix().fx.gain.value=0
  })
  await page.waitForTimeout(435)
  for(const steps of [0,88]){
    await page.evaluate(n=>{studio.prefs.steps=n},steps)
    await page.waitForTimeout(435)
    assert.equal(await page.evaluate(()=>studio.interaction()?.id),'sketch')
    const src=await capture(535,()=>page.keyboard.press('e'))
    const out=inspect('sketch '+steps,src.out),object=analyse(src.objects),foot=analyse(src.feet)
    Object.assign(out,{foot:foot.peak,object:object.peak})
    if(out.peak<.001||object.peak<.001||foot.peak>.00001)faults.push('page turning depends on footsteps at '+steps)
    console.log(out.name,'output, object, foot peaks',out.peak,out.object,out.foot)
  }
  await page.evaluate(()=>{studio.prefs.ambient=0})
  await page.waitForTimeout(1550)
  const muted=inspect('sketch ambience disabled',(await capture(530,()=>page.keyboard.press('e'))).out)
  if(muted.peak>.00004)faults.push('page sounds despite muted effects')
  await page.evaluate(()=>{
    studio.prefs.ambient=68;studio.prefs.steps=0;studio.soundMix().fx.gain.value=1
    studio.selectWeather('clear',true)
  })
  for(const hill of [false,true])for(const turn of [-1,1]){
    // Stand to the west of the train, then repeat with the camera reversed.
    // No audio controls or panner internals are changed for either station.
    await page.evaluate(({hill,turn})=>{
      const {game,eye,heightAt,settleStride,actors,FIRST_STOP,uphill}=studio
      const x=hill?131:109,z=hill?15.6:162,foot=heightAt(x,z)
      Object.assign(eye,{x,z,foot,y:foot+1.6,yaw:turn===1?0:Math.PI,pitch:0})
      settleStride()
      Object.assign(actors.train,{delay:0,pace:1,yielding:false})
      game.age=FIRST_STOP+(hill?uphill.seconds:0)-2.4
    },{hill,turn})
    await page.waitForTimeout(950)
    for(const closing of [false,true]){
      const {out}=await capture(1200,()=>page.evaluate(({hill,closing})=>{
        studio.game.age=studio.FIRST_STOP+(hill?studio.uphill.seconds:0)+(closing?9.57:.006)
      },{hill,closing}))
      const row=inspect([hill?'hill':'shore',turn<0?'left':'right',closing?'close':'open'].join(' '),out)
      expected.push(...(closing?bands.toReversed():bands))
      row.notes=bands.map(hz=>note(out,rate,hz))
      row.biasDb=row.notes.map(({energy:[l,r]})=>20*Math.log10((r+1e-9)/(l+1e-9)))
      console.log(row.name,'door notes dB (right/left)',row.biasDb)
      if(!row.notes.every(q=>q.peak>.003))faults.push('missing chime '+row.name)
      const interval=(row.notes[1].time-row.notes[0].time)*(closing?-1:1)
      if(interval<.14||interval>.34)faults.push('note order or timing '+row.name)
      if(!row.biasDb.every(d=>turn*d>2))faults.push('door direction '+row.name)
    }
  }
  // Wait through the opening with ambience disabled, then turn it back on.
  // This catches a replay without relying on the game's own chime state.
  await page.evaluate(()=>{
    studio.prefs.ambient=0
    studio.game.age=studio.FIRST_STOP+studio.uphill.seconds-1.8
  })
  await page.waitForFunction(()=>!studio.actors.train.stopped)
  await page.evaluate(()=>{studio.game.age=studio.FIRST_STOP+studio.uphill.seconds+.03})
  await page.waitForFunction(()=>studio.actors.train.doors>.99)
  await page.evaluate(()=>{studio.prefs.ambient=68})
  const {out}=await capture(950)
  const restored=inspect('restored during stop',out)
  if(restored.rms<.0003)faults.push('ambient restoration')
  restored.notes=bands.map(hz=>note(out,rate,hz))
  if(opening(restored.notes))faults.push('audible late chime')
  const scheduled=await page.evaluate(()=>cues)
  fs.writeFileSync(path.join(dir,'sound-cues.json'),JSON.stringify({rate,report,faults,scheduled},null,2))
  assert.deepEqual(scheduled.map(n=>n.value),expected,'missing or replayed door note')
  for(let i=0;i<scheduled.length;i+=2)
    assert(Math.abs(scheduled[i+1].when-scheduled[i].when-.238)<.001)
  assert.deepEqual(faults,[])
  console.log('Independent object sound, opening, closing and no replay on unmute OK')
}).catch(e=>{console.error(e);process.exitCode=1})

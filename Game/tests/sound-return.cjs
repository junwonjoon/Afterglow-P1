// A channel can have a valid gain while its AudioContext is still suspended.
// Exercise title -> settings -> walk, then measure the final device feed.
const {run}=require('./studio.cjs')
const assert=require('node:assert/strict')
run(async page=>{
  const click=sel=>page.locator(sel).click()
  const key=k=>page.keyboard.press(k)
  async function slider(id,value){
    await page.locator('#'+id).focus()
    await key(value?'End':'Home')
    assert.equal(await page.locator('#'+id).inputValue(),value?'100':'0')
  }
  async function state(label){
    const result=await page.evaluate(()=>{
      const out=studio.soundMix().out
      const a=window.outputMeter,buf=new Float32Array(a.fftSize)
      a.getFloatTimeDomainData(buf)
      return {state:out.context.state,time:out.context.currentTime,
        rms:Math.sqrt(buf.reduce((n,x)=>n+x*x,0)/buf.length)}
    })
    console.log(label,result)
    return result
  }
  async function active(label){
    await page.waitForTimeout(710)
    const sample=await state(label)
    assert.equal(sample.state,'running',label+' did not resume')
    assert(sample.rms>.00035&&sample.rms<.25,label+' inaudible or overloaded')
  }
  await click('#titleSettings')
  await click('#walkOptions summary')
  await page.check('#drag')
  await slider('song',0)
  await slider('steps',0)
  assert.equal(await page.locator('#soundFX').inputValue(),'50')
  await click('#resume')
  await click('#start')
  await page.evaluate(()=>{
    const out=studio.soundMix().out,a=out.context.createAnalyser()
    a.fftSize=8192
    out.connect(a)
    window.outputMeter=a
  })
  await active('Initial ambience')
  await page.waitForFunction(()=>Math.abs(studio.soundMix().effects.gain.value-.12)<.001)
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('afterglow.p1.walk.v1')).mixVersion),2)
  await key('Escape')
  await click('[data-tab=help]')
  await click('#backHome')
  await page.waitForFunction(()=>studio.soundMix().out.context.state==='suspended')
  await click('#titleSettings')
  await slider('soundFX',0)
  await slider('steps',1)
  await click('#resume')
  await click('#start')
  // Discard the analyser's entire old window, even on a slow audio device.
  await page.waitForFunction(()=>{
    const a=window.outputMeter,ctx=a.context
    if(ctx.state!=='running')return false
    window.firstTick??=ctx.currentTime
    return ctx.currentTime-window.firstTick>=a.fftSize/ctx.sampleRate+.08
  })
  const leak=await state('Footsteps only, standing still after title')
  await key('Escape')
  await click('[data-tab=help]')
  await click('#backHome')
  await page.waitForFunction(()=>studio.soundMix().out.context.state==='suspended')
  await click('#titleSettings')
  await slider('steps',0)
  await click('#resume')
  await click('#start')
  await page.waitForTimeout(480)
  const silent=await state('All sliders at zero on second visit')
  assert(silent.state==='suspended'||silent.rms<.00001)
  await key('Escape')
  await click('[data-tab=options]')
  await slider('soundFX',1)
  await click('#resume')
  await active('Re-enabled ambience after a silent return')
  await key('Escape')
  await click('[data-tab=options]')
  await slider('soundFX',0)
  await click('#resume')
  await page.waitForTimeout(1460)
  assert((await state('Ambience at zero')).rms<.00001)
  assert(leak.rms<.00001,'ambience leaked into a footsteps-only walk')
  console.log('Returning walk, slider recovery and master silence OK')
}).catch(e=>{console.error(e);process.exitCode=1})

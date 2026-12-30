// Accessibility, changing graphics quality, history and focus. Exercise real
// input events in a disposable profile.
const {run}=require('./studio.cjs')
const assert=require('node:assert/strict')
run(async(page,shot)=>{
  const key=code=>page.keyboard.press(code)
  const g=()=>page.evaluate(()=>{
    const {eye,game,canvas,prefs,perf,held}=studio
    return {x:eye.x,z:eye.z,pitch:eye.pitch,yaw:eye.yaw,clock:game.clock,tide:game.tide,
      hidden:game.hidden,phase:game.phase,frames:perf.frames,w:canvas.width,h:canvas.height,
      quality:prefs.quality,reduced:prefs.reduced,motion:prefs.motion,speed:prefs.speed,keys:held.size}
  })
  assert((await g()).reduced)
  await page.locator('#mute').click()
  await page.locator('#start').click()
  await page.waitForFunction(()=>studio.perf.frames>5)
  await key('Escape')
  await page.locator('[data-tab=options]').click()
  await page.click('#walkOptions summary')
  assert(await page.locator('#motion').isDisabled())
  await page.locator('#reduced').uncheck()
  await page.locator('#motion').focus();await key('End')
  assert.equal((await g()).motion,100)
  await page.locator('#reduced').check()
  await page.locator('#drag').check()
  await page.locator('#pace').focus();await key('End')
  assert.equal((await g()).speed,2.8)
  await page.click('#displayOptions summary')
  for(const [name,width] of [['eco',1024],['high',2160],['auto',1920]]){
    await page.locator('#quality').selectOption(name)
    const p=await g()
    assert.equal(p.w,width)
    assert.equal(p.quality,name)
    assert.equal(p.h,width*9/16)
  }
  await page.locator('#pace').focus();await key('Home')
  assert.equal((await g()).speed,.9)
  await page.locator('#resume').click()
  const start=await g()
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(y=>studio.eye.yaw>y+.15,start.yaw)
  await page.keyboard.up('ArrowRight')
  await page.keyboard.down('w')
  await page.waitForFunction(z=>studio.eye.z>z+.14,start.z)
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  assert.equal((await g()).keys,0)
  await page.keyboard.up('w')
  // Simulate a resume where all new frame timestamps jump forward five
  // minutes without a visibility event. No system clock is changed.
  const paused=await page.evaluate(async()=>{
    const raf=requestAnimationFrame.bind(window)
    window.requestAnimationFrame=fn=>raf(t=>fn(t+315000))
    const start=studio.game.clock
    await new Promise(resolve=>raf(()=>raf(()=>raf(resolve))))
    return {delta:studio.game.clock-start,keys:studio.held.size}
  })
  console.log('315-second suspension, elapsed game seconds',paused.delta)
  assert(paused.delta>=0&&paused.delta<.6&&paused.keys===0)
  await key('Escape')
  await page.locator('[data-tab=help]').click()
  await page.locator('#backHome').click()
  await page.reload()
  await page.waitForFunction(()=>window.studio)
  assert.equal(await page.locator('#mute').getAttribute('aria-label'),'Unmute sound')
  assert.equal((await g()).speed,.9)
  assert((await g()).reduced&&(await g()).motion===100)
  await page.locator('#start').click()
  // This extension is optional. If available, exercise the recovery screen
  // during a map view to ensure it is not covered by the map or options panel.
  await key('m')
  const lost=await page.evaluate(()=>{
    const ext=studio.gl.getExtension('WEBGL_lose_context')
    if(!ext)return false
    ext.loseContext();return true
  })
  if(lost){
    await page.locator('#retry').waitFor()
    assert(await page.locator('#atlas').isHidden())
    assert(await page.locator('#status').isVisible())
    assert.deepEqual(await page.locator('#title button:visible').evaluateAll(list=>list.map(b=>b.id)),['retry'])
    await page.locator('#retry').click()
    await page.locator('#start').waitFor()
    assert.equal((await g()).phase,'title')
  }else await key('m')
  console.log('reduced motion, keyboard turn, speed, HiDPI quality, focus, mute and recovery OK')
},{viewport:{width:1440,height:810},deviceScaleFactor:2,reducedMotion:'reduce'}).catch(e=>{console.error(e);process.exitCode=1})

// Give the actual game loop repeatable display times. Chrome still renders
// every due frame and resizes a real WebGL drawing buffer. Hardware timing
// is measured separately by timing.cjs and endurance.cjs.
const {run}=require('./studio.cjs')
const assert=require('node:assert/strict')
run(async page=>{
  await page.addInitScript(()=>{
    const original=requestAnimationFrame.bind(window)
    let frame,now=0
    window.requestAnimationFrame=fn=>{
      if(fn.name!=='animate')return original(fn)
      if(frame)throw Error('Two village loops')
      frame=fn
      return -1
    }
    window.tick=(hz,count)=>{
      for(let i=0;i<count;i++){
        const callback=frame
        frame=null
        callback(now+=1000/hz)
      }
      const {canvas,gl,perf}=studio
      if(canvas.width!==gl.drawingBufferWidth||canvas.height!==gl.drawingBufferHeight||
         gl.getError()!==gl.NO_ERROR||!perf.draws)throw Error('Drawing buffer mismatch')
      return [perf.scale,canvas.width,canvas.height,perf.frames,perf.fps]
    }
  })
  await page.reload()
  await page.waitForFunction(()=>window.studio)
  await page.evaluate(()=>studio.prefs.drag=true)
  await page.locator('#mute').click()
  await page.locator('#start').click()
  const samples=[]
  const step=async(hz,frames,scale)=>{
    const state=await page.evaluate(([hz,n])=>tick(hz,n),[hz,frames])
    samples.push(state)
    assert.deepEqual(state.slice(0,3),[scale,Math.round(640*scale),Math.round(360*scale)],JSON.stringify(samples))
    return state[3]
  }
  await step(30,90,1)
  await step(30,1,.86)
  await step(30,149,.86)
  await step(30,1,1)
  await step(30,90,1)
  await step(60,300,1)
  await step(30,60,.86)
  await step(60,660,.93)
  await step(60,660,1)
  await step(30,150,.86)
  await page.keyboard.press('Escape')
  await page.locator('[data-tab=options]').click()
  await page.click('#displayOptions summary')
  await page.locator('#fpsLimit').selectOption('30')
  await page.locator('#resume').click()
  const start=await step(60,1,1)
  assert.equal(await step(60,300,1)-start,150)
  await step(20,40,.86)
  console.log('WebGL scale trial, rollback, recovery, menu reset and 30 FPS limit OK',samples)
},{viewport:{width:640,height:360}}).catch(e=>{console.error(e);process.exitCode=1})

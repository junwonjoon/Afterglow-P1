// Real controls, old saves and the frame rate visible to a player.
const {run}=require('./studio.cjs')
const assert=require('node:assert/strict')
run(async(page,shot)=>{
  const settings=()=>page.locator('#titleSettings').click()
  const select=(id,value)=>page.locator('#'+id).selectOption(String(value))
  const read=()=>page.evaluate(()=>{
    const {prefs:p,canvas,perf}=studio
    return [p.quality,p.fpsLimit,p.showFps,canvas.width,perf.scale]
  })
  // Install old data before startup, after the departing tab's final save.
  await page.addInitScript(()=>{
    const fixture=sessionStorage.getItem('old-save')
    if(!fixture)return
    localStorage.setItem('afterglow.p1.walk.v1',fixture)
    sessionStorage.removeItem('old-save')
  })
  const reload=async prefs=>{
    if(prefs)await page.evaluate(p=>sessionStorage.setItem('old-save',JSON.stringify({prefs:p,visited:true,fixed:true,clock:1250})),prefs)
    await page.reload()
    await page.waitForFunction(()=>window.studio)
  }
  assert.deepEqual(await read(),['auto',0,false,1280,1])
  await settings()
  await page.click('#displayOptions summary')
  for(const [q,width] of [['high',1280],['eco',1024],['auto',1280]]){
    const prior=await read()
    await select('quality',q)
    assert.equal((await read())[1],prior[1])
    for(const limit of [30,0,120,60]){
      await select('fpsLimit',limit)
      assert.deepEqual(await read(),[q,limit,false,width,1])
    }
  }
  const meter=page.locator('#fpsReadout')
  await select('fpsLimit',30)
  await page.locator('#showFps').check()
  await page.click('#walkOptions summary')
  await page.locator('#drag').check()
  for(const [lang,term] of [['en','Unlimited'],['ko','무제한']]){
    await select('language',lang)
    assert.equal(await page.locator('#fpsLimit option[value="0"]').textContent(),term)
    assert(await page.locator('aside').evaluate(e=>e.scrollWidth<=e.clientWidth))
    await shot('display-'+lang)
  }
  await reload()
  assert.deepEqual(await read(),['auto',30,true,1280,1])
  assert(await meter.isHidden())
  await page.locator('#start').click()
  await page.waitForFunction(()=>studio.perf.frames>3)
  // Count actual draw calls and compare two complete label refresh intervals.
  const rates=await page.evaluate(()=>new Promise(resolve=>{
    const label=document.getElementById('fpsReadout')
    const samples=[]
    const observer=new MutationObserver(()=>{
      samples.push({at:performance.now(),count:studio.perf.frames,hz:parseInt(label.textContent)})
      if(samples.length===3){observer.disconnect();resolve(samples)}
    })
    observer.observe(label,{childList:true})
    setTimeout(()=>{observer.disconnect();resolve(samples)},5000)
  }))
  assert.equal(rates.length,3)
  for(let i=1;i<rates.length;i++){
    const {at,count,hz}=rates[i],last=rates[i-1]
    const actual=(count-last.count)*1000/(at-last.at)
    assert(Math.abs(actual-hz)<2&&hz<=31&&hz>0,JSON.stringify(rates))
  }
  assert.equal((await read())[4],1)
  await shot('display-walk')
  await page.keyboard.press('Escape')
  assert(await meter.isHidden())
  await page.locator('[data-tab=options]').click()
  await page.click('#displayOptions summary')
  await select('quality','eco')
  await select('fpsLimit',0)
  await page.locator('#showFps').uncheck()
  await page.locator('#resume').click()
  await page.waitForTimeout(1300)
  assert(await meter.isHidden())
  await reload()
  assert.deepEqual(await read(),['eco',0,false,1024,1])
  for(const [prefs,cap] of [[{quality:'eco'},30],[{quality:'high'},0],[{fpsLimit:75,showFps:'true'},0]]){
    await reload(prefs)
    assert.deepEqual((await read()).slice(0,3),[prefs.quality||'auto',cap,false])
    assert.deepEqual(await page.evaluate(()=>[studio.game.fixed,studio.game.clock]),[true,1250])
  }
  console.log('12 display choices, actual rendered FPS, languages, persistence and old saves OK',rates)
},{viewport:{width:1280,height:720}}).catch(e=>{console.error(e);process.exitCode=1})

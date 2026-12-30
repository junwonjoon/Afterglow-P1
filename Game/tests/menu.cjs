const {run}=require('./studio.cjs')
const assert=require('node:assert/strict')
run(async(page,shot)=>{
  // Count only the game's render callback, not Playwright's own polling.
  await page.addInitScript(()=>{
    const request=window.requestAnimationFrame.bind(window)
    const cancel=window.cancelAnimationFrame.bind(window)
    const pending=new Set()
    window.loopStats={issued:0,peak:0,get pending(){return pending.size}}
    window.requestAnimationFrame=fn=>{
      if(fn.name!=='animate')return request(fn)
      const id=request(ts=>{pending.delete(id);fn(ts)})
      pending.add(id)
      loopStats.issued++
      loopStats.peak=Math.max(loopStats.peak,pending.size)
      return id
    }
    window.cancelAnimationFrame=id=>{pending.delete(id);cancel(id)}
  })
  await page.reload()
  await page.waitForFunction(()=>window.studio)
  const key=code=>page.keyboard.press(code)
  const idle=async phase=>{
    const check=()=>page.evaluate(()=>[studio.game.phase,loopStats.pending,loopStats.issued,studio.perf.frames,studio.game.age])
    const state=await check()
    assert.deepEqual(state.slice(0,2),[phase,0])
    await page.waitForTimeout(185)
    assert.deepEqual(await check(),state)
  }
  await idle('title')
  // The title has two entry points and three tools. All five must remain
  // reachable even in a short window or with the keyboard alone.
  const initial=page.viewportSize()
  const checkFit=async selector=>{
    await page.evaluate(()=>document.fonts.ready)
    for(const [width,height] of [[320,568],[375,667],[390,844],[1024,600],[1440,900]]){
      await page.setViewportSize({width,height})
      assert(await page.locator(selector).evaluate(el=>el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1),
        selector+' overflows at '+width+'×'+height)
    }
    await page.setViewportSize(initial)
  }
  for(const [width,height] of [[320,568],[568,320],[1024,600]]){
    await page.setViewportSize({width,height})
    const buttons=await page.locator('#title button:visible').evaluateAll(list=>list.map(b=>{
      const {x,y,width:w,height:h}=b.getBoundingClientRect()
      const top=document.elementFromPoint(x+w/2,y+h/2)
      return [b.id,w>=44&&h>=44&&x>=0&&y>=0&&x+w<=innerWidth&&y+h<=innerHeight&&b.contains(top)]
    }))
    assert.deepEqual(buttons,[['together',true],['start',true],['outfit',true],['titleSettings',true],['mute',true]],width+'px title')
  }
  await page.setViewportSize(initial)
  await page.locator('#together').focus()
  await key('Enter')
  await page.locator('#social').waitFor()
  await checkFit('#social')
  await key('Escape')
  assert.equal(await page.evaluate(()=>document.activeElement.id),'together')
  await key('Tab')
  assert.equal(await page.evaluate(()=>document.activeElement.id),'start')
  await page.locator('#titleSettings').click()
  await idle('preferences')
  await checkFit('#menu main')
  // Short viewports scroll only the fields. Returning focus must reveal the
  // language selector even if the previous visit ended at the bottom.
  const viewport=page.viewportSize()
  await page.setViewportSize({width:640,height:360})
  const inPanel=id=>page.locator(id).evaluate(el=>{
    const box=el.getBoundingClientRect(),panel=el.closest('main').getBoundingClientRect()
    return document.activeElement===el&&box.top>=panel.top&&box.bottom<=panel.bottom
  })
  assert.deepEqual(await page.locator('#options details').evaluateAll(list=>list.map(d=>d.open)),[true,false,false])
  await page.locator('#displayOptions summary').focus()
  await key('Enter')
  await page.locator('#showFps').focus()
  assert(await inPanel('#showFps'))
  await key('Escape')
  await key('Enter')
  assert(await inPanel('#language'),'Reopened settings must show the focused language field')
  await page.setViewportSize(viewport)
  await page.click('#walkOptions summary')
  const pace=page.locator('#pace')
  await pace.focus()
  for(const [k,label] of [['Home','0.9 m/s'],['End','2.8 m/s']]){
    await key(k)
    assert.equal(await pace.getAttribute('aria-valuetext'),label)
    assert.equal(await page.locator('output[for=pace]').textContent(),label)
  }
  await page.locator('#sleeves').check()
  await page.locator('#reduced').check()
  assert(await page.locator('#motion').isDisabled()&&await page.locator('#sleeves').isDisabled())
  assert.equal(await page.inputValue('#motion'),'0')
  assert.equal(await page.isChecked('#sleeves'),false)
  await page.locator('#reduced').uncheck()
  assert.equal(await page.inputValue('#motion'),'70')
  assert(await page.isChecked('#sleeves'))
  await key('Escape')
  assert.equal(await page.evaluate(()=>loopStats.issued),0)
  await page.evaluate(()=>{studio.prefs.drag=true})
  await page.locator('#start').click()
  await key('m');await page.locator('#atlas').waitFor()
  await page.waitForTimeout(300)
  await shot('map')
  const before=page.viewportSize()
  for(const [width,height] of [[320,568],[568,320],[600,500],[390,444]]){
    await page.setViewportSize({width,height})
    await page.waitForFunction(()=>{
      const list=document.getElementById('mapStops'),box=list.getBoundingClientRect()
      const row=list.querySelector(':checked').parentElement.getBoundingClientRect()
      return row.top>=box.top-1&&row.bottom<=box.bottom+1&&document.getElementById('goSpot').getBoundingClientRect().bottom<=innerHeight
    },null,{timeout:1800})
  }
  await page.setViewportSize(before)
  // A shower can start and end without the player folding the map.
  const marks=await page.evaluate(()=>{
    const {camp,advance,selectWeather}=studio
    const sheet=document.getElementById('chart')
    const patch=document.createElement('canvas')
    patch.width=patch.height=48
    const ctx=patch.getContext('2d',{willReadFrequently:true})
    const icon=()=>{
      const x=Math.round((320-camp.x)*5),y=Math.round((camp.z+5)*5)
      ctx.drawImage(sheet,x-24,y-24,48,48,0,0,48,48)
      const data=ctx.getImageData(0,0,48,48).data
      return data.reduce((hash,v)=>Math.imul(31,hash)+v|0,1)
    }
    const sample=mode=>{
      selectWeather(mode)
      for(let i=0;i<(mode==='clear'?184:56);i++)advance(.125)
      return icon()
    }
    return [icon(),sample('rain'),sample('cloud'),sample('clear'),sample('auto')]
  })
  assert.notEqual(marks[0],marks[1],'map still shows a flame in the rain')
  assert.equal(marks[1],marks[2],'map shows a wet fire relighting under clouds')
  assert.equal(marks[0],marks[3],'map did not relight in clear weather')
  assert.equal(marks[3],marks[4])
  await key('Tab')
  assert.equal(await page.evaluate(()=>document.activeElement.id),'restToggle')
  await key('Space')
  assert(await page.locator('#restToggle').isChecked())
  await shot('mapWithSeats')
  await key('Tab')
  assert.equal(await page.evaluate(()=>document.activeElement.value),'fish')
  await key('ArrowDown')
  assert.equal(await page.inputValue('#mapStops :checked'),'stone')
  await key('Tab')
  assert.equal(await page.evaluate(()=>document.activeElement.id),'goSpot')
  await key('Tab')
  assert.equal(await page.evaluate(()=>document.activeElement.id),'fold')
  const clock=await page.evaluate(()=>studio.game.clock)
  await key('w');await key('p')
  assert.equal(clock,await page.evaluate(()=>studio.game.clock))
  await key('m')
  assert.equal('walking',await page.evaluate(()=>studio.game.phase))
  await key('Escape')
  await page.locator('[data-at="1930"]').click()
  await page.locator('#unfold').click()
  await page.locator('#fold').click()
  assert.equal(1930,await page.evaluate(()=>studio.game.preview))
  for(const panel of ['time','options','help']){
    await page.locator('[data-tab="'+panel+'"]').click()
    await page.waitForTimeout(350)
    await shot(panel)
    const data=await page.locator('aside').evaluate(e=>({w:e.clientWidth,h:e.clientHeight,content:e.scrollHeight}))
    console.log(panel,data)
  }
  await key('Escape')
  assert.equal('walking',await page.evaluate(()=>studio.game.phase))
  assert.equal(clock<1900,true)
  assert.equal(await page.evaluate(()=>studio.game.clock<1900),true)
  // All four admissions can land together, including after the boat changes piers.
  await key('m')
  const stops=await page.locator('#mapStops input').evaluateAll(choices=>{
    const {mapPoint,canWalk,heightAt,hasClearance}=studio
    return choices.map(({value})=>{
      for(const dock of [0,1]){
        const points=[0,1,2,3].map(i=>mapPoint(value,i,dock))
        for(const [i,[x,z]] of points.entries()){
          if(!canWalk(x,z)||!hasClearance(x,z,heightAt(x,z)+.05)||
            points.slice(0,i).some(([a,b])=>Math.hypot(x-a,z-b)<.64))throw Error(value+' unsafe arrival '+i)
        }
      }
      return value
    })
  })
  assert.deepEqual(stops,['tag','hide','freeze','fish','stone','tea','boat'])
  for(const id of stops){
    await page.check('#mapStops [value="'+id+'"]')
    await page.click('#goSpot')
    assert.equal(await page.evaluate(()=>studio.game.phase),'walking')
    const action={stone:'skip',fish:'cast',tea:'openTea',boat:'sail'}[id]
    if(action)assert.equal(await page.evaluate(()=>studio.interaction()?.id),action)
    await key('m')
  }
  const chart=await page.locator('#chart').boundingBox()
  await page.mouse.click(chart.x+chart.width*131/320,chart.y+chart.height*242/287)
  assert.equal(await page.inputValue('#mapStops :checked'),'fish')
  await page.click('#goSpot')
  await key('e');await key('m')
  assert(await page.isDisabled('#goSpot'))
  await key('m');await key('w')
  for(let i=0;i<3;i++){
    await key('Escape')
    await page.locator('[data-tab=help]').click()
    await page.locator('#backHome').click()
    await idle('title')
    const frames=await page.evaluate(()=>studio.perf.frames)
    await page.locator('#start').click()
    await page.waitForFunction(n=>studio.perf.frames>n+5,frames)
    assert.equal(await page.evaluate(()=>loopStats.peak),1)
  }
  console.log('Map, focus, preview cancel, idle title and preferences, three single-loop restarts OK')
}).catch(e=>{console.error(e);process.exitCode=1})

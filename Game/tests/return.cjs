// The title is the same view as the walk. Loading a save or previewing
// an option here must not consume any village time.
const {run}=require('./studio.cjs'),assert=require('node:assert/strict')
run(async(page,shot)=>{
  const key=k=>page.keyboard.press(k)
  const click=id=>page.locator(id).click()
  const wait=fn=>page.waitForFunction(fn)
  const here=()=>page.evaluate(()=>{
    const {game,eye}=studio
    return [eye.x,eye.z,eye.yaw,eye.pitch,game.clock]
  })
  const still=()=>page.evaluate(()=>[studio.perf.frames,studio.game.age,studio.game.clock,studio.game.tide])
  const a=await still()
  assert.equal(a[1],0)
  assert.equal(await page.locator('#cover').evaluate(el=>el.naturalWidth),2560)
  await click('#titleSettings')
  await click('#walkOptions summary')
  await page.check('#drag')
  await page.check('#sleeves')
  await click('#displayOptions summary')
  await page.selectOption('#hudMode','always')
  await click('#resume')
  assert.deepEqual(await still(),a)
  await click('#start')
  await key('t')
  await wait(()=>document.querySelector('#title').hidden)
  assert.equal(await page.textContent('#nearby'),'Hilltop Lookout')
  assert.equal(await page.textContent('#skyLabel'),'Golden hour')
  await shot('walk-light')
  await page.evaluate(()=>{
    const s=studio
    s.sit(s.seats.find(b=>b.id==='hydrangea'),true)
    Object.assign(s.eye,{pitch:-.158,yaw:.42})
    s.game.clock=1750
    s.remember()
  })
  const view=await here()
  await page.reload()
  await wait(()=>window.studio)
  const b=await still()
  await page.waitForTimeout(1000)
  assert.deepEqual(await still(),b)
  assert.deepEqual(await here(),view)
  assert.equal(await page.textContent('#startText'),'Continue')
  await shot('saved-view')
  // Sample the same click that restores a seat, while both the title
  // buttons and the stand / pet prompt could occupy the bottom edge.
  await page.evaluate(()=>{
    document.getElementById('start').addEventListener('click',()=>{
      const title=document.getElementById('title'),hud=document.getElementById('hud')
      window.titleCoversHud=title.hidden||getComputedStyle(hud).visibility==='hidden'
    },{once:true})
  })
  await click('#start')
  assert(await page.evaluate(()=>window.titleCoversHud),'HUD overlaps the fading title')
  await wait(()=>document.getElementById('title').hidden)
  assert(await page.isVisible('#hud'))
  assert.deepEqual(await here(),view)
  await key('h');assert(await page.isHidden('#hud'))
  await key('h');assert(await page.isVisible('#hud'))
  await key('f')
  const sleeves=await page.evaluate(()=>{
    const {renderer,prefs,eye,gait,game}=studio
    Object.assign(gait,{side:-1,weight:1,phase:0,run:1})
    prefs.motion=100
    const test=photo=>{renderer.draw(photo);return renderer.gesture.size}
    const frames=[test(false),test(true)]
    prefs.reduced=true;frames.push(test(false))
    prefs.reduced=false;gait.run=0;eye.pitch=0;frames.push(test(false))
    eye.pitch=-1.1;frames.push(test(false))
    return frames
  })
  assert(sleeves[0]>0&&sleeves[4]>0)
  assert.deepEqual(sleeves.slice(1,4),[0,0,0])
  await key('Escape');await click('[data-tab=options]')
  await click('#displayOptions summary')
  await page.selectOption('#hudMode','off')
  await click('#resume');assert(await page.isHidden('#hud'))
  await page.reload();await wait(()=>window.studio)
  await click('#again')
  await wait(()=>document.getElementById('title').hidden)
  assert(await page.isHidden('#hud'))
  assert.equal(await page.evaluate(()=>studio.game.seat),null)
  await key('h');assert(await page.isVisible('#hud'))
  console.log('Saved viewpoint, one-shot title, clock, three HUD modes, sleeves and photos OK')
}).catch(e=>{console.error(e);process.exitCode=1})

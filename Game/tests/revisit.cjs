// A genuine second visit. Use the real E and F keys, save, reopen the
// same file, and check that only the animals we met recognise us.
const {run}=require('./studio.cjs'),assert=require('node:assert/strict')
run(async(page,shot)=>{
  const key=k=>page.keyboard.press(k)
  const wait=(fn,timeout=6500)=>page.waitForFunction(fn,null,{timeout})
  await page.evaluate(()=>{studio.prefs.drag=true})
  await page.locator('#start').click()
  await wait(()=>studio.perf.frames>6)
  await page.evaluate(()=>{
    const {game,actors,eye,heightAt,settleStride,refreshHud}=studio
    game.fixed=true;game.clock=1020
    const p=actors.folk.find(p=>p.job==='post')
    const x=p.x+1.66*Math.sin(p.yaw),z=p.z+1.66*Math.cos(p.yaw)
    Object.assign(eye,{x,z,foot:heightAt(x,z),yaw:p.yaw+Math.PI,pitch:-.263})
    settleStride();refreshHud(true)
  })
  await wait(()=>studio.interaction()?.id==='greet')
  await key('e')
  await wait(()=>studio.game.friends.includes('walk-post')&&studio.renderer.gesture.size>0)
  await page.waitForTimeout(600)
  await shot('post-wave')
  await page.evaluate(()=>{
    const {game,actors,eye,advance,settleStride,refreshHud}=studio
    const a=actors.cats.find(a=>a.id==='cat-shrine')
    const s=a.seat
    Object.assign(eye,{x:s.exit[0],z:s.exit[1],foot:s.y,yaw:s.yaw+Math.PI,pitch:-.18})
    settleStride();refreshHud(true)
  })
  await key('f')
  await wait(()=>studio.game.seat?.id==='shrine')
  await page.evaluate(()=>{
    // Advance through any previous walk to the shade, then let the
    // normal renderer handle the greeting and touch.
    const {actors,advance}=studio
    const a=actors.cats.find(a=>a.id==='cat-shrine')
    for(let i=0;i<840&&(a.goal!=='bench'||a.rest<.94);i++)advance(1/30)
  })
  await wait(()=>studio.interaction()?.id==='pet')
  await key('e')
  await wait(()=>studio.camera().pat?.reach>.93)
  await shot('shrine-pat')
  await wait(()=>!studio.camera().pat)
  await page.evaluate(()=>studio.remember())
  await page.reload()
  await wait(()=>window.studio)
  const before=await page.evaluate(()=>studio.game.friends)
  assert.deepEqual(before.sort(),['cat-shrine','walk-post'])
  assert.equal(await page.textContent('#startText'),'Continue')
  await shot('shrine-return')
  await page.locator('#start').click()
  await wait(()=>studio.game.seat?.id==='shrine')
  assert.equal(await page.evaluate(()=>studio.actors.cats.find(c=>c.id==='cat-shrine').goal),'bench')
  await key('Space')
  await wait(()=>!studio.game.seat)
  for(const language of ['en','ko']){
    await key('Escape')
    await page.click('[data-tab=options]')
    await page.selectOption('#language',language)
    await page.click('#resume')
    await key('m')
    for(const [id,x,z] of [['pier',210.5,240.2],['square',145,117.62],['studio',93,51.7]]){
      await page.evaluate(([x,z])=>Object.assign(studio.eye,{x,z}),[x,z])
      await page.check('#restToggle');await page.uncheck('#restToggle')
      await shot('chart-'+language+'-'+id)
    }
    await key('m')
  }
  console.log('Street greeting, black cat, real pet, saved seat, individual recognition and both charts OK')
},{viewport:{width:1024,height:600}}).catch(e=>{console.error(e);process.exitCode=1})

const {run}=require('./studio.cjs'),assert=require('node:assert/strict')
run(async(page,shot)=>{
  const key=k=>page.keyboard.press(k)
  const wait=fn=>page.waitForFunction(fn,null,{timeout:7000})
  await page.evaluate(()=>{studio.prefs.drag=true})
  await page.click('#start')
  for(const tea of [false,true]){
    await page.evaluate(tea=>{
      const {eye,game,visitorRooms,heightAt,settleStride,refreshHud}=studio
      const r=visitorRooms.find(q=>q.tea===tea),{h}=r
      const x=r.knob[0]+h.s*1.58,z=r.knob[1]+h.c*1.58
      Object.assign(eye,{x,z,yaw:h.yaw+Math.PI,pitch:-.15,foot:heightAt(x,z),y:heightAt(x,z)+1.6})
      game.clock=1160;game.fixed=true
      settleStride();refreshHud(true)
    },tea)
    const id=tea?'tea-window':'studio-window'
    await wait(()=>studio.interaction()?.id.startsWith('open'))
    await key('e')
    await wait(()=>studio.visitorRooms.some(r=>r.open===1))
    await page.keyboard.down('w')
    await wait(()=>studio.roomAt(studio.eye.x,studio.eye.z))
    await page.keyboard.up('w')
    if(!tea){
      await page.keyboard.down('w')
      await wait(()=>studio.interaction()?.id==='sketch')
      await page.keyboard.up('w')
      await key('e')
      assert.equal(await page.evaluate(()=>studio.visitorRooms.find(r=>!r.tea).page),1)
      await shot('sketchbook')
    }
    await page.evaluate(id=>{
      const {eye,seats,settleStride,selectWeather}=studio
      const p=seats.find(s=>s.id===id)
      Object.assign(eye,{x:p.exit[0],z:p.exit[1],foot:p.y})
      settleStride();selectWeather('rain',true)
    },id)
    await key('f')
    assert.equal(await page.evaluate(()=>studio.game.seat?.id),id)
    if(tea){
      await key('c');await key('e')
      await wait(()=>!studio.interaction())
      await wait(()=>studio.actors.host.serving?.reach>.9)
      await shot('tea-host')
      await wait(()=>!studio.actors.host.serving)
    }
    await shot(id)
    await page.reload()
    await wait(()=>window.studio)
    await page.click('#start')
    assert.equal(await page.evaluate(()=>studio.game.seat?.id),id)
    await key('Space')
    await wait(()=>!studio.game.seat)
    await page.evaluate(id=>{
      const {visitorRooms,eye,settleStride}=studio,r=visitorRooms.find(q=>q.id===id)
      Object.assign(eye,{x:r.knob[0]-r.h.s*1.21,z:r.knob[1]-r.h.c*1.21,yaw:r.h.yaw,foot:r.y,pitch:-.08})
      settleStride()
    },id)
    await wait(()=>studio.interaction()?.id==='openDoor')
    await key('e')
    await page.keyboard.down('w')
    await wait(()=>!studio.roomAt(studio.eye.x,studio.eye.z))
    await page.keyboard.up('w')
  }
  console.log('Both rooms, keyboard, art, cup, reload, and return to the wet street OK')
}).catch(e=>{console.error(e);process.exitCode=1})

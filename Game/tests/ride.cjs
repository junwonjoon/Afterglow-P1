// Keyboard, persistence and actual pixels at the two tunnel joins.
const {run}=require('./studio.cjs'),assert=require('node:assert/strict')
run(async(page,shot)=>{
  const key=k=>page.keyboard.press(k)
  const wait=fn=>page.waitForFunction(fn,null,{timeout:6000})
  await page.evaluate(()=>{studio.prefs.drag=true})
  await page.click('#start')
  await page.evaluate(()=>{
    const {game,eye,heightAt,settleStride,actors,trainJourney,refreshHud,FIRST_STOP}=studio
    game.fixed=true;game.clock=1360
    game.age=FIRST_STOP+2
    const x=125.37,z=163.4
    Object.assign(eye,{x,z,yaw:0,pitch:-.116,foot:heightAt(x,z),y:heightAt(x,z)+1.6})
    settleStride();trainJourney(game.age,actors.train);refreshHud(true)
  })
  await wait(()=>studio.openDoors(studio.actors.train)&&document.querySelector('#hint').textContent.includes('Walk aboard'))
  assert(!await page.locator('#hint kbd').allTextContents().then(keys=>keys.includes('E')))
  await shot('train-entry')
  // At the platform boundary the same camera must see the same bay
  // through the other side of the train in either coordinate system.
  const pop=await page.evaluate(()=>{
    const {game,eye,gl,renderer}=studio
    const {drawingBufferWidth:w,drawingBufferHeight:h}=gl
    const start=eye.z
    eye.z=166-1.557
    const samples=[]
    for(const ride of [null,{u:3.347,v:eye.z-166}]){
      game.ride=ride
      renderer.draw()
      const pixels=new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      samples.push(pixels)
    }
    game.ride=null;eye.z=start
    let n=0
    for(let i=0;i<w*h*4;i+=4)if(Math.abs(samples[0][i]-samples[1][i])>12)n++
    return n/(w*h)
  })
  console.log('Stationary view changed on boarding',pop)
  assert(pop<.001,'window glass or saloon light changed before crossing the sill')
  await page.keyboard.down('w')
  await wait(()=>studio.game.ride?.v>-.12)
  await page.keyboard.up('w')
  assert.equal(await page.evaluate(()=>studio.interaction()?.id),undefined)
  await key('f')
  await wait(()=>studio.game.ride.sitting&&!studio.game.ride.adjust)
  await key('Space')
  await wait(()=>!studio.game.ride.sitting&&!studio.game.ride.adjust)
  await page.keyboard.down('d')
  await wait(()=>studio.game.ride.u>6.2)
  await page.keyboard.up('d')
  await key('f')
  await wait(()=>studio.game.ride.sitting&&!studio.game.ride.adjust)
  await page.evaluate(()=>{
    const s=studio
    s.game.age=s.FIRST_STOP+27
    s.eye.yaw=.719;s.eye.pitch=0
    s.refreshHud(true)
  })
  await wait(()=>studio.actors.train.speed>6&&studio.soundState()?.cars[1]?.rolling>.26)
  await wait(()=>document.getElementById('hint').textContent.includes('Next stop'))
  await shot('train-bay')
  await page.evaluate(()=>{
    const s=studio
    s.game.age=s.FIRST_STOP+15+s.uphill.splice/6.57-.87
  })
  await wait(()=>studio.actors.train.x>316)
  await key('m')
  await wait(()=>!document.querySelector('#atlas').hidden)
  const phase=await page.evaluate(()=>studio.actors.train.cycle)
  await page.waitForTimeout(280);await shot('train-map')
  await page.waitForTimeout(240)
  assert.equal(await page.evaluate(()=>studio.actors.train.cycle),phase)
  await page.reload();await wait(()=>window.studio)
  assert.equal(await page.textContent('#startText'),'Continue ride')
  await page.click('#start')
  await wait(()=>studio.game.ride?.sitting)
  const start=await page.evaluate(()=>studio.actors.train.cycle)
  assert(start>=phase-.001&&start<phase+2,'failed to resume in the same carriage')
  await shot('train-bore')
  const changes=await page.evaluate(()=>{
    const {game,prefs,eye,actors,renderer,gl,advance,followCarriage,trainJourney,FIRST_STOP,uphill,downhill}=studio
    const {drawingBufferWidth:w,drawingBufferHeight:h}=gl
    prefs.reduced=true
    const changes=[]
    for(const upper of [false,true])for(const u of [-12.29,6.68,12.29]){
      const t=FIRST_STOP+(upper?uphill.seconds:0)+15+(upper?downhill:uphill).splice/6.57
      for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
        const samples=[]
        for(const sign of [-1,1]){
          Object.assign(game.ride,{u,v:u===6.68?-.906:0,sitting:u===6.68})
          Object.assign(eye,{yaw,pitch:-.057,lift:u===6.68?1.19:1.6})
          trainJourney(t+sign*.0001,actors.train)
          followCarriage(0);renderer.draw()
          const pixels=new Uint8Array(w*h*4)
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          samples.push(pixels)
        }
        let n=0
        for(let i=0;i<w*h*4;i+=4){
          if(Math.abs(samples[0][i]-samples[1][i])>12)n++
        }
        changes.push([upper,u,yaw,n/(w*h)])
      }
    }
    prefs.reduced=false
    game.age=FIRST_STOP+uphill.seconds+1.3
    actors.train.delay=0
    eye.yaw=.49
    advance(.03);studio.refreshHud(true)
    return changes
  })
  const worst=changes.sort((a,b)=>b[3]-a[3])[0]
  console.log('24 pairs of opposing views, worst cut',worst)
  assert(worst[3]<.003,'light or geometry changed across a closed tunnel')
  await wait(()=>studio.actors.train.hill&&studio.openDoors(studio.actors.train))
  await shot('train-hill')
  await page.evaluate(()=>{
    const s=studio
    Object.assign(s.game.ride,{u:6.68,v:0,sitting:false})
    Object.assign(s.eye,{yaw:0,pitch:-.05,lift:1.6})
    s.followCarriage(0);s.refreshHud(true)
  })
  await wait(()=>document.querySelector('#hint').textContent.includes('Walk out'))
  await page.keyboard.down('a')
  await wait(()=>studio.game.ride.u<=3.43)
  await page.keyboard.up('a')
  await page.keyboard.down('w')
  await wait(()=>!studio.game.ride&&studio.eye.z>13.86)
  await page.keyboard.up('w')
  assert(await page.evaluate(()=>studio.eye.z>13.55&&studio.eye.z<18&&studio.eye.foot>45))
  await shot('train-alight')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('afterglow.p1.walk.v1')).trip),null)
  console.log('Walked in and out without an interaction key, changed seats, resumed and checked both joins')
}).catch(e=>{console.error(e);process.exitCode=1})

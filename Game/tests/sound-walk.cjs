// Verify both the material at contact and the actual sound delivered to
// the listener. No wind or score can hide a missing shoe sample here.
const {run}=require('./studio.cjs'),assert=require('node:assert/strict')
const {tap,analyse,sample}=require('./audio-probe.cjs')
run(async(page,shot,dir)=>{
  await page.evaluate(()=>Object.assign(studio.prefs,{drag:true,music:0,ambient:0}))
  await page.click('#start')
  const {rate,begin,end,capture}=await tap(page)
  const wait=fn=>page.waitForFunction(fn,null,{timeout:6000})
  await page.evaluate(()=>{
    window.soles=[]
    let beat=studio.gait.beats
    function tick(){
      if(studio.gait.beats!==beat){
        beat=studio.gait.beats
        soles.push(studio.gait.last.material)
      }
      requestAnimationFrame(tick)
    }
    tick()
  })
  for(const [name,material,x,z,yaw] of [
    ['shore-walk','stone',104.5,155.62,1.732],
    ['summit-walk','stone',132.65,19.96,1.355],
    ['old-strip','grass',109.35,152.94,1.57]
  ]){
    await page.evaluate(({x,z,yaw})=>{
      const {eye,heightAt,settleStride}=studio,foot=heightAt(x,z)
      Object.assign(eye,{x,z,foot,y:foot+1.6,yaw,pitch:0})
      settleStride()
      soles.length=0
    },{x,z,yaw})
    await begin()
    await page.keyboard.down('w')
    await wait(()=>soles.length>=4)
    await page.keyboard.up('w')
    await wait(()=>studio.gait.speed<.02)
    await page.waitForTimeout(475)
    const {out}=await end(),m=analyse(out),steps=await page.evaluate(()=>soles)
    assert(steps.every(s=>s===material),name+' wrong surface '+steps)
    assert(m.left>.001&&m.right>.001&&m.peak<.8,name+' missing, clipped or one-sided footsteps')
    sample(dir,name,out,rate)
    console.log(name,steps.join(' '),'RMS',m.rms,'peak',m.peak)
    const rest=analyse((await capture(260)).out)
    assert(rest.peak<.00001,'footsteps after stopping on '+name)
  }
  console.log('Both station walks and grass verge match their audible materials')
}).catch(e=>{console.error(e);process.exitCode=1})

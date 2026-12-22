// Real-time smoke test of one unattended visit. This deliberately takes
// ten minutes. The shorter schedule / interruption tests live in quiet.cjs.
const {run}=require('./studio.cjs'),assert=require('node:assert/strict')
run(async page=>{
  await page.evaluate(()=>{studio.prefs.quality='eco';studio.prefs.fpsLimit=30;studio.resize();studio.prefs.drag=true})
  await page.locator('#start').click()
  await page.waitForFunction(()=>studio.perf.frames>5)
  await page.exposeFunction('logScene',s=>console.log(s))
  await page.evaluate(()=>{
    const s=studio
    s.sit(s.camp.seat)
    window.visit={start:s.game.age,events:[],sky:[],lit:[],last:null}
    function sample(){
      const a=s.stillness.active?.kind,elapsed=+(s.game.age-visit.start).toFixed(2)
      if(a&&visit.last!==a){
        visit.events.push([a,elapsed])
        logScene({event:a,elapsed})
      }
      visit.last=a
      if(s.weather.mode!==visit.sky.at(-1)){
        visit.sky.push(s.weather.mode)
        logScene({weather:s.weather.mode,elapsed})
      }
      const fire=s.weather.fire
      if((fire===1||fire===0)&&visit.lit.at(-1)!==fire){
        visit.lit.push(fire)
        logScene({fire,elapsed})
      }
      if(elapsed<600)requestAnimationFrame(sample)
      else visit.done=true
    }
    sample()
  })
  await page.waitForFunction(()=>visit.done,null,{timeout:635000,polling:1000})
  const v=await page.evaluate(()=>visit)
  console.log(v)
  assert.deepEqual(v.events.map(x=>x[0]).sort(),['glider','leaves','swallowtail'])
  assert(v.events.at(-1)[1]<582)
  assert.deepEqual(v.sky.slice(0,5),['clear','cloud','rain','cloud','clear'])
  assert.deepEqual(v.lit.slice(0,3),[1,0,1])
}).catch(err=>{console.error(err);process.exitCode=1})

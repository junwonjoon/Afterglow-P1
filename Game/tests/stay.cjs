// Long-running, real time test. 40 min for a day, then sunset and night
// observations at the terrace and by the sea, three minutes apiece.
const {run}=require('./studio.cjs'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const part=process.env.STAY||'all'
run(async(page,shot,dir)=>{
  const output=path.join(dir,'residence')
  fs.mkdirSync(output,{recursive:true})
  await page.evaluate(()=>{
    const {prefs,resize,gl}=studio
    prefs.quality='eco';prefs.fpsLimit=30;prefs.drag=true;resize()
    const stats=window.diagnostics={buffers:0,deleted:0,textures:0}
    for(const [method,key] of [['createBuffer','buffers'],['deleteBuffer','deleted'],['createTexture','textures']]){
      const fn=gl[method].bind(gl)
      gl[method]=(...args)=>{stats[key]++;return fn(...args)}
    }
  })
  await page.locator('#start').click()
  const log=[]
  let steadyBuffers=null,steadyTextures=null
  const stages=[['hydrangea',960,false,2400],['hydrangea',960,true,180],['hydrangea',1945,true,180],['sand',960,true,180],['sand',1945,true,180]]
  for(const [id,t,fixed,duration] of stages){
    if(part==='day'&&fixed||part==='held'&&!fixed)continue
    const start=await page.evaluate(({id,t,fixed})=>{
      const {eye,game,seats,stand,sit}=studio
      if(game.seat)stand()
      game.clock=t;game.fixed=fixed;game.hud=false
      const chair=seats.find(q=>q.id===id)
      sit(chair,true)
      eye.yaw=id==='sand'?.047:.808;eye.pitch=-.088
      return [game.age,game.tide]
    },{id,t,fixed})
    console.log('begin',id,t,fixed,start)
    let n=0,snap=0
    const step=fixed?30:60
    while(n<=duration){
      await page.waitForFunction(v=>studio.game.age>=v,start[0]+n,{timeout:120000})
      const result=await page.evaluate(()=>{
        const {game,renderer,canvas,actors,perf,gl}=studio
        return {time:game.clock,age:game.age,tide:game.tide,sightings:studio.pod.seen,cat:actors.cat.goal,frames:perf.frames,
          date:new Date().toISOString(),size:[canvas.width,canvas.height],memory:performance.memory?.usedJSHeapSize,
          chunks:renderer.solids.length,...window.diagnostics,err:gl.getError()}
      })
      const error=Math.abs((fixed?0:result.age-start[0])-(result.time-t))
      assert(Math.min(error,Math.abs(error-2400))<.001,'clock mismatch')
      assert.equal(result.err,0)
      if(n>0){
        steadyBuffers??=result.buffers-result.deleted
        steadyTextures??=result.textures
        assert.equal(result.buffers-result.deleted,steadyBuffers,'buffer count changed after warm-up')
        assert.equal(result.textures,steadyTextures,'textures allocated after warm-up')
      }
      log.push({...result,id,fixed,n})
      fs.writeFileSync(path.join(output,'stay-'+part+'.json'),JSON.stringify(log,null,2))
      if(n%300===0||n===duration||fixed&&n%90===0){
        console.log(id,n,Math.round(result.time),result.frames,result.memory,result.buffers)
        await page.screenshot({path:path.join(output,id+'-'+t+'-'+fixed+'-'+(snap++)+'.png')})
      }
      n+=step
    }
  }
  assert(log.every(r=>r.err===0))
  if(part!=='day')assert(log.at(-1).sightings>0,'no visible leap during the beach stay')
  console.log('stay passed',log.length,'sightings',log.at(-1).sightings)
}).catch(e=>{console.error(e);process.exitCode=1})

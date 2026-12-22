// Real-time traversal with the normal rendering loop and unmodified speed.
// Hold W from the game spawn. Only steer the camera, never assign a position.
const {run}=require('./studio.cjs'),assert=require('node:assert/strict')
const path=require('node:path'),fs=require('node:fs')
const repeat=process.env.LAP==='repeat'
run(async(page,shot,dir)=>{
  const folder=path.join(dir,repeat?'shuttle':'loop')
  fs.mkdirSync(folder,{recursive:true})
  const reports=[]
  await page.exposeFunction('recordLeg',v=>{
    reports.push(v)
    console.log(v.id,v.s,v.metres,'m',v.avg,v.p95,v.err)
    fs.writeFileSync(path.join(folder,'results.json'),JSON.stringify(reports,null,2))
  })
  await page.evaluate(()=>{
    studio.prefs.drag=true
    studio.game.clock=960;studio.game.fixed=false
    const {gl}=studio
    window.buffers=0
    const create=gl.createBuffer.bind(gl)
    gl.createBuffer=(...p)=>{window.buffers++;return create(...p)}
  })
  await page.locator('#start').click()
  await page.waitForFunction(()=>studio.perf.frames>24)
  await page.keyboard.press('h')
  await page.evaluate(again=>{
    const {eye,game,gl,perf,canvas,held,routes}=studio
    const track=Array.from({length:10},(_,i)=>{
      const p=routes[again?0:i],points=[]
      for(let s=0;s<p.length;s+=.2)points.push(p.sample(s))
      points.push(p.sample(p.length))
      return again&&i%2?points.reverse():points
    })
    // Start on the part of the path closest to the real spawn.
    const gap=p=>Math.hypot(p.x-eye.x,p.z-eye.z)
    let leg=0,k=track[0].findIndex(p=>gap(p)<.48)
    if(k<0)throw Error('Spawn moved away from lane')
    let before=performance.now(),origin=game.age,previous=[eye.x,eye.foot,eye.z]
    let metres=0,elapsed=0,stuck=0,lastFrames=perf.frames,intervals=[]
    function follow(){
      if(!held.has('KeyW')){requestAnimationFrame(follow);return}
      if(lastFrames===perf.frames){requestAnimationFrame(follow);return}
      lastFrames=perf.frames
      const time=performance.now(),current=[eye.x,eye.foot,eye.z]
      const d=Math.hypot(...current.map((x,i)=>x-previous[i]))
      metres+=d;previous=current
      const ms=time-before;before=time
      if(metres>.35)intervals.push(ms)
      stuck=d<.0001?stuck+ms:0
      if(stuck>1750||!Number.isFinite(d)){
        window.endLap={failure:'Stuck on route '+leg+' at '+JSON.stringify(eye)}
        return
      }
      const points=track[leg]
      while(k<points.length&&gap(points[k])<(k===points.length-1?.113:.53))k++
      if(k===points.length){
        intervals.sort((a,b)=>a-b)
        const s=game.age-origin,avg=intervals.length*1000/intervals.reduce((a,b)=>a+b,0)
        window.recordLeg({seen:studio.pod.seen,id:leg,s:+s.toFixed(2),metres:+metres.toFixed(2),clock:+game.clock.toFixed(2),avg:+avg.toFixed(2),
          p95:intervals[Math.floor(intervals.length*.95)],long:intervals.filter(t=>t>100).length,
          x:eye.x,z:eye.z,err:gl.getError(),buffers:window.buffers,heap:performance.memory?.usedJSHeapSize,width:canvas.width})
        if(++leg===track.length){
          held.clear();window.endLap={metres,s,time:game.clock};return
        }
        k=1;elapsed=s;intervals=[]
      }
      const next=track[leg][k]
      eye.yaw=Math.atan2(next.x-eye.x,next.z-eye.z)
      eye.pitch=-.117+.029*Math.sin((game.age-elapsed)*.81)
      requestAnimationFrame(follow)
    }
    requestAnimationFrame(follow)
  },repeat)
  await page.keyboard.down('w')
  await page.waitForFunction(()=>window.endLap,null,{timeout:720000})
  await page.keyboard.up('w')
  const complete=await page.evaluate(()=>window.endLap)
  console.log(complete)
  assert(!complete.failure,complete.failure)
  assert.equal(reports.length,10)
  assert(reports.every(r=>r.err===0))
  assert(reports.at(-1).seen>=1,'no dolphin in a full walk')
  assert(Math.abs(complete.s-(repeat?476:600))<9)
  assert(Math.abs(complete.metres/1.4-complete.s)<1.2)
  assert.equal(reports.at(-1).buffers,reports[1].buffers)
  await shot(repeat?'shuttleDone':'lapDone')
}).catch(e=>{console.error(e);process.exitCode=1})

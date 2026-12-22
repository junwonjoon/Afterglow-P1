// Real requestAnimationFrame intervals. Keep simulation tests separate.
const {run}=require('./studio.cjs')
const seconds=Number(process.env.SECONDS_PER_RUN||12),runs=Number(process.env.RUNS||1)
const fs=require('node:fs'),path=require('node:path')
run(async(page,_,dir)=>{
  const report=await page.evaluate(()=>{
    const {gl}=studio,e=gl.getExtension('WEBGL_debug_renderer_info')
    return {renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'unavailable',
      samples:gl.getParameter(gl.SAMPLES),gl:gl.getParameter(gl.VERSION),browser:navigator.userAgent}
  })
  console.log(report)
  await page.evaluate(()=>{studio.prefs.drag=true})
  await page.locator('#start').click()
  const outputs=[]
  for(const mode of (process.env.MODES||'auto,eco,high').split(','))for(let i=0;i<runs;i++){
    const data=await page.evaluate(async({mode,seconds})=>{
      const {canvas,eye,prefs,game,perf,resize,routes}=studio
      prefs.quality=mode;prefs.fpsLimit=mode==='eco'?30:0;perf.scale=1;resize()
      const start=performance.now()+1600
      const intervals=[],triangles=[],draws=[],samples=[]
      let last=-1,frames=perf.frames,step=0
      return await new Promise(resolve=>{
        function loop(){
          const t=performance.now(),elapsed=(t-start)/1000
          if(elapsed>0&&perf.frames!==frames){
            if(last>=0){
              intervals.push(t-last);triangles.push(perf.triangles);draws.push(perf.draws)
            }
            frames=perf.frames;last=t
            const k=Math.max(0,elapsed/seconds)
            const pos=routes[0].sample(Math.min(k*78,65.94))
            eye.x=pos.x;eye.z=pos.z;eye.foot=studio.heightAt(eye.x,eye.z)
            eye.yaw=k<.13?-.39:pos.yaw+.45*Math.sin(7*k)+Math.max(0,k-.8)*21
            eye.pitch=-.138
            if(elapsed>=step){
              samples.push([step,canvas.width,canvas.height,perf.frames]);step+=3
            }
          }
          if(elapsed<seconds||intervals.length<3){requestAnimationFrame(loop);return}
          const n=intervals.length
          const stats=x=>{
            const a=x.sort((a,b)=>a-b)
            return [a[Math.floor(n*.5)],a[Math.floor(n*.95)],a[n-1]].map(n=>+n.toFixed(2))
          }
          resolve({mode,limit:prefs.fpsLimit,frames:n,seconds:elapsed,hz:+(n*1000/intervals.reduce((a,b)=>a+b,0)).toFixed(1),
            frameMs:stats(intervals),over100:intervals.filter(t=>t>100).length,triangles:stats(triangles),draws:stats(draws),samples})
        }
        requestAnimationFrame(loop)
      })
    },{mode,seconds})
    console.log(data)
    outputs.push(data)
    fs.writeFileSync(path.join(dir,'timing-'+(process.env.TIMING_TAG||'current')+'.json'),JSON.stringify({report,outputs},null,2))
  }
}).catch(e=>{console.error(e);process.exitCode=1})

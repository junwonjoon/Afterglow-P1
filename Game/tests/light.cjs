// Compare motion at held light, test both ends of the 40-minute slider and
// measure preview cost independently of the walking trials.
const {run}=require('./studio.cjs'),assert=require('node:assert/strict')
run(async(page,shot,dir)=>{
  await page.evaluate(()=>{
    studio.prefs.drag=true;studio.game.fixed=true
  })
  await page.locator('#start').click()
  await page.keyboard.press('Escape')
  await page.locator('#menu').waitFor()
  await page.waitForTimeout(350)
  const out=await page.evaluate(async()=>{
    const {eye,seats,game,gl,perf,canvas}=studio
    const input=document.getElementById('slider')
    const result=[]
    for(const name of ['hydrangea','sand']){
      const chair=seats.find(s=>s.id===name)
      Object.assign(eye,{x:chair.x,z:chair.z,y:chair.y+1.14,foot:chair.y,lift:1.14,yaw:name==='sand'?.08:.809,pitch:-.074})
      const sample=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())))
      for(let k=0;k<30;k++)await sample()
      const stats=[]
      const original=game.clock
      const t0=game.tide
      let prior=await sample()
      for(let k=0;k<480;k++){
        input.value=String(k*5)
        input.dispatchEvent(new Event('input'))
        if(game.preview!==k*5||game.clock!==original||!game.fixed)throw Error('preview touched the clock')
        const t=await sample()
        stats.push(t-prior)
        prior=t
      }
      const stored=JSON.parse(localStorage.getItem('afterglow.p1.walk.v1'))
      if(stored.clock!==original||!stored.fixed||game.tide-t0<1)throw Error('saved preview or stopped waves')
      const n=stats.length,hz=n*1000/stats.reduce((x,y)=>x+y,0)
      stats.sort((x,y)=>x-y)
      result.push({name,clock:game.clock,age:game.age,avgHz:hz,p95:stats[Math.floor(n*.95)],longest:stats.at(-1),over100:stats.filter(s=>s>100).length,err:gl.getError(),width:canvas.width})
    }
    return result
  })
  console.table(out)
  assert(out.every(o=>!o.err&&o.clock===960))
  await page.keyboard.press('Escape')
  assert.equal(await page.evaluate(()=>studio.game.clock),960)
  const check=await page.evaluate(()=>{
    const {game,canvas,gl}=studio
    game.phase='title';game.tide=15
    function read(t){
      studio.photo(112,210,4,-7,t)
      const pixels=new Uint8Array(canvas.width*canvas.height*4)
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      return pixels
    }
    function difference(a,b){
      const out=[]
      for(const v of [0,.6]){
        let sum=0,n=0
        const size=canvas.width*canvas.height
        for(let k=Math.floor(size*v);k<Math.floor(size*(v+.39));k+=13){
          for(let c=0;c<3;c++)sum+=Math.abs(a[k*4+c]-b[k*4+c])
          n++
        }
        out.push(sum/(3*n))
      }
      return out
    }
    const loop=difference(read(2399.999),read(0))
    const a=read(960)
    game.tide+=7
    const b=read(960)
    return {loop,held:difference(a,b),night:difference(b,read(1930))}
  })
  console.log('Mean RGB change (sea and sky)',check)
  assert(check.loop.every(x=>x<.8))
  assert(check.held.every(x=>x>.35))
  assert(check.night.every(x=>x>8))
}).catch(e=>{console.error(e);process.exitCode=1})

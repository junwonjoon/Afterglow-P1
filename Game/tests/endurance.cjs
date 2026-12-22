// Real-time walking at 1080p. The only steering input is yaw/pitch.
// Clock, camera position, contacts and weather transitions stay in the game.
const {run}=require('./studio.cjs')
const walkTrack=require('./walk-driver.cjs')
const walkReport=require('./walk-report.cjs')
const {createHash}=require('node:crypto')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const quality=process.env.QUALITY||'auto',limit=quality==='eco'?30:0
const duration=Number(process.env.WALK_SECONDS||3000),cpu=Number(process.env.CPU_RATE||1)
const reverse=process.env.REVERSE==='1',muted=process.env.MUTED==='1'
assert(['auto','eco'].includes(quality)&&Number.isFinite(duration)&&duration>=5)
const input=process.env.GAME_FILE||path.resolve(__dirname,'../index.html')
const digest=()=>createHash('sha256').update(fs.readFileSync(input)).digest('hex')
const build=digest()
const label=[quality,limit,reverse?'back':'out',cpu+'x',duration+'s'].join('-')
run(async(page,shot,dir)=>{
  const file=path.join(dir,'walk-'+label+'.json')
  const cdp=await page.context().newCDPSession(page)
  if(cpu!==1)await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu})
  const heap=async()=>{
    await cdp.send('HeapProfiler.collectGarbage')
    return cdp.send('Runtime.getHeapUsage')
  }
  const start=await page.evaluate(({quality,limit})=>{
    const {prefs,gl,game,resize,selectWeather}=studio
    Object.assign(prefs,{drag:true,quality,fpsLimit:limit,hudMode:'off'})
    resize();game.clock=960;game.fixed=false;selectWeather('clear',true)
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    return {browser:navigator.userAgent,renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
      start:new Date().toISOString(),viewport:[innerWidth,innerHeight]}
  },{quality,limit})
  if(muted)await page.locator('#mute').click()
  await page.locator('#start').click()
  await page.waitForFunction(()=>studio.perf.frames>90)
  const report={...start,build,quality,limit,duration,cpu,reverse,muted,before:await heap(),minutes:[]}
  const save=()=>fs.writeFileSync(file,JSON.stringify(report,null,2))
  await page.exposeFunction('recordWalk',row=>{
    report.minutes.push(row);save()
    console.log(label,row.seconds,row.metres+'m',row.laps+' laps',row.hz+'fps','p95',row.p95,'ms',row.over100+' hitches',row.weather,row.heap)
  })
  await page.evaluate(walkTrack,{reverse,duration})
  await page.keyboard.down('w')
  await page.waitForFunction(()=>window.endurance,null,{polling:1000,timeout:(duration+150)*1000})
  await page.keyboard.up('w')
  report.result=await page.evaluate(()=>window.endurance)
  report.after=await heap()
  report.end=new Date().toISOString()
  report.check=walkReport(report)
  save()
  assert.equal(digest(),build,'the tested file changed during the walk')
  const r=report.result
  assert(!r.failure,JSON.stringify(r))
  console.log(label,r.last,r.byTime,'laps',r.lapsAt,'heap before/after GC',report.before.usedSize,report.after.usedSize)
  await shot('walk-'+label)
  if(duration>=3000){
    assert(report.check.fullHD)
    assert.deepEqual(report.check.failures,[],'50-minute check '+JSON.stringify(report.check))
  }
},{viewport:{width:1920,height:1080}}).catch(e=>{console.error(e);process.exitCode=1})

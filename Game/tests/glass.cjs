// A painted imitation of a saloon would still look the same when the
// seat geometry was taken away. Compare actual pixels with that draw cut.
const {run}=require('./studio.cjs'),assert=require('node:assert/strict')
// At the room-glass draw limit a single step must not switch a bright
// pane off. Look towards each side, then remove only the translucent pane.
function compareRoomGlass(){
  const {visitorRooms,eye,gl,renderer,game}=studio
  const {drawingBufferWidth:w,drawingBufferHeight:h}=gl
  const a=new Uint8Array(w*h*4),b=new Uint8Array(a.length)
  const render=pixels=>{
    renderer.draw()
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  }
  game.clock=878
  const checks=[]
  for(const r of visitorRooms){
    const row=[]
    for(const pane of r.panels){
      const [dx,,dz]=pane[5]
      const compare=d=>{
        const height=d*.141
        Object.assign(eye,{x:r.h.x+d*dx,z:r.h.z+d*dz,y:r.y+1.32+height,pitch:-.138,yaw:Math.atan2(-dx,-dz)})
        renderer.draw()
        render(a)
        const saved=r.panels
        try{r.panels=[];render(b)}finally{r.panels=saved}
        let peak=0
        for(let i=0;i<a.length;i+=4){
          const change=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])
          peak=Math.max(peak,change)
        }
        return peak
      }
      row.push([compare(7.3),compare(30.98)])
    }
    checks.push(row)
  }
  return checks
}
run(async (page,shot)=>{
  const rooms=await page.evaluate(compareRoomGlass)
  assert.equal(rooms.length,2)
  for(const sides of rooms){
    assert(sides.some(([near])=>near>10),'no indoor reflections')
    assert(sides.every(([,far])=>far<=3),'glass glints disappear abruptly at 31 m')
  }
  const info=await page.evaluate(()=>{
    const {game,eye,actors,prefs,renderer,gl,trainJourney,uphill,FIRST_STOP,perf}=studio
    const fleet=renderer.fleet,train=fleet.sections[13],original=train.end
    const {drawingBufferWidth:w,drawingBufferHeight:h}=gl
    prefs.quality='eco'
    const measure=()=>{
      const samples=[],count=[]
      renderer.draw() // settle distance hysteresis before comparing draws
      for(const end of [original,fleet.roomStart]){
        train.end=end
        renderer.draw()
        count.push(perf.triangles)
        const pixels=new Uint8Array(w*h*4)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        samples.push(pixels)
      }
      train.end=original
      let diff=0
      for(let i=0;i<w*h*4;i+=4){
        if(Math.abs(samples[0][i+1]-samples[1][i+1])>12)diff++
      }
      return [diff/(w*h),count[0]-count[1]]
    }
    const cuts=[]
    // Closed sliding windows and ordinary panes in daylight and at night.
    for(const hill of [false,true])for(const clock of [310,1840]){
      trainJourney(FIRST_STOP+(hill?uphill.seconds:0)+.034,actors.train)
      game.clock=clock
      for(const u of [3.347,6.68]){
        const x=actors.train.x+u
        Object.assign(eye,{x,z:hill?15.18:162.82,y:(hill?45.192:19.193-.054*x)+1.59,yaw:hill?Math.PI:0,pitch:-.11})
        cuts.push(measure())
      }
    }
    Object.assign(eye,{z:151,pitch:0})
    const far=measure()
    return {cuts,far,panes:(fleet.size-fleet.glassStart)/6,room:(original-fleet.roomStart)/3,error:gl.getError()}
  })
  console.log('Actual interior visibility and distant cull',info)
  assert.equal(info.panes,56)
  assert(info.room>1000)
  assert(info.cuts.every(([diff,n])=>diff>.015&&n===info.room),'closed glass hides the carriage')
  assert.deepEqual(info.far,[0,0])
  assert.equal(info.error,0)
  await page.evaluate(()=>{
    const {prefs,game,actors,trainJourney,FIRST_STOP}=studio
    prefs.quality='high'
    trainJourney(FIRST_STOP+.04,actors.train)
    game.tide=15
  })
  await shot('train-windows',[125,162,22,-3,1290])
}).catch(e=>{console.error(e);process.exitCode=1})

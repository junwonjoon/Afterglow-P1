// Drive the actual game with a held forward key. No changes to collision,
// walk speed, clock rate, or the eye on the route between the endpoints.
const {run}=require('./studio.cjs')
const assert=require('node:assert/strict')
run(async(page,shot,dir)=>{
  const info=await page.evaluate(()=>{
    const {routes,eye,game,held,prefs,advance,resolve,seats,heightAt,gl,actors,renderer}=studio
    const log=[],warnings=[]
    game.phase='walking';game.hidden=false;game.clock=960;game.fixed=false
    prefs.speed=1.4
    const step=1/30
    function walk(indices,reverse){
      const paths=indices.map(i=>routes[i])
      const points=[]
      for(const path of paths){
        for(let s=0;s<path.length;s+=.29)points.push(path.sample(s))
        points.push(path.sample(path.length))
      }
      if(reverse)points.reverse()
      const a=points[0]
      Object.assign(eye,{x:a.x,z:a.z,foot:heightAt(a.x,a.z),yaw:0,pitch:-.1,lift:1.6})
      let distance=0,time=0,extra=0
      held.add('KeyW')
      for(const point of points){
        let n=0
        for(;;){
          const dx=point.x-eye.x,dz=point.z-eye.z
          if(Math.hypot(dx,dz)<.049)break
          if(n++>25)throw Error('Stuck at '+JSON.stringify({point,eye}))
          const [x,y,z]=[eye.x,eye.foot,eye.z]
          eye.yaw=Math.atan2(dx,dz)
          advance(step)
          const length=Math.hypot(x-eye.x,y-eye.foot,z-eye.z)
          if(length>.064||length<.021)extra++
          time+=step;distance+=length
          if(!Number.isFinite(distance))throw Error('non-finite position')
        }
      }
      held.clear()
      const deviation=Math.abs(time*1.4-distance)
      log.push({indices,reverse,metres:distance.toFixed(2),seconds:time.toFixed(2),extra,deviation})
    }
    for(const reverse of [false,true]){
      walk([0,1,2,3,4,5,6,7,8,9],reverse)
      for(let i=10;i<=12;i++)walk([i],reverse)
    }
    const diff=(game.age+960)%2400-game.clock
    const original=game.clock
    game.fixed=true
    for(const seat of seats){
      const [x,z]=seat.exit
      Object.assign(eye,{x,z,foot:heightAt(x,z),yaw:seat.yaw,pitch:-.1})
      const [u,v]=resolve(x,z)
      if(Math.hypot(x-u,z-v)>.01||Math.abs(eye.foot-seat.y)>1.1)warnings.push(seat.id)
      studio.sit(seat)
      for(let i=0;i<80;i++)advance(.05)
      studio.stand()
      if(Math.hypot(x-eye.x,z-eye.z)>.01)warnings.push(seat.id+' exit')
    }
    if(game.clock!==original)throw Error('Held time advanced')
    const fixedStart=game.tide
    game.hidden=true;advance(10);game.hidden=false
    if(fixedStart!==game.tide)throw Error('Hidden tab changed')
    game.fixed=false;game.clock=2399.9;advance(.1)
    const wrap=game.clock
    game.clock=960
    const tide=game.tide
    for(let t=0;t<24000;t++)advance(.1)
    const fullDay=[game.clock,game.tide-tide]
    for(let i=0;i<5;i++){walk([0],false);walk([0],true)}
    // Visit while the cat is on the garden wall. Only the wall step and
    // the jump onto the seat may leave the ground.
    const cat=actors.cat,chair=cat.seat,[x,z]=cat.spots.wall
    Object.assign(cat,{x,z,y:heightAt(x,z)+.415,goal:'wall',target:null,wait:20,rest:1})
    game.known=false;game.familiar=false;game.fixed=true
    studio.sit(chair,true)
    const itinerary=[cat.goal]
    let longestJump=0
    for(let j=0;j<960;j++){
      advance(1/60)
      if(cat.goal!==itinerary.at(-1))itinerary.push(cat.goal)
      const b=cat.target
      if(b?.jump)longestJump=Math.max(longestJump,Math.hypot(b.from[0]-b.x,b.from[2]-b.z))
    }
    if(itinerary.join(' ')!=='wall down garden porch step bench'||longestJump>1.25||!game.familiar)throw Error('cat path '+itinerary+' / '+longestJump)
    studio.stand()
    const sim=game.age
    game.phase='title'
    renderer.draw()
    return {log,diff,warnings,wrap,fullDay,sim,itinerary,longestJump,gl:gl.getError()}
  })
  console.table(info.log.slice(0,10))
  console.log('Cat footsteps',info.itinerary,'max jump',info.longestJump)
  console.log('Active seconds',info.sim,'Clock error',info.diff,'Seat warnings',info.warnings,'Loop boundary',info.wrap,'Full day',info.fullDay)
  assert(info.log.every(x=>x.deviation<.18))
  assert(info.log.filter(x=>x.indices.length===10).every(x=>x.seconds>570&&x.seconds<630))
  assert(Math.abs(info.diff)<1e-5&&Math.abs(info.fullDay[0]-960)<1e-5&&Math.abs(info.fullDay[1]-2400)<1e-5)
  assert.equal(info.wrap,0)
  assert.deepEqual(info.warnings,[])
  assert.equal(info.gl,0)
}).catch(e=>{console.error(e);process.exitCode=1})

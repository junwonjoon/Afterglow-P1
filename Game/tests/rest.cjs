// Start each approach on a road already covered by journey.cjs. Find a
// connection to the seat, then let the actual game walk it in both directions.
const assert=require('node:assert/strict')
const {run}=require('./studio.cjs')
run(async page=>{
  const results=await page.evaluate(()=>{
    const {routes,seats,game,eye,held,prefs,advance,heightAt,resolve,canWalk,gl}=studio
    prefs.speed=1.4
    game.phase='walking';game.fixed=true
    const grid=.2,columns=1600,rows=1200,count=columns*rows
    const road=new Map(),parents=new Int32Array(count),queue=new Int32Array(count)
    const key=(x,z)=>Math.round(x/grid)+Math.round(z/grid)*columns
    const pt=i=>[i%columns*grid,Math.floor(i/columns)*grid]
    const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v)
    function free(x,z,y){
      if(!canWalk(x,z,y))return false
      const [u,v]=resolve(x,z,.304)
      return Math.abs(u-x)+Math.abs(v-z)<.001
    }
    for(const route of routes)for(let s=0;s<route.length;s+=.095){
      const p=route.sample(s)
      road.set(key(p.x,p.z),[p.x,p.z])
    }
    function plan(seat){
      const room=studio.visitorRooms.find(r=>r.id===seat.room)
      if(room){
        const {h}=room,{u,front}=h.porch
        const at=v=>[h.x+h.c*u+h.s*v,h.z-h.s*u+h.c*v]
        const outside=plan({id:seat.id,exit:at(front+1.956)})
        const threshold=at(front+1.57)
        threshold.door=room
        return [...outside,threshold,at(front-.77),seat.exit]
      }
      const [x,z]=seat.exit
      const start=key(x,z)
      parents.fill(0)
      let l=0,r=1
      queue[0]=start;parents[start]=-1
      while(l<r){
        const i=queue[l++],p=pt(i),h=heightAt(...p)
        if(road.has(i)){
          const points=[road.get(i)]
          for(let j=i;j>0;j=parents[j])points.push(pt(j))
          points.push([x,z])
          return points
        }
        if(distance(p,seat.exit)>46)continue
        for(const j of [i-columns,i+1,i-1,i+columns]){
          if(parents[j]||j<1||j>=count)continue
          const [a,b]=pt(j),y=heightAt(a,b)
          if(Math.abs(y-h)>.12||!free(a,b,y))continue
          queue[r++]=j;parents[j]=i
        }
      }
      throw Error('No road connection for '+seat.id)
    }
    function walk(id,points){
      held.add('KeyW')
      let metres=0
      for(const point of points){
        const [x,z]=point
        const limit=30+Math.ceil(Math.hypot(eye.x-x,eye.z-z)*60/prefs.speed)
        let steps=0
        while(Math.hypot(eye.x-x,eye.z-z)>.027){
          if(steps++>limit)throw Error(id+' stopped near '+[eye.x,eye.z]+' going to '+[x,z])
          eye.yaw=Math.atan2(x-eye.x,z-eye.z)
          const a=eye.x,b=eye.z,h=eye.foot
          advance(1/60)
          metres+=Math.hypot(eye.x-a,eye.z-b,eye.foot-h)
        }
        if(point.door&&!point.door.target){
          held.clear()
          eye.yaw=point.door.h.yaw+Math.PI
          press('KeyE',46)
          if(point.door.open!==1)throw Error('Cannot open '+id)
          held.add('KeyW')
        }
      }
      held.clear()
      return +metres.toFixed(2)
    }
    const press=(code,ticks=45)=>{
      for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code}))
      for(let i=0;i<ticks;i++)advance(1/60)
    }
    const log=[]
    for(const seat of seats){
      const line=plan(seat),[x,z]=line[0]
      Object.assign(eye,{x,z,foot:heightAt(x,z),lift:1.6})
      studio.settleStride()
      const outward=walk(seat.id,line)
      const before=studio.gait.jumps
      press('Space',12)
      if(game.seat||!studio.gait.air||studio.gait.jumps!==before+1)throw Error('Cannot jump beside '+seat.id)
      press('KeyF',68)
      if(game.seat||studio.gait.air)throw Error('Sat in midair beside '+seat.id)
      press('KeyF')
      if(game.seat!==seat||Math.abs(eye.lift-1.14)>.002)throw Error('Cannot sit at '+seat.id)
      press('KeyF')
      if(game.seat||studio.gait.air)throw Error('F did not stand at '+seat.id)
      press('KeyF')
      if(game.seat!==seat)throw Error('Lost seat on return to '+seat.id)
      press('Space')
      if(studio.gait.jumps!==before+1)throw Error('Jumped while standing up at '+seat.id)
      if(game.seat||Math.abs(eye.lift-1.6)>.002)throw Error('Cannot stand at '+seat.id)
      const back=walk(seat.id,line.reverse())
      log.push({id:seat.id,outward,back})
    }
    game.phase='title'
    return {log,err:gl.getError()}
  })
  console.table(results.log)
  assert.equal(results.log.length,26)
  for(const id of ['studio-window','tea-window'])assert(results.log.some(s=>s.id===id))
  assert(results.log.some(s=>s.id==='hill'))
  assert(results.log.some(s=>s.id==='camp'))
  assert.equal(results.err,0)
  assert(results.log.every(s=>s.outward>0&&Math.abs(s.outward-s.back)<.1))
}).catch(e=>{console.error(e);process.exitCode=1})

// Serializable so the same walk runs in Chrome automation and in an
// offline field test. Keep this observer out of the playable bundle.
module.exports=function walkTrack({reverse,duration}){
  const {routes,eye,game,gl,perf,canvas,weather,held,pod,selectWeather}=studio
  const {hypot,atan2,abs,round,sin}=Math
  const f=x=>+x.toFixed(3)
  const track=routes.slice(0,10).map(r=>{
    const p=[]
    for(let s=0;s<r.length;s+=.2)p.push(r.sample(s))
    p.push(r.sample(r.length))
    return reverse?p.reverse():p
  })
  const gap=p=>hypot(p.x-eye.x,p.z-eye.z)
  // The spawn is just inside the first street, between two junctions.
  // Split that street there so both laps begin and end at the player.
  if(reverse)track.reverse()
  const block=reverse?track.pop():track.shift()
  const start=block.reduce((best,p,i)=>gap(p)<gap(block[best])?i:best,0)
  if(gap(block[start])>.49)throw Error('Spawn is off the path')
  if(reverse){
    track[0]=block.slice(start,-1).concat(track[0])
    track.push(block.slice(0,start+1))
  }else{
    track.unshift(block.slice(start))
    track[9]=track[9].concat(block.slice(1,start+1))
  }
  const gpu={buffers:0,textures:0,programs:0}
  for(const kind of ['Buffer','Texture','Program'])for(const op of ['create','delete']){
    const key=op+kind,original=gl[key].bind(gl)
    gl[key]=(...args)=>{gpu[kind.toLowerCase()+'s']+=op==='create'?1:-1;return original(...args)}
  }
  const frames=()=>({count:0,sum:0,max:0,bins:new Uint32Array(2001),over100:0})
  const add=(stats,ms)=>{
    stats.bins[Math.min(2000,Math.ceil(ms*10))]++
    stats.count++;stats.sum+=ms;stats.max=Math.max(ms,stats.max)
    if(ms>=100)stats.over100++
  }
  const stats=s=>{
    let n=0,p=0
    while(p<2000&&(n+=s.bins[p])<s.count*.95)p++
    return {frames:s.count,hz:f(s.count*1000/s.sum),p95:p/10,max:f(s.max),over100:s.over100}
  }
  const all=frames(),byTime={clear:frames(),rain:frames(),nightRain:frames(),other:frames()}
  const lapsAt=[],turns=[],stalls=[],scaleChanges=[]
  let part=frames(),k=0,leg=0,laps=0
  let prev=perf.frames,x=eye.x,z=eye.z,y=eye.foot,begin,before,origin,clock,metres=0,stuck=0
  let next=60,stage=0,scale=perf.scale,lastTurn=-4
  const failure=reason=>{window.endurance={failure:reason,leg,x,y,z,k,metres,laps}}
  // Keep the existing scene clock. Rain spans the first night, then clears.
  const weatherPlan=[[600,'rain'],[1500,'cloud'],[1630,'clear'],[2300,'rain'],[2650,'clear']]
  function steer(){
    if(prev===perf.frames||!held.has('KeyW')){
      if(begin&&(!held.has('KeyW')||game.hidden))return failure('input interrupted')
      requestAnimationFrame(steer);return
    }
    prev=perf.frames
    const now=performance.now()
    if(begin===undefined){
      begin=before=now;origin=game.age;clock=game.clock
    }
    const seconds=game.age-origin,real=(now-begin)/1000,ms=now-before
    before=now
    if(ms>0){
      add(part,ms);add(all,ms)
      add(seconds<=600?byTime.clear:weather.rain>.9?(game.clock>=1740&&game.clock<2160?byTime.nightRain:byTime.rain):byTime.other,ms)
      if(ms>=100&&stalls.length<100)stalls.push({seconds:f(seconds),ms:f(ms),leg,x,z})
    }
    if(scale!==perf.scale){scale=perf.scale;scaleChanges.push([f(seconds),scale])}
    const d=hypot(eye.x-x,eye.foot-y,eye.z-z)
    x=eye.x;y=eye.foot;z=eye.z;metres+=d
    stuck=d<.0001?stuck+ms:0
    if(stuck>1750||!Number.isFinite(d)||!Number.isFinite(eye.y))return failure('stuck')
    if(abs((clock+seconds)%2400-game.clock)>.001)return failure('clock drift')
    const points=track[leg]
    while(k<points.length&&gap(points[k])<(k===points.length-1?.117:.53))k++
    if(k===points.length){
      if(++leg===track.length){leg=0;laps++;lapsAt.push(f(seconds))}
      k=1
    }
    const point=track[leg][k],yaw=atan2(point.x-x,point.z-z)
    const turn=abs(Math.atan2(sin(yaw-eye.yaw),Math.cos(yaw-eye.yaw)))
    if(turn>.65&&seconds-lastTurn>2){
      turns.push({seconds:f(seconds),degrees:round(turn*180/Math.PI),leg,x:f(x),z:f(z)})
      lastTurn=seconds
    }
    eye.yaw=yaw;eye.pitch=-.117+.029*sin(seconds*.81)
    if(stage<weatherPlan.length&&seconds>=weatherPlan[stage][0])selectWeather(weatherPlan[stage++][1])
    const done=seconds>=duration&&real>=duration&&(duration<3000||laps>=5)
    if(done||seconds>=next){
      const row={seconds:f(seconds),real:f(real),clock:f(game.clock),metres:f(metres),leg,laps,
        x:f(x),z:f(z),seen:pod.seen,weather:weather.mode,wet:f(weather.rain),size:[canvas.width,canvas.height],
        heap:performance.memory?.usedJSHeapSize,...gpu,err:gl.getError(),...stats(part)}
      if(row.err||game.hud||!document.getElementById('hud').hidden)return failure('graphics or HUD')
      if(!done){window.recordWalk(row);part=frames();next+=60}
      else{
        held.clear()
        window.endurance={last:row,lapsAt,turns,stalls,scaleChanges,...stats(all),
          byTime:Object.fromEntries(Object.entries(byTime).filter(([,v])=>v.count).map(([k,v])=>[k,stats(v)]))}
        return
      }
    }
    requestAnimationFrame(steer)
  }
  requestAnimationFrame(steer)
}

// Measure the live camera independently of the contacts and flight path.
const {check}=require('./layout.cjs')
check(String.raw`
game.phase='walking';game.hidden=false;game.ready=false
refreshHud=()=>{}
const g=gait
function place(x,z,yaw,run){
  const y=heightAt(x,z)
  held.clear()
  Object.assign(eye,{x,z,yaw,pitch:0,foot:y,y:y+1.6,lift:1.6})
  settleStride()
  game.age=0;game.tide=15
  g.last=null;g.beats=0;g.side=-1
  if(run){
    held.add('KeyW');held.add('ShiftLeft')
    Object.assign(g,{run:1,vx:sin(yaw)*runSpeed(),vz:cos(yaw)*runSpeed(),speed:runSpeed(),weight:1})
  }
  return y
}
for(const hz of [30,60,90,120,144])for(const run of [false,true]){
  let baseline
  for(const [motion,reduced] of [[70,false],[0,false],[70,true],[100,false]]){
    Object.assign(prefs,{speed:1.4,motion,reduced})
    const y=place(70,201,PI/2,run)
    const hits=[],trace=[]
    audio={step:hit=>hits.push([hit.kind,hit.material,game.age]),rustle(){}}
    const n=g.jumps,lands=g.landings
    jump();jump()
    assert.equal(g.jumps,n+1)
    let time=null,dx,peak=0,dip=0,tilt=0,peakAge=0
    for(let i=1;i<=Math.ceil(1.5*hz);i++){
      game.age=i/hz
      walking(1/hz)
      const h=g.air?g.altitude-y:g.sole-y
      trace.push([eye.x,eye.z,eye.foot,g.sole,g.vy,g.altitude,eye.pitch,eye.yaw])
      peak=max(peak,h)
      if(!g.air&&time===null){
        time=game.age-g.landAge;dx=eye.x-70-g.vx*g.landAge
        jump()
        assert.equal(g.jumps,n+1,'a repeated input cannot double-jump on contact')
      }
      // Sample the same instant without the ordinary running bob.
      // Restore the real camera before simulating the next contact.
      const weight=g.weight
      g.weight=0;headMotion(0)
      const offset=g.rise-h,pitch=g.pitch
      g.weight=weight;headMotion(0)
      if(g.air){
        tilt=max(tilt,abs(pitch/RAD))
        assert(abs(pitch)<=.004*motion/100+1e-8,'flight pitch')
      }else if(g.landAge<=.5){
        if(-offset>dip){dip=-offset;peakAge=g.landAge}
        assert(offset<=1e-7&&offset>=-motion*.0004-1e-7,'single, bounded dip')
        if(g.landAge>=.26)assert(abs(offset)+abs(pitch)<1e-7,'settled after 260 ms')
      }
      if(reduced||!motion)assert(abs(g.rise-h)+abs(g.pitch)+abs(g.forward)+abs(g.roll)<1e-7)
    }
    assert(abs(peak-(run?1.194:1.061))<.002)
    assert(abs(time-(run?.958:.908))<=1/hz)
    assert(abs(dx-(run?runSpeed()*time:0))<.002)
    assert.equal(g.landings,lands+1)
    if(!reduced&&motion){
      assert(abs(peakAge-.065)<=1/hz,'impact peak at 65 ms')
      assert(dip>.00035*motion&&tilt>.0018*motion,'impact and takeoff are visible')
    }
    for(const sound of ['push','land'])assert.equal(hits.filter(x=>x[0]===sound).length,1)
    if(baseline)assert.deepEqual({trace,hits},baseline)
    else baseline={trace,hits}
    if(hz===60&&motion===70&&!reduced){
      assert(dip>.025&&dip<=.028&&tilt>.13&&tilt<.17)
      console.log(run?'run':'standing',{peak,time,dx,dip,tilt,peakAge})
    }
  }
}
// A fresh press becomes a jump only after the contact guard expires.
Object.assign(prefs,{motion:70,reduced:false})
place(70,201,PI/2,false)
jump()
for(let i=0;g.air&&i<240;i++){game.age+=1/120;walking(1/120)}
assert(!g.air)
const jumps=g.jumps
for(let i=1;i<=18;i++){
  game.age+=1/120;walking(1/120);jump()
  assert.equal(g.jumps,jumps+Number(i===18),'145 ms landing guard')
}
// Repeat each approach to the same real wall at five refresh rates.
const wall=obstacles.find(o=>o.kind==='stone')
for(const hz of [30,60,90,120,144])for(const run of [false,true]){
  const {x,z,c,s}=wall,back=run?1.55:.51
  place(x-c*back,z+s*back,atan2(c,-s),run)
  jump()
  held.add('KeyW')
  for(let i=0;i<ceil(hz*1.7);i++){game.age+=1/hz;walking(1/hz)}
  assert((eye.x-x)*c-(eye.z-z)*s>.53&&!g.air,'wall crossing '+[hz,run,eye.x,eye.z])
}
console.log('40 jump profiles and 10 wall crossings OK')
`)

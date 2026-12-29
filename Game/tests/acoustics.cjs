// No real audio context is needed to test source placement, attenuation
// or the vibration loop. senses and atmosphere test browser audio separately.
const {check}=require('./layout.cjs')
check(`
  {
    globalThis.matchMedia=()=>({matches:false})
    let stored
    globalThis.localStorage={getItem:()=>stored,setItem:(_,data)=>stored=data}
    game.ready=true
    assert.equal(prefs.ambient,50)
    for(const [old,expected] of [[0,0],[3,15],[10,50],[68,50],[100,100]]){
      stored=JSON.stringify({prefs:{ambient:old,steps:17,music:24}})
      loadStay()
      assert.equal(prefs.ambient,expected)
      assert.equal(prefs.steps,17)
      assert.equal(prefs.music,24)
      remember()
      assert.equal(JSON.parse(stored).mixVersion,2)
      loadStay()
      assert.equal(prefs.ambient,expected,'do not migrate twice')
    }
    prefs.ambient=10;remember();loadStay()
    assert.equal(prefs.ambient,10)
  }
`,false)
check(String.raw`
{
  const coast=shoreVoices()
  let samples=0,shelter=0
  for(const x of [60,114,185,225]){
    let prev=1
    for(const inland of [0,5,14,21,35,55,90,130,170,200]){
      const z=bay(x)-inland
      Object.assign(eye,{x,z,y:heightAt(x,z)+1.6,yaw:0,pitch:0})
      const [swell,left,right]=coast()
      assert(swell.falloff<=prev+.001,'sea gets louder inland '+[x,z])
      prev=swell.falloff
      if(swell.cover>.5)shelter++
      if(inland===0){
        assert(swell.falloff>.97&&swell.ahead>.85&&swell.cover===0)
        assert(left.pan<0&&right.pan>0,'foam must straddle listener at '+x)
      }
      // A bend of the bay may be closer than the due-south shore.
      if(left.range>=48)assert(!left.falloff&&!right.falloff,'foam audible inland '+[x,z])
      if(inland>=90)assert(!left.falloff&&!right.falloff,'bad shore distance '+[x,z])
      if(inland===200)assert.equal(swell.falloff,0)
      // Rotating in place also exercises the cached waterline projection.
      for(const yaw of [-PI*.5,PI*.5]){
        eye.yaw=yaw
        const s=coast()[0]
        assert(s.pan*yaw<0&&s.falloff===prev,'wrong channel '+[x,z,yaw])
        assert(abs(hypot(s.right,s.up,s.ahead)-1)<1e-6)
        samples++
      }
    }
    eye.yaw=0;eye.z=bay(x)+7
    let last=1
    for(const y of [1.6,6,14,29,70]){
      eye.y=y
      const voice=coast()[0]
      assert(voice.falloff<last,'stale altitude for '+[x,y])
      last=voice.falloff;samples++
    }
  }
  for(const angle of [PI/2,PI,PI*1.5]){
    const ring=islandRing(0)
    const [x,z]=ring[round(angle*416/TAU)]
    Object.assign(eye,{x:x+sin(angle)*5,z:z+cos(angle)*5,y:.4,yaw:angle,pitch:0})
    const [s,left,right]=coast()
    assert(s.falloff>.94&&left.falloff>.66&&right.falloff>.66,'quiet surf on exposed coast')
    assert(s.ahead>.48&&left.ahead<0&&right.ahead<0,'foam should be at the shore, swell offshore')
    eye.x+=sin(angle)*544;eye.z+=cos(angle)*544
    const [off,a,b]=coast()
    assert(off.falloff>.94&&a.falloff===0&&b.falloff===0,'breakers follow the swimmer out to sea')
  }
  assert(shelter>0,'no terrain or house attenuation')
  const ctx={createBuffer(channels,n,rate){
    assert(channels===1&&rate===24000)
    const data=new Float32Array(n)
    return {getChannelData:()=>data}
  }}
  const signal=railVibration(ctx).getChannelData(0)
  let power=0,peak=0,maxStep=0
  const bins=[48,96,141.5].map(hz=>{
    let re=0,im=0
    for(let i=0;i<signal.length;i++){
      const a=TAU*hz*i/24000
      re+=signal[i]*cos(a);im+=signal[i]*sin(a)
    }
    return 2*hypot(re,im)/signal.length
  })
  for(let i=0;i<signal.length;i++){
    power+=signal[i]*signal[i];peak=max(peak,abs(signal[i]))
    if(i)maxStep=max(maxStep,abs(signal[i]-signal[i-1]))
  }
  assert(peak<.8&&sqrt(power/signal.length)>.08&&bins.every(a=>a>.013),'lost motor or rail harmonics')
  assert(abs(signal[0]-signal.at(-1))<=maxStep*1.1,'click at loop boundary')
  const rms=data=>sqrt(data.reduce((n,x)=>n+x*x,0)/data.length)
  // A resting listener should hear only the sounds of the place, with
  // the same anchor for the entire call even if the camera turns.
  const hill=seats.find(q=>q.id==='lookout')
  Object.assign(eye,{x:hill.x,y:heightAt(hill.x,hill.z)+1.6,z:hill.z})
  assert.equal(nearbyCall(0).kind,'cicada')
  assert.equal(nearbyCall(1),null)
  weather.rain=1
  assert.equal(nearbyCall(0),null)
  weather.rain=0
  for(const tie of quayTies){
    Object.assign(eye,{x:tie.x,y:3.5,z:210})
    game.tide=(1.5*PI+2*TAU-tie.boat*4.88)/.81
    const a=nearbyCall(1)
    assert(a?.kind==='hemp'&&abs(a.x-tie.x)<.25)
    game.tide+=PI/.81
    assert.equal(nearbyCall(1),null,'slack lines should be silent')
  }
  for(const kind of ['cicada','hemp']){
    const data=harbourClip(ctx,kind).getChannelData(0)
    const level=rms(data),peak=data.reduce((a,b)=>max(a,abs(b)),0)
    console.log(kind,'rms',level,'peak',peak)
    assert(level>.012&&level<.2&&peak<.86)
    assert.equal(abs(data[0])+abs(data.at(-1)),0,'click at '+kind+' boundary')
  }
  const motor=rms(railSound(ctx,false).getChannelData(0))*.43
  for(const vent of [false,true]){
    const data=railBrake(ctx,vent).getChannelData(0)
    const volume=rms(data)*(vent?.172:.147)
    assert(volume>motor*.09&&volume<motor*.5,'brake should stay under wheel noise '+volume/motor)
    assert.equal(abs(data[0])+abs(data.at(-1)),0,'click in brakes')
    if(vent)assert(rms(data.subarray(-3200))<rms(data.subarray(1000,4200))*.1,'air release too long')
  }
  console.log(samples,'waterline poses,',shelter,'sheltered points, rail partials at 48, 96 and 141.5 Hz')
}
`)

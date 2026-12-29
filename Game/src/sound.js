// A quiet procedural score and ambience, plus locally mixed shoe recordings.
// Five variations per surface. See art/credits.md for CC0 sources.
function makeFootsteps(ctx,feet){
  const bank={},clips=clipsFrom(ctx,DATA.foley,9600)
  const levels={stone:.53,grass:.43,wood:.56,sand:.4,water:.36}
  for(const [i,material] of Object.keys(levels).entries()){
    bank[material]={takes:clips.slice(i*5,i*5+5),last:-1}
  }
  // Two early reflections below the timber trestle. No feedback loop.
  const wall=ctx.createBiquadFilter()
  wall.type='lowpass';wall.frequency.value=2450
  for(const [time,level,pan] of [[.048,.24,-.38],[.096,.112,.42]]){
    const delay=ctx.createDelay(.2),v=ctx.createGain(),p=ctx.createStereoPanner()
    delay.delayTime.value=time;v.gain.value=level;p.pan.value=pan
    wall.connect(delay).connect(v).connect(p).connect(feet)
  }
  function play(hit,at,amp,pitch,side){
    const set=bank[hit.material]
    const i=set.last<0?floor(Math.random()*5):(set.last+1+floor(Math.random()*4))%5
    set.last=i
    const src=ctx.createBufferSource(),v=ctx.createGain(),p=ctx.createStereoPanner()
    src.buffer=set.takes[i]
    src.playbackRate.value=pitch*(.954+Math.random()*.092)
    v.gain.value=amp*(.948+Math.random()*.104)
    p.pan.value=side*.135
    src.connect(v).connect(p).connect(feet)
    if(hit.underpass)p.connect(wall)
    src.start(at)
  }
  return hit=>{
    if(!prefs.steps||quiet)return
    const t=ctx.currentTime,land=hit.kind==='land'
    const amp=hit.force*levels[hit.material]*clamp(1-hit.grade*.21,.87,1.1)
    const rate=land?.887:hit.kind==='push'?1.112:.984+.127*hit.run
    play(hit,t,amp,rate,land?-.62:hit.side)
    if(land)play(hit,t+.046+Math.random()*.031,amp*.48,.967,.78)
  }
}
// Project onto the curved edge of the bay, independent of camera yaw.
// The broad swell comes from offshore, foam breaks on either side.
function shoreVoices(){
  const coast=Array.from({length:81},(_,i)=>[i*4,bay(i*4)])
  let lastX,lastZ,points=[],shoreX,shoreZ,inland,perimeter
  let cover=0,checkedX=Infinity,checkedY=Infinity,checkedZ=Infinity
  return ()=>{
    if(lastX!==eye.x||lastZ!==eye.z){
      lastX=eye.x;lastZ=eye.z
      // Keep the familiar beach on its exact curve. From the other three
      // coasts use the same waterline as the chart, without scanning land.
      const outer=eye.x<8||eye.x>312||eye.z<0
      const line=outer?(perimeter??=islandRing(0)):coast
      let best=Infinity,k=1
      for(let i=1;i<line.length;i++){
        const [x,z]=line[i-1],w=line[i][0]-x,h=line[i][1]-z
        const t=clamp(((eye.x-x)*w+(eye.z-z)*h)/max(.001,w*w+h*h))
        const d=sq(eye.x-x-t*w)+sq(eye.z-z-t*h)
        if(d<best){best=d;shoreX=x+w*t;shoreZ=z+h*t;k=i}
      }
      let tx=6,tz=bay(shoreX+3)-bay(shoreX-3)
      if(outer){
        const l=line.length-1,a=line[(k+l-3)%l],b=line[(k+2)%l]
        tx=b[0]-a[0];tz=b[1]-a[1]
      }else shoreZ=bay(shoreX)
      const len=max(.01,hypot(tx,tz))
      tx/=len;tz/=len
      inland=(shoreZ-eye.z)*tx-(shoreX-eye.x)*tz>0
      // Breakers stay at the beach. The deeper swell follows a swimmer
      // offshore so it never crosses through the listener at 31 metres.
      const follow=inland?0:step(5,26,sqrt(best))
      points=[[lerp(shoreX,eye.x,follow)-31*tz,lerp(shoreZ,eye.z,follow)+31*tx],...sides.map(sign=>{
        const x=shoreX+sign*7.4*tx
        return outer?[x-1.37*tz,shoreZ+sign*7.4*tz+1.37*tx]:[x,bay(x)+1.37]
      })]
    }
    // The swell radiates from the water, the foam from the waterline.
    // Only recheck the path to the nearest breaker after moving a little.
    const dx=shoreX-eye.x,dy=.19-eye.y,dz=shoreZ-eye.z
    const edge=hypot(dx,dy,dz)
    if(abs(eye.x-checkedX)+abs(eye.z-checkedZ)+abs(eye.y-checkedY)>.42){
      cover=inland&&edge<168?acousticCover(dx,dy,dz,edge):0
      checkedX=eye.x;checkedY=eye.y;checkedZ=eye.z
    }
    return points.map(([x,z],i)=>{
      const dx=x-eye.x,dy=.19-eye.y,dz=z-eye.z
      const d=max(.01,hypot(dx,dy,dz))
      const range=i||inland?edge:abs(dy)
      const falloff=step(i?48:168,i?12:94,range)/sqrt(1+sq(range/(i?8:17)))
      return {x,z,distance:d,range,cover,falloff,...earDirection(dx,dy,dz,d)}
    })
  }
}
function makeAudio(){
  const Audio=window.AudioContext||window.webkitAudioContext
  if(!Audio)return null
  let ctx
  try{ctx=new Audio({latencyHint:'interactive'})}catch{return null}
  const master=ctx.createGain(),music=ctx.createGain(),effects=ctx.createGain(),stop=ctx.createDynamicsCompressor()
  function bus(target=effects){
    const v=ctx.createGain()
    v.connect(target)
    return v
  }
  const cues=bus(master)
  const fx=bus(),motor=bus(cues),tackle=bus(cues),swim=bus(cues),objects=bus(cues)
  master.gain.value=.78;music.gain.value=0;effects.gain.value=cues.gain.value=0
  stop.threshold.value=-14;stop.knee.value=20;stop.ratio.value=5
  master.connect(stop).connect(ctx.destination)
  const feet=ctx.createGain()
  feet.gain.value=0
  music.connect(master);effects.connect(master);feet.connect(master)
  const footstep=makeFootsteps(ctx,feet)
  const damp=ctx.createBiquadFilter(),echo=ctx.createDelay(3),feedback=ctx.createGain(),wet=ctx.createGain()
  echo.delayTime.value=.41
  damp.type='lowpass';damp.frequency.value=1960
  feedback.gain.value=.26;wet.gain.value=.29
  echo.connect(damp).connect(feedback).connect(echo)
  damp.connect(wet).connect(music)
  const rate=ctx.sampleRate,len=floor(rate*10.9),noise=ctx.createBuffer(2,len,rate)
  for(let i=0;i<2;i++){
    const v=noise.getChannelData(i)
    let a=0
    for(let j=0;j<len;j++){
      const x=(Math.random()*2-1)
      a=.95*a+.05*x
      v[j]=.57*x+a
    }
  }
  const targets=new Map()
  function ease(param,value,span=.37){
    if(targets.get(param)===value)return
    targets.set(param,value)
    param.setTargetAtTime(value,ctx.currentTime,span)
  }
  function soundBed(freq,q,pitch,target=fx){
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),v=ctx.createGain()
    src.buffer=noise;src.loop=true;src.playbackRate.value=pitch
    filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q
    v.gain.value=0
    src.connect(filter).connect(v).connect(target);src.start(0,Math.random()*9)
    return (volume,hz)=>{ease(v.gain,volume);if(hz)ease(filter.frequency,hz)}
  }
  const coastBus=ctx.createGain(),positions=shoreVoices()
  coastBus.connect(fx)
  const wind=soundBed(344,.524,.739,coastBus)
  // Leave conversational space at the waterline. Only swell and foam
  // lose 5 dB, before mixing with wind and the rest of the village.
  const surfLevel=10**(-5/20)
  const waves=[[618,.53,.869],[2934,.923,1.018],[2631,.78,.959]].map(params=>{
    const p=spatialPanner(ctx)
    p.node.connect(coastBus)
    return {pan:p.place,play:soundBed(...params,p.node)}
  })
  // Give the old 0–10% conversation range half the slider. Keep the full peak.
  const ambience=()=>prefs.ambient*.2+.032*max(0,prefs.ambient-50)**2
  function cardStream(){
    const v=ctx.createGain(),out=ctx.createMediaStreamDestination()
    v.gain.value=ambience()*.021
    coastBus.connect(v).connect(out)
    const track=out.stream.getAudioTracks()[0]
    return {track,close(){coastBus.disconnect(v);v.disconnect();track.stop()}}
  }
  // One outboard per walk. Low firing pulses, several quieter partials for
  // laptop speakers, hull resonance and a broad wake all come from the stern.
  let engine=null
  function wakeSounds(){
    const b=skiff,riding=prefs.ambient&&game.sailing&&!b.transfer?.jump&&!b.transfer?.leaving
    const throttle=riding?clamp(abs(b.speed)/CRUISE):0
    local.live.launch=throttle
    // A silent mix can outlast a whole boat trip. Schedule the last fade
    // once even when the master ambience has already gone quiet.
    if(!riding&&!engine?.running)return
    const t=ctx.currentTime
    if(!engine){
      const p=spatialPanner(ctx),shaft=ctx.createOscillator(),level=ctx.createGain()
      const harmonics=new Float32Array([0,.22,.68,.19,.47,.21,.15,.12,.074,.05,.036,.04,.017])
      shaft.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(harmonics.length),harmonics))
      shaft.frequency.value=31
      level.gain.value=0
      shaft.connect(level).connect(p.node)
      p.node.connect(motor)
      engine={shaft,level,hum:soundBed(109,2.4,.508,p.node),wash:soundBed(978,.63,1.47,p.node),place:p.place,running:false}
      shaft.start()
    }
    engine.running=!!riding
    const path=soundPath({x:b.x-2.69*sin(b.yaw),y:.62,z:b.z-2.69*cos(b.yaw)},6,24)
    if(path.gain)engine.place(path)
    const moving=game.phase==='walking'
    const power=riding&&moving&&!game.fishing?path.gain:0
    // No hard RPM jumps when the propeller reverses or the map opens.
    const pulse=1+.041*sin(8.2*t)+.024*sin(12.49*t)
    const revs=riding?31+47*sqrt(throttle)+.65*sin(4.07*t)+.36*sin(6.8*t):24
    ease(engine.shaft.frequency,revs,.13)
    ease(engine.level.gain,power*pulse*(.013+.018*throttle),power?.17:.095)
    engine.hum(power*(.052+.106*throttle),revs*2.3)
    engine.wash(power*.085*throttle*(.88+.12*sin(t*3.1)),413+877*throttle)
  }
  const shower=soundBed(2368,.64,1.23),rainRoof=soundBed(805,.87,.697)
  const leaves=soundBed(4600,1.23,1.737)
  const local=villageSounds(ctx,fx,noise)
  // A brief swish and a few separate leaf tips, with no permanent loop
  // while at rest. The ground step remains audible underneath.
  let nextBrush=0
  function rustle(strength,speed,side){
    const t=ctx.currentTime
    if(quiet||!prefs.steps||t<nextBrush)return
    const force=clamp(speed/3.5,.14,1)
    nextBrush=t+lerp(.234,.126,force)
    for(let i=0;i<4;i++){
      const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),v=ctx.createGain(),p=ctx.createStereoPanner()
      const start=t+i*.027+Math.random()*.012
      const tail=i===0?.27:.066+Math.random()*.074
      const amp=(i===0?.145:.079)*strength*(.61+force*.52)
      src.buffer=noise;src.playbackRate.value=.87+Math.random()*.89
      f.type='bandpass';f.Q.value=i===0?.74:1.38
      f.frequency.setValueAtTime((i===0?1280:2340)+Math.random()*1200,start)
      f.frequency.exponentialRampToValueAtTime((i===0?730:1190)+Math.random()*920,start+tail)
      p.pan.value=clamp(side*.71+.23*(Math.random()-.5),-.88,.88)
      v.gain.setValueAtTime(0,start)
      v.gain.linearRampToValueAtTime(amp,start+(i?.009:.049))
      v.gain.exponentialRampToValueAtTime(.00001,start+tail)
      src.connect(f).connect(v).connect(p).connect(feet)
      src.start(start,Math.random()*9,tail*2)
    }
  }
  function sweep(at,from,to,attack,length,amp,pan,q=.8,target=fx){
    const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),v=ctx.createGain(),p=ctx.createStereoPanner()
    src.buffer=noise
    f.type='bandpass';f.Q.value=q
    f.frequency.setValueAtTime(from,at)
    f.frequency.exponentialRampToValueAtTime(to,at+length)
    p.pan.value=clamp(pan,-1,1)
    v.gain.setValueAtTime(0,at)
    v.gain.linearRampToValueAtTime(amp,at+attack)
    v.gain.exponentialRampToValueAtTime(.00001,at+length)
    src.connect(f).connect(v).connect(p).connect(target)
    src.start(at,Math.random()*8,length)
  }
  function tone(hz,when,amp,attack,tail,target=fx,pan=0,rateEnd=hz){
    if(!Number.isFinite(hz)||amp<.000002)return
    const osc=ctx.createOscillator(),vol=ctx.createGain(),p=ctx.createStereoPanner()
    osc.frequency.setValueAtTime(hz,when)
    if(rateEnd!==hz)osc.frequency.exponentialRampToValueAtTime(rateEnd,when+attack+tail*.64)
    p.pan.value=clamp(pan,-1,1)
    vol.gain.setValueAtTime(0,when)
    vol.gain.linearRampToValueAtTime(amp,when+attack)
    vol.gain.exponentialRampToValueAtTime(.00001,when+attack+tail)
    osc.connect(vol).connect(p).connect(target)
    if(target===music)p.connect(echo)
    osc.start(when);osc.stop(when+attack+tail+.02)
  }
  // Each cast gets a disposable gate. Cancelling during a scheduled
  // ratchet closes only this line, even if the player casts again at once.
  // Objects use the ambient slider. The music slider only controls the
  // background score, so turning it off still allows winding the box.
  let mechanism=null
  function positionBox(){
    if(!mechanism)return
    const b=pastimes.box,p=soundPath({x:b.x,y:b.y+.194,z:b.z},2.85,18.5)
    if(p.gain)mechanism.place(p)
    mechanism.level.gain.setTargetAtTime(game.phase==='walking'?p.gain:0,ctx.currentTime,.065)
  }
  let line=null
  function cancelLine(){
    if(line)line.gain.setTargetAtTime(0,ctx.currentTime,.013)
    line=null
  }
  function drops(at,pan,power,target){
    for(let j=0;j<4;j++){
      const f=randomBetween(346,920)
      tone(f,at+.043*j,randomBetween(.006,.016)*power,.004,.087,target,pan,f*1.59)
    }
  }
  function softKey(note,t,amp,tail=4){
    const f=440*pow(2,(note-69)/12),side=clamp((note-62)/32,-.56,.56)
    tone(f,t,amp,.017,tail,music,side)
    tone(f*1.002,t+.007,amp*.39,.026,tail*.8,music,-side)
    tone(f*2.007,t,amp*.37,.01,tail*.51,music,side)
    tone(f*3.008,t,amp*.098,.007,tail*.27,music,side)
    tone(f*4.026,t,amp*.053,.006,tail*.18,music,-side)
  }
  const phrases=[
    [43,50,59,62,69,71,74,69,67],
    [40,47,55,62,66,67,71,67,62],
    [36,43,52,59,64,67,69,66,64],
    [38,45,54,57,64,62,69,67,62],
    [35,42,50,59,66,69,71,74,66],
    [36,43,52,59,67,64,62,59,57],
    [33,40,48,55,62,64,67,71,67],
    [38,45,54,57,64,69,66,62,57]
  ]
  let doorPhase=null
  let nextSong=0,bar=0,chirpAt=4.5,chimeAt=10,callAt=19,last=-1,started=false
  const randomBetween=(a,b)=>lerp(a,b,Math.random())
  // Keep the two notes together at the closest door for the entire cue.
  // The listener can look around or step inside between notes.
  let chimePan=null,chimePoint=null
  function doorChime(train,t){
    // Consume transitions even when muted. Raising the slider part way
    // through a stop must not replay an opening or closing announcement.
    const phase=!train.stopped||train.doors<=0?0:train.until<2.35?2:1
    // A newly started graph may find an already open train. Treat the
    // first observation as the baseline, not a door transition.
    const changed=doorPhase!==null&&phase!==doorPhase
    doorPhase=phase
    if(!prefs.ambient){chimePoint=null;return}
    if(changed&&phase){
      const u=nearestDoor(eye.x-train.x)
      const [x,floorY,z]=onTrainLane(train,u,platformSide(train)*DOOR_BACK)
      const point={x,y:floorY+2.12,z}
      const path=soundPath(point,16,38,true)
      if(!path.gain)return
      if(!chimePan){
        chimePan=ctx.createStereoPanner()
        chimePan.connect(fx)
      }
      chimePoint={...point,end:t+1.15,pan:path.pan}
      chimePan.pan.setValueAtTime(path.pan,t)
      const volume=game.ride?.048:.038*path.gain
      const notes=phase===1?[554.365,740]:[740,554.365]
      notes.forEach((f,i)=>{
        tone(f,t+i*.238,volume,.021,.88,chimePan)
        tone(f*2,t+i*.238,volume*.19,.012,.42,chimePan)
      })
    }else if(chimePoint&&t<chimePoint.end){
      const dx=chimePoint.x-eye.x,dy=chimePoint.y-eye.y,dz=chimePoint.z-eye.z
      const {pan}=earDirection(dx,dy,dz,max(.01,hypot(dx,dy,dz)))
      if(abs(pan-chimePoint.pan)>.001){
        chimePan.pan.setTargetAtTime(pan,t,.031)
        chimePoint.pan=pan
      }
    }else chimePoint=null
  }
  function score(t){
    const p=phrases[bar%phrases.length],tempo=.87+.14*sin(bar*.77)
    const start=t+.06
    softKey(p[0],start,.077,6.1)
    softKey(p[1],start+tempo*.51,.046,5)
    for(let i=0;i<3;i++)tone(440*pow(2,(p[i+1]-69)/12),start+.09*i,.018,1.47,5.6,music,-.45+i*.41)
    if(bar%4!==3){
      const rhythm=bar%2?[0,1.48,2.49,3,4.55,5.53,6.01]:[.52,1.01,2.49,3.16,4.5,5,6.42]
      for(let i=2;i<p.length;i++){
        if(i>3&&Math.random()<.24)continue
        softKey(p[i],start+rhythm[i-2]*tempo,.048*randomBetween(.73,1.13),4.93)
      }
    }else softKey(p[3],start+1.19,.056,5.73)
    nextSong=t+tempo*8+(bar%4===3?randomBetween(8,17):.01)
    bar++
  }
  function ring(t,v,pan){
    const f=randomBetween(1548,1830)
    for(const k of [1,1.51,2.17,3.56])tone(k*f,t,v/k,.006,2.04/k,fx,pan)
    tone(f*1.207,t+.21,v*.44,.006,1.73,fx,pan)
  }
  function update(){
    if(quiet||ctx.state!=='running')return
    const t=ctx.currentTime
    const night=step(1070,1680,game.clock)*step(2360,2170,game.clock)
    if(prefs.ambient)local.update(night)
    if(t-last<.065)return
    last=t
    const fog=game.phase==='menu'?.76:1
    ease(music.gain,prefs.music*.01*fog,.15)
    ease(effects.gain,ambience()*.012*fog,.15)
    // Keep brief interactions like a bite audible over the quieter water.
    ease(cues.gain,(ambience()+prefs.ambient)*.006*fog,.15)
    ease(feet.gain,prefs.steps*.01*fog,.05)
    if(prefs.music&&t>=nextSong)score(t)
    // Leave the final fade on the audio thread. A muted bed needs no
    // further filters, animal calls, rail joints or tests for occlusion.
    wakeSounds()
    const train=actors.train
    doorChime(train,t)
    if(!prefs.ambient)return
    positionBox()
    const atSea=gait.swimming||game.sailing,exposed=atSea?1:step(140,201,eye.z)
    const tidal=.51+.26*sin(game.tide*1.27)+.09*sin(game.tide*1.883)+.15*sin(game.tide*.37)
    const windy=.6+.2*sin(game.tide*.52)+.15*cos(game.tide*.162)
    const covered=houses.some(h=>separation(eye.x,eye.z,h)<2)
    const cabin=game.ride?.33*step(21,0,boreDepth(actors.train.x,actors.train.hill)):1
    const muffled=cabin*(covered?.53:1)
    const breeze=game.sailing?skiff.foam:gait.run*(gait.air?1:gait.weight)
    const rain=weather.rain,roof=weather.shelter
    wind((.074+.096*windy+.081*breeze+.063*rain)*muffled,200+windy*221+103*breeze)
    leaves((atSea?0:cabin)*(.012+.022*windy)*(1-.62*exposed),2970+881*windy)
    if(rain||local.live.rain){
      shower(cabin*.114*rain*(1-.68*roof),2210+432*windy-840*roof)
      rainRoof((game.ride?step(15,0,boreDepth(train.x,train.hill)):1)*.089*rain*(.19+1.08*roof),723+113*windy)
    }
    local.live.rain=rain
    const sea=local.live.sea=positions()
    waves.forEach((wave,i)=>{
      const v=sea[i]
      wave.pan(v)
      const amp=i===0?.224*(.45+tidal):.054*sq(max(0,tidal+.092*sin(game.tide*1.56+i*PI)))
      v.gain=surfLevel*cabin*(game.sailing?.74:1)*amp*v.falloff*(1-(i?.71:.43)*v.cover)*(.92+.08*v.ahead)
      const hz=i===0?420+218*tidal:2142+674*tidal
      v.hz=hz/(1+v.range*(i?.019:.004))*(1-(i?.39:.18)*v.cover)
      wave.play(v.gain,v.hz)
    })
    if(!atSea&&t>chirpAt){
      const side=randomBetween(-1,1),f=randomBetween(1560,2440)
      for(let i=0;i<3;i++){
        tone(f+i*116,t+i*.171,.012*(1-night)*muffled,.029,.151,fx,side,f*(1.4-.21*i))
      }
      chirpAt=t+randomBetween(8,29)
    }
    if(!atSea&&t>callAt&&night>.65){
      const f=randomBetween(2930,3490)
      for(let i=0;i<7;i++)tone(f,t+i*.081,.0038*night,.023,.071,fx,.71,f*1.017)
      callAt=t+randomBetween(3,12)
    }
    if(t>chimeAt){
      let d=26,pan=0
      for(const [x,y,z] of bells){
        const r=near(x,z)
        if(r<d){d=r;pan=sin(atan2(x-eye.x,z-eye.z)-eye.yaw)}
      }
      if(d<26)ring(t,.019*(1-d/26),pan)
      chimeAt=t+(d<26?randomBetween(11,27):3)
    }
  }
  return {
    play(){
      if(!started){nextSong=ctx.currentTime+.38;started=true}
      if(ctx.state==='running')return
      // The audio clock was frozen while the title settings changed.
      // Don't replay the previous walk's gains before the first live tick.
      for(const {gain} of [music,effects,cues,feet]){
        gain.cancelScheduledValues(0)
        gain.setValueAtTime(0,ctx.currentTime)
        targets.delete(gain)
      }
      doorPhase=null
      last=-1
      ctx.resume().catch(()=>{})
    },
    pause(){ctx.suspend().catch(()=>{})},
    cardStream:ctx.createMediaStreamDestination?cardStream:null,
    update,cancelLine,
    channels:{out:stop,coast:coastBus,fx,music,feet,motor,tackle,swim,objects,effects},
    step:footstep,rustle,
    pageTurn(x,z,floorY){
      if(quiet||!prefs.ambient)return
      const p=soundPath({x,y:floorY+1.31,z},3,6),t=ctx.currentTime
      if(!p.gain)return
      // A quick paper lift, a longer fold and the edge settling back.
      sweep(t,2460,3760,.021,.105,.049*p.gain,p.pan,.94,objects)
      sweep(t+.042,3180,956,.06,.265,.083*p.gain,p.pan,.74,objects)
      sweep(t+.206,1470,512,.009,.114,.069*p.gain,p.pan,.66,objects)
    },
    slide(){
      if(quiet||!prefs.ambient)return
      const t=ctx.currentTime
      sweep(t,381,649,.086,.58,.056,0,.79)
      sweep(t+.58,287,164,.012,.102,.08,0)
      tone(216,t+.629,.012,.014,.13,fx,0,251)
    },
    playSignal(go){
      if(quiet||!prefs.ambient)return
      const t=ctx.currentTime
      tone(go?493.88:659.26,t,.055,.012,.16)
      tone(go?659.26:392,t+.12,.044,.017,.3)
    },
    playBox(b,note){
      if(quiet||!prefs.ambient)return
      const t=ctx.currentTime
      if(!mechanism){
        const p=spatialPanner(ctx),level=bus(objects)
        p.node.connect(level);level.gain.value=0
        mechanism={place:p.place,level,node:p.node}
        positionBox()
        for(let i=0;i<4;i++)sweep(t+.054*i,2861,1281,.002,.048,.083,0,2.8,p.node)
      }
      const f=440*pow(2,(note-69)/12),amp=.042*pow(585/f,.57),dest=mechanism.node
      const hit=t+(b.note===1?.085:0)
      sweep(hit,3361,2269,.0016,.054,.054,0,2.3,dest)
      for(const [harmonic,volume,decay] of [[1,1,1.93],[1.003,.24,1.19],[2.027,.32,.82],[3.998,.126,.37],[5.36,.045,.17]]){
        tone(f*harmonic,hit,amp*volume,.0043,decay,dest)
      }
    },
    stopBox(){
      if(!mechanism)return
      mechanism.level.gain.setTargetAtTime(0,ctx.currentTime,.048)
      mechanism=null
    },
    arrange(x,y,z){
      if(quiet||!prefs.ambient)return
      const p=soundPath({x,y,z},3,6),t=ctx.currentTime
      if(!p.gain)return
      sweep(t,3630,1804,.042,.31,.087*p.gain,p.pan,.83,objects)
      sweep(t+.09,2330,4059,.028,.28,.043*p.gain,p.pan,1.34,objects)
      for(const h of [1,1.49,2.751])tone(831*h,t+.2,.022*p.gain/h,.004,.48/h,objects,p.pan)
    },
    skipSound(x,z,strength){
      if(quiet||!prefs.ambient)return
      const p=soundPath({x,z,y:.08},12,36),t=ctx.currentTime+p.delay
      if(!p.gain)return
      const gain=strength*p.gain,f=698-291*strength
      tone(f,t,.043*gain,.0038,.116,objects,p.pan,f*1.72)
      sweep(t,1001,317,.016,.32,.192*gain,p.pan,.85,objects)
      sweep(t+.023,3917,1620,.021,.26,.095*gain,p.pan,1.19,objects)
      drops(t+.063,p.pan,gain,objects)
    },
    swim(kind,effort){
      if(quiet||!prefs.ambient)return
      const t=ctx.currentTime,entry=kind==='enter',lift=kind==='lift'
      const force=entry?1.67:lift?.55:.73+.31*effort
      for(const s of sides){
        const at=t+(s>0?.048:0),side=s*.57
        sweep(at,entry?241:400,164,.039,.61,.121*force,side,.8,swim)
        sweep(at+.03,lift?893:1470,468,.068,.62,.093*force,side,.81,swim)
        sweep(at+.1,2180,3381,.038,.44,.039*force,side,.97,swim)
        drops(at+.13,side,.5*force,swim)
      }
    },
    swing(){
      if(quiet||!prefs.ambient)return
      cancelLine()
      line=bus(tackle)
      const t=ctx.currentTime
      sweep(t+.07,590,1560,.17,.42,.118,.43,.8,line)
      sweep(t+.27,1870,370,.163,.71,.196,.21,.79,line)
      sweep(t+.37,4680,2200,.09,.58,.075,.025,1.56,line)
      sweep(t+.46,2460,552,.083,.66,.059,.237,8.64,line)
    },
    reel(caught){
      if(quiet||!prefs.ambient)return
      cancelLine()
      line=bus(tackle)
      const t=ctx.currentTime
      sweep(t,741,344,.137,.98,.109,.31,2.12,line)
      for(let i=0;i<13;i++){
        const k=i/13,lag=.052*i+.39*k*k
        const accent=i%3===0?1:.72
        sweep(t+lag,2480-460*k,930,.002,.068,.217*accent*(1-.42*k),.32,1.79,line)
        tone(563-72*k,t+lag,.014*accent,.002,.058,line,.35,352)
      }
      if(caught)sweep(t+.31,1810,470,.036,.45,.073,-.09,4,line)
    },
    splash([x,y,z],power,kind){
      const path=soundPath({x,y,z},25,95)
      if(!path.gain||quiet||!prefs.ambient)return
      const at=ctx.currentTime+path.delay,pan=path.pan
      if(kind){
        const dest=line??=bus(tackle),v=path.gain*power*4.8
        if(kind==='bite'){
          // A dip and a tug, with a tiny rattle at the player's reel.
          for(const lag of [0,.191]){
            const f=lag?474:574
            tone(f,at+lag,.041*v,.006,.175,dest,pan,f*1.69)
            sweep(at+lag,962,318,.015,.226,.17*v,pan,.73,dest)
            sweep(at+lag+.046,3480,1480,.003,.08,.085*v,.31,1.57,dest)
          }
        }else{
          const toss=kind==='release'
          sweep(at,toss?381:828,233,.023,toss?.51:.28,.196*v,pan,.72,dest)
          sweep(at+.029,1823,1250,.05,toss?.71:.37,.128*v,pan,.84,dest)
          drops(at+.047,pan,v,dest)
          if(toss)sweep(at+.19,2870,1892,.032,.37,.075*v,pan,.91,dest)
        }
        return
      }
      for(const [lag,freq,tail,amp] of [[0,424,.43,.43],[.072,1623,.82,.27],[.24,3381,.95,.133]]){
        sweep(at+lag,freq,freq*.77,.046,tail,power*amp*path.gain,pan)
      }
    },
    chime(path){
      if(quiet||!prefs.ambient)return
      const t=ctx.currentTime
      for(const [harmonic,v,tail] of [[1,.058,8.2],[1.012,.021,7.5],[2.08,.03,6.8],[2.69,.015,5.6],[3.98,.011,4.1],[6.14,.006,2.4]]){
        tone(264*harmonic,t+(path?.delay||0),v*(path?.gain??1),.015,tail,fx,path?.pan||0)
      }
    },
    cup(){
      if(quiet||!prefs.ambient)return
      const t=ctx.currentTime
      for(const h of [1,1.6,2.131]){
        tone(1138*h,t,.021/h,.007,.69/h)
        tone(862*h,t+.16,.016/h,.009,.88/h)
      }
    },
    meow:local.meow,
    live:local.live
  }
}

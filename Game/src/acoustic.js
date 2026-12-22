// Relative positions are in metres. Intersections are evaluated only for
// audible objects, on the audio control tick, never per pixel or sample.
function clipsFrom(ctx,encoded,frames){
  const bytes=readBase64(encoded)
  const pcm=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  return Array.from({length:pcm.byteLength/(2*frames)},(_,i)=>{
    const clip=ctx.createBuffer(1,frames,24000),samples=clip.getChannelData(0)
    for(let j=0;j<frames;j++)samples[j]=pcm.getInt16((i*frames+j)*2,true)/32768
    return clip
  })
}
// Convert a world direction to the default Web Audio listener's axes.
// Keep distance attenuation in the game so walls and tunnels still matter.
function earDirection(dx,dy,dz,d){
  const right=(cos(eye.yaw)*dx-sin(eye.yaw)*dz)/d
  const horizontal=(sin(eye.yaw)*dx+cos(eye.yaw)*dz)/d
  const up=cos(eye.pitch)*dy/d-sin(eye.pitch)*horizontal
  const ahead=cos(eye.pitch)*horizontal+sin(eye.pitch)*dy/d
  return {right,up,ahead,pan:right*.903}
}
function spatialPanner(ctx){
  const node=ctx.createPanner?.()
  if(!node?.positionX){
    const stereo=ctx.createStereoPanner()
    return {node:stereo,place(v){stereo.pan.setTargetAtTime(v.pan,ctx.currentTime,.036)}}
  }
  node.panningModel='HRTF'
  node.rolloffFactor=0
  let prev=null
  function place(v){
    if(v.right===undefined)return
    if(prev&&abs(v.right-prev.right)+abs(v.up-prev.up)+abs(v.ahead-prev.ahead)<.001)return
    const t=ctx.currentTime
    for(const [axis,value] of [[node.positionX,v.right],[node.positionY,v.up],[node.positionZ,-v.ahead]]){
      if(prev)axis.setTargetAtTime(value,t,.028)
      else axis.setValueAtTime(value,t)
    }
    prev=v
  }
  return {node,place}
}
function acousticCover(dx,dy,dz,d){
  let cover=0
  if(d>2.5){
    for(let i=1.4;i<d-1.6;i+=1.34){
      const t=i/d,x=eye.x+t*dx,z=eye.z+t*dz,y=eye.y+t*dy
      if(z<242&&heightAt(x,z,true)>y+.12){cover=.75;break}
    }
    for(const h of houses){
      const t=clamp(((h.x-eye.x)*dx+(h.z-eye.z)*dz)/max(.01,dx*dx+dz*dz))
      if(t<.015||t>.998||eye.y+t*dy>h.top)continue
      if(separation(eye.x+t*dx,eye.z+t*dz,h)<-.08){cover=.87;break}
    }
  }
  return cover
}
function soundPath(src,reference,range,rail=false){
  const dx=src.x-eye.x,dy=src.y-eye.y,dz=src.z-eye.z
  const d=max(.01,hypot(dx,dy,dz))
  if(d>=range)return {distance:d,gain:0,pan:0,pitch:1,lowpass:240,delay:0}
  const direction=earDirection(dx,dy,dz,d),front=direction.ahead
  const radial=((src.vx||0)*dx+(src.vy||0)*dy+(src.vz||0)*dz)/d
  const listener=(gait.vx*dx+(gait.air?gait.vy:gait.climb*gait.speed)*dy+gait.vz*dz)/d
  const pitch=clamp((343+listener)/(343+radial),.93,1.07)
  if(rail&&game.ride){
    // Source and listener move together, even at the hidden rail join.
    return {distance:d,...direction,pitch:1,gain:.59/sqrt(1+sq(d/10)),delay:d/343,lowpass:2210}
  }
  let cover=game.ride?.57:acousticCover(dx,dy,dz,d)
  if(rail&&abs(eye.z-TRACK)<2.75&&eye.y<railway(eye.x))cover=max(cover,.43)
  const inside=rail?max(0,boreDepth(src.x,hillLine(src.z))):0
  const tunnel=game.ride?step(10,-4,boreDepth(actors.train.x,actors.train.hill)):exp(-inside*.158)
  const gain=step(range,range*.59,d)/sqrt(1+sq(d/reference))*(1-.54*cover)*tunnel*(.95+.05*front)
  return {distance:d,...direction,pitch,gain,delay:d/343,
    lowpass:clamp((11900/(1+.02*d))*(1-cover)*(.86+.14*front)*(.114+.886*tunnel),300,13000)}
}

// A crossfaded outdoor recording plus eight separate wood cracks. Decode
// once, on the first audible walk, without a network or codec dependency.
function driftwoodSound(ctx){
  const bytes=readBase64(DATA.fire),table=new Float32Array(256)
  for(let k=0;k<128;k++)table[k+128]=-(table[k]=(pow(256,k/127)-1)/255)
  let offset=0
  function take(frames){
    const clip=ctx.createBuffer(1,frames,24000),out=clip.getChannelData(0)
    for(let i=0;i<frames;i++)out[i]=table[bytes[offset++]]
    return clip
  }
  return {bed:take(18*24000),cracks:Array.from({length:8},()=>take(18000))}
}

// A steel wheel ringing against a rail joint, and the quieter, continuous
// motor/air bed. Both are synthesized once. The wheels trigger the impacts.
function railSound(ctx,impact){
  const sr=24000,n=impact?9960:sr*3,clip=ctx.createBuffer(1,n,sr)
  const a=clip.getChannelData(0)
  const partials=impact?[[79,.27,.075],[123,.24,.092],[266,.12,.079],[521,.093,.09],[1098,.049,.128],[2186,.023,.169]]:
    [[70,.048],[102,.044],[154,.034],[210,.023],[307,.017],[423,.013],[611,.008],[933,.004]]
  let bass=0,mid=0,high=0
  for(let i=0;i<n;i++){
    const t=i/sr,v=2*hash(i,impact?619:107)-1
    bass+=.043*(v-bass);mid+=.166*(v-mid);high+=.62*(v-high)
    const noise=bass*.47+(mid-bass)*.32+(high-mid)*.067
    let y=impact?noise*(exp(-t*16)*1.7+1.15*exp(-t*121)):noise*(.91+.126*sin(TAU*7*t)+.096*sin(TAU*3*t))
    for(let k=0;k<partials.length;k++){
      const h=partials[k]
      const phase=impact?.17*k+.331*exp(-t*50):.19*k+.52*sin(TAU*(t*.667+k*.2))
      y+=h[1]*sin(TAU*h[0]*t+phase)*(impact?exp(-t/h[2]):1)
    }
    a[i]=y*min(1,i/(impact?35:157),(n-i-1)/(impact?331:157))
  }
  return clip
}

// An integer number of cycles, including the slow phase modulation, closes
// the loop. Upper partials carry the wheel vibration on laptop speakers.
function railVibration(ctx){
  const n=48000,clip=ctx.createBuffer(1,n,24000),data=clip.getChannelData(0)
  for(let j=0;j<n;j++){
    const a=TAU*j/n,phase=.54*sin(3*a)+.23*sin(9*a)
    const low=.21*sin(96*a+phase)+.138*sin(109*a-.41*phase)
    const high=.097*sin(192*a+1.3*phase)+.057*sin(283*a-phase)+.044*sin(319*a)
    data[j]=(low+high)*(.82+.105*sin(8*a)+.075*sin(13*a))
  }
  return clip
}
// A soft rubbing sound follows the decelerating wheels. A separate short
// breath of air closes the stop, with no high continuous squeal.
function railBrake(ctx,vent=false){
  const n=vent?16320:48000,clip=ctx.createBuffer(1,n,24000),out=clip.getChannelData(0)
  let low=0,mid=0,soft=0
  for(let i=0;i<n;i++){
    const t=i/24000,v=2*hash(i,vent?709:887)-1
    low+=.055*(v-low);mid+=.37*(v-mid);soft+=.49*(mid-soft)
    const hiss=(soft-low)*(vent?.69:.44)
    const rub=.052*sin(TAU*346*t+.34*sin(TAU*4*t))+.027*sin(TAU*671*t+.29*sin(TAU*3*t))
    const fade=step(0,vent?.042:.008,t)*step(0,vent?.21:.008,(n-i-1)/24000)
    out[i]=fade*(vent?hiss*exp(-4.9*t):(rub+hiss)*(.85+.15*sin(TAU*6*t)))
  }
  return clip
}
function brakePressure(train){
  const rate=train.speed/TRAIN_SPEED
  if(!train.yielding&&(train.stopped||train.until>=BRAKE))return 0
  return step(1,.57,rate)*step(0,.13,rate)
}
// The line is taut as the gunwale falls. On the hill choose a real trunk
// and keep that position for the entire phrase, even when walking away.
function nearbyCall(night){
  if(game.ride||game.sailing||game.fishing)return null
  if(eye.z>199){
    for(const {boat,x} of quayTies){
      if(near(x,212.75)<11&&sin(mooringPhase(game.tide,boat))<-.68){
        return {kind:'hemp',x:x+.131,y:2.26,z:212.75}
      }
    }
  }else if(eye.z<105&&night<.44&&weather.rain<.2){
    let best=17,tree
    for(const p of trunks){
      if(p.r<.23)continue
      const d=near(p.x,p.z)
      if(d<best){best=d;tree=p}
    }
    if(tree)return {kind:'cicada',x:tree.x,y:heightAt(tree.x,tree.z,true)+3.38,z:tree.z}
  }
  return null
}
// Short, tapered phrases. The insect's pulse train excites a narrow
// resonance. The rope creaks in two much lower runs of stick-slip noise.
function harbourClip(ctx,kind){
  const sr=24000,insect=kind==='cicada',n=insect?56400:17760
  const buffer=ctx.createBuffer(1,n,sr),v=buffer.getChannelData(0)
  let cycle=0,prev=0,back=0
  const r=insect?.941:.982
  for(let i=1;i<n-1;i++){
    const t=i/sr,u=i/n,hiss=2*hash(i,913)-1
    const swell=insect?.62+.38*cos(13*t+2*sin(4*t)):sq(sin(1.84*PI*u+.27))
    cycle+=(insect?89+18*swell+7*sin(t*9):27+28*swell+hiss*14)/sr
    const pulse=pow(.5-.5*cos(TAU*cycle),insect?2:5)
    const hz=insect?3080+157*swell:398+137*swell+56*sin(12*t)
    const x=2*r*cos(TAU*hz/sr)*prev-r*r*back+(insect?.09:.021)*hiss*(.25+.75*pulse)
    v[i]=x*(.22+.78*swell)*step(0,.20,u)*step(1,.65,u)
    back=prev;prev=x
  }
  return buffer
}
function villageSounds(ctx,fx,noise){
  const voices=clipsFrom(ctx,DATA.voices,28800)
  const motor=railSound(ctx,false),joint=railSound(ctx,true),vibration=railVibration(ctx)
  const friction=railBrake(ctx),vent=railBrake(ctx,true)
  const live={gulls:0,calls:0,clacks:0,vents:0,cars:[],cat:null,gull:null}
  function emitter(){
    const input=ctx.createGain(),tone=ctx.createBiquadFilter(),vol=ctx.createGain(),p=spatialPanner(ctx)
    const delay=ctx.createDelay(.5),reflection=ctx.createGain(),room=ctx.createBiquadFilter()
    tone.type='lowpass';tone.Q.value=.32
    vol.gain.value=0
    delay.delayTime.value=.084
    room.type='lowpass';room.frequency.value=1930
    reflection.gain.value=0
    input.connect(tone).connect(vol).connect(p.node).connect(fx)
    p.node.connect(delay).connect(room).connect(reflection).connect(fx)
    let state=null
    function place(path,amp=1,bounce=.038){
      state=path
      const t=ctx.currentTime
      vol.gain.setTargetAtTime(path.gain*amp,t,.041)
      p.place(path)
      tone.frequency.setTargetAtTime(path.lowpass,t,.062)
      reflection.gain.setTargetAtTime(bounce,t,.088)
    }
    function play(clip,amp=1,pitch=1,when=0,loop=false,offset=0){
      const src=ctx.createBufferSource(),v=ctx.createGain()
      v.gain.value=amp
      src.buffer=clip;src.loop=loop
      src.playbackRate.value=pitch*(state?.pitch??1)
      src.connect(v).connect(input)
      src.start(ctx.currentTime+when+(loop?0:(state?.delay||0)),offset)
      return {src,v}
    }
    return {input,place,play}
  }
  const cat=emitter(),gull=emitter(),fire=emitter()
  const wood=driftwoodSound(ctx)
  fire.play(wood.bed,.53,1,0,true,Math.random()*18)
  let nextCrack=0,previousCrack=-1,litAt=-10
  live.cracks=0
  const rumble=ctx.createBiquadFilter(),purr=ctx.createBufferSource()
  rumble.type='bandpass';rumble.frequency.value=106;rumble.Q.value=1.1
  purr.buffer=noise;purr.loop=true;purr.playbackRate.value=.46
  const purrGain=ctx.createGain()
  purrGain.gain.value=0
  purr.connect(rumble).connect(purrGain).connect(cat.input)
  purr.start()
  const cars=sides.map((side,i)=>{
    const channel=emitter(),rolling=channel.play(motor,0,1,0,true,.831*i)
    const undercarriage=channel.play(vibration,0,1,0,true,.51*i)
    return {channel,rolling,undercarriage,side,brake:null,joints:[null,null,null,null]}
  })
  let meowNext=1.54,kittenNear=false,lastMeow=-10,previousCat=2
  let gullAt=0,seaNear=false,gullIndex=0,gullTake=0,call=null,last=-1
  const pickTake=last=>(last+1+floor(Math.random()*3))%4
  function catPosition(a){
    return soundPath({x:a.x,y:a.y+.265,z:a.z},2.57,13.5)
  }
  function meow(petting=true,a=closestCat()){
    if(quiet||!prefs.ambient)return
    const path=catPosition(a)
    if(!path.gain||ctx.currentTime-lastMeow<1.36)return
    previousCat=pickTake(previousCat)
    cat.place(path)
    cat.play(voices[previousCat],petting?.43:.33,(a.voice||1)*(.91+.073*Math.random()))
    live.calls++
    lastMeow=ctx.currentTime
    meowNext=game.age+30+Math.random()*53
  }
  function animals(t,night){
    const a=closestCat(),path=catPosition(a)
    if(path.gain>0||live.cat?.gain||kittenNear){
      cat.place(path)
      const nearCat=path.distance<7.6
      if(nearCat&&!kittenNear)meowNext=game.age+max(1.17,lastMeow+9-t)
      kittenNear=nearCat
      if(nearCat&&a.rest>.72&&game.age>=meowNext&&game.age-a.petAt>6)meow(false)
      const p=game.age-a.petAt
      purrGain.gain.setTargetAtTime(p<6&&path.distance<4.5?(.139+.052*sin(26*t))*step(5.98,3.71,p):0,t,.044)
    }
    live.cat=path
    if(eye.z>141&&!seaNear)gullAt=game.age+1.84+Math.random()*1.9
    seaNear=eye.z>141
    if(seaNear&&game.age>=gullAt){
      let best=-1
      for(let i=0;i<9;i++){
        const a=gullPosition(i,game.tide)
        const score=soundPath(a,26,112).gain*(.68+.32*Math.random())
        if(score>best){gullIndex=i;best=score}
      }
      if(best>.042){
        gullTake=pickTake(gullTake)
        const path=soundPath(gullPosition(gullIndex,game.tide),26,112)
        gull.place(path,.93-.55*night)
        const rate=.87+.103*Math.random()
        call={...gull.play(voices[4+gullTake],.276,rate),rate,until:t+2.1}
        live.gulls++
        gullAt=game.age+14+Math.random()*23+night*34
      }else gullAt=game.age+2
    }
    if(call&&t<call.until){
      const pos=gullPosition(gullIndex,game.tide)
      const path=soundPath(pos,26,112)
      gull.place(path,.93-.55*night)
      call.src.playbackRate.setTargetAtTime(call.rate*path.pitch,t,.037)
      live.gull={pos,...path}
    }else live.gull=null
  }
  function train(t){
    const train=actors.train
    const braking=brakePressure(train),hill=train.hill,roll=hill?0:RAIL_ROLL
    for(let i=0;i<cars.length;i++){
      const car=cars[i],x=train.x+car.side*carOffset*cos(roll)
      const pos={x,y:railLevel(x,hill)+.48,z:trackZ(hill),vx:train.speed,vy:hill?0:RAIL_SLOPE*train.speed}
      const path=soundPath(pos,14.8,113,true)
      if(!path.gain&&!live.cars[i]?.gain){
        // Don't schedule silent filter and pan events while the train is
        // out of earshot. Start the joint sequence afresh on re-entry.
        if(car.joints[0]!==null)car.joints.fill(null)
        live.cars[i]={x,...path,rolling:0,rumble:0,brake:0}
        continue
      }
      const echo=step(-8,1,boreDepth(x,hill))*.23+step(8,.7,abs(eye.z-pos.z))*.13
      car.channel.place(path,1,.055+echo)
      const rate=train.speed/TRAIN_SPEED,pulse=railPulse(train,i)
      const rolling=.43*rate+.092*pulse,rumble=.365*pulse
      const brake=.147*braking*step(43,12,path.distance)
      if(brake>.0001){
        if(!car.brake)car.brake=car.channel.play(friction,0,1,0,true,i*.63)
        car.brake.src.playbackRate.setTargetAtTime((.79+.26*rate+.013*i)*path.pitch,t,.074)
        car.brake.v.gain.setTargetAtTime(brake,t,.068)
      }else if(car.brake){
        car.brake.v.gain.setTargetAtTime(0,t,.039)
        car.brake.src.stop(t+.23)
        car.brake=null
        if(i===1&&rate<.025&&path.distance<43){
          car.channel.play(vent,.172*step(43,12,path.distance),1)
          live.vents++
        }
      }
      car.rolling.src.playbackRate.setTargetAtTime(path.pitch*(.47+.53*rate),t,.064)
      car.rolling.v.gain.setTargetAtTime(rolling,t,.088)
      if(rumble||live.cars[i]?.rumble){
        car.undercarriage.src.playbackRate.setTargetAtTime(path.pitch*(.81+.19*rate),t,.05)
        car.undercarriage.v.gain.setTargetAtTime(rumble,t,.052)
      }
      for(let j=0;j<4;j++){
        const at=train.distance+wheelOffsets[4*i+j]*cos(roll)
        const crossed=floor((at-2)/8),prev=car.joints[j]
        car.joints[j]=crossed
        if(path.gain<.009||prev===null||crossed!==prev+1)continue
        car.channel.play(joint,(.243+.035*hash(crossed,i))*(.6+.4*sqrt(rate)),.944+.129*hash(crossed,j+292))
        live.clacks++
      }
      live.cars[i]={x,...path,rolling,rumble,brake}
    }
  }
  // One lazy spatial channel for these mutually exclusive places.
  const clips={}
  let field=null,source=null,due=2,until=0
  function smallSounds(t,night){
    if(t>=due){
      source=nearbyCall(night)
      if(!source){due=t+.54;return}
      const k=source.kind,insect=k==='cicada',pitch=.93+.13*Math.random()
      field??=emitter()
      const data=clips[k]??=harbourClip(ctx,k)
      field.place(soundPath(source,3.6,insect?21:13))
      field.play(data,insect?.122:.20,pitch)
      until=t+data.duration/pitch+.17
      due=until+(insect?10:6)+Math.random()*(insect?18:12)
    }
    if(!source||t>until)return
    const insect=source.kind==='cicada'
    const gain=insect?step(.59,.14,night)*step(.58,.04,weather.rain):1
    field.place(soundPath(source,3.6,insect?21:13),gain)
  }
  function update(night){
    const t=ctx.currentTime
    if(!actors||t-last<.03)return
    last=t
    train(t);animals(t,night);smallSounds(t,night)
    const path=soundPath({x:camp.x,y:camp.y+.245,z:camp.z},2.77,22)
    path.gain*=smooth(weather.fire)
    if(path.gain||live.camp?.gain)fire.place(path,1,.016)
    const justLit=camp.kindled!==litAt&&game.tide-camp.kindled<1
    litAt=camp.kindled
    if(!weather.doused&&path.gain>.016&&(justLit||weather.fire>.65&&t>=nextCrack)){
      const clips=wood.cracks
      previousCrack=(previousCrack+1+floor(Math.random()*(clips.length-1)))%clips.length
      fire.play(clips[previousCrack],justLit?.26:.083+.119*Math.random(),.88+.21*Math.random())
      nextCrack=t+(justLit?.63:.54+4.2*sq(Math.random()))
      live.cracks++
    }
    live.camp=path
  }
  return {meow,update,live}
}

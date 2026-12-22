// Exercise a seated visit through the public controls. Measure each ear at
// the game's PannerNodes, then decode the file that the user would receive.
const {run}=require('./studio.cjs')
const fs=require('node:fs'),assert=require('node:assert/strict')
run(async(page,shot,dir)=>{
  await page.addInitScript(()=>{
    // Compare the raw source before the browser's lossy video encoder.
    // Read a thumbnail from the capture canvas on every redraw.
    window.frameHashes=[]
    const capture=HTMLCanvasElement.prototype.captureStream
    HTMLCanvasElement.prototype.captureStream=function(...args){
      const input=this.getContext('2d'),draw=input.drawImage.bind(input)
      const tile=document.createElement('canvas')
      tile.width=64;tile.height=36
      const g=tile.getContext('2d',{willReadFrequently:true})
      input.drawImage=(...p)=>{
        draw(...p)
        g.drawImage(this,0,0,64,36)
        const data=g.getImageData(0,0,64,36).data
        frameHashes.push(data.reduce((x,v)=>Math.imul(x^v,16777619),1))
      }
      return capture.apply(this,args)
    }
    // Inspect decoded fire clips on the Web Audio side of the embedded
    // asset boundary. This catches truncated payloads and a silent decoder.
    const buffer=AudioContext.prototype.createBuffer
    window.fireClips=[]
    AudioContext.prototype.createBuffer=function(channels,n,hz){
      const clip=buffer.apply(this,arguments)
      if(channels===1&&hz===24000&&(n===18*hz||n===18000))fireClips.push(clip)
      return clip
    }
    const real=AudioContext.prototype.createPanner
    window.ears=[]
    AudioContext.prototype.createPanner=function(){
      const p=real.call(this),split=this.createChannelSplitter(2)
      p.connect(split)
      const pair=[0,1].map(i=>{
        const m=this.createAnalyser()
        m.fftSize=8192;split.connect(m,i,0)
        const data=new Float32Array(m.fftSize)
        return ()=>{
          m.getFloatTimeDomainData(data)
          return Math.sqrt(data.reduce((a,b)=>a+b*b,0)/data.length)
        }
      })
      ears.push({p,levels:()=>pair.map(f=>f())})
      return p
    }
  })
  await page.reload()
  await page.waitForFunction(()=>window.studio)
  const press=k=>page.keyboard.press(k)
  const wait=fn=>page.waitForFunction(fn,null,{timeout:10000})
  const click=s=>page.locator(s).click()
  const weather=async(mode,fast=false)=>{
    await press('Escape')
    await page.locator('#weather').selectOption(mode)
    assert.equal(await page.evaluate(()=>studio.weather.mode),mode)
    await click('#resume')
    if(fast)await page.evaluate(()=>{for(let i=0;i<130;i++)studio.advanceWeather(.05)})
  }
  const warmth=()=>page.evaluate(()=>{
    const {canvas,renderer,gl}=studio
    const w=canvas.width,h=canvas.height,pixels=new Uint8Array(w*h*4)
    renderer.draw()
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    let total=0
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i]>209&&pixels[i]-pixels[i+2]>96)total++
    }
    return total/w/h
  })
  await page.evaluate(()=>{
    studio.prefs.drag=true;studio.prefs.music=0
    studio.game.clock=1870;studio.game.fixed=true
  })
  await click('#start')
  await wait(()=>studio.soundState()?.sea?.length===3)
  const fireAudio=await page.evaluate(()=>fireClips.map(clip=>{
    const a=clip.getChannelData(0)
    let power=0,peak=0,signature=0
    for(const x of a){
      power+=x*x;peak=Math.max(peak,Math.abs(x))
      signature=Math.imul(31,signature)+Math.round(32767*x)|0
    }
    return {n:a.length,rms:Math.sqrt(power/a.length),peak,join:Math.abs(a[0]-a.at(-1)),signature}
  }))
  const [bed,...cracks]=fireAudio
  assert.equal(bed.n,432000)
  assert(bed.rms>.02&&bed.rms<.11&&bed.join<.08,'silent, loud or discontinuous fire loop')
  assert.equal(cracks.length,8)
  assert.equal(new Set(cracks.map(c=>c.signature)).size,8,'duplicate cracks')
  assert(cracks.every(c=>c.n===18000&&c.join<.001&&c.rms>.002&&c.peak>.12))
  assert(fireAudio.every(c=>c.peak<.96),'fire clip exceeds headroom')
  console.log('Decoded fire bed RMS',bed.rms.toFixed(4),'and',cracks.length,'different burning wood sounds')
  // The bench hint is deliberately hidden until the cover has faded.
  await wait(()=>document.getElementById('title').hidden)
  await page.evaluate(()=>{
    const {camp,eye,settleStride,heightAt,refreshHud}=studio
    const x=camp.seat.x+.86,z=camp.seat.z-.08,foot=heightAt(x,z)
    Object.assign(eye,{x,z,foot,y:foot+1.6,yaw:-.22,pitch:-.28})
    settleStride();refreshHud(true)
  })
  assert.match(await page.locator('#hint').innerText(),/Sit by the fire/)
  await press('f')
  await wait(()=>studio.game.seat?.id==='camp'&&studio.eye.lift<1.15&&studio.soundState().camp.gain>.4)
  assert((await page.locator('#hint').innerText()).includes('Sound postcard'))
  await shot('campfire')
  const lit=await warmth()
  assert(lit>.006)
  assert(await page.evaluate(()=>ears.length>=8&&ears.every(s=>s.p.panningModel==='HRTF')))
  const levels=[]
  for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
    await page.evaluate(yaw=>{studio.eye.yaw=yaw;studio.eye.pitch=0},yaw)
    await page.waitForTimeout(510)
    levels.push(await page.evaluate(()=>{
      const [sea]=studio.soundState().sea
      return {x:sea.x,z:sea.z,front:sea.ahead,side:sea.right,fire:studio.soundState().camp.right,ears:ears[0].levels()}
    }))
  }
  assert(levels[0].front>.83&&levels[2].front<-.83)
  assert(levels[1].side<-.83&&levels[3].side>.83)
  assert(levels[1].fire<-.8&&levels[3].fire>.8)
  assert(levels.every(q=>q.x===levels[0].x&&q.z===levels[0].z))
  const [left,right]=[levels[1].ears,levels[3].ears]
  console.log('Facing across the bay, swell RMS by ear',left,right)
  assert(left[0]>left[1]*1.02&&right[1]>right[0]*1.02)
  await page.evaluate(()=>{
    studio.eye.yaw=studio.camp.seat.yaw;studio.eye.pitch=-.298
  })
  await weather('rain')
  await wait(()=>studio.weather.rain>.98&&studio.weather.fire===0&&studio.soundState().camp.gain===0)
  const beforeLight=await page.evaluate(()=>studio.soundState().cracks)
  await press('e')
  assert.equal(await page.evaluate(()=>studio.weather.fire),0)
  assert.match(await page.locator('#hint').innerText(),/Wait for the rain/)
  await shot('campRain')
  const cold=await warmth()
  assert(cold<lit*.08)
  await weather('cloud',true)
  assert.equal(await page.evaluate(()=>studio.weather.fire),0)
  await weather('mist',true)
  assert.equal(await page.evaluate(()=>studio.weather.fire),0)
  await wait(()=>studio.interaction()?.id==='rekindle')
  assert.equal(await page.evaluate(()=>studio.soundState().cracks),beforeLight,'pops while logs are wet')
  await press('e')
  await wait(()=>studio.weather.fire===1&&studio.soundState().camp.gain>.4)
  assert(await page.evaluate(()=>studio.soundState().cracks)>beforeLight,'missing kindling sound')
  assert.equal(await page.evaluate(()=>studio.game.seat.id),'camp')
  assert.equal(await page.evaluate(()=>studio.interaction()),null)
  await weather('rain',true)
  assert.equal(await page.evaluate(()=>studio.weather.fire),0)
  await weather('clear')
  await wait(()=>studio.interaction()?.id==='rekindle')
  await page.evaluate(()=>{for(let i=0;i<140;i++)studio.advanceWeather(.125)})
  await wait(()=>studio.weather.fire===1&&studio.soundState().camp.gain>.4)
  assert((await warmth())>lit*.36)
  assert.equal(await page.evaluate(()=>studio.game.clock),1870)
  const [file]=await Promise.all([page.waitForEvent('download',{timeout:13000}),press('o')])
  const name=file.suggestedFilename()
  assert(/\.(webm|mp4)$/.test(name),'expected a sound card, got '+name)
  const bytes=fs.readFileSync(await file.path())
  const hashes=await page.evaluate(()=>frameHashes)
  assert(hashes.length>=17&&new Set(hashes).size===1,'camera moved inside the saved image')
  const playback=await page.evaluate(async({data,type})=>{
    const raw=Uint8Array.from(atob(data),b=>b.charCodeAt(0))
    const video=document.createElement('video')
    const url=URL.createObjectURL(new Blob([raw],{type}))
    video.muted=true;video.src=url;video.playbackRate=4
    const ctx=ears[0].p.context
    const clip=await ctx.decodeAudioData(raw.buffer)
    const x=clip.getChannelData(0),rms=Math.sqrt(x.reduce((a,b)=>a+b*b,0)/x.length)
    await new Promise((resolve,reject)=>{
      video.onloadeddata=resolve;video.onerror=()=>reject(Error('video decode failed'))
      if(video.readyState>=2)resolve()
    })
    const width=video.videoWidth,height=video.videoHeight
    const paper=document.createElement('canvas')
    paper.width=64;paper.height=36
    const g=paper.getContext('2d',{willReadFrequently:true})
    const pixels=()=>{g.drawImage(video,0,0,64,36);return g.getImageData(0,0,64,36).data}
    const samples=[]
    function frame(_,meta){
      samples.push({pixels:pixels(),t:meta.mediaTime})
      if(!video.ended)video.requestVideoFrameCallback(frame)
    }
    video.requestVideoFrameCallback(frame)
    await video.play()
    await new Promise((resolve,reject)=>{
      video.onended=resolve
      setTimeout(()=>reject(Error('card failed to finish playing')),6500)
    })
    const first=samples[0].pixels
    const diff=Math.max(...samples.map(({pixels})=>first.reduce((sum,v,i)=>sum+Math.abs(v-pixels[i]),0)/first.length))
    const shown=samples.at(-1).t-samples[0].t
    const values=samples.map(s=>Math.round(s.pixels.reduce((a,b,i)=>a+(i%4===0?b:0),0)*4/first.length))
    URL.revokeObjectURL(url)
    return {width,height,diff,shown,values,seconds:clip.duration,tracks:clip.numberOfChannels,rms}
  },{data:bytes.toString('base64'),type:name.endsWith('webm')?'video/webm':'video/mp4'})
  console.log('Downloaded postcard',bytes.length,'bytes',playback)
  assert(playback.seconds>5.6&&playback.seconds<6.65&&playback.rms>.0002)
  // Allow video quantization, but reject blank frames, colour drift or a
  // frozen decoder. Uncompressed images above must be bit-for-bit equal.
  assert(playback.width>320&&playback.height>180&&playback.diff<6&&playback.shown>4.4)
  assert(Math.max(...playback.values)-Math.min(...playback.values)<=3)
  assert(playback.values.every(v=>v>20))
  assert.equal(playback.tracks,2)
  await press('Space')
  await page.evaluate(()=>studio.sit(studio.seats.find(p=>p.id==='tea'),true))
  assert.equal(await page.evaluate(()=>studio.interaction()?.id),'tea')
  await press('c');assert((await page.locator('#hint').innerText()).includes('Plum blossom'))
  await press('e')
  await wait(()=>studio.actors.folk[0].serving?.reach>.93)
  await shot('teaService')
  await wait(()=>!studio.actors.folk[0].serving)
  await shot('teaCup')
  await weather('rain',true)
  await weather('cloud',true)
  await page.reload()
  await wait(()=>window.studio)
  const settings=await page.evaluate(()=>[studio.prefs.cup,studio.weather.mode,studio.weather.fire,studio.game.memory.id])
  assert.deepEqual(settings,[1,'cloud',0,'tea'])
  console.log('Rain, shelter, relighting, stereo direction, tea service and local recall OK')
}).catch(e=>{console.error(e);process.exitCode=1})

// Read-only tap from the game's own AudioNodes. Worklet blocks come from
// the audio rendering clock, so a short transient between frames is not lost.
// No microphone, browser capture permission or system mixer is involved.
const assert=require('node:assert/strict')
async function tap(page,channels=['out']){
  await page.waitForFunction(()=>studio.soundMix()?.out.context.state==='running',null,{timeout:6000})
  const rate=await page.evaluate(async names=>{
    const mix=studio.soundMix(),ctx=mix.out.context
    const module='data:text/javascript;charset=utf-8,'+encodeURIComponent(`
      class Probe extends AudioWorkletProcessor{
        constructor(){
          super()
          this.offset=0
          this.sequence=0
          this.data=new Float32Array(4096)
        }
        process(inputs){
          const samples=inputs[0],l=samples[0],r=samples[1]||l,reference=inputs[1][0]
          if(!l||!reference){
            this.port.postMessage({fault:'no input',at:currentFrame})
            return true
          }
          for(let i=0;i<l.length;i++){
            const stamp=reference[i]*65536
            if(this.next!==undefined&&this.next!==stamp){
              this.port.postMessage({fault:'lost samples',expected:this.next,stamp})
            }
            this.next=stamp===65536?1:stamp+1
            this.data[this.offset++]=l[i]
            this.data[this.offset++]=r[i]
            if(this.offset===this.data.length){
              this.port.postMessage({sequence:this.sequence++,values:this.data},[this.data.buffer])
              this.data=new Float32Array(4096)
              this.offset=0
            }
          }
          return true
        }
      }
      registerProcessor('pcm-meter',Probe)`)
    await ctx.audioWorklet.addModule(module)
    // Chrome can repeat a currentFrame timestamp for one quantum, then
    // catch up on the next, even when all rendered samples are present.
    // Count actual frames on an independent input with no speaker route.
    const counter=ctx.createBufferSource()
    counter.buffer=ctx.createBuffer(1,65536,ctx.sampleRate)
    const frames=counter.buffer.getChannelData(0)
    for(let i=0;i<frames.length;i++)frames[i]=(i+1)/65536
    counter.loop=true
    counter.start()
    window.probes={}
    for(const name of names){
      const node=new AudioWorkletNode(ctx,'pcm-meter',{numberOfInputs:2,numberOfOutputs:0,
        channelCount:2,channelCountMode:'explicit'})
      const q=window.probes[name]={node,parts:[],armed:false,faults:[]}
      node.onprocessorerror=()=>q.faults.push({fault:'processor error'})
      node.port.onmessage=({data})=>{
        if(!q.armed)return
        if(data.fault)q.faults.push(data)
        else q.parts.push(data)
      }
      mix[name].connect(node)
      counter.connect(node,0,1)
    }
    return ctx.sampleRate
  },channels)
  const begin=()=>page.evaluate(()=>{
    for(const q of Object.values(window.probes)){
      q.parts=[];q.faults=[];q.armed=true
    }
    return studio.soundMix().out.context.currentTime
  })
  const end=async()=>{
    const data=await page.evaluate(()=>{
      const recordings={}
      for(const [name,q] of Object.entries(window.probes)){
        q.armed=false
        if(q.faults.length)throw Error(name+' PCM faults '+JSON.stringify(q.faults.slice(0,5)))
        let next=q.parts[0]?.sequence,count=0
        for(const {sequence,values} of q.parts){
          if(sequence!==next++)throw Error('Lost PCM block on '+name+' at '+sequence)
          count+=values.length
        }
        const all=new Float32Array(count)
        let at=0
        for(const {values} of q.parts){all.set(values,at);at+=values.length}
        const bytes=new Uint8Array(all.buffer)
        let raw=''
        for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
        recordings[name]=btoa(raw)
        q.parts=[]
      }
      return recordings
    })
    const out={}
    for(const name of channels){
      const bytes=Buffer.from(data[name],'base64')
      assert(bytes.length>0,'No rendered samples on '+name)
      out[name]=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
    }
    return out
  }
  const capture=async(ms,action)=>{
    const start=await begin()
    if(action)await action()
    await page.waitForFunction(end=>studio.soundMix().out.context.currentTime>=end,
      start+ms/1000,{timeout:ms+6000})
    return end()
  }
  return {rate,begin,end,capture}
}
function analyse(pcm){
  assert(pcm.length>=2&&pcm.length%2===0)
  let left=0,right=0,peak=0,step=0
  for(let i=0;i<pcm.length;i+=2){
    const l=pcm[i],r=pcm[i+1]
    left+=l*l;right+=r*r
    peak=Math.max(peak,Math.abs(l),Math.abs(r))
    if(i)step=Math.max(step,Math.abs(l-pcm[i-2]),Math.abs(r-pcm[i-1]))
  }
  assert(Number.isFinite(left+right),'Non-finite audio samples')
  const n=pcm.length/2
  return {n,left:Math.sqrt(left/n),right:Math.sqrt(right/n),rms:Math.sqrt((left+right)/(2*n)),peak,step}
}
// Save unnormalised test evidence only when explicitly requested.
function sample(dir,name,pcm,rate){
  if(!process.env.AUDIO_SAMPLES)return
  const data=Buffer.alloc(44+pcm.length*2)
  data.write('RIFF');data.writeUInt32LE(data.length-8,4);data.write('WAVEfmt ',8)
  data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(2,22)
  data.writeUInt32LE(rate,24);data.writeUInt32LE(4*rate,28)
  data.writeUInt16LE(4,32);data.writeUInt16LE(16,34)
  data.write('data',36);data.writeUInt32LE(data.length-44,40)
  for(let i=0;i<pcm.length;i++)data.writeInt16LE(Math.round(Math.max(-1,Math.min(1,pcm[i]))*32767),44+i*2)
  require('node:fs').writeFileSync(require('node:path').join(dir,name+'.wav'),data)
}
module.exports={tap,analyse,sample}

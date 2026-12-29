// One direct audio path per pair. Only links to the host carry world state.
// No incoming channel can enable a microphone. Replacing the local sender's
// track requires an explicit user gesture in the already-admitted room.
function villageLink({online,channels,caller,description,receive,onReady,onAudio,failed,interrupted}){
  const pc=new RTCPeerConnection({iceServers:online?[{urls:'stun:stun.cloudflare.com:3478'}]:[],bundlePolicy:'max-bundle'})
  let dead=false,ready=false,negotiating=false,voice=null,timer=null,iceTimer=null,finishIce=null
  let lanes=[],paused=false
  const fail=()=>{if(!dead)failed()}
  function close(){
    if(dead)return
    dead=true
    clearTimeout(timer);finishIce?.()
    for(const d of lanes)d.close()
    pc.close()
  }
  function connected(){
    if(dead||pc.connectionState!=='connected'||!lanes.every(d=>d.readyState==='open'))return
    clearTimeout(timer)
    if(paused){paused=false;interrupted(false)}
    if(!ready){ready=true;onReady()}
  }
  pc.onconnectionstatechange=()=>{
    if(dead)return
    if(pc.connectionState==='connected')connected()
    else if(['failed','closed'].includes(pc.connectionState))fail()
    else if(pc.connectionState==='disconnected'&&!paused){
      paused=true;interrupted(true);timer=setTimeout(fail,5000)
    }
  }
  pc.ontrack=e=>{
    if(!dead&&e.track.kind==='audio')onAudio(e.track)
  }
  // Use fixed negotiated channels. Unordered poses cannot delay a seat claim.
  if(channels)for(const fast of [false,true]){
    const data=pc.createDataChannel(fast?'walk':'visit',fast?
      {negotiated:true,id:2,ordered:false,maxRetransmits:0}:{negotiated:true,id:0})
    let traffic=0,bytes=0,since=0
    data.onopen=connected
    data.onclose=fail
    data.onerror=fail
    data.onmessage=e=>{
      if(dead||typeof e.data!=='string')return
      const now=performance.now()
      if(now-since>=1000){traffic=0;bytes=0;since=now}
      if(e.data.length>24576||++traffic>100||(bytes+=e.data.length)>220000){fail();return}
      let packet
      try{packet=JSON.parse(e.data)}catch{return}
      if(Array.isArray(packet)&&packet.length<=16)receive(packet,fast)
    }
    lanes.push(data)
  }
  function send(message,fast=false){
    const target=lanes[fast?1:0]
    if(dead||target?.readyState!=='open')return false
    if(target.bufferedAmount>(fast?12000:96000)){
      if(!fast)fail()
      return false
    }
    const data=JSON.stringify(message)
    if(data.length>24576)return false
    target.send(data)
    return true
  }
  async function local(){
    await pc.setLocalDescription()
    if(dead)return
    if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
      finishIce=()=>{
        clearTimeout(iceTimer)
        pc.onicegatheringstatechange=null;finishIce=null;resolve()
      }
      pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')finishIce?.()}
      iceTimer=setTimeout(finishIce,online?3900:1400)
    })
    if(!dead)description(pc.localDescription.sdp)
  }
  async function start(){
    if(dead||!caller||voice)return
    try{
      voice=pc.addTransceiver('audio',{direction:'sendrecv'})
      await local()
    }catch{fail()}
  }
  async function accept(sdp){
    if(dead||negotiating||pc.remoteDescription||typeof sdp!=='string'||sdp.length>15000||!sdp.startsWith('v=0'))return
    if((sdp.match(/^m=audio /gm)||[]).length!==1||/^m=video /m.test(sdp)||
      (sdp.match(/^m=application /gm)||[]).length!==(channels?1:0))return fail()
    negotiating=true
    try{
      await pc.setRemoteDescription({type:caller?'answer':'offer',sdp})
      if(!caller&&!dead){
        voice=pc.getTransceivers().find(t=>t.receiver.track.kind==='audio')
        voice.direction='sendrecv'
        await local()
      }
    }catch{fail()}
  }
  return {
    start,accept,close,send,
    get ready(){return ready&&!dead&&!paused},
    async transmit(track){
      if(dead||!voice)return
      await voice.sender.replaceTrack(track)
    }
  }
}

function voiceMix(){
  const sources=new Map()
  let ctx,output,mic
  const levels={micGain:1,voiceVolume:1}
  function enable(){
    if(!ctx){
      const Audio=window.AudioContext||window.webkitAudioContext
      if(!Audio)return
      try{
        ctx=new Audio()
        output=ctx.createDynamicsCompressor()
        output.threshold.value=-13;output.knee.value=14;output.ratio.value=4
        output.connect(ctx.destination)
      }catch{ctx=null;return}
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }
  function setLevel(key,value){
    levels[key]=value
    if(key==='micGain'&&mic)mic.gain.gain.setTargetAtTime(value,ctx.currentTime,.018)
  }
  function capture(stream){
    const input=ctx.createMediaStreamSource(stream),gain=ctx.createGain(),meter=ctx.createAnalyser()
    const guard=ctx.createDynamicsCompressor(),sender=ctx.createMediaStreamDestination()
    meter.fftSize=1024
    gain.gain.value=levels.micGain
    guard.threshold.value=-4;guard.knee.value=5;guard.ratio.value=12
    guard.attack.value=.002;guard.release.value=.13
    // No sidetone. Only the processed, limited track goes to WebRTC.
    input.connect(gain).connect(meter).connect(guard).connect(sender)
    mic={input,gain,meter,guard,track:sender.stream.getAudioTracks()[0],samples:new Float32Array(meter.fftSize)}
    return mic.track
  }
  function peak(){
    if(!mic)return 0
    mic.meter.getFloatTimeDomainData(mic.samples)
    let value=0
    for(const sample of mic.samples)value=Math.max(value,Math.abs(sample))
    return value
  }
  function stopMic(){
    if(!mic)return
    mic.track.stop()
    mic.input.disconnect();mic.gain.disconnect();mic.meter.disconnect();mic.guard.disconnect()
    mic=null
  }
  function forget(id){
    const item=sources.get(id)
    if(!item)return
    item.player.pause();item.player.srcObject=null
    item.input.disconnect();item.pan.node.disconnect();item.vol.disconnect()
    sources.delete(id)
  }
  function listen(id,track){
    forget(id)
    if(!ctx)return
    const stream=new MediaStream([track])
    // Chrome starts remote playout on attachment. The muted element never
    // produces a second audible copy or feeds the game's postcard recorder.
    const player=document.createElement('audio')
    player.muted=true;player.autoplay=true;player.srcObject=stream
    player.play().catch(()=>{})
    const input=ctx.createMediaStreamSource(stream),pan=spatialPanner(ctx),vol=ctx.createGain()
    vol.gain.value=0
    input.connect(pan.node);pan.node.connect(vol);vol.connect(output)
    sources.set(id,{input,player,pan,vol})
  }
  function place(id,point,space,amount){
    const item=sources.get(id)
    if(!item)return
    let gain=amount*levels.voiceVolume
    if(space&&point){
      const dx=point[0]-eye.x,dy=point[1]+1.5-eye.y,dz=point[2]-eye.z
      const d=Math.max(.001,Math.hypot(dx,dy,dz))
      item.pan.place(d<.08?{right:0,up:0,ahead:1,pan:0}:earDirection(dx,dy,dz,d))
      const blocked=amount>0&&d<24&&acousticCover(dx,dy,dz,d)>0
      gain*=RoomRules.voiceGain(space,d,blocked)
    }else item.pan.place({right:0,up:0,ahead:1,pan:0})
    item.vol.gain.setTargetAtTime(gain,ctx.currentTime,.04)
  }
  function close(){
    for(const key of sources.keys())forget(key)
    ctx?.close().catch(()=>{});ctx=null
  }
  return {enable,listen,place,forget,close,levels,setLevel,capture,stopMic,peak}
}

// An invitation authenticates the host public key. Each guest gets a separate
// Web Crypto session. Only the encrypted knock and WebRTC setup use this path.
// The public beta mailbox is transient (MQTT 3.1.1, clean session, QoS 0,
// no retained publications). A local visit uses only BroadcastChannel.
const Invitations=(()=>{
  const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true})
  const fresh=n=>crypto.getRandomValues(new Uint8Array(n))
  const pack=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
  const unpack=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
  const randomId=()=>pack(fresh(16))
  const parse=hash=>{
    if(typeof hash!=='string'||hash.length!==129)return null
    const match=/^#walk-1([ot])\.([\w-]{32})\.([\w-]{87})$/.exec(hash)
    if(!match)return null
    const [,mode,salt,owner]=match
    const raw=unpack(owner)
    if(raw[0]!==4||pack(raw)!==owner)return null
    return {mode:mode==='t'?'device':'online',salt,owner}
  }
  const curve={name:'ECDH',namedCurve:'P-256'}
  async function session(keys,other,secret){
    const api=crypto.subtle
    const publicKey=await api.importKey('raw',unpack(other),curve,false,[])
    const shared=await api.deriveBits({name:'ECDH',public:publicKey},keys.privateKey,256)
    const base=await api.importKey('raw',shared,'HKDF',false,['deriveKey'])
    return api.deriveKey({name:'HKDF',hash:'SHA-256',salt:unpack(secret),info:enc.encode('afterglow/p1/invitations/v1')},
      base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  }

  // This small transport accepts a single subscribed topic. Limit both frame
  // and accumulated sizes before decoding untrusted public broker traffic.
  function mailbox(topic,receive,status){
    const addr='wss://broker.emqx.io:8084/mqtt'
    const field=s=>{const b=enc.encode(s);return [b.length>>8,b.length&255,...b]}
    const name=field(topic)
    let ws,queued=new Uint8Array(),ping,retry,closed=false,ready=false,retries=0,alarm,last=0
    function send(type,parts){
      if(ws?.readyState!==1||ws.bufferedAmount>64000)return
      const bytes=[type]
      let n=parts.length
      do{bytes.push(n%128+(n>=128?128:0));n>>=7}while(n)
      ws.send(Uint8Array.from([...bytes,...parts]))
    }
    function handle(type,data){
      if(type===32&&data.length===2&&data[1]===0){
        send(130,[0,1,...name,0])
      }else if(type===144&&data.length===3&&data[0]===0&&data[1]===1&&data[2]===0){
        clearTimeout(alarm);retries=0;ready=true;status(true)
      }else if(type===48&&ready&&data.length>name.length&&name.every((v,i)=>data[i]===v)){
        receive(dec.decode(data.subarray(name.length)))
      }else if(type!==208&&type!==49)throw Error('Unexpected packet')
    }
    function read(buffer){
      if(!(buffer instanceof ArrayBuffer)||buffer.byteLength+queued.length>65536)throw Error('Frame too long')
      const all=new Uint8Array(queued.length+buffer.byteLength)
      all.set(queued);all.set(new Uint8Array(buffer),queued.length)
      let ptr=0
      while(ptr+1<all.length){
        const type=all[ptr]
        let at=ptr+1,length=0,k=1
        for(;;){
          if(at>=all.length){queued=all.slice(ptr);return}
          const byte=all[at++]
          length+=k*(byte&127)
          if(length>24576||k>16384)throw Error('Packet too long')
          if(byte<128)break
          k*=128
        }
        if(at+length>all.length)break
        handle(type,all.subarray(at,at+length));ptr=at+length
      }
      queued=all.slice(ptr)
    }
    function start(){
      if(closed)return
      queued=new Uint8Array()
      const socket=ws=new WebSocket(addr,'mqtt')
      socket.binaryType='arraybuffer'
      alarm=setTimeout(()=>socket.close(),10000)
      socket.onopen=()=>{
        if(closed||ws!==socket)return
        last=Date.now()
        send(16,[...field('MQTT'),4,2,0,45,...field('ag'+pack(fresh(12)))])
        ping=setInterval(()=>{
          if(Date.now()-last>44000)socket.close()
          else send(192,[])
        },18000)
      }
      socket.onmessage=e=>{
        if(closed||ws!==socket)return
        last=Date.now()
        try{read(e.data)}catch{socket.close()}
      }
      socket.onclose=()=>{
        if(ws!==socket)return
        clearInterval(ping);clearTimeout(alarm)
        ready=false
        if(closed)return
        status(false)
        retry=setTimeout(start,Math.min(30000,1100*2**Math.min(retries++,5)))
      }
    }
    start()
    return {
      post:s=>{if(ready)send(48,[...name,...enc.encode(s)])},
      close(){closed=true;clearTimeout(retry);clearInterval(ping);clearTimeout(alarm);ws?.close()}
    }
  }

  async function open(mode,invitation,accept,status){
    const host=!invitation
    const keys=await crypto.subtle.generateKey(curve,false,['deriveBits'])
    const here=pack(await crypto.subtle.exportKey('raw',keys.publicKey))
    const root=host?{mode,owner:here,salt:pack(fresh(24))}:invitation
    const fragment='#walk-1'+(root.mode==='device'?'t':'o')+'.'+root.salt+'.'+root.owner
    const topic='afterglow/p1/'+pack(await crypto.subtle.digest('SHA-256',enc.encode(fragment)))
    const cache=new Map(),seen=new Set()
    const associated=side=>enc.encode(topic+'/'+(side?'host':'guest'))
    const getKey=async peer=>{
      if(cache.has(peer))return cache.get(peer)
      const p=session(keys,host?peer:root.owner,root.salt)
      if(cache.size>=32)cache.delete(cache.keys().next().value)
      cache.set(peer,p)
      return p
    }
    if(!host)await getKey(here)
    let closed=false,remote=null,local=null,used=0,since=0,busy=0
    async function receive(message){
      if(closed||typeof message!=='string'||message.length>23100||busy>=8)return
      const now=performance.now()
      if(now-since>=1000){used=0;since=now}
      if(used>=40)return
      const [side,peer,nonce,data,extra]=message.split('.')
      if(side!==(host?'g':'h')||extra!==undefined||!data||!/^[-\w]{87}$/.test(peer)||
        !/^[-\w]{16}$/.test(nonce)||(!host&&peer!==here)||seen.has(nonce))return
      busy++;used++
      try{
        const key=await getKey(peer)
        const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:unpack(nonce),additionalData:associated(!host)},key,unpack(data))
        if(closed||seen.has(nonce))return
        if(seen.size>1024)seen.delete(seen.values().next().value)
        seen.add(nonce)
        const signal=JSON.parse(dec.decode(raw))
        if(signal&&Array.isArray(signal)&&signal.length<=6)accept(peer,signal)
      }catch{/* A public mailbox may contain unrelated or invalid envelopes. */}
      finally{busy--}
    }
    if(root.mode==='device'){
      local=new BroadcastChannel(topic)
      local.onmessage=e=>receive(e.data)
      queueMicrotask(()=>status(true))
    }else remote=mailbox(topic,receive,status)
    return {
      fragment,here,
      async send(peer,signal){
        if(closed)return
        const bytes=enc.encode(JSON.stringify(signal))
        if(bytes.length>16384)throw Error('Oversized signal')
        const iv=fresh(12)
        const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:associated(host)},await getKey(peer),bytes)
        if(closed)return
        const s=[host?'h':'g',peer,pack(iv),pack(data)].join('.')
        local?.postMessage(s);remote?.post(s)
      },
      close(){closed=true;local?.close();remote?.close();cache.clear();seen.clear()}
    }
  }
  return {randomId,parse,open}
})()
if(typeof module==='object'&&module.exports)module.exports=Invitations

// The host assigns every seat and member id. An invitation proves only that
// someone can ask to enter. Reservations use the same limit as admitted guests.
const RoomRules=(()=>{
  const name=s=>typeof s==='string'?Array.from(s.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._\-]/gu,'').trim()).slice(0,18).join(''):''
  const memberId=n=>Number.isSafeInteger(n)&&n>=0&&n<1e7
  const token=x=>typeof x==='string'&&/^[\w-]{22}$/.test(x)
  function door(now=()=>performance.now()){
    let serial=0
    const pending=new Map(),reserved=new Map(),spent=new Set()
    const open=()=>reserved.size<3
    function sweep(reject){
      const t=now()
      for(const [key,p] of pending)if(p.until<=t){pending.delete(key);reject(p,'expired')}
      for(const p of reserved.values())if(p.until<=t)reject(p,'late')
    }
    function knock(key,ticket,raw,look,code){
      const nick=name(raw)
      if(!nick||!token(ticket)||!walkLooks.valid(look)||typeof code!=='string'||!/^\d{4}$/.test(code))return 'invalid'
      if(pending.get(key)?.ticket===ticket)return 'waiting'
      if(spent.has(ticket)||pending.has(key)||[...reserved.values()].some(p=>p.key===key))return 'repeat'
      if(!open()||pending.size>=8)return 'full'
      if(spent.size>=512)return 'expired'
      spent.add(ticket)
      pending.set(key,{key,ticket,name:nick,look:look.slice(),code,until:now()+120000})
      return 'new'
    }
    function take(p){
      if(pending.get(p.key)!==p||p.until<=now()||!open())return null
      pending.delete(p.key)
      let spot=1
      while([...reserved.values()].some(p=>p.spot===spot))spot++
      Object.assign(p,{id:++serial,spot,until:now()+15000})
      reserved.set(p.id,p)
      return p
    }
    function admit(p){
      if(reserved.get(p.id)!==p||now()>=p.until||p.until===Infinity)return false
      p.until=Infinity
      return true
    }
    function remove(p){
      if(pending.get(p.key)===p)pending.delete(p.key)
      if(reserved.get(p.id)===p)reserved.delete(p.id)
    }
    return {pending,reserved,open,sweep,knock,take,admit,remove,rotate:()=>spent.clear()}
  }
  function chooseSeat(walkers,id,seat,count,order){
    if(!walkers.has(id)||walkers.get(id).seat||!Number.isInteger(count)||count<1||count>4)return null
    for(const n of order){
      if(!Number.isInteger(n)||n<0||n>=count)continue
      if([...walkers.values()].some(p=>p.seat?.[0]===seat&&p.seat[1]===n))continue
      return [seat,n]
    }
    return null
  }
  // Speech is still a conversation at opposite ends of the island. A wall
  // can use one decibel of the same four-decibel budget, never more.
  function voiceGain(spatial,distance,obstructed){
    if(!spatial)return 1
    const t=Math.min(1,Math.max(0,(distance-2)/22))
    const db=Math.min(4,4*t*t*(3-2*t)+(obstructed?1:0))
    return 10**(-db/20)
  }
  return {name,memberId,token,door,chooseSeat,voiceGain}
})()
if(typeof module==='object'&&module.exports)module.exports=RoomRules

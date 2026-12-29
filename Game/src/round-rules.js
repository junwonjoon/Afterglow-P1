// The host samples admitted peers on a single clock, in milliseconds.
const VillagePlay=(()=>{
  const kinds=['freeze','hide','tag']
  const limit=(lo,x,hi)=>Math.max(lo,Math.min(x,hi))
  const flat=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
  const sane=n=>Number.isFinite(n)&&Math.abs(n)<10000
  const newGrace=rtt=>limit(160,140+rtt/2,260)
  const protection=3000
  const maxRewind=140
  const maxGap=220
  function start({id,mode,party,ready,host,leader,now=0,rtt=0,visible,hideSeconds=25}){
    if(![25,40].includes(hideSeconds)||!Number.isSafeInteger(id)||id<1||!kinds.includes(mode)||!Array.isArray(party)||!Array.isArray(ready)||
      party.length<2||party.length>4||new Set(party).size!==party.length||
      !party.every(p=>Number.isSafeInteger(p)&&p>=0&&ready.includes(p))||
      !party.includes(host)||!party.includes(leader)||!Number.isFinite(rtt)||!(rtt>=0&&rtt<=240)||!Number.isFinite(now))return null
    const live=new Set(party),found=new Set(),history=new Map(),lastInput=new Map()
    const role={leader,guard:now}
    const seekAt=now+hideSeconds*1000,until=now+({hide:hideSeconds+90,tag:75,freeze:90})[mode]*1000
    const grace=newGrace(rtt)
    let over='',current=null,sequence=0,pending=null
    function end(reason){
      if(over)return
      over=reason;live.clear();history.clear();found.clear();lastInput.clear();current=null;pending=null
    }
    function playing(t){
      if(!Number.isFinite(t))return false
      if(t>=until)end('time')
      return !over&&Number.isFinite(t)&&t>=now
    }
    function leave(member){
      if(!live.delete(member))return
      if(pending?.to===member||pending?.from===member)pending=null
      history.delete(member);found.delete(member);lastInput.delete(member)
      if(member===host||member===role.leader||live.size<2)end('walk')
      else if(mode==='hide'&&found.size===live.size-1)end('together')
    }
    function beginStop(t,at,duration){
      if(mode!=='freeze'||!playing(t)||at<t+1000||at>t+4000||duration<900||duration>2900||
        !Number.isFinite(at+duration)||current&&current.end>t)return null
      current={serial:++sequence,start:at,end:at+duration,base:new Map(),slipped:new Set(),uncertain:new Set(),ack:new Set([host])}
      return {serial:sequence,start:at,end:at+duration,grace}
    }
    function acknowledge(who,serial,t){
      if(!current||serial!==current.serial||!live.has(who)||!playing(t)||t>current.start-100)return false
      current.ack.add(who);return true
    }
    function pose(who,s,arrival){
      if(!playing(arrival)||!live.has(who)||!s||s.round!==id||
        (s.yaw!==undefined&&!sane(s.yaw))||(s.pitch!==undefined&&(!sane(s.pitch)||Math.abs(s.pitch)>Math.PI/2))||
        ![s.x,s.z,s.y].every(sane)||!Number.isSafeInteger(s.n)||s.n<0||
        !Number.isFinite(s.t)||s.t<now||arrival-s.t>maxGap||s.t-arrival>25)return 'discard'
      const list=history.get(who)||[],prev=list.at(-1)
      if(prev&&(s.n<=prev.n||s.t<=prev.t||flat(prev,s)>.15+5.2*(s.t-prev.t)/1000||Math.abs(s.y-prev.y)>.25+11*(s.t-prev.t)/1000))return 'discard'
      list.push({x:s.x,y:s.y,z:s.z,n:s.n,t:s.t,yaw:s.yaw,pitch:s.pitch})
      if(list.length>24)list.shift()
      history.set(who,list)
      if(mode!=='freeze'||!current)return 'accepted'
      const trigger=current.start+grace
      if(s.t<trigger||s.t>=current.end||current.slipped.has(who))return 'accepted'
      if(!Array.from(live).every(id=>current.ack.has(id))||s.t-trigger>maxGap&&!current.base.has(who)||prev&&s.t-prev.t>maxGap)current.uncertain.add(who)
      if(current.uncertain.has(who))return 'uncertain'
      if(!current.base.has(who))current.base.set(who,list.at(-1))
      const anchor=current.base.get(who)
      if(flat(anchor,s)>.22){
        current.slipped.add(who)
        return 'one-step'
      }
      return 'accepted'
    }
    function sample(who,t){
      const list=history.get(who)||[]
      const a=list.findLast(p=>p.t<=t),b=list.find(p=>p.t>=t)
      if(!a||!b||b.t-a.t>maxGap)return null
      const f=a===b?0:(t-a.t)/(b.t-a.t)
      const at={x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f}
      // Each historical pose carries its own direction, including the
      // new leader after a tag. Interpolate across the ±pi seam.
      if(sane(a.yaw)&&sane(b.yaw)&&sane(a.pitch)&&sane(b.pitch)){
        const turn=b.yaw-a.yaw
        at.yaw=a.yaw+f*Math.atan2(Math.sin(turn),Math.cos(turn))
        at.pitch=a.pitch+f*(b.pitch-a.pitch)
      }
      return at
    }
    function admissible(from,action,t){
      if(!playing(t)||!action||action.round!==id||from!==role.leader||mode==='freeze'||
        !live.has(action.to)||from===action.to||found.has(action.to)||
        !Number.isSafeInteger(action.n)||action.n<=(lastInput.get(from)??-1)||
        !Number.isFinite(action.t)||action.t>t||t-action.t>maxRewind)return false
      return action.t>=(mode==='hide'?seekAt+550:role.guard)
    }
    // An unordered pose often arrives just after a reliable action. Hold
    // exactly one claim, expiring 140ms after the press, not after receipt.
    function enqueue(from,action,t){
      if(pending||!admissible(from,action,t))return false
      pending={from,to:action.to,n:action.n,t:action.t,round:id}
      return true
    }
    function resolve(t){
      if(!playing(t)||!pending||t<pending.t)return null
      const {from,to}=pending
      const ready=p=>(history.get(p)?.at(-1)?.t??-1)>=pending.t
      if(t-pending.t<maxRewind&&(!ready(from)||!ready(to)))return null
      const action=pending
      pending=null
      return {from,to,ok:request(from,action,t)}
    }
    function request(from,action,t){
      if(!admissible(from,action,t))return false
      lastInput.set(from,action.n)
      const seek=mode==='hide'
      // Demand samples bracketing the same instant from both players.
      // No extrapolation through a wall or a missing update.
      const pairAt=time=>{
        const a=sample(from,time),b=sample(action.to,time)
        if(!a||!b||Math.abs(a.y-b.y)>(seek?4.7:.88))return false
        return Math.hypot(a.x-b.x,a.z-b.z,a.y-b.y)<=(seek?12:1.25)&&visible?.(a,b,time,from,action.to)===true
      }
      if(!pairAt(action.t))return false
      if(seek){
        for(let i=1;i<=11;i++)if(!pairAt(action.t-i*50))return false
        found.add(action.to)
        if(found.size===live.size-1)end('together')
      }else{
        role.leader=action.to;role.guard=t+protection
      }
      return true
    }
    return {pose,request,enqueue,resolve,leave,beginStop,acknowledge,playing,grace,
      get until(){return until},get size(){return live.size},get over(){return over},get leader(){return role.leader}}
  }
  return {start,newGrace,maxRewind,maxGap,protection}
})()
if(typeof module!=='undefined')module.exports=VillagePlay

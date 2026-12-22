// A late GPU answer, hidden tab or several glimpses must not spend the first
// sighting. Samples use the walk clock, independently of lighting and frame rate.
const {check}=require('./layout.cjs')
check(String.raw`
{
  game.phase='walking';game.hidden=false;game.fixed=true
  const site={x:143,z:356,h:2.7,d:120,ux:1,uz:0,span:.74,speed:6.25}
  const splash=[]
  audio={splash:(pos,power)=>splash.push(power)}
  const begin=()=>{
    beginSeaWatch();startLeap(site)
    const e=pod.jump
    e.t=-.55
    return e
  }
  const sample=(e,at,clear=true)=>{
    pod.seconds=at
    confirmSeaView(e,pod.serial,at,clear)
  }
  const e=begin()
  for(const t of [0,.09,.18,.27,.339])sample(e,t)
  seaWatch(.001)
  assert.equal(pod.seen,0)
  sample(e,.34)
  seaWatch(.001)
  assert.equal(pod.seen,1)
  assert(pod.coastDue&&pod.coastAt-pod.seconds===56)
  assert(pod.next-pod.seconds>=487&&pod.next-pod.seconds<=610)
  seaWatch(.01)
  assert.equal(pod.seen,1)
  for(const mode of ['blocked','turn','sleep','menu','gpu']){
    const event=begin(),serial=pod.serial
    for(const t of [0,.09,.18,.27])sample(event,t)
    if(mode==='blocked')sample(event,.33,false)
    if(mode==='turn'||mode==='menu'){
      interruptSeaWatch()
      confirmSeaView(event,serial,.36,true)
    }
    if(mode==='sleep')seaWatch(1.7)
    if(mode==='gpu')pod.seconds=.57
    sample(event,.6);sample(event,.68)
    seaWatch(.01)
    assert.equal(pod.seen,0,mode)
    assert(event.visible<.1,mode)
    while(pod.jump)seaWatch(.08)
    assert(pod.testAt>pod.seconds&&pod.next<=pod.seconds+1.74,'retry due after a miss')
  }
  const before=begin(),old=pod.serial,after=begin()
  for(const t of [0,.09,.18,.27,.36])confirmSeaView(before,old,t,true)
  assert.equal(after.visible,0)
  for(const d of [31,88,89,300]){
    const event=begin();event.d=d
    for(const t of [0,.1,.2,.3,.4])sample(event,t)
    seaWatch(.01)
    assert.equal(pod.coastDue,d>88)
    while(pod.jump)seaWatch(.08)
    assert.equal(pod.seen,1)
  }
  console.log('340 ms sighting, occlusion, retry, late readback, 88 m boundary and long stays OK')
}
`,false)

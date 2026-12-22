// Run in a fresh Chrome profile. Browser automation normally emulates focus,
// which can leave hidden tabs reporting themselves as visible.
const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os')
const path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const {setTimeout:wait}=require('node:timers/promises')
const binary=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'afterglow-test-'))
const child=spawn(binary,['--headless','--no-first-run','--no-default-browser-check','--disable-background-networking',
  '--remote-debugging-pipe','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']})
let id=0,buffer=''
const awaiting=new Map()
child.stdio[4].setEncoding('utf8')
child.stdio[4].on('data',data=>{
  buffer+=data
  for(let pos;(pos=buffer.indexOf('\0'))>=0;){
    const message=JSON.parse(buffer.slice(0,pos));buffer=buffer.slice(pos+1)
    const promise=awaiting.get(message.id)
    if(!promise)continue
    awaiting.delete(message.id)
    if(message.error)promise.reject(Error(message.error.message))
    else promise.resolve(message.result)
  }
})
function send(method,params={},sessionId){
  return new Promise((resolve,reject)=>{
    const packet=JSON.stringify({id:++id,method,params,sessionId})
    awaiting.set(id,{resolve,reject})
    child.stdio[3].write(packet+'\0')
  })
}
async function main(){
  const {targetInfos}=await send('Target.getTargets')
  const {targetId}=targetInfos.find(t=>t.type==='page'&&t.url==='about:blank')||await send('Target.createTarget',{url:'about:blank'})
  const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true})
  const run=async expression=>{
    const data=await send('Runtime.evaluate',{expression,returnByValue:true,userGesture:true},sessionId)
    if(data.exceptionDetails)throw Error(data.exceptionDetails.exception?.description||'script failed')
    return data.result.value
  }
  await send('Page.navigate',{url:pathToFileURL(path.resolve(__dirname,'../index.html')).href+'#studio'},sessionId)
  let ready=false
  for(let j=0;j<70&&!ready;j++){await wait(150);ready=await run('Boolean(window.studio)')}
  assert(ready)
  await run('studio.prefs.drag=true; document.querySelector("#start").click()')
  await wait(550)
  await run('window.ac=studio.soundMix().out.context;window.changes=[];document.addEventListener("visibilitychange",()=>changes.push({hidden:document.hidden,clock:studio.game.clock,tide:studio.game.tide,frames:studio.perf.frames,keys:studio.held.size}));studio.held.add("KeyW");true')
  assert.equal(await run('ac.state'),'running')
  const blank=await send('Target.createTarget',{url:'about:blank',newWindow:false,background:false})
  await send('Target.activateTarget',{targetId:blank.targetId})
  await wait(425)
  const paused=await run('({audio:ac.state,time:ac.currentTime})')
  assert.equal(paused.audio,'suspended')
  await wait(825)
  assert.equal(await run('ac.currentTime'),paused.time,'background audio clock advanced')
  await send('Target.activateTarget',{targetId})
  await wait(340)
  const info=await run('({changes,clock:studio.game.clock,frames:studio.perf.frames,audio:ac.state,time:ac.currentTime})')
  console.log(info)
  assert.deepEqual(info.changes.map(e=>e.hidden),[true,false])
  const [a,b]=info.changes
  for(const k of ['clock','tide','frames'])assert.equal(a[k],b[k])
  assert.equal(b.keys,0)
  assert(info.frames>b.frames&&info.clock-b.clock>0&&info.clock-b.clock<.72)
  assert.equal(info.audio,'running')
  assert(info.time>paused.time,'audio clock did not restart')
  console.log('Tab switch, clear input, pause world and audio clocks, resume with no time jump OK')
}
const deadline=setTimeout(()=>{process.exitCode=1;child.kill()},23000)
child.once('exit',()=>{
  clearTimeout(deadline)
  // Only the temporary directory created by this invocation is disposable.
  fs.rmSync(profile,{recursive:true,force:true,maxRetries:3})
})
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{if(child.exitCode===null)send('Browser.close').catch(()=>{})})

// Real-time post-compressor captures. Warp between sites, never within a take.
const {run}=require('./studio.cjs')
const {tap,analyse,sample}=require('./audio-probe.cjs')
const assert=require('node:assert/strict')
const path=require('node:path'),fs=require('node:fs')
run(async(page,shot,dir)=>{
  const rows=[]
  const go=(x,z,yaw,pitch=-.08)=>page.evaluate(({x,z,yaw,pitch})=>{
    const {eye,game,settleStride,heightAt,refreshHud,stand}=studio
    if(game.seat)stand()
    const foot=heightAt(x,z)
    Object.assign(eye,{x,z,foot,y:foot+1.6,lift:1.6,yaw,pitch})
    settleStride();refreshHud(true)
  },{x,z,yaw,pitch})
  const press=k=>page.keyboard.press(k)
  const wait=fn=>page.waitForFunction(fn,null,{timeout:8000})
  const change=(age,weather='clear')=>page.evaluate(({age,weather})=>{
    const {actors,game,FIRST_STOP,trainJourney,selectWeather}=studio
    if(game.ride)game.ride=null
    Object.assign(actors.train,{pace:1,delay:0,yielding:false})
    game.age=FIRST_STOP+age
    trainJourney(game.age,actors.train)
    game.clock=1210;game.fixed=true;selectWeather(weather,true)
  },{age,weather})
  await page.evaluate(()=>{studio.prefs.drag=true})
  await page.click('#start')
  const {rate,capture}=await tap(page,['out'])
  const db=v=>v?+(20*Math.log10(v)).toFixed(2):-150
  async function take(name,ms,act,settle=520){
    if(settle)await page.waitForTimeout(settle)
    const {out}=await capture(ms,act)
    const levels=analyse(out)
    assert(levels.n/rate>=ms/1000-.09,name+' partial recording')
    const channel={...levels}
    let both=0,lr=0,mean=0,hot=0,zero=0,peakSilence=0
    for(let i=0;i<out.length;i+=2){
      const a=out[i],b=out[i+1]
      both+=a*a+b*b;lr+=a*b;mean+=a+b
      if(Math.max(Math.abs(a),Math.abs(b))>=.999)hot++
      if(Math.max(Math.abs(a),Math.abs(b))<=1e-7)zero++
      else zero=0
      peakSilence=Math.max(peakSilence,zero)
    }
    channel.maxZeroMs=1000*peakSilence/rate
    channel.dc=mean/out.length;channel.hot=hot
    channel.leftRight=lr/(levels.n*levels.left*levels.right)
    channel.foldDb=db(Math.sqrt(.5+lr/both))
    const info=await page.evaluate(()=>{
      const {game,eye,gait,actors,soundState}=studio
      const {vents,clacks,calls,gulls,cracks,sea}=soundState()
      return {x:eye.x,z:eye.z,steps:gait.beats,last:gait.last?.material,ride:!!game.ride,
        t:game.age,hill:actors.train.hill,clacks,vents,cracks,calls,gulls,range:sea[0].range}
    })
    const row={name,rate,seconds:levels.n/rate,peakDb:db(levels.peak),rmsDb:db(levels.rms),channel,info}
    sample(dir,name,out,rate);rows.push(row)
    fs.writeFileSync(path.join(dir,'trail.json'),JSON.stringify(rows,null,2))
    console.log(name,'seconds',row.seconds.toFixed(2),'peak/rms',row.peakDb,row.rmsDb,'fold',channel.foldDb,'gap ms',channel.maxZeroMs,'hot',hot)
    assert(levels.peak<1&&levels.left>1e-4&&levels.right>1e-4,name+' missing or overloaded channel')
    assert(!hot&&channel.maxZeroMs<30&&Math.abs(channel.dc)<.005,name+' clipping, silence or DC offset')
    assert(channel.foldDb>-9,name+' cancellation when folded to mono')
    return info
  }
  await take('opening',3150)
  await change(18)
  await go(104.18,155.64,1.73)
  const pathEnd=await take('footpath',4220,()=>page.keyboard.down('w'))
  await page.keyboard.up('w')
  assert(pathEnd.x>108&&pathEnd.last==='stone')
  await change(-6.4)
  await go(125.37,163.4,0,-.116)
  const arrival=await take('arrival',8150)
  assert(arrival.vents>pathEnd.vents)
  await wait(()=>studio.openDoors(studio.actors.train))
  await page.keyboard.down('w')
  await wait(()=>studio.game.ride?.v>-.12)
  await page.keyboard.up('w')
  await page.evaluate(()=>{studio.game.age=studio.FIRST_STOP+8.84})
  const depart=await take('departure',6550,undefined,210)
  assert(depart.ride)
  await page.evaluate(()=>{studio.game.age=studio.FIRST_STOP+15+studio.uphill.splice/6.57-2.9})
  const tunnel=await take('tunnel',5370)
  assert(tunnel.ride&&tunnel.hill)
  await change(18)
  await go(116.2,207.8,0)
  await take('waterline',6210,undefined,1440)
  await go(210.5,233,0,-.27)
  await take('fishing',3010,()=>press('e'),1220)
  await wait(()=>studio.game.fishing?.phase==='wait')
  await page.evaluate(()=>{studio.game.fishing.t=studio.game.fishing.wait-.35})
  await take('reel',2290,async()=>{
    await wait(()=>studio.game.fishing?.phase==='bite')
    await page.waitForTimeout(380)
    await press('e')
  },0)
  await wait(()=>studio.game.fishing?.phase==='release')
  await wait(()=>!studio.game.fishing)
  const cat=await page.evaluate(()=>studio.actors.cat)
  await go(cat.x+.6,cat.z+1.37,Math.PI+.413,-.12)
  await wait(()=>studio.interaction()?.id==='pet')
  const pet=await take('cat',3660,()=>press('e'),320)
  assert(pet.calls>0)
  await go(50.57,79.1,-1.724,.134)
  await wait(()=>studio.interaction()?.id==='bell')
  await take('shrine',3450,()=>press('e'))
  await page.evaluate(()=>{
    const {camp,sit,game,selectWeather}=studio
    game.clock=1930;selectWeather('clear',true);sit(camp.seat,true)
  })
  await wait(()=>studio.soundState().camp?.gain>.35&&studio.weather.fire>.7)
  await take('fire',5000,undefined,1150)
  await page.evaluate(()=>{studio.selectWeather('rain',true)})
  await wait(()=>studio.weather.doused)
  await take('rain',4010,undefined,1020)
  await change(-5.5,'rain')
  await go(119,163.3,Math.PI/2)
  await page.evaluate(()=>Object.assign(studio.prefs,{music:100,steps:100,ambient:100}))
  await take('rain-arrival-max',7050,async()=>{
    await page.keyboard.down('w');await page.keyboard.down('Shift')
    await page.waitForTimeout(930);await press('Space');await page.waitForTimeout(990)
    await page.keyboard.up('Shift');await page.keyboard.up('w')
  })
  await page.evaluate(()=>{
    Object.assign(studio.prefs,{music:23,steps:66,ambient:68})
    const {skiff,game,eye,advance,selectWeather}=studio
    selectWeather('clear',true)
    Object.assign(skiff,{x:176,z:386,yaw:0,speed:0})
    game.sailing=true;eye.yaw=0;advance(1/60)
  })
  await take('motor',4200,()=>page.keyboard.down('w'),1420)
  await page.keyboard.up('w')
  await wait(()=>Math.abs(studio.skiff.speed)<.079)
  await press('Space')
  await wait(()=>studio.gait.swimming)
  await take('swimming',3200,()=>page.keyboard.down('w'),620)
  await page.keyboard.up('w')
  console.log(rows.length,'captures, warm stereo feed throughout')
}).catch(e=>{console.error(e);process.exitCode=1})

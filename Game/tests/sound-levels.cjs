// Check the real transfer through all four sea/wind gain nodes. Measuring
// the complete mix alone can miss a lost breaker or a quieter wind bed.
const {run}=require('./studio.cjs'),assert=require('node:assert/strict')
const {tap,analyse,sample}=require('./audio-probe.cjs')
const fs=require('node:fs'),path=require('node:path')
run(async(page,shot,dir)=>{
  // Observe the graph only during construction. Leave the browser's real
  // audio clock running, but hold the swell at one repeatable phase.
  await page.evaluate(()=>{
    const connect=AudioNode.prototype.connect,links=[]
    AudioNode.prototype.connect=function(to,...args){
      links.push([this,to]);return connect.call(this,to,...args)
    }
    studio.prefs.drag=true
    Object.defineProperty(studio.game,'tide',{configurable:true,get:()=>0,set(){}})
    document.querySelector('#start').click()
    AudioNode.prototype.connect=connect
    const {eye,heightAt,settleStride,game,selectWeather}=studio
    const x=116.2,z=207.8,foot=heightAt(x,z)
    Object.assign(eye,{x,z,foot,y:foot+1.6,yaw:0,pitch:0})
    settleStride()
    game.clock=1080;game.fixed=true;selectWeather('clear',true)
    const mix=studio.soundMix()
    const inputs=to=>links.filter(pair=>pair[1]===to).map(pair=>pair[0])
    const coast=inputs(mix.coast)
    const wind=coast.find(n=>n instanceof GainNode)
    const waves=coast.filter(n=>n instanceof PannerNode).map(p=>inputs(p)[0])
    if(!wind||waves.length!==3)throw Error('Expected one breeze and three spatial breakers')
    for(const [i,gain] of [...waves,wind].entries()){
      mix['before'+i]=inputs(gain)[0]
      mix['after'+i]=gain
    }
  })
  const names=['swell','foam left','foam right','wind']
  const {rate,capture}=await tap(page,['out',...names.flatMap((_,i)=>['before'+i,'after'+i])])
  await page.waitForFunction(()=>studio.soundMix().out.context.currentTime>3.7)
  const pcm=await capture(980),out=analyse(pcm.out)
  sample(dir,'surf',pcm.out,rate)
  // Calibrated at tide zero on the open beach, with no cabin or shelter.
  const sea=await page.evaluate(()=>studio.soundState().sea)
  assert(sea.every(s=>s.cover===0&&s.falloff>.9))
  const reference=sea.map((s,i)=>(i?.054*.51**2:.224*.96)*s.falloff*(.92+.08*s.ahead))
  reference.push(.074+.096*.75)
  const levels=names.map((name,i)=>{
    const a=analyse(pcm['before'+i]),b=analyse(pcm['after'+i])
    assert(a.rms>.0001&&b.rms>.00001,'missing '+name)
    const db=20*Math.log10(b.rms/a.rms/reference[i])
    console.log(name,'relative to original level',db.toFixed(3),'dB')
    return {name,db}
  })
  fs.writeFileSync(path.join(dir,'sound-levels.json'),JSON.stringify({rate,levels,out},null,2))
  for(const [i,level] of levels.entries()){
    const target=i===3?0:-5
    assert(Math.abs(level.db-target)<.18,level.name+' expected '+target+' dB, measured '+level.db)
  }
  assert(out.left>.001&&out.right>.001&&out.peak<.85)
  console.log('Both channels live. Surf only reduced by 5 dB. Wind unchanged.')
}).catch(e=>{console.error(e);process.exitCode=1})

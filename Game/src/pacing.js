// All times are in seconds. The display clock decides when to draw, while
// the simulation only sees the true time elapsed between rendered frames.
let lastFrame=null,nextDraw=0,firstGap=0
let meterStart=null,meterFrames=0
let pressure
function resetPacing(warm=1){
  lastFrame=meterStart=null
  nextDraw=firstGap=meterFrames=perf.fps=0
  const label=$('fpsReadout')
  if(label)label.hidden=true
  // A tab change, resize or new setting invalidates the comparison.
  if(pressure?.trial&&prefs.quality==='auto'){
    perf.scale=pressure.trial.prior
    resize()
  }
  pressure={until:game.age+warm,seconds:0,active:0,count:0,slow:0,fast:0,
    bad:0,good:0,base:0,trial:null,locked:false}
}
function showRate(t){
  if(!prefs.showFps||game.phase!=='walking')return
  if(meterStart===null){meterStart=t;return}
  meterFrames++
  const elapsed=t-meterStart
  if(elapsed<1-1e-6)return
  perf.fps=round(meterFrames/elapsed)
  const label=$('fpsReadout')
  label.textContent=perf.fps+' FPS'
  label.hidden=false
  meterStart=t;meterFrames=0
}
function frameDue(t){
  const limit=prefs.fpsLimit
  if(!limit)return true
  // Deadlines keep fractional refresh periods (e.g. 60 on a 144 Hz screen).
  // Discard a missed period instead of issuing a burst of catch-up frames.
  const period=1/limit,tolerance=.0003
  if(lastFrame!==null&&t+tolerance<nextDraw)return false
  if(lastFrame===null||t+tolerance>=nextDraw+period)nextDraw=t+period
  else{
    // Trim only tiny clock drift (e.g. 59.94 Hz). Snapping the whole
    // deadline to each callback would turn a 120 FPS cap into 121 at 121 Hz.
    const error=t-nextDraw,trim=period*.0013
    nextDraw+=period+(abs(error)<tolerance?clamp(error,-trim,trim):0)
  }
  return true
}
function changeScale(value){
  perf.scale=round(clamp(value,.58,1)*100)/100
  pressure.until=game.age+3
  pressure.bad=pressure.good=0
  resize()
}
function assessFrame(dt,gap){
  const p=pressure
  if(prefs.quality!=='auto'||game.phase!=='walking'||game.age-dt<p.until-1e-6)return
  // Measure the first display callback after each draw, never time spent
  // deliberately skipping callbacks. At 30 capped FPS even a native 30 Hz
  // display meets its target. A genuinely slower frame still counts.
  const onTarget=prefs.fpsLimit===30&&gap<=1/30+.0003
  p.seconds+=dt;p.count++;p.active+=gap
  if(gap>.0215&&!onTarget)p.slow++
  if(gap<.019||onTarget)p.fast++
  if(p.seconds<1-1e-6)return
  const avg=p.active/p.count
  p.bad=p.slow>=p.count*.70?p.bad+1:0
  p.good=p.fast>=p.count*.90?p.good+1:0
  p.seconds=p.count=p.active=p.fast=p.slow=0
  if(p.locked){
    if(p.good>=5){p.locked=false;p.good=p.bad=0}
    return
  }
  const trial=p.trial
  if(trial){
    trial.sum+=avg
    if(++trial.n<2){p.base=avg;return}
    p.trial=null
    if(trial.sum/2>trial.base*.92+1e-9){
      changeScale(trial.prior)
      p.locked=true;p.until=game.age
      return
    }
  }
  if(p.bad>=2&&perf.scale>.58){
    p.trial={prior:perf.scale,base:(p.base+avg)/2,sum:0,n:0}
    changeScale(perf.scale-.14)
  }else if(p.good>=8&&perf.scale<1)changeScale(perf.scale+.07)
  p.base=avg
}
function animate(ts){
  queuedFrame=null
  if(!inVillage()){resetPacing();return}
  scheduleFrame()
  const t=ts*.001,first=lastFrame===null
  const dt=first?1/60:max(0,t-lastFrame)
  // A laptop may sleep without sending a visibility event.
  if(dt>2){
    clearInput();interruptSeaWatch();resetPacing()
    return
  }
  if(!firstGap)firstGap=dt
  if(!frameDue(t))return
  advance(dt)
  if(dt>.5){
    resetPacing()
    frameDue(t)
  }else if(!first)assessFrame(dt,firstGap)
  lastFrame=t;firstGap=0
  renderer.draw()
  showRate(t)
}

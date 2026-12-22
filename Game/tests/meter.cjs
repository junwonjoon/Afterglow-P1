// Tap the existing graph immediately before the device, after compression.
// Read-only PCM analysis in headless Chrome. No input device is requested.
const assert=require('node:assert/strict')
async function listen(page){
  const pause=ms=>page.waitForTimeout(ms)
  await page.evaluate(()=>{
    const mix=studio.soundMix(),ac=mix.out.context
    mix.fx.gain.value=0
    const split=ac.createChannelSplitter(2)
    mix.out.connect(split)
    const analysers=[0,1].map(i=>{
      const a=ac.createAnalyser()
      a.fftSize=8192
      split.connect(a,i)
      return a
    })
    const data=new Float32Array(analysers[0].fftSize)
    window.meter={peak:0,readings:[]}
    setInterval(()=>{
      const ears=analysers.map(a=>{
        a.getFloatTimeDomainData(data)
        let sum=0,peak=0
        for(const sample of data){
          sum+=sample*sample;peak=Math.max(peak,Math.abs(sample))
        }
        meter.peak=Math.max(meter.peak,peak)
        return Math.sqrt(sum/data.length)
      })
      meter.readings.push({left:ears[0],right:ears[1],t:ac.currentTime})
    },31)
  })
  const mark=()=>page.evaluate(()=>{meter.readings.length=0})
  async function check(name,ms,threshold=.0007,ceiling=.10){
    await pause(ms)
    const data=await page.evaluate(()=>meter.readings.splice(0))
    assert(data.length>1,'no meter frames for '+name)
    const l=Math.max(...data.map(a=>a.left)),r=Math.max(...data.map(a=>a.right))
    const rms=Math.max(l,r)
    console.log(name,...[l,r].map(x=>Number(x.toFixed(6))))
    assert(rms>=threshold&&rms<=ceiling,name+' final output '+rms)
    return {l,r,rms}
  }
  async function silent(name,tail=600){
    await pause(tail);await mark()
    await check(name,230,0,.00012)
  }
  return {mark,check,silent}
}
module.exports={listen}

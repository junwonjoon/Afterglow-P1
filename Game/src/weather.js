// The sea breeze follows active time, independent of the light slider.
// Each front starts in clear air, then clouds gather before a shower.
const forecasts={clear:[0,0,0],cloud:[.77,0,.08],rain:[1,1,.18],mist:[.31,0,1]}
const weather={mode:'clear',cloud:0,rain:0,mist:0,wet:0,shelter:0,fire:1,doused:false,dry:0,elapsed:0,stage:0,
  next:154+Math.random()*62,transition:null}
function changeWeather(mode,seconds=4){
  const w=weather
  w.mode=mode
  w.transition={start:[w.cloud,w.rain,w.mist],age:0,seconds}
  if(!seconds)advanceWeather(0)
}
function selectWeather(mode,initial=false){
  if(mode!=='auto'&&!Object.hasOwn(forecasts,mode))return
  prefs.weather=mode
  const w=weather
  w.stage=0;w.elapsed=0;w.next=154+Math.random()*62
  changeWeather(mode==='auto'?'clear':mode,initial?0:4)
  if(initial){
    if(w.mode==='clear')w.doused=false
    w.dry=0;w.wet=w.rain;w.fire=w.doused?0:1
  }
}
function overheadShelter(x,z,feet){
  if(ceilingAt(x,z,feet)<Infinity)return true
  return abs(z-TRACK)<1.8&&feet<railway(x)-1.6||isDeck(x,z)&&feet<bridgeY(z)-1
}
function advanceWeather(dt){
  const w=weather
  w.elapsed+=dt
  if((!game.party||game.party.host)&&prefs.weather==='auto'&&w.elapsed>=w.next){
    const cycle=['clear','cloud','rain','cloud','clear','mist']
    w.stage=(w.stage+1)%cycle.length
    const span=[216,86,113,68,164,94][w.stage]
    w.next=w.elapsed+span*(.87+.36*Math.random())
    changeWeather(cycle[w.stage],24)
  }
  const q=w.transition
  if(q){
    const p=q.seconds?clamp((q.age+=dt)/q.seconds):1
    const [c,r,m]=forecasts[w.mode]
    w.cloud=lerp(q.start[0],c,smooth(p))
    w.rain=lerp(q.start[1],r,r?q.start[0]>.5?smooth(p):step(.34,1,p):step(0,.79,p))
    w.mist=lerp(q.start[2],m,smooth(p))
    if(p>=1)w.transition=null
  }
  // Once the rain stops, leave time to tend the fire by hand. Under a
  // clear sky the coals will also catch on their own, even with time held.
  if(w.rain>=.002)w.doused=true
  if(w.doused&&w.mode==='clear'&&w.cloud<.16&&w.mist<.16&&w.rain<.002){
    w.dry+=dt
    if(w.dry>=14)w.doused=false
  }else w.dry=0
  w.fire=clamp(w.fire+dt*(w.doused?-1.28:.47))
  w.wet=lerp(w.wet,w.rain,1-exp(-dt*(w.rain>w.wet?.54:.043)))
  if(w.rain||w.shelter>.001){
    const roof=!!game.ride||overheadShelter(eye.x,eye.z,gait.air?gait.altitude:eye.y-eye.lift)
    w.shelter=lerp(w.shelter,roof?1:0,1-exp(-dt*5.2))
  }
}
function weatherLight(light){
  const {cloud,rain,mist}=weather
  if(cloud+mist===0)return
  const haze=mix([.793,.854,.89],[.188,.234,.39],light.night)
  light.zenith=mix(light.zenith,mul(haze,.66),.68*cloud)
  light.skyline=mix(light.skyline,haze,.58*cloud+.26*mist)
  light.horizon=mix(light.horizon,haze,.69*cloud+.26*mist)
  light.ambient=mix(light.ambient,mul(haze,.86),.57*cloud)
  light.keyLight=mul(light.keyLight,1-.74*cloud-.115*mist)
  light.sea=mix(light.sea,mul(haze,.595),.59*cloud)
  light.veil=max(light.veil,cloud)
  light.air+=.0029*cloud+.0042*rain+.014*mist
}
// Find the first surface below the sky. A drop above a shelter cannot
// continue through it. Keep the rain just outside visible from the bench.
function rainFloor(x,z){
  let y=max(0,heightAt(x,z))
  if(onRails(x,z))y=max(y,trackFloor(x,z))
  const set=overheadCells.get(floor(x/8)*100+floor(z/8))
  if(set)for(const p of set)if(p.roof)y=max(y,tileAt(p,x,z))
  if(actors&&abs(x-actors.train.x)<13&&abs(z-trackZ(actors.train.hill))<1.53)y=max(y,railLevel(x,actors.train.hill)+3.32)
  return y
}
const rainPaint=rect(31,0,0,1,1)
function drizzle(view){
  if(weather.rain<.002||game.ride&&boreDepth(actors.train.x,actors.train.hill)>0)return
  const x0=floor(eye.x),z0=floor(eye.z),y0=floor(eye.y/9)*9
  const r=prefs.quality==='eco'?8:11
  const density=prefs.reduced?.36:1
  const t=game.tide*(prefs.reduced?.54:1)
  // Fixed world columns avoid a curtain that turns with the camera.
  for(let i=x0-r;i<=x0+r;i++)for(let j=z0-r;j<=z0+r;j++){
    const d2=sq(i+.5-eye.x)+sq(j+.5-eye.z)
    if(d2>r*r)continue
    for(let k=0;k<3;k++){
      const seed=hash(7*i+k,19*j+42)
      if(seed>density)continue
      const offset=hash(i-1237*k,j),phase=t*(.98+.46*seed)+hash(j-197*k,i)*119
      const f=fract(phase),lane=floor(phase)
      const x=i+offset+.53*(f-.5),z=j+hash(i+j*397,lane+k)+.154*(f-.5)
      const y=y0+9*(1-f)+9*round((eye.y-y0-9*(1-f))/9)
      const d=hypot(x-eye.x,y-eye.y,z-eye.z)
      if(d<.74||!visibleLife(view,x,y,z,.23))continue
      const roof=rainFloor(x,z)
      if(y<roof)continue
      const width=.0022+.00056*d,length=min(.058+.052*offset,(y-roof)*.5)
      if(length<.003)continue
      panel([x,y,z],mul(view.rightV,width),[-length*.059,length,-length*.017],0xbedaf4,rainPaint,Y)
    }
  }
}

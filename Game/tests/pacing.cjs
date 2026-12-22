// Feed native animation timestamps to the production loop. Only the GPU,
// display surface and input are replaced. No wall-clock sleep or real monitor.
const {check}=require('./layout.cjs')
check(String.raw`
game.phase='walking';game.hidden=false;game.age=0
const label={hidden:true}
document.getElementById=id=>{assert.equal(id,'fpsReadout');return label}
scheduleFrame=clearInput=()=>{}
renderer={draw(){perf.frames++}}
advance=dt=>{game.age+=dt}
let t,changes
resize=()=>changes.push([+t.toFixed(3),perf.scale])
function init(quality='auto',fpsLimit=0){
  Object.assign(prefs,{quality,fpsLimit,showFps:true})
  game.age=0;t=0
  resetPacing(0)
  perf.scale=1;changes=[]
  animate(0)
  perf.frames=0
}
function play(hz,duration,jitter=false){
  const base=t
  for(let i=1;i<=round(hz*duration);i++){
    t=base+i/hz
    animate(t*1000+(jitter?(i%3-1)*.07:0))
  }
}
for(const quality of ['auto','eco','high'])for(const cap of [0,30,60,120]){
  for(const hz of [30,45,60,75,90,120,144,165,240]){
    init(quality,cap)
    play(hz,5,true)
    const rate=min(hz,cap||hz),id=[quality,cap,hz].join('/')
    assert(abs(perf.frames-rate*5)<=1,id+' frames '+perf.frames)
    assert(abs(game.age-5-1/60)<=1/rate+.001,id+' game time')
    assert(abs(perf.fps-rate)<=1&&label.textContent===perf.fps+' FPS'&&!label.hidden,id+' meter')
    if(quality!=='auto'||cap===30||hz>=60)assert.deepEqual(changes,[],id+' false pressure')
    else assert.equal(perf.scale,.86,id+' no trial')
  }
}
console.log('108 quality / cap / refresh combinations including fractional frame deadlines OK')
// Near 60 Hz, timestamp rounding and a few parts per million of clock
// drift must not alternate a 50 ms hold and a 17 ms catch-up at 30 FPS.
for(const hz of [59.94,60.0024,60.01]){
  init('eco',30)
  for(let i=1;i<=3600;i++){
    const ts=round(i*10000/hz)/10
    animate(ts)
    assert.equal(perf.frames,floor(i/2),'unstable half-rate cadence '+[hz,i,ts])
  }
}
// Do not lock to a neighbouring integer ratio on a variable-rate screen.
for(const cap of [30,60,120])for(const hz of [103,121,127,179,209,236,238,242,243,269,360]){
  init('high',cap)
  for(let i=1;i<=hz*15;i++)animate(round(i*10000/hz)/10)
  assert(abs(perf.frames-min(hz,cap)*15)<=1,'cap error '+[cap,hz,perf.frames])
}
for(const hz of [30,45]){
  init();play(60,10);play(hz,22)
  assert.deepEqual(changes,[[12,.86],[17,1]],'revert and lock')
  play(60,4);play(hz,2)
  assert.equal(changes.length,2,'short respite cannot clear lock')
  play(60,5);play(hz,2)
  assert.deepEqual(changes[2],[45,.86])
}
init();play(30,2);play(60,26)
assert.deepEqual(changes,[[2,.86],[13,.93],[24,1]],'trial, recovery and settling')
init();play(25,2);play(30,5);play(35,5);play(40,8)
assert.deepEqual(changes,[[2,.86],[7,.72],[12,.58]],'successful trials and scale floor')
init();play(30,2);play(32,5)
assert.deepEqual(changes,[[2,.86],[7,1]],'less than 8 percent improvement')
init();play(30,2);play(33,5)
assert.deepEqual(changes,[[2,.86],[7,.72]],'more than 8 percent improvement with pressure remaining')
init();play(60,2);play(30,1.7);play(60,8)
for(const gap of [.1,1.7,3]){
  animate((t+=gap)*1000)
  play(60,5)
}
assert.deepEqual(changes,[],'short pressure or one-off interruption')
init();play(30,2);animate((t+=3)*1000)
assert.equal(perf.scale,1,'do not keep an unverified scale on wake')
assert(game.age<2.1&&label.hidden)
init('auto',30);play(60,4);play(20,2)
assert.equal(perf.scale,.86,'work below a 30 FPS limit is still measured')
init('auto',30);play(28,2);play(30,5)
assert.equal(perf.scale,1,'28 to 30 FPS saves less than 8% of the frame interval')
init();play(6,2);play(6,5)
assert.deepEqual(changes,[[2,.86],[7,1]],'sustained low FPS is not a pause')
assert.equal(perf.fps,6)
init();play(30,7);play(60,5);play(30,2)
assert.deepEqual(changes,[[2,.86],[7,1],[14,.86]],'unlock after five light seconds')
init();play(60,2);game.phase='menu';resetPacing()
play(30,6)
assert(label.hidden&&changes.length===0)
game.phase='walking';prefs.showFps=false;resetPacing();play(60,3)
assert(label.hidden)
console.log('Automatic scale trial, rollback, lock, recovery, pauses and counter OK')
`,false)

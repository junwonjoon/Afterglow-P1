// Map the walkable area without assuming a route. Find detached patches
// of ground, then test each point using both walking and jumping.
// This is a diagnostic grid, not a replacement for walking the map.
const {check}=require('./layout.cjs')
const assert=require('node:assert/strict')
const step=Number(process.env.GRID||.16)
// Match the standing footprint's step-up limit in stride.js. A coarse
// grid may split a continuous slope, so verify exits on the real surface.
const stepUp=.205
assert(step>=.08&&step<=.25)
const {heightAt,supportAt,platformAt,canWalk,hasClearance,walkEdge,escapeFrom,visitorRooms}=check(`
game.phase='walking';game.hidden=game.ready=false;refreshHud=()=>{}
// Search through actual thresholds. rooms.cjs checks opening from
// either side, including an interrupted close at the player's feet.
for(const room of visitorRooms)room.target=1
updateRooms(1)
assert(visitorRooms.every(r=>r.open===1))
// A grid edge may span several steps of the movement solver. Confirm both
// directions on the original surface before connecting a steep pair. A
// leap, a slide past the target or a landing on a different floor fails.
function walkEdge(x,z,u,v,start,end){
  Object.assign(eye,{x,z,foot:heightAt(x,z),lift:1.6})
  settleStride()
  gait.sole=start
  const n=ceil(hypot(u-x,v-z)/.045)
  for(let i=0;i<n;i++){
    if(placeFoot((u-x)/n,(v-z)/n)<0||gait.air)return false
  }
  return dist(u,v,eye.x,eye.z)<.001&&abs(gait.sole-end)<.001
}
function escapeFrom(x,z,accept,leap){
  let directions=0
  for(let i=0;i<24;i++){
    Object.assign(eye,{x,z,foot:heightAt(x,z),lift:1.6,yaw:i*PI/12,pitch:-.06})
    held.clear();settleStride();walking(1/60)
    held.add('KeyW')
    if(leap)jump()
    for(let n=0;n<124;n++)walking(1/60)
    if(!gait.air&&accept(eye.x,eye.z))directions++
  }
  return directions
}
;({heightAt,supportAt,platformAt,canWalk,hasClearance,walkEdge,escapeFrom,visitorRooms})`)
const W=Math.ceil(281/step),H=Math.ceil(229.44/step)
const X=i=>18+i%W*step,Z=i=>4+Math.floor(i/W)*step
const key=(x,z)=>Math.round((x-18)/step)+W*Math.round((z-4)/step)
const grid=new Float32Array(W*H).fill(-Infinity),groups=new Uint16Array(W*H)
let valid=0
for(let i=0;i<grid.length;i++){
  const x=X(i),z=Z(i),y=heightAt(x,z)
  if(!canWalk(x,z,y))continue
  let ground=supportAt(x,z,y)
  if(!hasClearance(x,z,ground+stepUp)){
    // A raised wooden porch covers the soil. Walk *on* its boards, using
    // the actual step heights and the same collision caps as placeFoot.
    const deck=platformAt(x,z,ground+.86,ground)
    if(deck.ob?.tag!=='veranda'||!hasClearance(x,z,deck.y+stepUp))continue
    ground=deck.y
  }
  grid[i]=ground
  valid++
}
const queue=new Int32Array(grid.length)
const steps=[1,W,W+1,W-1,-1,-W,-W-1,-W+1]
function traversable(p,a){
  if(!Number.isFinite(grid[a]))return false
  if(Math.abs(grid[a]-grid[p])<=stepUp)return true
  return walkEdge(X(p),Z(p),X(a),Z(a),grid[p],grid[a])&&
    walkEdge(X(a),Z(a),X(p),Z(p),grid[a],grid[p])
}
function fill(i,id){
  queue[0]=i;groups[i]=id
  let length=1
  for(let j=0;j<length;j++){
    const p=queue[j],col=p%W
    for(const s of steps){
      const a=p+s
      if(groups[a]||Math.abs(a%W-col)>1||!traversable(p,a))continue
      groups[a]=id;queue[length++]=a
    }
  }
  return length
}
const start=key(144.84,27.65)
assert(Number.isFinite(grid[start]))
const connected=fill(start,1)
for(const r of visitorRooms)assert.equal(groups[key(r.h.x,r.h.z)],1,'unreachable from the lookout '+r.id)
console.log(step,'m samples,',valid,'walkable grid points,',connected,'joined by ordinary steps')
let count=1,escaped=0,minExits=24
for(let i=0;i<grid.length;i++){
  if(!Number.isFinite(grid[i])||groups[i])continue
  const n=fill(i,++count),middle=queue[Math.floor(n/2)]
  let fewest=24
  for(let j=0;j<n;j++){
    const x=X(queue[j]),z=Z(queue[j])
    const accept=(a,b)=>groups[key(a,b)]===1
    const walks=escapeFrom(x,z,accept,false)
    const exits=escapeFrom(x,z,accept,true)
    assert(walks>0,'no walking exit from '+[x,z,n])
    assert(exits>0,'no jump exit from '+[x,z,n])
    fewest=Math.min(fewest,walks,exits)
    escaped++
  }
  minExits=Math.min(minExits,fewest)
  if(n>=10||fewest<4)console.log('Patch',n,'points near',X(middle).toFixed(2),Z(middle).toFixed(2),fewest,'or more directions each for walking and jumping')
}
assert.equal(connected+escaped,valid)
if(escaped)console.log(count-1,'isolated groups, minimum directions each for walking and jumping',minExits)
console.log(escaped,'points in small patches. Every sampled point can reach the connected ground.')

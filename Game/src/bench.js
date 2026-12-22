// Coordinates in the board's frame. The original chair remains the anchor
// for cat encounters, personal saves, indoor rooms and the campfire.
function benchSlots(b){
  if(b.slots)return b.slots
  if(b.style!=='bench')return b.slots=[{x:b.x,z:b.z,exit:b.exit}]
  const c=cos(b.yaw),s=sin(b.yaw),pitch=min(b.width*.25,.68)
  const at=(u,v)=>[b.x+c*u+s*v,b.z-s*u+c*v]
  function clear(u,v){
    const [x,z]=at(u,v),y=heightAt(x,z)
    if(abs(y-b.y)>.28||!canWalk(x,z,y)||!hasClearance(x,z,y+.08,.26)||roomAt(x,z,y)||dist(x,z,camp.x,camp.z)<1.02)return false
    const [a,d]=resolve(x,z,.26,y+.08)
    return dist(a,d,x,z)<.001
  }
  const rows=Array.from({length:4},(_,n)=>{
    const u=(n-1.5)*pitch,[x,z]=at(u,0),ways=[]
    for(const offset of [0,-.075,.075,-.15,.15,-.225,.225,-.30,.30,-.38,.38,-.46,.46]){
      for(const v of [.946,.856,.766,.676,.586,.526,1.036,1.126]){
        const side=u+offset
        if([0,.15,.3].every(d=>clear(side,v+d)))ways.push({side,exit:at(side,v)})
      }
    }
    return {x,z,ways}
  })
  function plan(i,previous){
    if(i===4)return []
    const {x,z,ways}=rows[i]
    for(const {side,exit} of ways)if(side-previous>=.53){
      const remaining=plan(i+1,side)
      if(remaining)return [{x,z,exit},...remaining]
    }
  }
  return b.slots=plan(0,-Infinity)||rows.map(r=>({x:r.x,z:r.z,exit:r.ways[0]?.exit||b.exit}))
}

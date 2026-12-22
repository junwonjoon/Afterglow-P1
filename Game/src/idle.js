// Deal each encounter once per ten minutes of quiet play. Shuffling the
// order and jittering non-overlapping windows prevents unlucky gaps.
const stillness={elapsed:0,grace:0,queue:[],active:null,round:0}
function quietVisits(rng=Math.random){
  const kinds=['swallowtail','leaves','glider']
  for(let i=kinds.length-1;i>0;i--){
    const j=floor(rng()*(i+1)),v=kinds[i]
    kinds[i]=kinds[j];kinds[j]=v
  }
  return [[28,71],[193,316],[429,567]].map(([a,b],i)=>({
    kind:kinds[i],at:lerp(a,b,rng()),duration:10+4*rng(),side:rng()<.5?-1:1,seed:rng()
  }))
}
function beginStillness(){
  Object.assign(stillness,{elapsed:0,grace:1.6,queue:quietVisits(),active:null,round:0})
}
function touchWalk(){
  stillness.grace=1.6
}
// Keep an encounter in a small patch of open air in front of the resting
// camera. The patch is fixed in world space when the encounter begins.
function restingView(){
  const c=cos(eye.yaw),s=sin(eye.yaw),a=cos(eye.pitch),b=sin(eye.pitch)
  const right=[c,0,-s],up=[-s*b,a,-c*b],f=[s*a,b,c*a]
  const origin=[eye.x,eye.y,eye.z]
  let d=.143
  for(let i=.187;i<3.32;i+=.115){
    const [x,y,z]=add(origin,mul(f,i))
    if(y<heightAt(x,z)+i*.18||!hasClearance(x,z,y-.08,.061)||rollingStock(x,z,y))break
    const panels=overheadCells.get(floor(x/8)*100+floor(z/8))
    if(panels?.some(p=>p.roof&&y>p.y&&y<=tileAt(p,x,z)+.1))break
    d=i
  }
  const centre=add(origin,mul(f,d*.76)),scale=d*.76
  return {centre,scale,right,up,f}
}
function quietTime(dt){
  const state=stillness
  if(state.active&&(state.active.age+=dt)>=state.active.duration)state.active=null
  if(held.size||pressed.size||dragging||gait.air||eye.moving){touchWalk();return}
  state.grace=max(0,state.grace-dt)
  if(state.grace>0)return
  state.elapsed+=dt
  if(state.elapsed>=600){
    state.elapsed-=600
    state.queue=quietVisits();state.round++
  }
  if(!state.active&&state.elapsed>=state.queue[0]?.at){
    state.active={...state.queue.shift(),...restingView(),age:0}
  }
}
function quietScene(){
  const e=stillness.active
  if(!e)return
  const t=e.age,u=t/e.duration,k=prefs.reduced?.52:1
  const scale=e.scale,flow=step(0,.112,u)*step(1,.87,u)
  const at=(x,y,z=0)=>add(e.centre,mul(add(add(mul(e.right,e.side*x),mul(e.up,y)),mul(e.f,z)),scale))
  if(e.kind==='swallowtail'){
    for(let i=0;i<2;i++){
      const x=k*(.72*(2*u-1)+.111*sin(t*.89+i*1.8))
      const p=at(x-.116+i*.191,-.038+.096*cos(t*1.61-i)+.059*sin(t*.74)-.089*i,.11*sin(t+i))
      const r=scale*(i?.024:.030)*flow,wing=.44+.79*sin(t*(prefs.reduced?4:14)+i)
      pose(...p,atan2(e.right[0],e.right[2])+.47*sin(t),()=>{
        oval(0,0,0,r*.098,r*.117,r*.59,0x483045,6,4)
        for(const side of sides){
          const edge=[side*r*cos(wing),r*sin(wing),0]
          const wingTip=(a,b)=>add(mul(edge,a),[0,0,r*b])
          const front=[wingTip(.04,.32),wingTip(1.05,.86),wingTip(1.19,.37),wingTip(.92,0)]
          face(front,i?0xffc758:0x71c9ff,EMBER,Y)
          face([front[0],front[3],wingTip(.18,-.15)],i?0xffc758:0x71c9ff,EMBER,Y)
          face([wingTip(.08,-.47),wingTip(.88,-.73),wingTip(.92,-.11),wingTip(.16,.07)],i?0xffdf8c:0x4d95db,PLAIN,Y)
          face([wingTip(.69,.19),wingTip(.97,.557),wingTip(1,.182)],0xfff2cb,EMBER,Y)
        }
      },.27*cos(t*1.46),.42*sin(t*1.17))
    }
  }else if(e.kind==='leaves'){
    for(let i=0;i<(prefs.reduced?6:23);i++){
      const f=fract(i*.618+u),theta=t*k*1.3+i*4.31
      const r=scale*flow*(.006+.016*hash(i,788))*sin(PI*f)
      const p=at((hash(i,5)-.5)*1.1+k*.176*cos(theta),.54-f+.048*sin(theta*2),.21*sin(theta))
      const axis=mul(add(mul(e.up,sin(theta)),mul(e.right,cos(theta))),r)
      const edge=mul(add(mul(e.right,-sin(theta)),mul(e.up,cos(theta))),r*.46)
      const tip=add(p,axis),stem=sub(p,axis),mid=add(p,mul(e.f,r*.34))
      for(const side of sides)face([stem,add(p,mul(edge,side)),tip,mid],side<0?0xffc878:0xe49259,PLAIN,Y)
    }
  }else if(e.kind==='glider'){
    const p=at(k*(u-.5)*1.85,.19-u*.32+.061*sin(t*.86),.13*cos(t*.71))
    const r=scale*.081*flow,bank=.44*sin(t*.83)*k
    const spine=mul(add(mul(e.right,e.side),mul(e.up,-.156+.064*sin(t))),r)
    const a=add(p,spine),b=sub(p,spine)
    const wing=mul(add(mul(e.f,cos(bank)),mul(e.up,sin(bank))),r*.75)
    for(const side of sides){
      const root=add(b,mul(wing,side*.14)),tip=add(b,mul(wing,side))
      face([a,root,tip],side>0?0xffefdb:0xfffcf1,EMBER,Y)
      face([a,root,sub(b,mul(e.up,r*.35))],0xb8d2e8,PLAIN,Y)
      face([mix(root,tip,.71),mix(root,tip,.88),mix(a,tip,.75)],0x597caa,PLAIN,Y)
    }
  }
}

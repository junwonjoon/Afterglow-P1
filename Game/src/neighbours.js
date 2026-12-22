// Friends keep to their own street, with room on either side of the
// walker. Each route ends on level ground where someone can linger.
const villageRounds=[
  // activity, walk, limits in metres, side, pace, turn at rest, colours
  ['post',0,18.6,26.8,-.81,.93,.93,0x536985,0xffe2bb,0x443a45],
  ['flowers',1,34.1,51,.78,.72,-.9,0xae625f,0xffebcc,0x59393a],
  ['artist',2,38,59,-.74,.76,1.11,0x58786a,0xf9cb98,0x684a4c],
  ['shells',5,51,77,.79,.69,-.77,0x49868a,0xfff0db,0x353447],
  ['camera',6,54,71,-.81,.91,.72,0xb58c5a,0xffebd0,0x4c4147],
  ['lantern',8,.94,7.84,-.81,.64,-1.18,0x3e5872,0xe7c0bb,0x93837d],
  ['fruit',9,4,18.7,.81,.74,.94,0xbd743e,0xf7dfab,0x473339],
  ['music',12,42,72,.78,.88,-.89,0x77749d,0xefcdb6,0x3f3744]
]
const courtyards=[
  // bench, coat, markings, chest, collar, resting ground, voice
  ['lookout',0xf8eed6,0xe49753,0xfffaee,0x448588,2.51,-1.78,1.09],
  ['shrine',0x525064,0x383643,0xffecd1,0xa9433a,-2.31,1.75,.88],
  ['well',0xa38e87,0x59494a,0xf4e1d2,0x468878,-1.97,.89,.97],
  ['harbour',0xd79159,0x4e4752,0xfff4db,0x3c7095,2.43,-2.33,1.13],
  ['evening',0xf1dfbc,0x795447,0xffeed9,0xa76347,-2.51,1.71,.93],
  ['wind',0x939aa8,0x626579,0xfff3e3,0x4e6469,2.19,-1.87,1.04]
]
function befriend(id){
  if(!id||game.friends.includes(id))return
  game.friends.push(id)
  remember()
}
function wanderer(row,i){
  const [job,route,start,end,side,pace,look,coat,top,hair]=row
  const t=game.tide*.017+i*.357+game.clock/2400
  const progress=.5+.461*sin(TAU*t)
  const dir=cos(TAU*t)>0?1:-1
  const p={job,route,start,end,side,pace,look,coat,top,hair,dir,id:'walk-'+job,
    along:lerp(start,end,progress),offset:side,phase:i*3.37,rest:i%3===2?9:0,
    walk:0,step:0,pause:0,bow:0,met:false,when:-30,last:-30,turn:0,tilt:0}
  locateWalker(p,0)
  return p
}
function locateWalker(p,dt){
  const lane=routes[p.route].sample(p.along)
  p.x=lane.x+p.offset*cos(lane.yaw)
  p.z=lane.z-p.offset*sin(lane.yaw)
  const facing=lane.yaw+(p.dir<0?PI:0)+(p.rest>1.93?p.look:0)
  p.yaw=dt?wrap(p.yaw+wrap(facing-p.yaw)*(1-exp(-dt*3.6))):wrap(facing)
}
function stroll(p,dt){
  if(game.party&&!game.party.host)return
  const t=game.age
  const close=near(p.x,p.z)<1.85&&abs(eye.foot-heightAt(p.x,p.z))<1.92
  // Yield with a step towards the verge. Never install a static blocker
  // behind someone after they have moved on.
  const waiting=close||t-p.last<3.28||p.met&&t-p.when<2.55
  if(!waiting)p.rest=max(0,p.rest-dt)
  const moving=!waiting&&!p.rest
  const pause=waiting?0:step(2,3.8,p.rest)*step(9.7,7.2,p.rest)
  p.pause=lerp(p.pause,pause,1-exp(-dt*(waiting?7:3)))
  p.walk=lerp(p.walk,moving?1:0,1-exp(-6*dt))
  const k=close?Math.sign(p.side)*1.06:p.side
  const gap=near(p.x,p.z),offset=p.offset
  p.offset=lerp(offset,k,1-exp(-dt*2.8))
  if(moving){
    const pace=p.pace*(1+.22*weather.rain-.11*step(1560,1940,game.clock))
    const motion=p.walk*pace*dt
    p.step+=motion*6.34
    p.along=clamp(p.along+motion*p.dir,p.start,p.end)
    if(p.along===p.start||p.along===p.end){
      p.dir=-p.dir
      const linger=p.job==='lantern'?step(1010,1610,game.clock):step(1980,1110,game.clock)
      p.rest=(5+13*linger+9*hash(floor(t*.33),p.route))*(1-.45*weather.rain)
    }
  }
  locateWalker(p,dt)
  if(close&&near(p.x,p.z)<min(gap,PERSONAL_SPACE)){
    p.offset=offset
    locateWalker(p,dt)
  }
}
// The visitor can brush past a coat. The moving contact only exists
// beside this person, on the same level, and never blocks a retreat.
const PERSONAL_SPACE=BODY+.229
function passNeighbour(x,z,sole){
  const p=actors?.passer
  if(p&&abs(sole-p.ground)<1.69){
    const u=x-p.x,v=z-p.z,d=sqrt(u*u+v*v)
    if(d<PERSONAL_SPACE){
      const gap=min(PERSONAL_SPACE,near(p.x,p.z))
      if(d<gap){
        if(d<1e-8)return [eye.x,eye.z]
        x=p.x+u*gap/d;z=p.z+v*gap/d
      }
    }
  }
  return [x,z]
}
function courtyardCat(row,i){
  const [id,fur,rust,bib,collar,left,right,voice]=row
  const seat=seats.find(p=>p.id===id),[x,y,z]=seat.cat
  const c=cos(seat.yaw),s=sin(seat.yaw)
  const point=(u,v)=>[x+c*u+s*v,z-s*u+c*v]
  const name='cat-'+id
  const spots={shade:point(left,1.03),garden:point(right,1.03),
    porch:point(.32,1.03),step:point(0,.94),bench:[x,z],feet:point(-.31,.94)}
  const goal=game.friends.includes(name)?'bench':sin(i+game.tide*.024)>.2?'garden':'shade'
  const [u,v]=spots[goal]
  return {id:name,fur,rust,bib,collar,voice,seat,spots,x:u,y:goal==='bench'?y:heightAt(u,v),z:v,yaw:seat.yaw,
    target:null,wait:8+i*2.5,step:0,goal,rest:1,petAt:-12,walk:0,visit:null,
    companion:null,settled:0,stretch:0,nap:0}
}
function closestCat(){
  let best=actors.cat,d=Infinity
  for(const a of actors.cats){
    const gap=sq(a.x-eye.x)+sq(a.z-eye.z)+sq(a.y-eye.foot)
    if(gap<d){d=gap;best=a}
  }
  return best
}

// Street clothes and what each neighbour carries. The right hand is free
// to greet you. The left continues to support the basket, stem or strap.
function streetDetail(p,far){
  const job=p.job
  if(job==='post'||job==='artist'||job==='music'){
    const leather=job==='post'?0x9b4736:0x674e48
    beam([.17,.535,.084],[-.214,.068,.153],.058,.031,leather)
    box(-.17,.018,.168,.329,.253,.125,leather)
    box(-.17,.066,.239,.339,.123,.025,tint(leather,1.24))
    if(!far)box(-.17,.003,.263,.044,.052,.015,0xedd3a2)
    if(job==='post')for(let k=0;k<3;k++)box(-.17+k*.019,.13+k*.022,.16+k*.013,.237,.084,.01,0xffe5b4)
    if(job==='artist'){
      for(let k=0;k<3;k++){
        const a=[-.241+k*.035,.145,.163],b=[-.28+k*.053,.311+k*.041,.166]
        tube(a,b,.009,0xebe2ba,6);oval(...b,.014,.042,.011,[0x708874,0xed9c50,0x6b8295][k],6,4)
      }
    }
  }
  if(job==='camera'){
    const y=.252+.481*p.pause,z=.19+.134*p.pause
    for(const s of sides)beam([s*.127,.516,.123],[s*.113,y+.034,z],.017,.016,INK)
    box(0,y,z,.261,.163,.112,0x364552)
    box(0,y+.071,z+.011,.262,.043,.105,0xceced2)
    tube([0,y+.004,z+.049],[0,y+.004,z+.13],.068,0x313448,10)
    tube([0,y+.004,z+.13],[0,y+.004,z+.137],.051,0x588591,11)
  }
}
// Only lift an object while stopped. Interpolate both joints so an
// arriving greeting can interrupt the action from any pose.
function atRest(p,s,b,hand){
  const r=p.pause,job=p.job
  if(!r)return
  let target
  if(job==='camera')target=[s*.132,.70,.332]
  if(job==='music'&&s>0)target=[.232,.72,.067]
  if(job==='flowers'&&s<0)target=[-.075,.422,.314]
  if(job==='lantern'&&s<0)target=[-.352,.413,.37]
  if((job==='shells'||job==='fruit')&&s<0)target=[-.198,.376,.358]
  if((job==='post'||job==='artist')&&s<0)target=[-.211,.218,.27]
  if(!target)return
  for(let i=0;i<3;i++)hand[i]=lerp(hand[i],target[i],r)
  b[0]=lerp(b[0],s*.337,r)
  b[1]=lerp(b[1],target[1]>.6?.448:.183,r)
  b[2]=lerp(b[2],target[1]>.6?.231:.128,r)
}
function heldGoods(p,hand){
  const job=p.job
  pose(...hand,0,()=>{
    if(job==='fruit'||job==='shells'){
      for(const s of sides)tube([0,-.017,0],[0,-.164,s*.153],.014,0xcd9658)
      cyl(0,-.24,0,.107,.186,0xb9743b,14,.161)
      for(const h of [-.304,-.211,-.158])cyl(0,h,0,.12+(h+.304)*.33,.018,0xebba74,14)
      for(let i=0;i<6;i++){
        const a=i*2.36
        oval(sin(a)*.092,-.156+.018*sin(4*a),cos(a)*.092,.05,.044,.048,
          job==='fruit'?i%2?0xfa8e28:0xf9b741:i%2?0xf5e2cb:0xe49882,8,5)
      }
    }else if(job==='flowers'){
      for(let i=0;i<7;i++){
        const a=i*2.4,d=i*.016
        const tip=[sin(a)*d,.203+.061*cos(a*3),cos(a)*d]
        tube([0,-.128,0],tip,.006,0x658753,5)
        oval(...tip,.045,.055,.045,[0xffedce,0xf49f9b,0xb5a5e9][i%3],8,5)
      }
    }else if(job==='lantern'){
      tube([0,-.014,0],[0,-.116,0],.014,INK)
      oval(0,-.204,0,.105,.151,.105,0xffbc75,12,7,GLOW)
      for(const h of [-.34,-.073])cyl(0,h,0,.078,.024,0x67463a,12)
    }
  })
}
function streetHat(p){
  if(p.job==='post'){
    cyl(0,.191,.01,.212,.118,0x284758,12,.225)
    oval(0,.143,.157,.205,.024,.126,0x213549)
    box(0,.203,.23,.048,.04,.013,0xfcd489)
  }else if(p.job==='flowers'||p.job==='shells'){
    const straw=0xefcd92
    cyl(0,.167,0,.321,.026,straw,18)
    oval(0,.188,0,.204,.128,.204,straw,14,6)
    cyl(0,.204,0,.208,.036,p.coat,16)
  }else if(p.job==='artist')oval(.034,.192,0,.222,.099,.219,0x97404b,14,7)
  else if(p.job==='music'){
    for(const s of sides)oval(s*.185,0,0,.049,.086,.084,0x2c4356,10,6)
    for(let k=0;k<8;k++){
      const at=i=>[.201*cos(i*PI/8),.267*sin(i*PI/8),-.028]
      tube(at(k),at(k+1),.019,0xe0b8ac,6)
    }
  }
}

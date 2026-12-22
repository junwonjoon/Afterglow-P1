// Painted plants are rooted clusters, with distinct parallax at the crown,
// the boughs and the hanging tips. Only their tips move with the breeze.
const trunks=[],rootFlares=[]
// Sweep both segments through the same five points at the bend. Keep
// trunk rings horizontal so each limb can start on the exact centreline.
function bough(base,bend,tip,r0,r1,r2,bark,trunk=false){
  const axis=trunk?Y:norm(add(norm(sub(bend,base)),norm(sub(tip,bend))))
  const u=norm(cross(axis,abs(axis[1])>.95?X:Y)),v=cross(axis,u)
  const rimAt=(p,r)=>circle(5).map(([a,b])=>add(p,add(mul(u,r*a),mul(v,r*b))))
  const root=rimAt(base,r0),joint=rimAt(bend,r1),end=rimAt(tip,r2)
  function span(from,to,c){
    for(let i=0;i<5;i++){
      const j=(i+1)%5
      face([to[i],to[j],from[j],from[i]],c)
    }
  }
  span(root,joint,bark)
  span(joint,end,trunk?tint(bark,1.06):bark)
  rim(end,bark,axis)
}
function tree(x,z,h=7,kind='camphor',far=false){
  // Keep the same planting sequence on the rest of the hillside. Move
  // trees in the new cutting to the wooded slope above the north bank.
  if(abs(x-HILL_STOP)<42&&z>5&&z<19.9)z=3.6-(z-5)*.76
  const y=heightAt(x,z,true),pine=kind==='pine',r=h*(pine?.39:.35),theta=range(0,TAU)
  cell(x,z)
  const done=plantBase(x,z,0,true)
  const dx=range(-.078,.078)*h,dz=range(-.078,.078)*h
  const tintC=pick([0xc8efdf,0xe0e9cb,0xd7ebea,0xfff8c9,0xd5e3ea,0xe7ffef])
  const bark=pick([0x64545a,0x736055,0x604946,0x795f4f])
  pose(x,y,z,theta,()=>{
    const foot=[0,far?-1.03:-.67,0],fork=[dx*.31,h*.32,dz*.31],tip=[dx,h*.76,dz]
    const onTrunk=height=>height<fork[1]?
      mix(foot,fork,(height-foot[1])/(fork[1]-foot[1])):
      mix(fork,tip,(height-fork[1])/(tip[1]-fork[1]))
    bough(foot,fork,tip,h*.031,h*.022,h*.012,bark,true)
    const tex=pine?PINE:CROWN
    const w=r*(pine?2.55:2.13)
    for(let i=0;i<(far?2:3);i++)card(dx,h*.735,dz,w,h*(pine?.56:.65),i*PI/(far?2:3),tex,tintC,.36,range(-.21,.21))
    if(far)return
    for(let m=0;m<(pine?6:5);m++){
      const k=2.4*m+random()*.41,r1=r*range(.44,.82),b=.4+m*.048
      const v=[dx+r1*sin(k),h*b,dz+r1*cos(k)]
      const end=[dx+r1*sin(k)*1.23,h*(b+.17),dz+r1*cos(k)*1.23]
      detail(1,()=>bough(onTrunk(h*(b-.13)),v,end,h*.013,h*.008,h*.00486,bark))
      const c=tint(tintC,.81+m*.044)
      card(...end,w*.61,h*(pine?.241:.376),k,tex,c,.32,-.33)
      detail(1,()=>card(...end,w*.54,h*(pine?.265:.4),k+PI*.46,tex,c,.35,.31))
    }
    rootFlares.push({x,z,theta,h,bark,anchor:toXZ(onTrunk(.6))})
  })
  done()
  if(far)return
  obstacle(x,z,h*.064,h*.064,0,true,'tree')
  pool(x,z,r*1.53,r*1.53,.54)
  pool(x,z,1.1,1.1,.51)
  trunks.push({x,z,r:h*.037})
}
// Root tips touch the final bank on the downhill side too. The footprint
// of each root is small but the vertical change can exceed a whole step.
function plantRoots(){
  for(const {x,z,theta,h,bark,anchor} of rootFlares){
    const y=heightAt(x,z,true)
    cell(x,z,2)
    for(let i=0;i<5;i++){
      const a=theta+i*1.25,u=x+.48*sin(a),v=z+.48*cos(a)
      const low=heightAt(u,v,true)-.176
      tube([anchor[0],y+.6,anchor[1]],[u,low,v],h*.016,bark,5,h*.00864,PLAIN,false)
    }
  }
  rootFlares.length=0
}
function bamboo(x,z,size=1,count=7){
  cell(x,z)
  const y=heightAt(x,z),leaf=pick([0xbddaac,0xcbe6da,0xe8ebba])
  for(let i=0;i<count;i++){
    const a=range(0,TAU),r=range(.05,.87),hi=range(4.2,7.7)*size
    const x1=x+sin(a)*r,z1=z+cos(a)*r
    cell(x1,z1)
    const done=plantBase(x1,z1)
    const ab=[x1,heightAt(x1,z1)-.27,z1],e=[x1+hi*.14*sin(a),y+hi,z1+hi*.14*cos(a)]
    const c=pick([0x878840,0x76864a,0xa5a35c,0x65784c])
    tube(ab,e,.069,c,5,.04,PLAIN,false)
    detail(2,()=>{
      for(let t=.095;t<=.91;t+=.093)tube(mix(ab,e,t-.0024),mix(ab,e,t+.0024),.081-t*.031,tint(c,.58),5,.08-t*.031,PLAIN,false)
    })
    card(...e,2.86*size,2.38*size,a,BAMBOO,leaf,.51,-.5)
    card(...mix(ab,e,.79),2.56*size,2.07*size,a+1.38,BAMBOO,leaf,.48,.58)
    detail(1,()=>card(...mix(ab,e,.61),1.77,1.5,a+2.25,BAMBOO,leaf,.41,-.1))
    done()
  }
  pool(x,z,3,3,.54)
  obstacle(x,z,1.48,1.48,0,true,'bamboo')
  brush(x,z,.84,1.82,.58)
  trunks.push({x,z,r:.74})
}
function blocksRest(x,z,r){
  return seats.some(seat=>dist(x,z,...seat.exit)<r+.67)
}
function tufts(x,z,size=1,force=false){
  const y=heightAt(x,z)
  if(y<.36)return
  const a=random()*PI,c=pick([0xe6f6b7,0xe6f5d0,0xedffdf,0xd7f2d6])
  if(doorstep(x,z,size*.11)||treadAt(x,z)>-Infinity||blocksRest(x,z,size*.11))return
  const done=plantBase(x,z,size*.31)
  cell(x,z,force?1:2)
  for(let i=0;i<(force?3:2);i++)card(x,y+.26*size,z,.82*size,.72*size,a+i*1.49,DAISY,c,.17*size,.18)
  cell(x,z)
  done(brush(x,z,size*.293,size*.624,.38))
}
function shrub(x,z,w=1,h=.84){
  const y=heightAt(x,z),a=range(0,PI)
  if(doorstep(x,z,w*.43)||treadAt(x,z)>-Infinity||blocksRest(x,z,w*.394))return
  const done=plantBase(x,z,w*.48)
  cell(x,z)
  for(let i=0;i<3;i++)card(x,y+h*.46,z,w*1.32,h*1.32,a+1.064*i,CROWN,0xd2e8ce,.145,.12)
  done(brush(x,z,w*.5,h*1.1),w)
  if(w>1.27)obstacle(x,z,w*.64,w*.64,0,true,'shrub')
}
function blossoms(x,y,z,h=1,style=BLUE){
  const theta=range(0,PI),c=pick([0xf6efff,0xd4ecff,0xe0d9ff,0xfffcff,0xf6faff])
  for(let i=0;i<3;i++)card(x,y+.34*h,z,h*1.2,h*.98,theta+i*1.08,BUSH,0xabcbbb,.066,.12)
  const n=h>.72?5:3
  for(let k=0;k<n;k++){
    const a=k*TAU/n+theta,r=h*range(.15,.345)
    const xx=x+sin(a)*r,zz=z+cos(a)*r,yy=y+range(.51,.85)*h
    const s=range(.36,.56)*h
    const flower=(style===PINK||random()<.12)?PINK:BLUE
    card(xx,yy,zz,s,s,a,flower,c,.064,.28)
    detail(2,()=>card(xx,yy-.016,zz,s*.97,s*.96,a+1.44,flower,c,.067,-.34))
  }
}
function hydrangea(x,z,h=1,style=BLUE){
  if(blocksRest(x,z,h*.384))return
  const lot=doorstep(x,z,h*.5)
  if(lot){
    const {u,front,doorW}=lot.porch
    const hand=((x-lot.x)*lot.c-(z-lot.z)*lot.s-u)<0?-1:1
    let bed
    for(const offset of [0,.51,.94,1.47]){
      for(const s of [hand,-hand]){
        const p=lotPosition(lot,u+s*(doorW/2+.68+h*.51+offset),front+1.553)
        if(!blocksRest(...p,h*.38)&&roadDist(...p)>2.06&&away(...p,h*.39)&&!doorstep(...p,h*.46)&&treadAt(...p)===-Infinity){
          bed=p;break
        }
      }
      if(bed)break
    }
    if(!bed)return
    ;[x,z]=bed
  }
  const done=plantBase(x,z,h*.54)
  cell(x,z,1);blossoms(x,heightAt(x,z)-.02,z,h,style);cell(x,z)
  done(brush(x,z,h*.54,h,.86),h*.91)
  if(h>.78)obstacle(x,z,h*.65,h*.65,0,true,'hydrangea')
}
function flowerPot(x,y,z,s=1,style=BLUE){
  const c=pick([0xc58163,0xcc947c,0x648ca6,0xf4d7aa,0x879887])
  cyl(x,y+.19*s,z,.16*s,.38*s,c,9,.235*s)
  cyl(x,y+.356*s,z,.251*s,.076*s,tint(c,1.13),10)
  cyl(x,y+.398*s,z,.213*s,.014*s,0x533941,9)
  if(style===DAISY){
    for(let i=0;i<3;i++)card(x,y+.672*s,z,.67*s,.65*s,i*1.046,DAISY,WHITE,.12)
  }else blossoms(x,y+.37*s,z,.57*s,style)
}
function boulder(x,z,r=1,y=heightAt(x,z),shade=0x8e8d97){
  cell(x,z)
  let rise
  pose(x,y-.08,z,random()*PI,()=>{
    rise=r*range(.52,.97)
    oval(0,0,0,r,rise,r*.84,shade,7,4,WALL)
  },range(-.26,.26),range(-.4,.4))
  pool(x,z,r*1.64,r*1.63,.58)
  if(r>.38&&y>-.1)low(obstacle(x,z,1.6*r,1.6*r,0,true,'boulder'),y-.08+rise).rock=rise
}

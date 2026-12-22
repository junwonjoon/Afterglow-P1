// A through profile, following the 5.4% rail grade. X points along the
// train, u across it, and y is measured from the rail. No grass triangles
// or end wall cross the train's path for the entire length of the bore.
const ARCH=2.23,SPRING=2.47,wingGuards=[]
const BORE_LIGHT=rect(33,0,0,1,1),lampStart=2.25,lampPitch=6
const WING_STEPS=5,WING_HALF=.347
// All stones across a wing share one vertical texture projection. The
// ends and underside close against the portal and the base of the cut.
function wingSection(left,right,rail,j){
  const base=rail-4.46,span=rail+PORTAL_ROOF-.7-base
  const along=norm([right[0]-left[0],0,right[2]-left[2]]),normal=[-along[2],0,along[0]]
  const axis=mul(normal,WING_HALF)
  const foot=p=>[p[0],base,p[2]]
  const uv=(i,p)=>[.12+.71*i/WING_STEPS,1-(p[1]-base)/span]
  const paint=0xb8b7b2
  for(const s of sides){
    const a=add(left,mul(axis,s)),b=add(right,mul(axis,s))
    const coords=[uv(j-1,a),uv(j,b),uv(j,foot(b)),uv(j-1,foot(a))]
    face([a,b,foot(b),foot(a)],paint,WALL,mul(normal,s),[1,1,.47,.47],0,coords)
  }
  const lo=sub(left,axis),hi=add(left,axis),l=sub(right,axis),h=add(right,axis)
  face([lo,l,h,hi],paint,WALL,Y)
  face([foot(hi),foot(h),foot(l),foot(lo)],paint,WALL,[0,-1,0])
  const end=crop(WALL,.32,0,.102,1)
  if(j===1)face([lo,hi,foot(hi),foot(lo)],paint,end,mul(along,-1))
  if(j===WING_STEPS)face([h,l,foot(l),foot(h)],paint,end,along)
  block(mix(left,right,.5),mul(sub(right,left),.5),[0,.09,0],mul(normal,WING_HALF+.038),0xbfb9ac,FLAGSTONE)
}
// On the open side a portal is a stone retaining wall. On the hillside
// side there is soil right up to that wall, at the level of its cap.
// Use the same short segments as the visible stones for the upper seam.
function fillWingBanks(changes,key){
  for(let i=0;i<wingGuards.length;i+=WING_STEPS){
    const {a,track}=wingGuards[i],end=wingGuards[i+WING_STEPS-1].b
    const side=Math.sign(a[2]-track),forward=Math.sign(end[0]-a[0])
    const length=abs(end[0]-a[0])
    for(let d=1/SUB-1;d<length+3.25;d+=1/SUB){
      const x=a[0]+d*forward,u=clamp(d/length)*WING_STEPS,j=min(WING_STEPS-1,floor(u))
      const line=wingGuards[i+j]
      const [,cap,wall]=mix(line.a,line.b,u-j)
      const tail=max(d-length,0)
      for(let r=3.5;r<10;r+=1/SUB){
        const z=track+side*r,offset=side*(z-wall)
        if(d<0&&r<4)continue
        // Keep the steep part within the masonry, out of reach on either
        // side. Past the last stone, taper the bank into the meadow.
        const inside=step(-.018-.71*tail,.018+.09*tail,offset)
        const fade=inside*step(4.25,2.35,offset)*step(3.25,.04,tail)
        if(fade<=0)continue
        const base=heightAt(x,z,true)
        const shoulder=.76*step(.09,1.78,offset)
        const upper=cap-.28+shoulder-.57*tail
        const target=d<0?lerp(upper,heightAt(a[0]-forward,z,true),-d):upper
        const dy=(target-base)*fade
        if(dy>.001)changes.set(key(x*SUB,z*SUB),{a:x*SUB,b:z*SUB,dy})
      }
    }
  }
}
function tunnelMouth({x,dir},hill=false){
  const track=trackZ(hill),line=u=>railLevel(u,hill)
  const P=(d,u,y)=>[x+dir*d,line(x+dir*d)+y,track+u]
  const arch=(d,t,r=ARCH)=>P(d,r*cos(t),SPRING+r*sin(t))
  const front=[-dir,0,0],flat=[0,1,0],rim=0xc9bcae
  const archCount=18,crown=PORTAL_ROOF
  cell(x,track)
  obstacle(x+dir*1.94,track,4.66,8.01,0,false,'tunnel').dir=dir
  const soil=u=>[x+dir,heightAt(x+dir,track+u,true),track+u]
  const stoneFace=(points,paint,ao)=>{
    const uv=points.map(([,h,z])=>[.5+(z-track)/8,(line(x)+crown-h)/(crown+2)])
    face(points,paint,WALL,front,ao,0,uv)
  }
  // A shallow stone sill supports the railing and meets the hillside.
  for(let i=-4;i<4;i++){
    face([P(0,i,crown),P(0,i+1,crown),soil(i+1),soil(i)],0xb8b4a7,crop(FLAGSTONE,(i+4)%4*.25,.41,.25,.25),Y)
  }
  // The back of the lintel is an accessible viewpoint on the hill.
  // Mark the change of level with a slender, continuous iron railing.
  for(let i=-2;i<=2;i++){
    box(...P(.694,i*1.99,crown+.561),.091,1.083,.091,0x435566)
    box(...P(.694,i*1.99,crown+1.114),.124,.044,.124,0x798594)
  }
  for(const dy of [.46,.752,1.056])box(...P(.694,0,crown+dy),.076,.055,7.96,0x435566)
  for(const s of sides){
    const a=s*ARCH,b=4*s
    stoneFace([P(0,a,crown),P(0,b,crown),P(0,b,-2),P(0,a,-2)],0xb2b1ad,[.9,.91,.52,.48])
    face([P(0,b,crown),soil(b),P(1,b,-2),P(0,b,-2)],0x929698,crop(WALL,.16,0,.15,1),[0,0,s])
    // Spring blocks, dressed side stones and low guard rails.
    for(let j=0;j<5;j++){
      const h=.594*j-.491
      box(x-dir*.145,line(x)+h+.283,track+s*(ARCH+.258),.372,.578,.516,j%2?0xc1b4a6:0xd1c3ae,FLAGSTONE,.86)
    }
    box(x-dir*.118,line(x)+2.47,track+s*3.726,.562,5.89,.73,0x989999,crop(WALL,.33,0,.14,1),.57)
    for(const u of [ARCH+.23,3.717]){
      box(x-.22*dir,line(x)+SPRING-.007,track+s*u,.554,.176,.763,0xe1d4bf,FLAGSTONE)
    }
    // Splayed wing walls end below the banks on both sides of the cutting.
    const wing=(d,u,h)=>P(-d,s*u,h)
    let left
    for(let j=0;j<=WING_STEPS;j++){
      const d=j*1.15,u=3.92+.28*d,base=heightAt(x-dir*d,track+u*s,true)
      const top=lerp(crown-.77,max(.36,base-line(x-dir*d)+.096),j/WING_STEPS)
      const right=wing(d,u,top)
      if(left){
        wingSection(left,right,line(x),j)
        wingGuards.push({a:left,b:right,track})
      }
      left=right
    }
  }
  for(let i=0;i<archCount;i++){
    const a=PI*i/archCount,b=PI*(i+1)/archCount
    const f=arch(0,a),g=arch(0,b)
    stoneFace([P(0,f[2]-track,crown),P(0,g[2]-track,crown),g,f],0xa9a7a2,[1,1,.78,.78])
    const stone=tint(rim,.94+.12*hash(i,71)),outer=ARCH+.51
    const u=a+.003,v=b-.003
    const p=arch(-.331,u),q=arch(-.331,v),r=arch(-.331,v,outer),t=arch(-.331,u,outer)
    const inward=[0,-sin((a+b)/2),-cos((a+b)/2)]
    face([t,r,q,p],stone,FLAGSTONE,front,[1,.99,.85,.83])
    face([p,q,g,f],0x898582,WALL,inward)
    face([t,r,arch(0,v,outer),arch(0,u,outer)],stone,FLAGSTONE,mul(inward,-1))
  }
  box(x-dir*.167,line(x)+crown-.073,track,.751,.271,8.424,0xbbb4ad,FLAGSTONE,.75)
  box(x-dir*.249,line(x)+5.24,track,.287,.628,.608,0xd9cfb6,FLAGSTONE)
  // Darkening courses and ties remain visible between pools of light.
  const sections=[0,1.24,3.64,6.93,11.73,18.74,26,TUBE]
  for(let i=1;i<sections.length;i++){
    const d=sections[i-1],e=sections[i]
    cell(x+dir*d,track)
    const wall=tint(0x56586a,.15+.85*exp(-d*.21))
    for(let k=0;k<archCount;k++){
      const a=k*PI/archCount,b=(k+1)*PI/archCount,t=(a+b)*.5
      face([arch(d,a),arch(e,a),arch(e,b),arch(d,b)],wall,WALL,[0,-sin(t),-cos(t)],[1,.75,.75,1])
    }
    for(const s of sides){
      const u=ARCH*s
      face([P(d,u,SPRING),P(e,u,SPRING),P(e,u,-.63),P(d,u,-.63)],wall,WALL,[0,0,-s],[1,.76,.52,.72])
    }
    face([P(d,-ARCH,-.41),P(e,-ARCH,-.41),P(e,ARCH,-.41),P(d,ARCH,-.41)],0x3b3943,PLAIN,flat)
  }
  // A recessed ceiling fixture and two hooded marker lights per bay.
  // Their spacing also drives the light falling on masonry and the train.
  for(let d=lampStart;d<TUBE-1;d+=lampPitch){
    cell(x+dir*d,track)
    box(...P(d,0,4.599),.51,.229,1.127,0x333743)
    box(...P(d,0,4.411),.383,.151,.881,0xffe3ad,BORE_LIGHT)
    for(const side of sides){
      const u=side*(ARCH-.101)
      box(...P(d,u,2.25),.44,.409,.208,0x3a393e)
      box(...P(d,u-side*.173,2.251),.308,.227,.144,0xffc475,BORE_LIGHT)
      box(...P(d,u-side*.095,2.406),.469,.078,.346,0x474552)
    }
  }
  box(x+dir*TUBE,line(x+dir*TUBE)+1.98,track,.27,6.23,4.59,0x0a0c19)
  if(hill)return
  for(let j=0;j<7;j++){
    const u=x+dir*(4.23+range(-2.6,2.64)),v=track+pick(sides)*range(4.71,8.43)
    tree(u,v,range(6,13),'pine',true)
  }
}

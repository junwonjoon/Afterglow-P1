const signCanvas=document.createElement('canvas')
signCanvas.width=1024;signCanvas.height=1024
const signCtx=signCanvas.getContext('2d'),boards=new Map()
const translatedBoards=[]
function drawSign({label,x,y,color,base}){
  const g=signCtx
  const text=typeof label==='string'?label:label[prefs.signs]
  g.fillStyle=base;g.fillRect(x,y,256,64)
  g.fillStyle=color
  g.font=prefs.signs==='ja'?'600 34px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif':
    '600 35px "Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif'
  g.textAlign='center';g.textBaseline='middle'
  g.fillText(text,x+128,y+33,228)
}
function repaintSigns(){translatedBoards.forEach(drawSign)}
function lettering(label,color='#f8ecce',base='#795647'){
  const key=(label.ja||label)+color+base
  if(boards.has(key))return boards.get(key)
  const j=boards.size,x=(j%4)*256,y=floor(j/4)*64
  if(j>=64)throw Error('Too many street signs')
  const board={label,x,y,color,base}
  if(typeof label!=='string')translatedBoards.push(board)
  drawSign(board)
  const tex=rect(9,(x+2)/1024,(y+2)/1024,252/1024,60/1024)
  boards.set(key,tex)
  return tex
}
function lightAt(x,y,z,w=.95,c=0xffac55,strong=false){
  const q=world([x,y,z])
  lights.push({x:q[0],y:q[1],z:q[2],w,c,strong})
}
function lantern(x,y,z,s=1,hue=0xffcc85){
  oval(x,y,z,.156*s,.264*s,.156*s,hue,10,7,PAPER)
  for(const a of sides)cyl(x,y+a*.237*s,z,.105*s,.046*s,INK,9)
  detail(2,()=>{
    for(let j=-2;j<=2;j++){
      const r=sqrt(1-(j*.288)**2)*.159*s
      cyl(x,y+.074*s*j,z,r,.009*s,tint(hue,.92),10)
    }
  })
  lightAt(x,y,z,s*.98,0xff984a)
}
function streetlight(x,z,type=0){
  const y=heightAt(x,z)
  cell(x,z)
  pose(x,y,z,0,()=>{
    if(type===2){
      cyl(0,.02,0,.33,.36,0x9d9a96,8,.28)
      cyl(0,.476,0,.148,.66,0xa3a09a,7,.133)
      box(0,.842,0,.57,.13,.57,0xaaa5ad,WALL)
      box(0,1.082,0,.361,.36,.36,0xffdfa7,PAPER)
      for(const i of sides)for(const j of sides)box(i*.18,1.08,j*.18,.065,.396,.065,0x898689)
      pose(0,1.347,0,PI*.25,()=>cyl(0,0,0,.567,.189,0x898e89,4,.184))
      oval(0,1.521,0,.104,.136,.104,0x807b7c,7,4)
      lightAt(0,1.08,0,.74)
    }else{
      const h=type?2.48:3.2
      cyl(0,h*.49,0,.075,h+.43,type?WOOD:IRON,8,.048)
      cyl(0,.083,0,.149,.688,0x6e707e,8,.106)
      box(0,h+.18,0,.379,.5,.379,0xffdca1,PAPER)
      for(const a of sides)for(const b of sides)box(.182*a,h+.18,.182*b,.034,.538,.034,0x35394a)
      box(0,h-.08,0,.452,.066,.452,INK)
      pose(0,h+.52,0,PI*.25,()=>cyl(0,0,0,.438,.23,0x363848,4,.083))
      cyl(0,h+.67,0,.041,.136,INK)
      lightAt(0,h+.18,0,1.36,0xffb168)
    }
  })
  obstacle(x,z,.35,.35,0,true,'lamp')
  pool(x,z,4.68,4.68,1,true)
}
function signpost(x,z,yaw,text,back='',high=1.3){
  cell(x,z)
  pose(x,heightAt(x,z),z,yaw,()=>{
    box(0,high*.46,0,.11,high+.25,.105,0x987972,PLANKS)
    box(0,high,0,1.29,.324,.12,0x8e7068)
    panel([0,high,.062],[.62,0,0],[0,.148,0],WHITE,lettering(text))
    if(back)panel([0,high,-.062],[-.62,0,0],[0,.148,0],WHITE,lettering(back))
    box(0,high+.18,0,1.375,.05,.225,0x514247)
  })
  obstacle(x,z,1.32,.16,yaw,false,'sign')
  pool(x,z,.7,.6,.33)
}
function seat(id,x,z,yaw,style='bench',width=2.28,deckY){
  if(style==='bench')width=max(width,2.56)
  const y=deckY??heightAt(x,z),c=cos(yaw),s=sin(yaw),platform=style==='platform'
  const f=platform?.51:.306,top=platform?.49:.455
  if(deckY===undefined&&!onPier(x,z))padLand(x,z,width+.27,f*2+.32,yaw,y,1.3,true)
  cell(x,z)
  pose(x,y,z,yaw,()=>{
    const n=platform?7:4
    for(let i=0;i<n;i++){
      box(0,top-.045,((i+.5)*2/n-1)*f,width,.09,f*2/n-.012,pick([0xf4e3c8,0xf3d1ba,0xf4ddb9]),grain())
    }
    for(const a of sides){
      const t=(width*.5-.199)*a
      box(t,.345,0,.126,.1,2*f+.026,0x695155)
      for(const b of sides)box(t,.112,f*b*.71,.13,.562,.102,platform?0x735042:IRON)
      if(!platform)box(t,.594,-f+.045,.09,.78,.087,0x54474b)
    }
    if(!platform){
      for(let i=0;i<2;i++)box(0,.728+i*.163,-f+.107,width,.137,.057,0xe6d5ba,grain())
    }else box(0,.265,f-.086,width-.11,.16,.126,0x6c4746)
  })
  const of=platform?-.31:0
  const chair={id,x:x+of*c+.08*s,z:z-of*s+.08*c,y,yaw,width,style,top,
    exit:[x+s*(f+.72)+of*c,z+c*(f+.72)-of*s],
    cat:[x+c*.735+s*.04,y+top,z-s*.735+c*.04]}
  seats.push(chair)
  low(obstacle(x,z,width,f*2,yaw,false,'seat '+id),y+top,'wood')
  // A backrest is a separate, narrow board. When the feet are on the
  // seat the player may walk up to it and jump onto it from either side.
  if(!platform){
    const rear=.068-f
    low(obstacle(x+rear*s,z+rear*c,width,.136,yaw,false,'backrest '+id),y+.96,'wood')
  }
  pool(x,z,width*.95,1.25,.72,false,yaw)
  return chair
}
// The body and coping each form a closed strip. A mitred corner is shared
// by its two segments so a bend can't open up a wedge of daylight.
// Keep coping and collision heights when laying out the path. Fit the
// masonry to the soil only after the nearby house lanes are cut and filled.
const retainingWalls=[]
function buildWalls(){
  for(const {points,height,skip} of retainingWalls){
    const place=stoneCourse(points,height,skip)
    for(let i=1;i<points.length;i++){
      if(skip.includes(i))continue
      cell(points[i][0],points[i][1])
      place(i)
    }
  }
  retainingWalls.length=0
}
function stoneCourse(points,height,skip){
  const joints=points.map(([x,z,h],i)=>{
    const a=i&&!skip.includes(i)?points[i-1]:null
    const b=i+1<points.length&&!skip.includes(i+1)?points[i+1]:null
    const prev=a?norm([z-a[1],0,a[0]-x]):null,next=b?norm([b[1]-z,0,x-b[0]]):null
    const crossway=prev&&next?norm(add(prev,next)):(prev||next||X)
    const rim=mul(crossway,1/max(.74,dot(crossway,prev||next||X)))
    const y=h??heightAt(x,z)
    return {x,z,top:y+height,bottom:y-.57,rim}
  })
  for(let i=1;i<joints.length;i++){
    if(skip.includes(i))continue
    const a=joints[i-1],b=joints[i]
    const n=max(8,ceil(dist(a.x,a.z,b.x,b.z)/.08))
    for(let j=0;j<=n;j++){
      const f=j/n
      for(const s of [-1,0,1]){
        const [dx,,dz]=mul(mix(a.rim,b.rim,f),s*.177)
        const y=heightAt(lerp(a.x,b.x,f)+dx,lerp(a.z,b.z,f)+dz)-.14
        const drop=lerp(a.bottom,b.bottom,f)-y
        if(drop>0){a.bottom-=drop;b.bottom-=drop}
      }
    }
  }
  function section(p,cap){
    const rim=mul(p.rim,cap?.214:.175)
    const top=[p.x,p.top+(cap?.048:-.046),p.z],bottom=[p.x,cap?p.top-.047:p.bottom,p.z]
    return [add(top,rim),sub(top,rim),sub(bottom,rim),add(bottom,rim)]
  }
  return i=>{
    const a=joints[i-1],b=joints[i],forward=norm([b.x-a.x,0,b.z-a.z])
    const right=[forward[2],0,-forward[0]]
    const top=norm(cross(forward.map((v,k)=>k===1?(b.top-a.top)/dist(a.x,a.z,b.x,b.z):v),right))
    const normals=[top,mul(right,-1),mul(Y,-1),right]
    for(const cap of [false,true]){
      const u=section(a,cap),v=section(b,cap)
      const paint=cap?0xb3b2ac:0xdce0e1,texture=cap?FLAGSTONE:WALL
      for(let k=0;k<4;k++){
        const j=(k+1)%4
        face([u[k],v[k],v[j],u[j]],paint,texture,normals[k],cap||k%2===0?null:k===1?[1,1,.45,.45]:[.45,.45,1,1])
      }
      const end=cap?texture:crop(texture,.12,0,.29,1)
      const ao=cap?null:[1,1,.48,.48]
      if(i===1||skip.includes(i-1))face(u,paint,end,mul(forward,-1),ao)
      if(i===joints.length-1||skip.includes(i+1))face(v,paint,end,forward,ao)
    }
  }
}
// Variable-height fence and retaining wall. All points follow the walking surface.
function rail(points,kind='timber',height=.83,skip=[]){
  const stone=kind==='stone',iron=kind==='iron'||kind==='bridge'||kind==='lineside'
  const paint=iron?0x415367:0x81534a
  const wall=stone?[]:null
  if(wall)retainingWalls.push({points:wall,height,skip})
  let old
  for(let i=0;i<points.length;i++){
    const [x,z,h]=points[i],y=h??heightAt(x,z)
    cell(x,z)
    if(stone)wall.push([x,z,y])
    else{
      const d=iron?.077:.118
      box(x,y+height*.43,z,d,height*1.16+.22,d,paint)
      box(x,y+height+.047,z,d*1.23,.048,d*1.23,iron?0x82919c:0x543f43)
    }
    if(old&&!skip.includes(i)){
      const [a,b,c]=old,L=dist(x,z,a,c)
      if(!stone)for(const t of iron?[.37,.72,1]:[.47,1]){
        beam([x,y+height*t,z],[a,b+height*t,c],iron?.043:.087,iron?.051:.1,paint)
      }
      const part=obstacle((x+a)/2,(z+c)/2,stone?.374:.1,L+.07,atan2(x-a,z-c),false,'rail')
      if(kind==='bridge')part.deck=true
      // Keep the fence for scenery and planting setbacks. It has no
      // collision at any height, including when jumping across the track.
      if(kind==='lineside')part.soft=true
      else if(kind!=='bridge'){
        const cap=height+(stone?.048:iron?.026:.05)
        part.kind=kind
        low(part,(y+b)/2+cap,kind==='timber'?'wood':'stone',(y-b)/L)
      }
      pool((x+a)/2,(z+c)/2,.6,L,.25,false,atan2(x-a,z-c))
    }
    old=[x,y,z]
  }
}
function wayside(i,start,end,offset,kind,h,spacing=1.8){
  const a=[],n=ceil((end-start)/spacing)
  for(let k=0;k<=n;k++){
    const p=routes[i].sample(lerp(start,end,k/n),offset)
    a.push([p.x,p.z])
  }
  rail(a,kind,h)
}
function windBell(x,y,z){
  bells.push(world([x,y,z]))
  tube([x,y+.26,z],[x,y+.1,z],.009,0x5a4841,4)
  oval(x,y,z,.083,.105,.083,0xadc8ce,9,5)
  cyl(x,y-.06,z,.083,.016,0xef8574)
  panel([x,y-.247,z],[.039,0,0],[0,.127,0],0xfdd8ae,PLAIN,null,null,[0,0,.29,.29])
}


// Ceramic roofs are low, slightly concave sweeps. The projected field of
// blue tiles stays when the individual rolls, joints and end caps drop out.
const roofHues=[0xb6d4fb,0xb4e2cc,0x9cb5d9,0xd7d9ed,0x9ed7d2,0xe7b6ab,0xb3bec5]
const wallHues=[0xfffbed,0xfdeac6,0xd1dfde,0xf6d3ad,0xfff1df,0xe2edff,0xffe1bd,0xd7e8d6]
function roof(y,w,d,rise,c,hip=0,lift=0){
  const half=w*.5,depth=d*.5,peak=y+rise,rd=half-hip
  const tileCount=max(4,round(w/.257)),len=hypot(depth,rise)
  const ridge=tint(crossColor(c,0x48738a),.96),trim=tint(ridge,.67)
  function point(f,t,s){
    const h=peak-rise*t-.141*sin(PI*t)+lift*pow(abs(f),5.)*t
    return [(rd+hip*t)*f,h,s*depth*t]
  }
  const rows=max(4,round(len/.34))
  for(const s of sides){
    const n=norm([0,depth,s*rise])
    for(let j=0;j<3;j++){
      const a=j/3,b=(j+1)/3
      const u=(rd+hip*a)/2.071,v=(rd+hip*b)/2.071
      face([point(-1,a,s),point(1,a,s),point(1,b,s),point(-1,b,s)],c,ROOF,n,[.92,.92,1,1],0,
       [[-u+.5,a*rows/6],[u+.5,a*rows/6],[v+.5,b*rows/6],[-v+.5,b*rows/6]])
    }
    if(hip>0){
      face([[s*rd,peak,0],[s*half,y+lift,depth],[s*half,y+lift,-depth]],c,ROOF,norm([s*rise,hip,0]),null,0,
        [[.5,0],[.5+depth/2.071,hypot(rise,hip)/2],[.5-depth/2.071,hypot(rise,hip)/2]])
      box(s*half,y-.083+lift,0,.16,.18,d+.08,trim)
    }else{
      face([[s*(half-.49),peak-.07,0],[s*(half-.49),y-.15,depth-.48],[s*(half-.49),y-.15,-depth+.48]],0xe8d8bf,PLASTER,[s,0,0],[.68,1,1])
    }
    for(const q of sides){
      const a=point(q,0,s),b=point(q,.56,s),e=point(q,1,s)
      const down=[0,-.118,0]
      beam(add(a,down),add(b,down),.226,.162,0x563e41)
      beam(add(b,down),add(e,down),.226,.162,0x563e41)
      detail(1,()=>{
        tube(a,b,.089,ridge,7,.083)
        tube(b,e,.083,ridge,7,.081)
      })
    }
    const segments=lift?6:1
    for(let k=0;k<segments;k++){
      const a=point(-1+2*k/segments,1,s),b=point(-1+2*(k+1)/segments,1,s)
      const down=[0,-.089,0]
      beam(add(a,down),add(b,down),.194,.17,trim)
    }
    detail(2,()=>{
      for(let k=0;k<=tileCount;k++){
        const f=-1+2*k/tileCount, e=point(f,1,s)
        const onEdge=add(e,[0,.012,0])
        const a=point(f,.72,s)
        tube(a,onEdge,.044,ridge,5,.068,PLAIN,false)
        tube(onEdge,add(onEdge,[0,-.024,s*.077]),.074,ridge,7,.071)
        if(!hip&&k%2===0){
          const up=point(f,.28,s)
          beam(up,a,.029,.055,ridge)
          beam(point(f,.025,s),up,.027,.052,ridge)
        }
        if(k%2===1){
          const under=[0,-.19,0]
          beam(add(point(f,.76,s),under),add(e,under),.08,.09,0x815346)
        }
      }
      for(let i=1;i<rows;i++){
        const a=point(-1,i/rows,s),b=point(1,i/rows,s)
        beam(a,b,.022,.023,trim)
      }
    })
  }
  tube([-rd-.12,peak,0],[rd+.12,peak,0],.136,ridge,10)
  detail(1,()=>{
    for(let j=-rd;j<rd;j+=.342)tube([j,peak,0],[j+.032,peak,0],.148,trim,8)
    for(const s of sides)tube([s*rd,peak,0],[s*(rd+.15),peak+.06,0],.171,ridge,10)
  })
  box(0,y-.168,0,w-.18,.064,d-.18,0x714e4c)
  // Sample the same three tile courses as the faces above. At each hip
  // use the end triangle. The narrow centre roll raises the contact.
  roofPanel(0,y-.2,0,w,d,(u,v)=>{
    const t=abs(v)/depth,k=hip?max(0,(abs(u)-rd)/hip):0
    const bow=.141*sin(PI/3)*min(1,3*t,3*(1-t))
    const surface=k>t?peak-(rise-lift)*k:peak-(rise-lift)*t-bow
    return surface+.055+.091*step(.19,0,max(abs(v),abs(u)-rd))
  })
}
function crossColor(a,b){
  const x=rgb(a),y=rgb(b)
  return x.map((v,i)=>v*y[i]/221)
}
const canLight=style=>style%5!==4
function panes(x,y,z,w,h,style,shutter=false,passage=false,through=null){
  const f=style%4
  const dark=!canLight(style)
  const frame=style%3===0?0x564345:0x63403a
  const c=dark?0x456176:pick([0xfff1e1,0xd1d2ec,0xffefbe,0xffd7c5,0xe3ebff])
  // The four sides meet around a real opening. No backing plate sits
  // seven millimetres behind the window. Keep the reveal even in the
  // distant silhouette, with fine muntins filtered on the pane itself.
  for(const s of sides){
    box(x+s*(w/2+.028),y,z+.035,.056,h,.151,frame)
    box(x,y+s*(h/2+.03),z+.032,w+.112,.06,.144,frame)
  }
  const schedule=abs(floor((origin[0]+origin[2])*1.08+style+x*3))%6
  const glass=dark?30:(f===2?18:f===3?24:12)+schedule
  // The integer part identifies a room across camera turns. Put it in
  // unused UV space so the vertex format and draw count stay unchanged.
  // Only one actual pane faces the passage, even when the room wraps
  // around a corner. The sign is independent of the lighting schedule.
  const room=(passage&&!dark?-1:1)*(4*houses.length+(y>3?2:0)+(x>0?1:0))
  // Use the pane's position, not the world generator's random stream.
  // Signed aspect keeps the same sill plants on every visit and reflection.
  const [u,v,q]=world([x,y,z])
  const plants=hash(round(u*16),round(q*16)+8192*round(v*16))<.36
  // The teahouse gets its own profile. Keep other residents stable
  // across visits, without consuming the landscape's random sequence.
  const guest=room<0&&houses[houses.length-1].type!=='tea'
  const row=guest?1+floor(hash(round(u*16),round(q*16))*(indoorFolk.length-1)):0
  const aspect=(plants?1:-1)*(round(100*w/h)+512*row)
  if(through)openWindow(through,x,y,z,w,h,frame)
  else panel([x,y,z+.069],[w/2,0,0],[0,h/2,0],c,rect(glass,room*2,2*aspect,1,1),Z,[.76,.76,1,1])
  detail(1,()=>{
    box(x,y-h*.5,z+.125,w+.187,.103,.24,frame)
    box(x,y+h*.5+.053,z+.118,w+.29,.092,.214,WOOD)
    if(shutter){
      box(x+w*.317,y,z+.151,.34*w,h,.06,0xd9c3b7,PLANKS)
      for(const a of sides)box(x+w*(.317+a*.16),y,z+.198,.041,h+.016,.068,frame)
    }
  })
}
function drape(x,y,z,w,h,c=WHITE,panels=4){
  tube([x-w*.59,y+.052,z],[x+w*.59,y+.052,z],.031,0x453334,6)
  for(let i=0;i<panels;i++){
    const p=x-w*.5+(i+.5)*w/panels,sw=w/panels
    const tex=panels===1?NOREN:crop(NOREN,i/ panels,0,1/panels,1)
    for(let j=0;j<2;j++){
      const u=p+(j-1)*sw*.484, v=p+j*sw*.484
      const k=range(-.045,.035)
      face([[u,y,z],[v,y,z],[v,y-h+k,z+.03*(1-j)],[u,y-h+k,z+.03*j]],c,crop(tex,j*.5,0,.5,1),Z,[.8,.8,1,.96],[0,0,.187,.166])
    }
  }
}
// Pin the shoulders to the rod. The folds, sleeves and hem share vertices
// and wind weights, so a sleeve cannot slide through the body of a shirt.
function laundry(u,y,z,w,h,c,shirt){
  const rows=[0,.36,.68,1].map(t=>[-1,-.74,0,.74,1].map((s,j)=>{
    const fold=[.26,-.67,.83,-.45,.44][j]
    const neck=shirt&&j===2?.047*(1-t):0
    const sag=.009*t*cos(2*u+4*s)
    return [u+w*s*(1+.025*t),y-.006-h*t-neck+sag,z+.013*(1-t)+.021*fold*t]
  }))
  // At full wind the shader moves a weight of 1 by at most 0.60 m
  // horizontally. Leave clearance on both sides for every house yaw.
  const sway=[0,.062,.147,.25],shade=[.9,1,.93,.99,.87]
  for(let i=0;i<rows.length-1;i++){
    const a=rows[i],b=rows[i+1]
    for(let j=0;j<a.length-1;j++){
      face([a[j],a[j+1],b[j+1],b[j]],c,PLAIN,Z,
        [shade[j],shade[j+1],shade[j+1],shade[j]],[sway[i],sway[i],sway[i+1],sway[i+1]])
    }
  }
  if(shirt)for(const side of sides){
    const j=side<0?0:4
    const shoulder=rows[0][j],seam=rows[1][j]
    face([shoulder,add(shoulder,[.136*side,-.089,0]),add(seam,[.093*side,-.053,.019]),seam],
      c,PLAIN,Z,[shade[j],.98,.84,shade[j]],[0,.024,.088,sway[1]])
  }
  for(const side of sides)box(u+w*side*.74,y,z+.023,.026,.098,.028,0xc59c7c)
}
function washingLine(railY,railZ,balcony){
  // Clamp over the second baluster at either end, then angle the arms
  // inboard, halfway between the handrail and the deepest window sill.
  const end=balcony*7/16,y=railY+.632,z=railZ-.273,width=balcony*.81
  for(const side of sides){
    const x=end*side
    box(x,railY,railZ,.114,.134,.127,IRON)
    const elbow=[x,railY+.317,railZ]
    beam([x,railY+.046,railZ],elbow,.047,.049,IRON)
    beam([x,elbow[1]-.018,railZ],[x,y,z],.047,.049,IRON)
    tube([x-.038,y,z],[x+.038,y,z],.041,IRON,8)
  }
  tube([-end-.096,y,z],[end+.096,y,z],.019,0x798593,8)
  const count=max(2,floor(width/.737))
  for(let i=0;i<count;i++){
    const u=((i+.5)/count-.5)*width,w=range(.217,.279),h=range(.5,.89)
    const c=pick([0xedfbff,0xfff5dc,0x89bacf,0xeee0f4,0xe3f6f3,0xf4c1ba])
    laundry(u,y,z,w,h,c,i%2)
  }
}
function awning(y,z,w,c){
  const ht=.44
  face([[-w*.5,y, z],[w*.5,y,z],[w*.5,y-ht,z+1.01],[-w*.5,y-ht,z+1.01]],c,ROOF,norm([0,1,.44]),null,0,
    [[0,0],[w/2,0],[w/2,.58],[0,.58]])
  box(0,y-ht-.079,z+1,w,.152,.14,0x574043)
  roofPanel(0,y-ht-.155,z+.535,w,1.07,(_,v)=>y-ht*clamp((v+.535)/1.01)+.03,'awning')
  for(const s of sides){
    beam([s*w*.5,y,z],[s*w*.5,y-ht,z+1],.121,.121,0x3d5566)
    box(s*(w*.5-.214),(y-ht)*.5,z+.854,.099,y-ht,.099,WOOD)
  }
}


// Local +Z is always the front of the house. Store a conservative roof outline
// for clearance checks against utility lines, including balconies and gutters.
function recordHome(x,z,w,d,yaw,y,top,type){
  const house={x,z,w,d,yaw,c:cos(yaw),s:sin(yaw),y,top,type}
  houses.push(house)
  pool(x,z,w*1.12,d*1.16,.98,false,yaw)
  return house
}
function separation(x,z,h){
  const dx=x-h.x,dz=z-h.z
  return max(abs(dx*h.c-dz*h.s)-h.w*.5,abs(dx*h.s+dz*h.c)-h.d*.5)
}
const clearHomes=(x,z,r)=>houses.every(h=>separation(x,z,h)>r)
function home(x,z,yaw=0,opts={}){
  const w=opts.w??range(5.15,7.24),d=opts.d??range(4.37,6.64)
  const y=opts.y??heightAt(x,z),kind=opts.kind??floor(random()*11)
  const tea=opts.type==='tea',shed=opts.type==='wharf',story=opts.two??(kind%3===0||kind===4)
  const h=(story?5.37:3.033)+range(-.14,.23),rise=(opts.rise??range(1.12,1.91))
  const wall=opts.wall??pick(wallHues),tileC=opts.tile??pick(roofHues)
  const post=pick([0x6d4b49,0x83574c,0x59404a,0x705047]),gabled=kind%3===2,hip=kind%4===1?min(1.73,d*.35):0
  const offset=opts.offset??.27
  padLand(x,z,w+.75,d+1.12,yaw,y-.056,2.33,true)
  cell(x,z)
  const spec=recordHome(x,z,w+.81,d+1.44,yaw,y,y+offset+h+rise+.19,opts.type||'house')
  const rooms=[]
  for(let side=0;side<4;side++){
    if(!(shed&&side===2)&&canLight(kind+side))rooms.push(side)
    if(story&&canLight(kind+side+1))rooms.push(4+side)
  }
  const passage=tea?4:rooms[floor(hash(round(x*16),round(z*16))*rooms.length)]
  const lot=obstacle(x,z,w+.24,d+.21,yaw,false,'house')
  const visit=tea||opts.studio?registerRoom(spec,lot,w,d,offset,tea):null
  pose(x,y,z,yaw,()=>{
    box(0,offset*.5-.632,0,w+.07,offset+1.24,d+.12,0xc6c2bf,WALL,.72)
    const front=d*.5+.016
    const cut=visit?ROOM_CAP:0
    box(0,(h+cut)*.5+offset,0,w,h-cut,d,wall,PLASTER,.89)
    const baseH=shed?1.85:kind%4===2?.98:.624
    if(!visit)box(0,offset+baseH*.5,0,w+.05,baseH,d+.05,0xbcb1ae,PLANKS,.82)
    if(gabled)pose(0,0,0,PI*.5,()=>roof(h+offset,d+1.068,w+1.112,rise,tileC,hip))
    else roof(h+offset,w+1.068,d+1.112,rise,tileC,hip,tea?.137:0)
    for(let side=0;side<4;side++)pose(0,offset,0,side*PI*.5,()=>{
      const width=side%2?d:w,front=(side%2?w:d)*.5+.039
      if(visit)roomWall(visit,side,width,front,wall,post)
      for(const a of sides)box(a*(width*.5-.021),h*.5,front,.125,h,.12,post)
      box(0,h-.245,front,width+.157,.157,.117,post)
      if(story)box(0,2.64,front,width+.17,.185,.156,post)
      if(!side){
        const u=tea?0:kind%2?-w*.219:w*.219
        const doorW=tea?1.97:1.51
        if(!visit){
          box(u,1.08,front,doorW+.132,2.19,.16,post)
          panel([u,1.035,front+.092],[doorW*.5,0,0],[0,1.038,0],WHITE,DOOR)
        }
        for(let i=0;i<(tea?2:1);i++){
          const xp=tea?(i-.5)*w*.669:-u
          panes(xp,1.356,front+.017,w*(tea?.221:.327),tea?1.62:1.196,tea?0:kind,kind%4===3,passage===0&&i===0,visit)
          pool(...toXZ([xp,0,front+.74]),2.75,2.75,.66,true)
        }
        const aw=tea?w+.36:kind%2?w*.91:w*.815
        spec.porch={w,d,kind,offset,front,aw,u,doorW}
        awning(2.827,front,aw,tileC)
        box(0,.002,front+.48,aw,.16,1.137,0xebd6c5,PLANKS)
        if(kind%3||tea)drape(u,visit?2.34:2.198,front+.37,doorW+.19,visit?.29:.57,tea?WHITE:pick([0xf8fdff,0xffdacc,0xc7f2ec]),tea?3:4)
        if(tea||kind%2===1)lantern(u+(u>0?-1:1)*(doorW*.5+.25),1.846,front+.53,tea?1.22:1,tea?0xffb57d:0xffdbb2)
        if(tea){
          // Mount the painted name on the outside of the balcony railing.
          box(0,3.339,front+.842,2.396,.626,.109,0x9e7553)
          panel([0,3.339,front+.899],[1.148,0,0],[0,.262,0],WHITE,lettering(signText.tea,'#ffedc4','#493536'))
          for(const s of sides)cyl(s*.887,3.705,front+.827,.029,.201,0xb68a52,6)
          lantern(-1.42,1.829,front+.54,1.22,0xff9c68)
        }
        detail(2,()=>{
          const pots=tea?5:1+floor(random()*3)
          for(let n=0;n<pots;n++){
            const xp=(u>0?-1:1)*(aw*.45-.55*n)
            if(abs(xp-u)>doorW*.54)flowerPot(xp,.092,front+range(.44,.86),range(.78,1.04),n%2?BLUE:DAISY)
          }
          if(kind%4===1)windBell(aw*.344,2.046,front+1.042)
          if(kind%4===2){
            for(let i=0;i<5;i++)card(-w*.37+i*.422,1.932,front+1.114,.717,.916,0,VINE,WHITE,.13,.082)
          }
        })
        const a=world([0,0,front+.52])
        low(obstacle(a[0],a[2],aw,1.07,yaw,false,'veranda'),y+offset+.082,'wood')
      }else{
        if(shed&&side===2){
          panel([0,1.25,front],[w*.389,0,0],[0,1.25,0],0xc6b6ac,PLANKS)
        }else panes(0,1.474,front,width*.45,side%2?.986:1.233,kind+side,side===3,passage===side,visit)
      }
      if(story){
        const twice=(side+kind)%2===0
        if(twice)for(const s of sides)panes(s*width*.229,3.942,front,width*.269,1.255,kind+side+1,false,passage===side+4&&s<0)
        else panes(0,3.962,front,width*.462,1.415,kind+side+1,true,passage===side+4)
        if(side===0||side===2&&kind%2)detail(1,()=>{
          const w=width*.728,railY=3.716,railZ=front+.745
          box(0,2.872,front+.399,w,.125,.816,post)
          box(0,railY,railZ,w,.088,.089,post)
          for(let j=0;j<=16;j++)box((j/16-.5)*w,3.288,front+.735,.048,.833,.059,post)
          if((kind+side)%3===0)washingLine(railY,railZ,w)
        })
      }
      detail(1,()=>{
        const px=width*.45
        if(side%2)tube([px,-.1,front+.095],[px,h-.26,front+.095],.045,0xa2a1a5,6)
        if(side===2&&kind%3!==1){
          // Brackets sit under the unit and extend into the timber wall.
          for(const s of sides){
            const u=-width*.294+s*.328
            box(u,.093,front+.133,.067,.058,.434,IRON)
            box(u,.312,front-.007,.064,.452,.092,IRON)
          }
          box(-width*.294,.426,front+.204,.93,.632,.334,0xdad6cf)
          tube([-width*.294,.426,front+.37],[-width*.294,.426,front+.408],.259,0x697380,12)
        }
      })
    })
    if(tea)windBell(-2.47,2.01,front+1.095)
  })
  return spec
}
function toXZ(v){const p=world(v);return [p[0],p[2]]}


// The tread tops are also the player's support and landing geometry.
const plannedStones=[]
function stairs(i,start,end,halfWidth=1.55,interval=.553){
  const dye=Array.from({length:ceil((end-start)/interval)},()=>pick([0xd1cfcb,0xdedcdd,0xdad8e2,0xe8dacc]))
  plannedStones.push({i,start,end,halfWidth,dye})
}
// Raise a low neighbour just enough to avoid an isolated tall lip, never
// lower a step into the soil. Both directions also work on a descending run.
function balanceSteps(flight){
  for(let i=1;i<flight.length;i++)flight[i].y=max(flight[i].y,flight[i-1].y-.18)
  for(let i=flight.length-2;i>=0;i--)flight[i].y=max(flight[i].y,flight[i+1].y-.18)
}
function layStones({i,start,end,halfWidth,dye}){
  const path=routes[i],n=dye.length
  const flight=[]
  const up=path.end>path.start
  function section(s){
    const p=path.sample(s),a=path.sample(s-.84),b=path.sample(s+.84)
    const yaw=atan2(b.x-a.x,b.z-a.z)
    return sides.map(d=>[p.x+halfWidth*cos(yaw)*d,heightAt(p.x,p.z),p.z-halfWidth*sin(yaw)*d])
  }
  for(let k=0;k<n;k++){
    const a=section(lerp(start,end,k/n)),b=section(lerp(start,end,(k+1)/n))
    let low=Infinity,high=-Infinity
    for(let j=0;j<=10;j++)for(let t=0;t<=2;t++){
      const [x,,z]=mix(mix(a[0],a[1],j/10),mix(b[0],b[1],j/10),t*.5)
      const ground=heightAt(x,z)
      low=min(low,ground);high=max(high,ground)
    }
    const y=max(high+.011,min(low+.264,max(a[0][1],b[0][1])+.038))
    flight.push({points:[a[0],a[1],b[1],b[0]],y})
  }
  balanceSteps(flight)
  for(const [k,{points,y}] of flight.entries()){
    const [p,q,r,s]=points
    cell(p[0],p[2],1)
    for(const pt of points)pt[1]=y
    const c=dye[k]
    const v=k%8*.124
    registerTread(i,[p,q,r,s])
    face([p,q,r,s],c,crop(FLAGSTONE,0,v,1,.125),Y,[.86,.86,1,1])
    for(const [u,l] of [[p,q],[r,s],[s,p],[q,r]]){
      const m=[0,-.29,0]
      face([u,l,add(l,m),add(u,m)],0xbebabb,crop(WALL,0,.02,1,.128),null,[1,1,.62,.62])
    }
    const e=up?p:r,f=up?q:s
    detail(2,()=>beam(e,f,.022,.051,0xd3c9b9))
  }
}
function utility(coords){
  let prev=null
  for(let k=0;k<coords.length;k++){
    const [x,z,ht=8.13]=coords[k],y=heightAt(x,z)
    const a=coords[max(0,k-1)],b=coords[min(coords.length-1,k+1)]
    const yaw=atan2(b[0]-a[0],b[1]-a[1])
    const pole={x,z,y,yaw,h:ht,ends:[]}
    cell(x,z)
    pose(x,y,z,yaw,()=>{
      tube([0,-.21,0],[0,ht+.33,0],.127,0x777784,9,.083)
      for(const level of [ht-.08,ht-1.08]){
        box(0,level,0,level===ht-.08?2.21:1.32,.116,.113,IRON)
        for(const i of sides){
          const u=i*(level===ht-.08?.949:.5)
          cyl(u,level+.133,0,.06,.169,0xc6cacb,7)
          pole.ends.push(world([u,level+.19,0]))
        }
      }
      detail(1,()=>{
        for(const s of sides){
          beam([0,ht-.587,0],[.69*s,ht-.108,0],.048,.04,IRON)
          for(let i=0;i<8;i++)box(.132*s,ht-2.46-i*.445+.221*s,0,.24,.023,.048,IRON)
        }
        if(k%2===0){
          box(-.274,ht-1.59,0,.436,.683,.42,0x64677a)
          cyl(.23,ht-1.6,.023,.193,.595,0x777c81,8)
        }
        cyl(0,.99,0,.137,.435,0xf6ce67,8)
        cyl(0,1.02,0,.138,.141,0x514954,8)
      })
    })
    obstacle(x,z,.28,.28,0,true,'pole')
    pool(x,z,.67,.67,.46)
    poles.push(pole)
    if(prev){
      for(let j=0;j<pole.ends.length;j++){
        const a=prev.ends[j],b=pole.ends[j],sag=dist(a[0],a[2],b[0],b[2])*(.038+.006*j)
        const list=[a]
        for(let n=1;n<=12;n++){
          const t=n/12,p=mix(a,b,t)
          p[1]-=4*t*(1-t)*sag
          tube(list.at(-1),p,j<2?.019:.013,0x2f3345,4,j<2?.019:.013,PLAIN,false)
          list.push(p)
        }
        cables.push(list)
      }
    }
    prev=pole
  }
}
function wireSafe(x,z,w,d,yaw,peak){
  const spec={x,z,w:w+1.5,d:d+2.4,c:cos(yaw),s:sin(yaw)}
  if(poles.some(p=>separation(p.x,p.z,spec)<.42))return false
  for(const line of cables)for(const [u,y,v] of line){
    if(y<peak+.55&&separation(u,v,spec)<.8)return false
  }
  return true
}


// Consecutive sections share a rim. Duplicate a rim only at a change
// of paint, with exactly the same positions and normals on both sides.
function tubeSection(p,u,v,r,color,n,previous){
  const m=current,start=m.count,c=rgb(color),arc=circle(n)
  m.ensure(n,n*6)
  for(let i=0;i<n;i++){
    const normal=add(mul(u,arc[i][0]),mul(v,arc[i][1]))
    m.vert(...world(add(p,mul(normal,r))),0,0,c,0,rotate(normal))
    if(previous!==undefined){
      const j=(i+1)%n
      m.tri(previous+i,previous+j,start+j)
      m.tri(previous+i,start+j,start+i)
    }
  }
  return start
}
function hoop(x,y,z,r,thick,color,pattern,segments=18){
  const arc=circle(segments),radial=pattern?12:7
  const section=(i,c,prev)=>{
    const [cs,sn]=arc[i%segments]
    return tubeSection([x+r*sn,y+r*cs,z],[sn,cs,0],Z,thick,c,radial,prev)
  }
  let prev,paint
  for(let i=0;i<segments;i++){
    const c=pattern&&abs(fract((i+.5)*4/segments)-.5)<.17?pattern:color
    if(c!==paint)prev=section(i,c)
    prev=section(i+1,c,prev)
    paint=c
  }
}

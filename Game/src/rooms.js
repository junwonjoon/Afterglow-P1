// The windows, sliding tracks, threshold and furniture share the local
// axes of their house. No indoor camera or second copy of the sky.
const visitorRooms=[],ROOM_CAP=2.54
let roomsReady=false
function registerRoom(h,lot,w,d,offset,tea){
  const r={h,lot,w,d,tea,id:tea?'tea-window':'studio-window',y:h.y+offset+.082,
    panels:[],leaves:[],open:0,target:0,page:0}
  visitorRooms.push(r)
  return r
}
function roomAt(x,z,feet){
  if(!roomsReady)return
  for(const r of visitorRooms){
    const h=r.h,a=x-h.x,b=z-h.z
    if(abs(a)>5||abs(b)>5||feet>r.y+2.12)continue
    const v=a*h.s+b*h.c
    if(abs(a*h.c-b*h.s)<=r.w*.5-.139&&v>=-r.d*.5+.139&&v<=r.d*.5)return r
  }
}
function roomWall(r,side,w,front,plaster,timber){
  const openings=[]
  const addWindow=(x,y,width,height)=>openings.push([x-width*.5,x+width*.5,y-height*.5,y+height*.5])
  if(!side){
    const u=r.tea?0:-w*.219,k=r.tea?.985:.755
    if(r.tea)addWindow(-w*.3345,1.356,w*.221,1.62)
    openings.push([u-k,u+k,0,2.073])
    addWindow(r.tea?w*.3345:-u,1.356,w*(r.tea?.221:.327),r.tea?1.62:1.196)
    for(const a of sides)box(u+a*(k+.035),1.044,front-.05,.074,2.088,.289,timber)
    box(u,2.108,front-.047,2*k+.21,.078,.284,timber)
    box(u,.071,front-.047,2*k,.044,.239,0xab8166)
    overhead(u,2.073,front-.095,k*2,.26)
  }else addWindow(0,1.474,w*.45,side%2?.986:1.233)
  // Cut openings all the way through the wall so the sill and lintel
  // also look right from the sides of the porch.
  function fill(a,b,lo,hi){
    if(hi<=lo||a>=b)return
    const x=(a+b)*.5
    if(hi>.624)box(x,(max(lo,.624)+hi)*.5,front-.101,b-a,hi-max(lo,.624),.155,plaster,PLASTER,.91)
    if(lo<.624)box(x,(lo+min(.624,hi))*.5,front-.093,b-a,min(.624,hi)-lo,.17,0xc2aca2,PLANKS,.86)
    interior(()=>box(x,(lo+hi)*.5,front-.185,b-a,hi-lo,.019,0xffefd4,PLASTER,.82))
  }
  let last=-w*.5
  for(const [a,b,lo,hi] of openings){
    fill(last,a,0,ROOM_CAP);fill(a,b,0,lo);fill(a,b,hi,ROOM_CAP)
    last=b
  }
  fill(last,w*.5,0,ROOM_CAP)
}
function openWindow(r,x,y,z,w,h,c){
  // Store the pane in world space once. Only the faint glint draws in
  // the transparent pass. The frame and lattice stay in the house cell.
  r.panels.push([world([x,y,z+.036]),rotate([w*.5,0,0]),[0,h*.5,0],WHITE,rect(38,0,0,1,1),rotate(Z)])
  for(const a of sides){
    box(x+a*(w*.5+.026),y,z-.092,.058,h,.244,c)
    box(x,y+a*(h*.5+.027),z-.094,w+.116,.059,.256,c)
  }
  detail(1,()=>{
    box(x,y,z,.043,h,.078,c)
    for(const a of sides)box(x+a*w*.25,y,z,.021,h,.034,c)
    for(const a of sides)box(x,y+a*h*.18,z-.029,w,.019,.024,c)
    box(x,y-h*.5,z-.184,w+.19,.067,.227,0xa06751)
  })
}
function roomGlass(view){
  for(const r of visitorRooms){
    if(near(r.h.x,r.h.z)>31||!visibleLife(view,r.h.x,r.y+1,r.h.z,6))continue
    for(const pane of r.panels)panel(...pane)
  }
}
function roomBlock(r,u,v,w,d){
  return obstacle(...lotPosition(r.h,u,v),w,d,r.h.yaw,false,'house')
}
function furnishRooms(){
  const seed=randomSeed
  const art=[0,1,2].map(villageStudy)
  for(const r of visitorRooms){
    const {h,w,d,y,tea}=r,{u,doorW,front}=h.porch,b=doorW/2
    // Keep the unbroken lot during landscaping so flora cannot grow in
    // the new rooms. Exchange it for the true walls after grading.
    r.pictures=art
    r.lot.soft=true
    r.track=front-.237
    r.knob=lotPosition(h,u,r.track)
    roomBlock(r,0,-d*.5+.052,w,.229)
    for(const s of sides){
      roomBlock(r,s*(w*.5-.052),0,.229,d)
      const end=s*w*.5,edge=u+s*b
      roomBlock(r,(end+edge)*.5,d*.5-.054,abs(end-edge),.241)
      // Index the swept footprint of both leaves. Their actual width
      // and position track the visible timber throughout the slide.
      const leaf=roomBlock(r,u+s*b,r.track,2*b,.08)
      leaf.w=b*.5;leaf.side=s;r.leaves.push(leaf)
    }
    slidePanels(r)
    cell(h.x,h.z)
    pose(h.x,y,h.z,h.yaw,()=>{
      if(!tea){
        box(1.2,2.136,front+.139,1.474,.382,.079,0x985f49)
        panel([1.2,2.136,front+.182],[.696,0,0],[0,.158,0],WHITE,lettering(signText.studio,'#fff1d3','#43586a'))
      }
      overhead(0,2.426,0,w-.21,d-.21)
      interior(()=>{
        box(0,-.049,.033,w-.098,.098,d-.027,0xc39377,PLANKS)
        box(0,2.439,0,w-.104,.072,d-.13,0xe8cdb1,PLANKS)
        for(const s of sides){
          box((w*.5-.19)*s,2.324,0,.111,.15,d-.312,0x754236)
          box(0,2.327,(d*.5-.187)*s,w-.34,.157,.098,0x7a4840)
        }
      })
      detail(1,()=>interior(()=>roomDecor(r)))
    })
    const [x,z]=lotPosition(h,tea?2.49:1.51,.82)
    const chair=interiorSeat(r,x,z)
    chair.room=r.id
    chair.exit=lotPosition(h,(tea?2.49:1.51)-.31,1.85)
    if(tea){
      // In a shared walk the original platform is the low table.
      r.stools=chair.slots=[]
      for(const side of sides)for(const end of sides){
        const u=2.49+end*.61,v=.82-side*.985,[x,z]=lotPosition(h,u,v)
        const exit=end<0?lotPosition(h,1.076,v):side>0?lotPosition(h,u,-1.012):lotPosition(h,2.49,v)
        const yaw=h.yaw+(side<0?PI:0)
        chair.slots.push({x,z,yaw,exit,top:.376,look:-side*end*.295})
      }
    }
  }
  randomSeed=seed
  roomsReady=true
}
function interiorSeat(r,x,z){
  let chair
  interior(()=>{chair=seat(r.id,x,z,r.h.yaw,'platform',2.1,r.y)})
  return chair
}
function setTeaTable(){
  const r=visitorRooms.find(r=>r.tea)
  for(const p of r.stools)low(obstacle(p.x,p.z,.48,.363,p.yaw,false,'tea stool'),r.y+p.top,'wood')
}
function teaStool(p,y){
  pose(p.x,y,p.z,p.yaw,()=>{
    pose(0,.492,.657,0,()=>teaTray(0,false))
    for(const side of sides){
      box(side*.174,.15,0,.06,.293,.286,0x884e36,PLANKS)
      box(0,.222,side*.122,.398,.062,.037,0xbb7958)
    }
    box(0,.28,0,.48,.074,.363,0xdba377,PLANKS)
    box(0,.346,0,.467,.058,.352,0x527778)
    for(const side of sides)box(side*.19,.375,0,.016,.003,.35,0xb6ccc0)
  })
}
function slidePanels(r){
  for(const leaf of r.leaves){
    const {u,doorW}=r.h.porch
    leaf.along=u+leaf.side*doorW*(.25+.5*r.open)
    ;[leaf.x,leaf.z]=lotPosition(r.h,leaf.along,r.track)
  }
}
function inThreshold(r){
  const a=eye.x-r.knob[0],b=eye.z-r.knob[1],h=r.h
  return abs(a*h.s+b*h.c)<BODY+.107&&abs(a*h.c-b*h.s)<h.porch.doorW*.5+BODY&&eye.foot<r.y+2.05
}
function updateRooms(dt){
  for(const r of visitorRooms){
    if(r.open===r.target)continue
    if(!r.target&&(inThreshold(r)||game.party?.world.occupied(r)))r.target=1
    r.open=clamp(r.open+(r.target?1:-1)*dt*1.47)
    slidePanels(r)
  }
}
function roomDoors(view){
  for(const r of visitorRooms){
    const {h,y}=r
    if(!visibleLife(view,h.x,y+1,h.z,6))continue
    if(game.party&&r.tea&&near(h.x,h.z)<32)interior(()=>{for(const p of r.stools)teaStool(p,y)})
    pose(h.x,y,h.z,h.yaw,()=>{
      for(const leaf of r.leaves){
        const x=leaf.along,w=leaf.w,z=r.track,s=leaf.side
        box(x,.996,z,2*w-.004,1.996,.063,0x543331)
        const img=crop(DOOR,s<0?0:.5,0,.5,1)
        for(const a of sides)panel([x,.996,z+.034*a],[w-.002,0,0],[0,.997,0],WHITE,img,[0,0,a])
      }
      shelfFlowers(r,view)
      if(!r.tea&&near(h.x,h.z)<32)interior(()=>sketch(r))
    })
  }
}
// The shopkeeper serves the square. A second member of the family
// tends the counter indoors and comes to the back of the window seat.
function teaHost(){
  const room=visitorRooms.find(r=>r.tea)
  if(!room)return
  const [x,z]=lotPosition(room.h,2.154,-1.903)
  const yaw=room.h.yaw+.24
  return {job:'tea',id:'local-host',x,z,yaw,home:{x,z,yaw},ground:room.y,
    ribbon:0xe99781,coat:0x639597,top:0xf4dcba,hair:0x54404a,phase:.582,
    met:false,turn:0,bow:0,tilt:0,last:-32,when:-30}
}
function roomAction(){
  const room=roomAt(eye.x,eye.z,eye.foot)
  if(game.seat){
    if(game.party&&['tea-window','tea'].includes(game.seat.id))return sharedTeaAction()
    if(game.seat.id==='tea-window'&&game.age-teaTime>18&&!actors.host.serving){
      return {id:'tea',label:tr('tea')+' · '+tr(cups[prefs.cup].id),act(){
        const chair=game.seat,[x,y,z]=chair.cat
        teaTime=game.age
        teaVisit={x:x-sin(chair.yaw)*.25,y,z:z-cos(chair.yaw)*.25,yaw:chair.yaw,
          cup:prefs.cup,served:false,inside:true,elapsed:0,look:!prefs.reduced,startYaw:eye.yaw,startPitch:eye.pitch}
        audio?.cup()
      }}
    }
    return null
  }
  const vase=flowersAt(room)
  if(vase)return vase
  const host=actors.host
  if(room?.tea&&host&&!host.serving&&game.age-host.last>9&&interest(host.x,host.z,3.1))return greeting(host)
  if(room&&!room.tea&&interest(...room.easel,2.35))return {id:'sketch',label:tr('nextPainting'),act(){
    room.page=(room.page+1)%room.pictures.length
    audio?.pageTurn(...room.easel,room.y)
  }}
  for(const r of visitorRooms)if(abs(eye.foot-r.y)<.84&&interest(...r.knob,2.16)){
    const id=r.target?'closeDoor':room?'openDoor':r.tea?'openTea':'openStudio'
    if(r.target&&inThreshold(r))break
    return {id,label:tr(id),act(){r.target=1-r.target;audio?.slide?.()}}
  }
  return null
}
// Three small plein-air studies on the same atlas as the street signs.
// No images, fonts or textures are fetched when a visitor turns a page.
function villageStudy(i){
  const t=lettering('','#fff8ed',['#cfe4e1','#ffcf96','#8290b2','#fff4dc','#f9eee3'][i])
  const g=signCtx,x=t[1]*1024-2,y=t[2]*1024-2
  // Keep the antialias fringe away from neighbouring street signs.
  g.save();g.translate(x,y);g.beginPath();g.rect(64,1,128,62);g.clip()
  function brush(c,a,b,w,h){g.fillStyle=c;g.fillRect(a,b,w,h)}
  function ink(c,a,b,r){g.fillStyle=c;g.beginPath();g.arc(a,b,r,0,TAU);g.fill()}
  const ivory='#ffefd4',indigo='#2c455b',gold='#ffad63'
  ink(ivory,143-i*19,20,10-i*2)
  for(let j=0;j<76;j++)brush(i===2?'#fffbd3a0':'#fffbd357',256*hash(i,j+13),33*hash(j,8),i===2?.63:hash(37,j)*25,.72)
  for(let j=0;j<3;j++)for(let a=0;a<256;a++){
    const b=24+j*6+6*sin(.07*a+j*2)+3*cos(.14*a+j)+hash(a,j)
    brush(['#6877978c','#426678aa','#274c63'][j],a,b,1.12,50)
  }
  brush(['#448e9b','#af7e7a','#464f76'][i],0,38,256,30)
  for(let j=0;j<206;j++){
    const a=256*hash(27,j),b=38+hash(17,j)*27
    brush(abs(a-(143-i*19))<4+(b-38)*.53?'#fff9d493':'#f1ffff38',a,b,1+hash(j,4)*10,.83)
  }
  if(i===3||i===4){
    brush('#fff4dc',67,0,123,64)
    if(i===3){
      for(let j=0;j<5;j++){
        const x=102+12*j,y=23+11*sin(2*j)
        for(let k=0;k<41;k++)brush('#4576589c',x+.137*k,y+k,1.72,1.6)
        for(let k=0;k<55;k++){
          const r=10*sqrt(hash(j,k)),a=2.4*k
          ink(['#474b89','#5964a5','#7692cf','#e5cafe'][k%4],x+r*cos(a),y+r*sin(a),1.74)
        }
      }
    }else{
      for(let j=0;j<3;j++){
        const x=109+17*j,y=18+14*j
        for(let k=-14;k<=14;k++){
          const w=4.9*sqrt(1-sq(k/14))
          brush(['#406988','#d57942','#568464'][j],x+k,y-w,1.33,w*2)
        }
        ink(indigo,x+8,y-1,.94)
        g.fillStyle=indigo;g.beginPath()
        for(const [u,v] of [[-12,0],[-19,-6],[-18,0],[-19,6]])g.lineTo(x+u,y+v)
        g.closePath();g.fill()
      }
    }
  }else if(i===0){
    for(const [a,b,k] of [[128,32,.53],[108,39,1],[148,46,.83]]){
      brush(ivory,a-12*k,b,24*k,12*k)
      for(let j=0;j<8;j++)brush(indigo,a-(8+j)*k,b-(7-j)*k,(16+2*j)*k,1.32*k)
      brush('#7f5542',a-4*k,b+2*k,3*k,10*k)
      brush('#55879d',a+3*k,b+3*k,7*k,5*k)
    }
    for(let j=0;j<130;j++)ink(['#41684e','#375663','#555997','#969bdd','#e1bacb'][j%5],79+hash(58,j)*100,51+hash(73,j)*17,hash(j,16)*4)
  }else if(i===1){
    brush(indigo,0,46,256,3)
    for(let a=72;a<=176;a+=19)brush(indigo,a,48,3.4,18)
    for(let a=99;a<=155;a+=32){
      brush(ivory,a,34,31,12);brush('#375b63',a,41,31,5)
      for(let j=0;j<6;j++)brush('#955352',a+1+j*5,36,3.6,4)
    }
  }else{
    ink(indigo,151,57,22);ink(indigo,172,54,21)
    brush(ivory,139,20,7,23);brush('#cb6750',139,26,7,5)
    brush(indigo,138,16,9,6);brush(gold,139,17,7,4);brush('#db6246',138,15,9,2)
    for(let j=0;j<74;j++)brush('#ffc682cc',130+hash(13,j)*53,41+hash(j,141)*21,1.35,1.04)
  }
  brush('#aa372e',159,54,4.1,4.9);brush(ivory,160,55,1,2.7)
  g.restore()
  return crop(t,.345,0,.31,1)
}
function sketch(r){
  const x=-.37
  // The open paper sits a finger's width above the easel ledge.
  box(x,1.277,-1.384,1.17,.901,.038,0xfef7dc)
  panel([x,1.277,-1.362],[.513,0,0],[0,.371,0],WHITE,r.pictures[r.page])
  for(let j=-5;j<=5;j++)cyl(x+.093*j,1.714,-1.353,.009,.051,0x474e58,6)
}
function roomDecor(r){
  const {w,d,tea,h}=r,brown=0x794937,beech=0xe7b687
  // Lacquered edges and a few lengths of flooring with the grain running
  // along the room rather than across the full width of the house.
  const n=16
  for(let j=0;j<n;j++)box(0,-.012,(j+.5-n/2)*(d-.27)/n,w-.27,.03,(d-.27)/n-.004,pick([0xe5b38b,0xffddb5,0xffcea4]),grain())
  for(const a of sides){
    box(0,2.306,a*.986,w-.27,.19,.106,0x754534)
    for(const s of sides)box((w*.5-.24)*s,1.198,(d*.5-.235)*a,.135,2.397,.142,brown)
    box((w*.5-.239)*a,.119,0,.094,.23,d-.392,brown,PLANKS)
    box((w*.5-.27)*a,.267,0,.084,.072,d-.392,beech)
    for(let j=0;j<6;j++){
      const x=(.5+j)*a*(w-.36)/12
      box(x,2.357,0,.058,.112,d-.312,0x915e43)
    }
    const u=a*w*.317,v=-1.41
    cyl(u,2.271,v,.014,.294,INK,7)
    lantern(u,2.019,v,.796,tea?0xffcf9e:0xffdcaf)
    const p=world([u,0,v])
    pool(p[0],p[2],2.44,2.1,.61,true)
  }
  // A woven runner on the far side, leaving a clear walk from the door
  // to the window and enough room on both sides to turn around.
  box(0,.011,-.941,w-.85,.011,d*.45,tea?0x939f85:0x9897a9)
  for(const a of sides){
    box(0,.018,-.941+a*d*.211,w-.89,.008,.032,0xe5d39f)
    box(a*(w*.5-.545),.018,-.941,.039,.008,d*.431,0x49605d)
  }
  // Low shelves with individually glazed bowls and a few painted spines.
  const sx=.495-w*.5
  box(sx,.385,0,.61,.77,3.15,0xcda98b,PLANKS)
  box(sx,.792,0,.685,.067,3.21,0xbf8867,grain())
  roomBlock(r,sx,0,.67,3.21)
  for(const v of [-1,0,1]){
    box(sx+.313,.415,v,.044,.56,.914,0x6c3f30)
    box(sx+.339,.415,v,.012,.51,.866,0x87533c,PLANKS)
    cyl(sx+.359,.456,v,.032,.055,0xeac584,8)
    if(!v){shelfVase(r);continue}
    for(let j=0;j<3;j++){
      const z=v+.214*(j-1),x=sx-.082
      if(tea){
        const clay=cups[(v+j+1)%3]
        cyl(x,.94,z,.063,.227,clay.clay,12,.082)
        cyl(x,1.063,z,.077,.025,clay.edge,12)
        cyl(x,.91,z,.074,.023,clay.edge,12)
      }else{
        const a=.251+.174*hash(51+v,j)
        box(x,.826+a*.5,z,.326,a,.176,[0xf3c08d,0x93a598,0xb26458][j])
        box(x+.166,.875,z,.011,.037,.17,0xffe9bf)
      }
    }
  }
  for(let j=0;j<3;j++){
    const a=r.pictures
    if(j===1)continue
    const x=(j-1)*w*.345,y=1.507,z=.257-d*.5
    box(x,y,z,.913,.736,.062,brown)
    box(x,y,z+.037,.857,.684,.029,0xffedd2)
    panel([x,y,z+.054],[.388,0,0],[0,.291,0],WHITE,tea?a[j]:villageStudy(3+j/2))
  }
  if(tea){
    // A little tea counter at the back of the room.
    box(-.34,.401,-1.815,3.16,.787,.74,0xb0836b,PLANKS)
    box(-.34,.816,-1.815,3.24,.086,.796,beech,grain())
    roomBlock(r,-.34,-1.815,3.24,.796)
    for(let j=0;j<9;j++)box(-1.82+.37*j,.437,-1.428,.056,.797,.062,brown)
    for(let j=0;j<3;j++)pose(-.53+.295*j,.809,-1.695,0,()=>teaCup(j))
    oval(-1.31,1.02,-1.72,.218,.18,.202,0x414759,14,8)
    tube([-1.16,1.022,-1.72],[-.978,1.19,-1.72],.052,0x47435a,10)
    cyl(-1.31,1.182,-1.72,.113,.051,0x6a5772,12)
    for(let j=0;j<10;j++){
      const p=u=>[-1.31+.199*cos(u*PI/10),1.069+.303*sin(u*PI/10),-1.72]
      tube(p(j),p(j+1),.019,0xcb9c5e,7)
    }
    // A small floor table against the west window.
    box(-2.398,.49,1.443,1.105,.078,1.096,beech,PLANKS)
    for(const s of sides)for(const a of sides)box(-2.398+s*.426,.24,1.443+a*.409,.081,.48,.081,brown)
    low(roomBlock(r,-2.398,1.443,1.105,1.096),r.y+.529,'wood')
    pose(-2.398,.532,1.443,.6,()=>teaTray(1))
  }else{
    const x=-.37
    r.easel=lotPosition(h,x,-1.352)
    box(x,1.257,-1.44,1.29,.974,.053,beech,PLANKS)
    for(const s of sides)tube([x+s*.492,0,-1.314],[x+s*.281,1.861,-1.47],.043,brown,7)
    tube([x,.019,-2.034],[x,1.68,-1.475],.04,brown,7)
    box(x,.784,-1.392,1.36,.066,.199,brown)
    roomBlock(r,x,-1.667,1.359,.76)
    cyl(.818,.399,-1.657,.27,.783,0xa28269,12)
    for(let j=0;j<6;j++){
      const a=.804+.14*cos(j),v=-1.657+.134*sin(j)
      const tip=[a+.105*cos(j),1.116+.06*sin(j),v+.067*sin(j)]
      tube([a,.75,v],tip,.022,beech,7)
      tube(tip,add(tip,[0,.066,0]),.027,[0xed9172,0x547491,0x7cb088][j%3],7)
    }
    roomBlock(r,.818,-1.657,.539,.539)
  }
}

// Little things to touch and leave behind. Only the flowers are remembered.
// A round of the music box or a stone crossing the bay belongs to this visit.
const pastimes={
  box:{x:147.86,z:31.52,y:0,t:0,angle:0,playing:false,note:0},
  skip:null,flowerTime:1
}
const bouquets=['seaFlowers','sunFlowers','pinkFlowers']
const boxTune=[
  [0,74],[.32,78],[.84,81],[1.34,83],[1.6,78],[2.29,76],[2.58,74],
  [3.37,69],[3.77,76],[4.14,78],[4.49,81],[5.16,78],[5.51,71],[6.07,76],[6.68,74]
]
function placePastimes(){
  // A miniature lighthouse stands on the actual cap of the timber fence.
  const b=pastimes.box
  b.y=heightAt(b.x,b.z)+.936
  low(obstacle(b.x,b.z,.46,.46,0,true,'music box'),b.y+.236,'wood')
  musicBoxBody()
  flatStones()
  for(const r of visitorRooms)r.vase=lotPosition(r.h,.56-r.w*.5,0)
}
function stopMusicBox(){
  if(!pastimes.box.playing)return
  pastimes.box.playing=false
  audio?.stopBox?.()
}
function clearPastimes(){
  stopMusicBox()
  pastimes.skip=null
  pastimes.flowerTime=1
}
function flowersAt(r){
  if(game.seat||!r?.vase||pastimes.flowerTime<.31||abs(eye.foot-r.y)>.49)return null
  const [x,z]=r.vase,angle=wrap(atan2(x-eye.x,z-eye.z)-eye.yaw)
  if(near(x,z)>2.17||abs(angle)>.62||eye.pitch>.26)return null
  const next=(prefs.flowers+1)%bouquets.length
  return {id:'flowers',label:tr(bouquets[next]),act(){
    prefs.flowers=next;pastimes.flowerTime=0
    audio?.arrange?.(x,r.y+1,z)
    remember()
  }}
}
const WINDUP=.458
function skimAction(){
  if(pastimes.skip||eye.x<56||eye.x>162||eye.pitch>.35||directionHeld()||eye.moving||
    cos(eye.yaw)<.68||abs(wrap(eye.yaw))>.79||game.age-wavedAt<1.84||pat)return null
  const edge=bay(eye.x)-eye.z
  if(edge>2.24||edge<-.81||eye.foot>.67)return null
  const s=sin(eye.yaw),c=cos(eye.yaw)
  const x=eye.x+.58*s+.079*c,z=eye.z+.58*c-.079*s
  // Leave a clear strip of water for a launch left at anchor.
  for(let k=1;k<=18;k++){
    const u=x+s*k,v=z+c*k
    if(boatContact(u,v)<.38||k>=5&&heightAt(u,v)>-.06)return null
  }
  return {id:'skip',label:tr('skipStone'),act(){
    const n=3+floor(3*hash(floor(game.tide*21),62))
    const drop=.163-.48*clamp(tan(eye.pitch),-.71,0)
    pastimes.skip=makeSkip(x,eye.y-drop,z,eye.yaw,n)
  }}
}
function makeSkip(x,y,z,yaw,n){
  const hops=[]
  let t=WINDUP,d=0,speed=9.6
  for(let i=0;i<n;i++){
    const flight=i===0?.563:.482*pow(.794,i-1)
    hops.push({start:t,end:t+flight,d,speed,flight})
    t+=flight;d+=flight*speed;speed*=.84
  }
  return {x,y,z,yaw,s:sin(yaw),c:cos(yaw),t:0,hops,next:0}
}
function pastimeAction(){
  if(game.seat||game.fishing||game.sailing||game.ride||gait.air||gait.swimming||gait.crossing)return null
  const b=pastimes.box
  if(interest(b.x,b.z,2.23)&&abs(eye.foot-b.y+.936)<.62&&eye.pitch<.29){
    return {id:'musicBox',label:tr(b.playing?'stopMusicBox':'windMusicBox'),act(){
      if(b.playing)stopMusicBox()
      else{b.note=0;b.t=0;b.playing=true}
    }}
  }
  return skimAction()
}
function stonePosition(a=pastimes.skip){
  if(!a||a.t<WINDUP)return null
  const hop=a.hops[a.next]
  if(!hop)return null
  const t=a.t-hop.start,d=hop.d+t*hop.speed,x=a.x+a.s*d,z=a.z+a.c*d
  const water=waterAt(x,z)
  // A flattened spinning pebble rises less with every impact. Each
  // parabola lands at the instantaneous height of the two wave trains.
  const y=lerp(a.next?water:a.y,water,t/hop.flight)+4.905*t*(hop.flight-t)
  return [x,y+.016,z]
}
function updatePastimes(dt){
  if(game.phase!=='walking'||game.hidden)return
  const b=pastimes.box,a=pastimes.skip
  if(pastimes.flowerTime<1)pastimes.flowerTime+=dt
  if(b.playing){
    b.t+=dt
    if(!game.party&&near(b.x,b.z)>19||b.t>8.89)stopMusicBox()
    else{
      b.angle=(b.angle+dt*.94*step(0,.495,b.t)*step(8.76,6.72,b.t))%TAU
      // Resume on the present note after a slow frame, never a chord of
      // all the notes skipped while the page stopped painting.
      let pitch
      while(b.note<boxTune.length&&boxTune[b.note][0]<=b.t)pitch=boxTune[b.note++][1]
      if(pitch)audio?.playBox?.(b,pitch)
    }
  }
  if(!a)return
  if(a.t<WINDUP&&(directionHeld()||eye.moving||gait.air||game.seat||abs(wrap(a.yaw-eye.yaw))>.58)){
    pastimes.skip=null
    return
  }
  if(!advanceSkip(a,dt))pastimes.skip=null
}
function advanceSkip(a,dt){
  a.t+=dt
  while(a.next<a.hops.length&&a.t>=a.hops[a.next].end){
    const hop=a.hops[a.next],d=hop.d+hop.speed*hop.flight
    const x=a.x+a.s*d,z=a.z+a.c*d
    if(a.t-hop.end<.21){
      const strength=1-a.next*.112
      waterContact(x,z,strength)
      audio?.skipSound?.(x,z,strength)
    }
    a.next++
  }
  return a.next<a.hops.length
}

// A carved harbour, small enough to sit on the lookout railing. The
// stationary pieces live in the terrain batches. Only the sea turns.
function musicBoxBody(){
  const b=pastimes.box,cream=0xffefca,red=0xce5643,brass=0xffbf63,iron=0x314460
  cell(b.x,b.z,2)
  pose(b.x,b.y,b.z,0,()=>{
    box(0,.018,0,.281,.069,.236,0x644139,PLANKS)
    cyl(0,.071,0,.181,.061,0x805044,28,.244,PLANKS)
    cyl(0,.109,0,.246,.022,brass,32)
    cyl(0,.165,0,.233,.111,0xac6b4c,32,.233,PLANKS)
    cyl(0,.218,0,.247,.017,0x6a4037,32)
    cyl(0,.236,0,.246,.022,brass,32)
    cyl(0,.246,0,.222,.013,iron,32)
    cyl(0,.258,0,.214,.015,0x377989,36)
    cyl(0,.268,0,.195,.011,0x5bb8bf,36)
    // Gold pins and the little enamel sea bird on its oval plaque.
    oval(0,.163,-.232,.086,.042,.009,brass,22,7)
    oval(0,.163,-.236,.078,.036,.009,0x28536a,22,7)
    for(const a of sides){
      tube([0,.155,-.246],[a*.025,.175,-.246],.005,cream,6,.006)
      tube([a*.025,.175,-.246],[a*.056,.17,-.246],.006,cream,6,.001)
    }
    for(let i=1;i<14;i++){
      const a=i*TAU/14
      oval(.233*sin(a),.164,-.233*cos(a),.007,.007,.007,brass,6,4)
    }
    cyl(0,.29,0,.086,.037,0x437d72,15,.071)
    for(let i=0;i<5;i++){
      const angle=TAU*(i+.25)/5
      oval(.075*cos(angle),.282,.075*sin(angle),.035,.021,.031,i%2?0xb5bbac:0x859d9b,7,4)
    }
    cyl(0,.321,0,.06,.03,iron,16,.058)
    for(let i=0;i<3;i++)cyl(0,.36+.051*i,0,.055-.007*i,.052,i===1?red:cream,16,.048-.007*i)
    for(let i=0;i<4;i++)pose(0,0,0,i*PI/2,()=>{
      box(0,.445,.041,.013,.023,.006,iron)
      box(0,.353,.054,.021,.034,.006,0x744036)
      cyl(.037,.505,.037,.0031,.042,iron,5)
    })
    cyl(0,.489,0,.062,.014,iron,16)
    cyl(0,.525,0,.036,.061,0xffdd83,12,.036,GLOW)
    cyl(0,.568,0,.057,.046,red,16,.009)
    cyl(0,.598,0,.008,.024,brass,8)
    oval(0,.613,0,.011,.011,.011,brass,7,5)
  })
}
function revolvingHarbour(view){
  const b=pastimes.box
  if(near(b.x,b.z)>18||!visibleLife(view,b.x,b.y+.29,b.z,.49))return
  const k=prefs.reduced?0:b.angle,c=0xffc56f
  pose(b.x,b.y,b.z,-k-.43,()=>{
    for(let i=0;i<8;i++){
      const f=i*TAU/8
      const r=i%2?.183:.137
      pose(r*cos(f),.274,r*sin(f),-f,()=>oval(0,0,0,.008,.004,.028,0xd0ffff,7,4))
    }
    // A tiny cutter orbits the light over the blue lacquer.
    pose(0,.278,-.149,0,()=>{
      oval(0,0,0,.078,.029,.029,0xb34434,12,6)
      oval(0,.018,0,.072,.009,.027,0xffdd99,12,4)
      cyl(-.012,.084,0,.003,.132,0x8b5b36,6)
      face([[-.017,.141,0],[-.017,.041,0],[-.065,.041,0]],0xff9c4c)
      face([[-.007,.134,0],[-.007,.041,0],[.057,.041,0]],0xfff8d6)
      face([[-.011,.151,0],[-.011,.135,0],[.025,.143,0]],0xd84932)
    })
  })
  // Brass butterfly key on the seaward face.
  pose(b.x+.154,b.y+.163,b.z-.193,-.675,()=>{
    tube([0,0,.027],[0,0,-.052],.009,c,7)
    pose(0,0,-.052,0,()=>{
      for(const s of sides)hoop(s*.026,0,0,.026,.006,c,null,14)
    },0,1.8*k+.4)
  })
}
function flatStones(){
  const colors=[0x577481,0x8f7472,0x7d8685,0xdfbc94,0xf5d6a9,0x8aaea6]
  for(const u of [58,65,76,88,103,111,123,137,144,157]){
    cell(u,bay(u),3)
    const spread=1.4+hash(72,u)
    for(let j=0;j<12;j++){
      const x=u+(hash(u,j*3)-.5)*spread,z=bay(x)-.87-1.39*hash(u,j*3+1)
      const r=.022+.051*hash(u,j*3+2)
      const y=heightAt(x,z)
      if(y<.061||y>.48)continue
      pose(x,y+.092*r,z,hash(u,j+71)*PI,()=>{
        oval(0,0,0,r,r*.36,r*.82,colors[(u+j)%6],8,5)
      })
    }
  }
}
function skippingStone(a=pastimes.skip){
  const p=stonePosition(a)
  if(!p)return
  pose(...p,a.t*18,()=>{
    oval(0,0,0,.042,.012,.033,0x9cb8b8,10,5)
  },.21,.07)
}
function tossHand(){
  const a=pastimes.skip
  if(!a||prefs.reduced||a.t>WINDUP+.354)return false
  const wind=step(0,.205,a.t),throwing=step(.213,WINDUP,a.t)
  const rest=step(WINDUP,WINDUP+.353,a.t)
  const x=.331-.129*wind-.123*throwing-.071*rest
  const up=-.105+.434*clamp(tan(eye.pitch),-.89,.12)
  const y=lerp(lerp(-.704,up,wind),a.y-eye.y,throwing)-.47*rest
  const z=.394+.044*wind+.142*throwing+.031*rest
  pose(eye.x,eye.y,eye.z,a.yaw,()=>{
    const wrist=[x+.049,y-.031,z-.079]
    sleeve([x+.219,y-.238,z-.345],wrist)
    pose(...wrist,PI-.671,()=>openHand(.143+.37*throwing,1.28-1.16*throwing),-PI/2+.112+.054*throwing,-.012)
    if(a.t<WINDUP)pose(x,y,z,-.68,()=>{
      oval(0,0,0,.038,.011,.031,0x829da4,12,6)
      oval(.009,.01,-.003,.003,.001,.014,0xc7dfd7,8,4)
    },-.091)
  })
  return true
}

// The painter and the tea shop share the day's flowers. This sits on an
// existing shelf in each room, so the threshold stays open on every visit.
function shelfVase(r){
  const x=.56-r.w*.5,ivory=0xffefd2,blue=r.tea?0x398587:0x4767a6
  // Woven coaster on the actual shelf top, separate from the shadow pass.
  cyl(x,.83,0,.204,.01,0x304466,28)
  cyl(x,.836,0,.192,.004,0xfad9a2,28)
  cyl(x,.84,0,.185,.006,0x456185,28)
  pose(x,.842,0,0,()=>{
    cyl(0,.02,0,.102,.04,blue,18,.119)
    oval(0,.144,0,.145,.148,.145,ivory,20,12)
    cyl(0,.267,0,.098,.057,ivory,18,.071)
    cyl(0,.299,0,.076,.024,blue,20)
    cyl(0,.311,0,.065,.005,0x254451,20)
    cyl(0,.141,0,.146,.044,blue,20)
    for(let i=0;i<12;i++){
      pose(0,.141,0,i*PI/6,()=>{
        oval(0,0,.146,.014,.014,.003,ivory,7,4)
        for(const s of sides)tube([s*.01,0,.146],[s*.026,s*.011,.144],.003,ivory,5,.002)
      })
    }
  })
}
function smallBloom(kind,shade,close){
  if(kind===0){
    const tones=[0x86ceff,0x849ffd,0xb8b7ff,0x758ef2,0x9cbeff]
    oval(0,0,0,.086,.085,.069,0x597aca,10,6)
    for(let i=0;i<30;i++){
      const a=i*2.399,h=(i+.5)*2/30-1,w=sqrt(1-h*h)
      const v=w*cos(a),u=w*sin(a),color=tones[(i+shade)%tones.length]
      pose(.09*u,.089*h,.074*v,a,()=>{
        if(!close){oval(0,0,0,.045,.045,.02,color,6,3);return}
        for(let j=0;j<4;j++){
          pose(0,0,0,0,()=>{
            const l=.047+.008*hash(i,j+12)
            face([[0,0,0],[-.022,l*.64,.014],[-.012,l,.012],[0,l*.76,.005]],color,PLAIN,[-.16,.16,.97])
            face([[0,0,0],[0,l*.76,.005],[.012,l,.012],[.022,l*.64,.014]],color,PLAIN,[.16,.16,.97])
            face([[0,l*.76,.005],[-.012,l,.012],[.012,l,.012]],color,PLAIN,Z)
          },0,i+j*PI/2)
        }
        oval(0,0,.006,.007,.007,.007,0xffedac,5,3)
      },-asin(h))
    }
    return
  }
  const petals=kind===1?13:8,size=kind===1?.07:.089
  const colors=kind===1?[0xfff9ed,0xffedd5]:[0xf38191,0xffb3af,0xffcac3,0xf46f98]
  for(let j=0;j<petals;j++){
    const a=j*TAU/petals,r=kind===1?.012:.026
    pose(size*.63*sin(a),size*.63*cos(a),.013,0,()=>{
      const color=colors[(shade+j%2)%colors.length]
      oval(0,0,0,r,size*.52,.007,color,6,4)
    },.286,-a)
  }
  oval(0,0,.019,size*.342,size*.342,.015,0xfda933,10,6)
  for(let j=0;j<6;j++)oval(.014*cos(j*1.047),.014*sin(j*1.047),.031,.005,.005,.004,0xffdc6e,6,3)
}
function shelfFlowers(r,view){
  const [x,z]=r.vase
  if(near(x,z)>13||!visibleLife(view,x,r.y+1.33,z,.47))return
  const kind=prefs.flowers,n=kind===0?4:7,close=near(x,z)<4
  const settle=prefs.reduced?0:sin(step(0,.77,pastimes.flowerTime)*TAU)*.032*(1-step(.15,.8,pastimes.flowerTime))
  interior(()=>pose(.56-r.w*.5,1.134,0,0,()=>{
    for(let j=0;j<n;j++){
      const a=j*2.399,reach=j===0?0:.131+.12*hash(j,413)
      const u=reach*cos(a),w=reach*sin(a),h=(j===0?.405:.184+.162*hash(j,922))+.024*(kind===2)
      const start=[u*.18,0,w*.18],tip=[u,h,w]
      tube(start,tip,.005,0x477451,6,.003)
      pose(...mix(start,tip,.43),PI/2-a+.49,()=>{
        const leaf=j%2?0x48946a:0x76ae71,r=kind?.082:.115
        const upper=[0,.019,r],end=[0,0,r*2]
        for(const s of sides){
          const edge=[s*r*.479,0,r]
          face([O,edge,upper],leaf,PLAIN,[s*.22,.97,-.16])
          face([end,edge,upper],leaf,PLAIN,[s*.23,.97,.16])
        }
        if(close){tube(O,upper,.0027,0x97bc72,4);tube(upper,end,.0027,0x97bc72,4,.001)}
      },-.46,.62*sin(a))
      pose(...tip,PI*.5+(j%3-1)*.45,()=>smallBloom(kind,j,close),-.29-.12*sin(a),a)
    }
  },settle,.65*settle))
}

// Places are laid out from the walking surface, in the order they are visited.
function overlook(){
  seat('lookout',146.4,23.97,-.015,'bench',2.48)
  rail([[144.7,31.54],[146.28,31.54],[147.86,31.52],[149.45,31.75],[150.55,32.69]],'timber',.865)
  for(const [x,z,h] of [[144.47,31,.91],[145.37,31.69,.71],[149.82,32.22,.95],[150.48,33.29,1.2],[151.23,34,1.4],[144.32,24.83,.91],[148.8,24.56,.92]]){
    hydrangea(x,z,h)
  }
  tree(151.28,35.45,7.67,'camphor')
  tree(142.91,21.63,8.7,'pine')
  tree(153.48,23.19,7.24)
  tree(145.3,18.2,8.21)
  streetlight(143.61,24.15,1)
  signpost(141.51,27.52,.91,signText.stepsRight,signText.lookout)
  home(134.34,28.47,.405,{y:40.91,w:6.4,d:5.24,two:false,kind:3,tile:0x9abfe2})
  home(121.64,30.846,.18,{w:6.28,d:5.38,kind:6,tile:0xafe4c9,two:true})
  home(159.8,25.17,-.48,{w:6.06,d:5.03,kind:5})
  home(129.36,48.79,-2.94,{w:6.3,d:5.96,two:false,kind:4,tile:0xa6c3fc,y:36.92})
  home(107.19,35.09,.87,{w:5.85,d:4.95,kind:7,two:true})
  wayside(0,6,14.25,-2.419,'stone',.49)
  wayside(0,17.83,31,2.47,'stone',.61)
  staircaseGroup(0,0,2)
  utility([[138.42,33.15,8.75],[132.05,37.02,8.6],[115.73,38.02,8.61],[110.23,45.78,8.5]])
}
function hydrangeaHill(data){
  const x=102.3,z=55.2,yaw=.024
  padLand(x,z,7.6,9,yaw,32,2.5,true)
  const site=recordHome(x,z+.62,6.54,6.53,yaw,32,38.14,'celadon')
  site.model={x,z,y:site.y-.022,c:site.c,s:site.s,door:1.15}
  cottage(data,x,site.model.y,z,yaw)
  pose(x,site.model.y,z,yaw,()=>{
    roofPanel(0,2.662,2.707,5.92,1.326,(_,v)=>3.365-.418*clamp((v+.657)/1.305),'awning')
    roofPanel(0,2.903,0,6.34,5.42,(u,v)=>
      5.87-.88*abs(u)+.12*pow(abs(u)/3.17,5)+.117*step(.19,0,abs(u)))
  })
  pool(x,z+3.7,3.4,3.2,.69,true)
  lightAt(x-.046,34.08,z+3.032,1.13,0xffa560)
  lightAt(x+.043,36.48,z+2.212,1.48,0xffb96a)
  site.reservation=obstacle(x,z+.627,6.343,6.65,yaw,false,'celadon')
  for(const dx of sides)obstacle(x+dx*2.132,z+3.97,1.8,.763,yaw,false,'flower line')
  home(93.02,51.7,.059,{studio:true,y:31.62,w:5.91,d:5.6,two:false,kind:1,tile:0xb8d4fd})
  home(121.6,51.26,-1.627,{w:5.84,d:4.28,kind:6,two:true,tile:0xbbccd8,wall:0xffe2b2})
  tree(106.62,51.88,6.7,'pine')
  tree(96.74,56.6,6.02)
  bamboo(100.2,48.31,1.11,8)
  seat('hydrangea',101.63,65.734,.792,'platform',2.81)
  for(const [a,b,h] of [[98.2,64.3,.96],[99.4,65.8,.87],[100.11,66.78,.68],[103.59,65.83,.7],[105.01,65.91,.92],[96.11,62.96,1.1],[108.27,55.81,1.22],[107.02,57.65,1.09],[109.41,54.27,1.15],[106.72,58.61,.77],[97.78,57.94,.91],[96.89,58.8,.81]])hydrangea(a,b,h)
  // Leave an opening on the landing opposite the blue-roofed porch.
  wayside(0,42.55,48.72,2.41,'stone',.724)
  wayside(0,51.05,53.411,2.41,'stone',.724)
  wayside(0,41.03,52.29,-2.34,'timber',.854)
  wayside(0,56.1,61.2,2.61,'stone',.508)
  for(let s=41.4;s<52;s+=.995){
    const {x,z}=routes[0].sample(s,3.07)
    hydrangea(x,z,range(1.04,1.59))
  }
  staircaseGroup(0,2)
  streetlight(109.43,61.63,1)
  streetlight(98.34,58.69,2)
  signpost(97.53,63.61,1.79,signText.shrine,signText.squareRight,1.18)
  tree(96.54,67.33,7.207,'camphor')
  for(let i=0;i<4;i++)bamboo(97.54+i*2.48,74.05+i*.781,1.07,5)
  for(let m=0;m<17;m++){
    const p=routes[0].sample(6+random()*51,random()>.5?2.51:-2.47)
    tufts(p.x,p.z,range(.48,1.16),true)
  }
}
function village(data){
  overlook()
  hydrangeaHill(data)
  cell(98.22,59.92)
  box(98.18,heightAt(98.22,59.92)+.171,59.92,1.45,.49,.63,0xc8c9d1,WALL)
  low(obstacle(98.22,59.92,1.45,.63,0,false,'perch'),heightAt(98.22,59.92)+.416)
  shrine()
  square()
  railwayLine()
  coastCrossings()
  station()
  shoreline()
  harbour()
  lighthouse()
  upperLanes()
  neighbourhood()
  gradeEntries(houses)
  lanternWalk()
  gardens()
  finishingGarden()
  tiledTerraces()
  const locked=landAnchors()
  softenBanks(locked)
  gradeLanes(locked)
  stationBank()
  supportEntrances()
  meetingPlaces()
  streetDetails()
  wisteriaWalk()
  yards()
  coastalUnderpass()
  headlandGarden()
  staircaseGroup(7,2)
  plannedStones.forEach(layStones)
  hillStation()
  fitBarriers()
  refineCourts()
  for(const item of obstacles)if(item.tag==='bicycle')parkBicycle(item)
  laneStairs()
  buildWalls()
  bankGarden()
  stationVerge()
  outerCoast()
  settlePlants()
  trimPaving()
  beachHearth()
  furnishRooms()
  harbourLaunch()
  placePastimes()
}

// Small drifts rather than a ring of evenly spaced rocks. Leave a
// shallow strip between clusters so every inlet has a way ashore.
function outerCoast(){
  const seed=randomSeed
  randomSeed=29173
  for(let j=0;j<183;j++){
    const a=(j+random())*TAU/183,c=cos(a),s=sin(a)
    let lo=0,hi=295
    for(let n=0;n<12;n++){
      const mid=(lo+hi)*.5
      if(heightAt(160+mid*s,89+mid*c,true)>0)lo=mid
      else hi=mid
    }
    const x=160+lo*s,z=89+lo*c
    if(z>128&&x>5&&x<314)continue
    const grove=noise(x*.056,z*.056)
    if(grove<.28)continue
    for(let k=0;k<6;k++){
      const along=range(-3.9,3.9),d=k<2?range(.1,4.4):range(6,29)
      const u=x+c*along-s*d,v=z-s*along-c*d,y=heightAt(u,v,true)
      if(y<.06||y>39||!away(u,v,1.72))continue
      if(k<2){
        if(grove>.47)boulder(u,v,range(.51,1.68),y-.036,0x8b9097)
      }else if(k===2&&y>1.8){
        shrub(u,v,range(1.45,2.54),range(.93,1.74))
      }else if(y>2.7&&random()<.67){
        tree(u,v,range(4.6,9.1),grove>.59?'pine':'camphor',true)
      }
    }
  }
  randomSeed=seed
}
function headlandGarden(){
  for(const s of [32.8,35.9]){
    const {x,z}=routes[7].sample(s,2.63),y=heightAt(x,z)
    cell(x,z)
    box(x,y+.276,z,.462,1.056,.462,0xcacbcc,WALL)
    box(x,y+.821,z,.506,.09,.506,0xb5b6ae,FLAGSTONE)
  }
  // Keep the seated horizon clear between the flowers. The two short
  // returns join the ends of the stone wall on the uphill side.
  rail([[269.19,187.21],[267.806,186.584],[266.31,186.501],[264.52,186.61],
    [264.192,188.09],[264.26,189.588],[264.762,190.61],[266.366,190.972],
    [268.104,191.023],[269.442,190.872],[270.25,190.156]],'timber',.682)
  streetlight(268.203,187.253,2)
  for(const [x,z,hue,size] of [[267.521,186.94,PINK,1.033],[268.737,187.498,BLUE,.85],
    [266.69,186.933,BLUE,.866],[264.819,187.259,BLUE,.825],
    [268.655,190.36,BLUE,.972],[269.244,190.153,PINK,.753],[269.776,190.067,BLUE,.725]]){
    hydrangea(x,z,size,hue)
  }
  for(let k=0;k<28;k++){
    const a=k/28*TAU,x=266.753+2.876*cos(a),z=188.653+2.392*sin(a)
    if(x<268.67)tufts(x,z,range(.48,.982),true)
  }
}

function torii(x,z,yaw,y=heightAt(x,z)){
  cell(x,z)
  pose(x,y,z,yaw,()=>{
    for(const s of sides){
      const p=2.39*s
      tube([p,-.39,0],[p*.95,4.81,0],.19,VERM,13,.156)
      cyl(p,.192,0,.229,.732,INK,10,.212)
      cyl(p,-.028,0,.352,.32,0x848896,9,.296)
      box(p*.94,4.536,0,.67,.226,.539,0x852d31)
      const q=world([p,0,0])
      obstacle(q[0],q[2],.6,.6,0,true,'gateway')
    }
    box(0,3.689,0,5.832,.201,.202,VERM)
    box(0,4.658,0,5.34,.272,.469,VERM)
    box(0,4.886,0,5.41,.214,.553,INK)
    for(const s of sides){
      beam([s*2.63,4.658,0],[s*3.71,4.83,0],.27,.469,VERM)
      beam([s*2.639,4.881,0],[s*3.802,5.086,0],.225,.552,INK)
    }
    box(0,4.109,0,.555,.95,.231,0xc89558)
    box(0,4.109,0,.488,.867,.252,0x263a49)
    for(const a of sides)tube([0,4.143,.128*a],[0,4.143,.133*a],.143,0xc7964f,12)
    for(let i=0;i<20;i++){
      const f=t=>[(t-10)*.219,3.415-.385*sin(t*.05*PI),0]
      tube(f(i),f(i+1),.043,0xd9b080,6,.044,PLAIN,false)
      if(i%3===1){
        const [u,h,v]=f(i)
        for(let k=0;k<3;k++)panel([u+(k%2)*.051,h-.1*k-.086,v],[.043,0,0],[.033,.068,0],0xfff0da,PLAIN,Z,null,[.04*k,.04*k,.1+.03*k,.1+.03*k])
      }
    }
  })
}
function shrine(){
  const x=44.7,z=78.22,y=27,angle=1.432
  padLand(48.03,78.59,12,14,angle,27,3.1,true)
  cell(x,z)
  recordHome(x,z,8.36,6.78,angle,y,33.91,'shrine')
  obstacle(x,z,7.91,6.41,angle,false,'shrine')
  pose(x,y,z,angle,()=>{
    box(0,.238,0,7.92,.61,6.14,0xc4c3ce,WALL)
    box(0,.642,0,7.963,.234,6.27,0xdac0ae,PLANKS)
    for(let i=0;i<4;i++)box(0,.606-.183*i,3.27+.28*i,3.83,.165,.367,0xb7adb1,FLAGSTONE)
    box(0,2.46,-.262,6.07,3.42,3.79,0xba5e4c,PLANKS,.71)
    for(const a of [-3.45,-1.657,1.657,3.45]){
      for(const b of [-2.11,2.284]){
        cyl(a,2.574,b,.16,3.661,VERM,11)
        box(a,.89,b,.378,.291,.378,INK)
        for(let j=0;j<3;j++)box(a,3.79+.166*j,b,.63+.223*j,.182,.54+.118*j,j===1?0xf2c591:0xa3412c)
      }
    }
    box(0,3.83,2.318,7.98,.322,.256,VERM)
    overhead(0,3.669,2.318,7.98,.256)
    box(0,2.326,1.73,3.421,3.117,.162,0x322937)
    for(let i=0;i<25;i++)box(-1.592+i*.132,2.331,1.824,.049,2.93,.055,0xbc6d45)
    for(let i=0;i<5;i++)box(0,.952+i*.67,1.829,3.29,.065,.073,0xa04932)
    roof(4.317,9.68,7.52,2.16,0xa7cecf,1.237,.391)
    drape(0,3.781,2.409,3.099,.626,0xe2c7ff,3)
    for(const a of sides)lantern(a*2.51,3.191,2.32,1.46,0xffdeae)
    box(0,.976,2.729,1.661,.561,.851,0xa77559,PLANKS)
    for(let k=0;k<13;k++)box(-.81+k*.135,1.287,2.729,.074,.049,.854,0xa26142)
    for(const a of sides){
      box(a*2.902,1.45,2.928,2.02,.091,.093,VERM)
      for(let k=0;k<10;k++)box(a*(1.95+.201*k),1.096,2.929,.041,.694,.061,VERM)
    }
  })
  obstacle(48.31,78.726,3.92,1.02,angle,false,'shrine steps')
  pool(47.3,78.5,5.08,4.081,.83,true)
  torii(52.01,79.02,angle,27)
  streetlight(50.12,76.77,2);streetlight(49.39,81.597,2)
  seat('shrine',55.85,84.675,2.688,'platform')
  tree(57.71,85.238,10.21,'camphor')
  tree(57.17,74.66,9.85,'pine')
  tree(50.23,71.28,8.014)
  tree(45.58,85.692,9.63,'pine')
  tree(41.51,71.727,10.2)
  for(const [x,z] of [[68,71.6],[68.69,69.44],[75.63,73.95],[63.99,74.13],[63.2,81.43],[59.09,72.23],[74.61,79.54],[75.69,82.43],[50.1,88.27],[47.8,89.31],[48.47,92.53],[80.22,66.85],[81.58,68.1]]){
    bamboo(x,z,range(.81,1.28),6)
  }
  wayside(1,20.1,28,2.22,'stone',.54)
  wayside(1,30,41.48,-2.31,'stone',.491)
  wayside(1,44.8,51.3,2.38,'timber',.698)
  for(const s of [11,23,34,44.2,51]){
    const p=routes[1].sample(s,s===34?-2.95:2.79)
    streetlight(p.x,p.z,2)
    const q=routes[1].sample(s+1.33,-2.79)
    hydrangea(q.x,q.z,range(.89,1.22),s===11?PINK:BLUE)
  }
  signpost(58.71,81.57,2.826,signText.squareRight,signText.stepsLeft)
}
function well(x,z){
  const y=heightAt(x,z)
  cell(x,z)
  pose(x,y,z,.318,()=>{
    cyl(0,.328,0,.849,.935,0xdfd9d1,12,.87,WALL)
    cyl(0,.867,0,.955,.148,0xbcafa7,12,.962)
    cyl(0,.946,0,.729,.015,0x223c54,18)
    for(const s of sides)box(s*.859,1.462,0,.132,3,.15,WOOD)
    tube([-.921,1.927,0],[1.068,1.927,0],.079,0x654945)
    for(let j=0;j<11;j++)tube([-.224+.04*j,1.927,0],[-.196+.04*j,1.927,0],.099,0xcca15e,8)
    tube([0,.952,.094],[0,1.946,.094],.021,0xcea872)
    roof(2.721,2.639,2.225,.721,0xb2dfe8)
  })
  obstacle(x,z,1.936,1.936,0,true,'well')
  pool(x,z,1.63,1.63,.72)
}
function bicycle(x,z,yaw){
  obstacle(x,z,1.738,.42,yaw,false,'bicycle')
  pool(x,z,1.321,.64,.47,false,yaw)
}
// Reserve each bicycle before laying the lanes, then seat both tyres
// against the finished paving. The kickstand follows its own contact.
function parkBicycle(item){
  const {x,z,c,s}=item,yaw=atan2(s,c)
  const groundAtWheel=u=>heightAt(x+u*c,z-u*s)
  const back=groundAtWheel(-.519),front=groundAtWheel(.519)
  const roll=atan2(front-back,1.038),y=(back+front)*.5+.006
  cell(x,z,1)
  pose(x,y,z,yaw,()=>{
    for(const s of sides){
      const p=i=>[s*.519+.314*cos(i*TAU/20),.331+.314*sin(i*TAU/20),0]
      for(let j=0;j<20;j++){
        tube(p(j),p(j+1),.027,0x303441,5,.027,PLAIN,false)
        if(j%2===0)beam([s*.519,.332,0],p(j),.007,.007,0x98a7ac)
      }
    }
    for(const [a,b,u,v] of [[-.519,.333,0,.303],[0,.303,-.167,.783],[-.519,.333,-.167,.783],[-.129,.642,.371,.769],[0,.303,.375,.751],[.519,.33,.309,.904]]){
      tube([a,b,0],[u,v,0],.021,0x5ba9a0,6)
    }
    tube([.303,.903,-.277],[.303,.903,.277],.023,IRON,6)
    oval(-.179,.789,0,.144,.035,.089,WOOD,7,5)
    box(.548,.815,0,.334,.225,.293,0xd19863,PLANKS)
    const rest=world([-.26,0,.182])
    const dy=heightAt(rest[0],rest[2])-rest[1]
    beam([-.149,.33,0],[-.26,dy-.014,.182],.023,.027,IRON)
  },.08,roll)
  low(item,y+.927+.348*sin(roll))
}
function square(){
  home(145,117.62,-1.144,{y:18,w:7.85,d:5.46,rise:2.211,two:true,kind:5,type:'tea',wall:0xffffec,tile:0x7ce3e1})
  well(129.635,124.258)
  bicycle(140.619,117.224,-1.126)
  seat('tea',139.891,121.082,-1.436,'platform',2.725)
  seat('well',130.726,126.16,.91)
  streetlight(138.1,116.82,1)
  streetlight(132.43,129.11)
  streetlight(126.111,120.963)
  tree(127.127,124.491,8.622)
  tree(141.496,128.661,6.868)
  signpost(133.104,125.175,3.107,signText.stationDown,signText.hill)
  for(const [x,z] of [[129.16,125.622],[128.082,123.541],[141.985,122.535],[139.689,118.627],[143.48,123.493]])hydrangea(x,z,.927,random()<.5?PINK:BLUE)
  staircaseGroup(10)
  wayside(10,7.78,21.2,-2.116,'timber',.67)
  wayside(10,20.22,35.81,2.281,'stone',.685)
  wayside(10,38.5,49.41,-2.193,'timber',.81)
  wayside(10,51,63,2.12,'stone',.61)
  // Move the longer four-place board along its axis to leave the entire stair clear.
  seat('ridge',130.701,86.421,.698)
  for(const [x,z] of [[117.633,72.9],[113.28,87.362],[110.312,84.97],[121.186,77.21],[112.26,84.31],[108.99,82.22]])bamboo(x,z,.826)
  for(const s of [12,28,48,61]){
    const p=routes[10].sample(s,2.7)
    streetlight(p.x,p.z,1)
  }
  for(const s of [24,29,34,40,46,51]){
    const p=routes[2].sample(s,-2.623)
    hydrangea(p.x,p.z,1.26,s===40?PINK:BLUE)
  }
  wayside(2,19.04,35.97,2.502,'stone',.795)
  wayside(2,62.15,74.72,-2.37,'timber',.759)
  seat('grove',87.56,108.876,.317,'platform')
  seat('orchard',170.15,101.792,-.148)
  seat('creek',194.92,137.87,.551)
  utility([[73.14,102.04],[89,101.985,8.433],[105.527,100.94],[113.12,112.913],[124.62,115.13]])
}

// A little coastal railway. The stone road passes below it by the station
// and rises to cross it on a wooden pedestrian bridge on the other shore.
function railwayLine(){
  railBed(false)
  for(let x=-14;x<334;x+=8){
    const h=railway(x),z=TRACK
    const g=heightAt(x,z,true)
    if(boreDepth(x)<0&&h-g>.63&&abs(x-99.8)>4.5){
      cell(x,z)
      box(x,(h+g)/2-.94,z,1.299,h-g+.628,2.24,0x9fa4aa,WALL,.68)
      box(x,h-1.153,z,1.585,.474,3.31,0x9c9fa2)
      obstacle(x,z,1.372,2.33,0,false,'viaduct')
    }
  }
}
function railBed(hill){
  const z=trackZ(hill),roll=hill?0:RAIL_ROLL
  for(let x=hill?57:-30;x<(hill?238:350);x+=8){
    const h=railLevel(x,hill)
    cell(x,z)
    pose(x,h,z,0,()=>{
      box(0,-.52,0,8.048,.446,3.44,0x6f757f)
      for(const s of sides){
        box(0,-.544,s*1.688,8.046,.512,.154,0x426069)
        box(0,-.302,s*1.711,8.046,.088,.228,0x76a4a1)
        box(0,RAIL_TOP-.0545,s*RAIL_CENTRE,8.04,.109,.118,0x535465)
      }
      detail(1,()=>{
        for(let i=0;i<11;i++){
          const u=(i+.5)*8.012/11-4.012
          box(u,-.216,0,.195,.197,2.433,0x604946)
        }
        for(const s of sides){
          box(0,-.772,s*1.391,8.022,.312,.23,0x4d575e)
          box(0,-.923,s*1.391,8.05,.062,.366,0x344451)
        }
      })
    },0,roll)
  }
}
function coastCrossings(){
  // A single abutment runs from each mural to the outside face. The
  // coping follows the graded track and supports a step off either side.
  for(const s of sides){
    const inside=99.8+s*(3.138-.1215),outside=s<0?95.94:104.127
    const x=(inside+outside)/2,w=abs(outside-inside),z=TRACK-.01
    const top=railway(x)-.365,bottom=8.16
    cell(x,z)
    const along=[w/2,RAIL_SLOPE*w/2,0]
    block([x,(top-.302+bottom)*.5,z],along,[0,(top-.302-bottom)*.5,0],[0,0,2.11],0xb9bbba,WALL,.79)
    block([x,top-.151,z],along,[0,.151,0],[0,0,2.11],0xa3a2a6)
    low(obstacle(x,z,4.22,w,PI*.5,false,'underpass'),top,'stone',RAIL_SLOPE)
    pool(x,TRACK,2.6,4.29,.61)
  }
  // Sloped timber boards rest on a continuous lower slab. Its underside
  // and end grain are visible from the slopes on either side of the cut.
  const points=[[],[]]
  const section=(z,offset)=>[bridgeX(z)+offset,bridgeY(z),z]
  const span=[.29,footbridge.grade,1]
  for(let j=0;j<12;j++){
    const z1=TRACK-BRIDGE_END+j*1.5,z2=z1+1.5
    const centre=section(z1+.75,0)
    cell(centre[0],centre[2])
    block(sub(centre,[0,.262,0]),mul(X,DECK_HALF),[0,.12,0],mul(span,.75),0x644338,PLANKS)
    for(let i=0;i<3;i++){
      const z=z1+.25+.5*i
      const hue=tint(0xd4c2b1,.93+.066*hash(j,i))
      block(sub(section(z,0),[0,.073,0]),mul(X,DECK_HALF),[0,.073,0],mul(span,.246),hue,PLANKS)
    }
    for(const side of [0,1]){
      const u=side?DECK_HALF:-DECK_HALF
      const a=section(z1,u),b=section(z2,u)
      beam(sub(a,[0,.311,0]),sub(b,[0,.311,0]),.48,.32,0x495463)
      if(!j)points[side].push([a[0],z1,a[1]])
      points[side].push([b[0],z2,b[1]])
    }
    beam(sub(section(z1+.75,-DECK_HALF),[0,.476,0]),sub(section(z1+.75,DECK_HALF),[0,.476,0]),.223,.24,0x50434b)
  }
  for(const s of sides){
    const z=TRACK+s*(BRIDGE_END-.36)
    cell(bridgeX(z),z)
    block(sub(section(z,0),[0,.993,0]),mul(X,DECK_HALF+.12),[0,.739,0],mul(span,.449),0xada7a0,WALL,.64)
  }
  for(const p of points)rail(p,'bridge',1.004)
  for(const z of [162.62,169.38]){
    for(const [a,b] of [[155,256],[273,286]]){
      const p=[]
      for(let x=a;x<=b;x+=2.17)p.push([x,z])
      rail(p,'lineside',.851)
    }
  }
  for(const portal of tunnels)tunnelMouth(portal)
}

// The west approach rises from the seaside underpass. The platform is
// backed by earth, with a level waiting room and a graded outer apron.
function stationBank(){
  const {y,edge}=fields
  for(let z=150;z<=175;z++)for(let x=103;x<=144;x++){
    const k=grid(x,z),line=platformLevel(x)
    const west=clamp((x-103)/8),east=step(144,133,x)
    const back=step(lerp(151,155,step(116,121,x)),158,z)*step(1.92,3.29,fields.dh[k])
    const outer=step(175,167,z)
    const hall=lerp(STATION_Y,line,step(123,133,x))
    const ground=lerp(10,hall,west)
    const lip=lerp(ground,line,step(162,164,z)*west)
    const bed=lerp(lip,railway(x)-1.12,step(164,165,z))
    const blend=back*outer*east*lerp(step(102,103,x),step(103,111,x),step(161,165,z))
    y[k]=lerp(y[k],bed,blend)
    const apron=max(157.6-z,111-x,x-133,z-164)
    // Give the paving its full texture blend at the nosing. The grassy
    // bank begins beyond the deck, never between the tiles and yellow line.
    edge[k]=min(edge[k],apron-.55)
  }
  // Turn behind the ticket window and meet the gap between its posts.
  // Keep the stair foundation and the wall of the uphill house intact.
  stationWalk([[102,155.7,10],[104,155.7,10.08],[110,154.7,11.13],
    [114,154.4,11.86],[115.5,154.7,12.15],[116.85,155.5,12.44],
    [117.7,156.7,12.7],[118,157.8,STATION_Y],[118,158.9,STATION_Y]],
    (x,z)=>step(158,156,z)*step(152,153,z)*step(102,104,x))
  stationSteps()
  platformRim()
}
// Small groups on the shoulders, clear of the stone and its sight lines.
function stationVerge(){
  const seed=randomSeed
  randomSeed=9136
  for(const [x,z,h] of [[110.57,157.21,.76],[111.49,157.14,.64],[112.17,156.85,.41],
    [115.76,152.76,.65],[136.71,19.35,.59],[137.46,19.18,.71],[140.71,25.91,.63]])hydrangea(x,z,h)
  for(const [x,z,h] of [[109.8,157.02,.71],[111,156.73,.48],[112.69,156.6,.58],
    [115.09,152.74,.61],[116.14,153.17,.47],[134.12,22.23,.56],[134.71,22.31,.71],
    [136.2,19.38,.66],[141.14,26.09,.54]])tufts(x,z,h,true)
  randomSeed=seed
}
// One continuous flight. The next riser starts at the last tread, and
// the collision quad is the only surface drawn at walking height.
function stationSteps(){
  const n=18,rise=(STATION_Y-10)/n
  const row=(i,j)=>sides.map(s=>[103+8*i/n,10+.011+rise*j,STATION_Z+1.4*s])
  const span=(a,b,...material)=>face([a[0],a[1],b[1],b[0]],...material)
  const stone=0xb9afaa,shade=[1,1,.66,.66],west=mul(X,-1)
  const underside=norm([rise,-8/n,0])
  for(let i=0;i<n;i++){
    const nose=row(i,i+1),back=row(i+1,i+1),heel=row(i,i)
    const low=row(i,i-1),high=row(i+1,i)
    cell(nose[0][0],STATION_Z)
    registerTread(-4,[nose[0],back[0],back[1],nose[1]])
    span(nose,back,0xefe1cd,crop(FLAGSTONE,.1,.136*(i%6),.8,.127),Y,[1,1,.91,.91])
    span(nose,heel,stone,crop(WALL,.06,.12*(i%7),.88,.05),west,shade)
    // The sloped underside meets both cheeks below the bank.
    for(let j=0;j<2;j++){
      face([back[j],nose[j],heel[j],low[j],high[j]],stone,crop(WALL,.1,.21,.22,.155),mul(Z,sides[j]),
        [1,1,.82,.66,.66],0,[[1,0],[0,0],[0,.5],[0,1],[1,.5]])
    }
    span(low,high,stone,WALL,underside)
    if(!i)span(heel,low,stone,WALL,west,shade)
    if(i===n-1)span(back,high,stone,WALL,X,shade)
  }
  for(const side of sides){
    const z=STATION_Z+side*1.455
    const points=Array.from({length:7},(_,i)=>[103+i*8/6,z,10+(STATION_Y-10)*i/6+.066])
    rail(points,'timber',.811)
  }
}
// The platform follows the rail grade along X. Keep the two ends plumb,
// with a shared seam between the light coping and the retaining wall.
function platformRim(){
  const depth=PLATFORM_EDGE-164,band=PLATFORM_EDGE-.162
  const up=norm([-RAIL_SLOPE,1,0]),wall=0xa2a5ae,trim=0xf9ebd8
  const section=x=>{
    const y=platformLevel(x)
    return [[x,y,164],[x,y,band],[x,y,PLATFORM_EDGE],
      [x,y-.114,PLATFORM_EDGE],[x,y-1.667,PLATFORM_EDGE],[x,y-1.667,164],[x,y-.114,164]]
  }
  let left=section(TRAIN_STOP-11)
  for(let i=-11;i<11;i++){
    const x=TRAIN_STOP+i+.5,right=section(x+.5)
    cell(x,163)
    const strip=(a,b,...material)=>face([left[a],right[a],right[b],left[b]],...material)
    strip(1,0,0xe6dfd5,crop(FLAGSTONE,0,.22,1,band-164),up)
    strip(2,1,trim,PLAIN,up)
    strip(2,3,trim,PLAIN,Z)
    strip(3,4,wall,WALL,Z,[1,1,.68,.68])
    strip(4,5,wall,WALL,mul(up,-1))
    strip(0,6,0xe6dfd5,FLAGSTONE,mul(Z,-1))
    strip(6,5,wall,WALL,mul(Z,-1))
    if(i===-11||i===10){
      const [a,b,c,d,e,f,g]=i===-11?left:right,normal=i===-11?mul(X,-1):X
      face([a,b,g],trim,PLAIN,normal)
      face([b,c,d,g],trim,PLAIN,normal)
      face([g,d,e,f],wall,WALL,normal,[1,1,.68,.68])
    }
    left=right
    pose(x,platformLevel(x),164,0,()=>{
      for(const side of sides){
        box(.25*side,.008,depth-.297,.48,.019,.247,0xf2bc54)
        detail(2,()=>{
          for(let k=-1;k<=1;k++)box(.25*side,.020,depth-.297+k*.069,.425,.007,.022,0xe6a141)
        })
      }
    },0,RAIL_ROLL)
  }
}
function station(){
  padLand(108.14,157.727,10.152,6.793,0,10,2.4)
  padLand(96.531,156.041,5.12,7.18,0,10,2.44,true)
  cell(STATION_X,STATION_Z)
  pose(STATION_X,STATION_Y,STATION_Z,0,()=>{
    box(0,-.116,-.37,9.868,.242,3.99,0xdacebc,FLAGSTONE)
    for(const a of [-4.388,-1.462,1.462,4.388]){
      for(const b of sides){
        box(a,1.441,2.09*b,.152,3.282,.161,0x3c625e)
        for(const s of sides)beam([a,2.42,b*2.09],[a+.53*s,3.038,b*2.09],.095,.091,0x738580)
        obstacle(STATION_X+a,STATION_Z+2.09*b,.227,.207,0,true,'platform post')
      }
    }
    roof(3.372,10.54,5.73,1.23,0x9de9d6)
    box(2.961,1.031,-2.02,2.767,2.174,.213,0x477580)
    panel([2.961,1.22,-1.91],[1.261,0,0],[0,.309,0],WHITE,lettering(signText.station,'#3b5867','#ffefd7'))
    box(-2.947,2.569,-.12,2.33,.545,.124,0x4e5b58)
    overhead(-2.947,2.2965,-.12,2.33,.134)
    for(const s of sides){
      panel([-2.947,2.569,s*.067-.12],[s*1.112,0,0],[0,.248,0],WHITE,lettering(signText.station,'#36434e','#ffeece'))
      cyl(-2.947+s*.859,2.968,-.12,.02,.395,0x455553,6)
    }
    for(const x of [-3.19,0,3.19]){
      box(x,2.964,0,1.227,.095,.198,0xffe4ac,GLOW)
      overhead(x,2.9165,0,1.227,.198)
      lightAt(x,2.82,0,1.21)
    }
  })
  pool(STATION_X,STATION_Z,6.312,3.992,.775)
  pool(STATION_X-1.736,STATION_Z,5.52,4.912,.71,true)
  seat('station',STATION_X+.174,STATION_Z-.365,0,'bench',2.274,STATION_Y)
  seat('platform',STATION_X+3.712,STATION_Z-.418,-.04,'bench',2.135,STATION_Y)
  obstacle(STATION_X+2.96,STATION_Z-1.999,2.76,.344,0,false,'station sign')
  home(93.749,153.776,.674,{w:6.3,d:4.6,y:10,kind:7,tile:0xb1d2c7})
  streetlight(98.445,158.28)
  streetlight(102.848,171.004)
  streetlight(96.73,176.639,1)
  signpost(102.464,161.917,-2.731,signText.beachDown,signText.squareUp)
  for(const s of sides){
    const x=99.8+s*3.138
    cell(x,165.79)
    lightAt(x-.296*s,11.433,165.99,.853)
    pool(x,165.99,3,3,.89,true)
  }
  pool(99.8,165.99,6.22,4.8,.74)
  staircaseGroup(3)
  staircaseGroup(4)
  wayside(3,6.634,16.392,-2.444,'stone',.774)
  wayside(3,22.01,34.59,2.455,'timber',.926)
  wayside(4,17.84,30.02,-2.55,'iron',.825)
  tree(93.447,177.073,5.211,'pine')
  tree(105.14,175.315,6.789,'camphor')
  utility([[138.65,130.13],[127.08,141.29],[115.49,143.94],[106.819,153.518]])
}


function shoreline(){
  // The beach has a generous unmarked strip of sand to walk along.
  seat('sand',77.1,195.49,.105,'bench',2.66)
  seat('tide',144.3,189.335,-.187,'platform',2.68)
  streetlight(62.023,195.781)
  tree(74.38,195.489,5.74,'pine')
  tree(150.04,186.45,7.32,'pine')
  tree(147.371,188.219,5.161,'pine')
  tree(128.292,183.61,7.737,'pine')
  wayside(4,40.14,52,2.487,'timber',.702)
  for(let i=0;i<40;i++){
    const x=range(29,59),z=bay(x)-range(-3.6,7.7)
    boulder(x,z,range(.48,1.92),heightAt(x,z),pick([0xa39486,0x839391,0xaaa3a3]))
  }
  for(const x of [62,68,81,98,106,131,162,179]){
    const z=bay(x)-range(14.5,20.75)
    if(roadDist(x,z)>3.1)shrub(x,z,2.05,.94)
  }
  for(let i=0;i<142;i++){
    const x=range(61,182),z=bay(x)-range(.15,5.7)
    cell(x,z,3)
    const size=range(.014,.072),y=heightAt(x,z)+.004
    oval(x,y,z,size,.26*size,size*.73,pick([0xffecdc,0xffd5b6,0xb49b8a,0xedc6ab]),6,3)
  }
  for(let i=0;i<52;i++){
    const x=range(58,181),z=bay(x)-range(14,22)
    if(roadDist(x,z)>2.55)tufts(x,z,range(.59,1.42))
  }
  home(167.2,183.89,.128,{kind:2,tile:0xb8e4d3,type:'wharf',w:6.9,d:4.9})
  home(185.12,186.132,-.148,{kind:1,two:true,tile:0xc9d7ea,w:6.23,d:6.34})
}
function bollard(x,z,y){
  cell(x,z,1)
  cyl(x,y+.036,z,.223,.074,IRON,8)
  cyl(x,y+.168,z,.109,.282,0x395562,8)
  cyl(x,y+.319,z,.171,.07,0x435965,9)
  low(obstacle(x,z,.33,.33,0,true,'bollard'),y+.354)
}
function pier(){
  const x=210.5,z=221.34
  cell(x,z)
  box(x,.81,z,3.986,2.22,24.307,0xb1b0ad,WALL,.36)
  box(220.18,.81,225.29,16.788,2.22,3.946,0xb2b7ba,WALL,.36)
  for(let i=0;i<12;i++)box(x,1.941,210.217+2.019*i,4.019,.197,1.997,0xd5cebf,PLANKS)
  for(let i=0;i<8;i++){
    pose(213.414+2.031*i,1.94,225.29,PI*.5,()=>box(0,0,0,4,.2,2.018,0xccc3b3,PLANKS))
  }
  for(const b of sides){
    for(let i=0;i<9;i++){
      const u=x+b*1.96,v=211.968+i*2.467
      if(b===1&&abs(v-225.29)<2.46)continue
      cyl(u,1.024,v,.142,2.6,0x705348,8)
      if(i%3===0)bollard(u-.415*b,v,2.033)
    }
  }
  for(const [x,z] of [[208.755,230.46],[228,225.32]]){
    cell(x,z)
    cyl(x,2.69,z,.061,1.349,IRON)
    cyl(x,3.349,z,.116,.097,IRON,10,.184)
    cyl(x,3.489,z,.152,.221,0xffd6a4,10,.152,GLOW)
    cyl(x,3.622,z,.193,.092,IRON,10,.101)
    lightAt(x,3.491,z,1.788,0xff9052,true)
    obstacle(x,z,.3,.3,0,true,'pier light')
    pool(x,z,3.48,3.48,.91,true)
  }
  // The last lamp sits back from the landing, with the casting line
  // clear of its cap, and a small enamel marker facing the approach.
  cell(208.755,230.46)
  box(208.755,2.984,230.37,.985,.28,.061,0x456574)
  panel([208.755,2.984,230.334],[-.457,0,0],[0,.111,0],WHITE,lettering(signText.fishingPier,'#fff3d7','#356879'))
  low(obstacle(208.755,230.37,.982,.071,0,false,'fishing sign'),3.124)
  obstacle(208.55,222.458,.214,22.492,0,false,'pier')
  obstacle(210.5,233.467,4.135,.231,0,false,'pier')
  obstacle(212.49,216.442,.197,13.988,0,false,'pier')
  obstacle(212.49,230.361,.197,6.229,0,false,'pier')
  for(const dz of sides)obstacle(220.553,225.29+dz*1.938,16.16,.23,0,false,'pier')
  obstacle(228.433,225.29,.181,3.966,0,false,'pier')
  seat('pier',220.373,224.476,.137,'bench')
}
function harbour(){
  home(200.131,188.872,.514,{w:8.3,d:5.83,kind:8,two:false,tile:0xabc8dc,type:'wharf'})
  home(215.632,194.479,.135,{w:8.071,d:6.07,kind:5,two:true,tile:0xc6d5e4,type:'wharf'})
  home(227.741,194.165,-.257,{w:6.239,d:6.557,kind:7,type:'wharf',tile:0xc5e0cd})
  home(239.503,196.76,-.477,{w:7.469,d:5.827,kind:4,tile:0xa5c8e7,type:'wharf'})
  streetlight(189.338,191.662)
  streetlight(203.235,205.816)
  streetlight(222.345,207.697)
  seat('harbour',192.217,200.272,.368)
  seat('boats',231.136,207.662,-.289)
  bicycle(195.777,192.89,.59)
  signpost(205.063,199.18,-1.971,signText.lightRight,signText.beachLeft)
  for(const [x,z] of [[209,199.11],[218.64,200.09],[220.301,199.78],[196.4,193.871],[228.88,199.495],[234.932,199.941]]){
    const y=heightAt(x,z)
    cell(x,z)
    const n=1+floor(random()*3)
    for(let j=0;j<n;j++){
      pose(x,y+.21+j*.422,z,j*.128,()=>{
        box(0,0,0,.845,.414,.717,0xeee2c4,PLANKS)
        for(const s of sides)for(const q of sides)box(.39*s,0,.372*q,.079,.452,.072,0xb18158)
      })
    }
    low(obstacle(x,z,.948,.818,0,false,'crates'),y+n*.422,'wood')
  }
  quay()
  pier()
}
function lighthouse(){
  const x=254.69,z=209.47,y=2.04
  padLand(x,z,8.72,8.72,0,y,2.01,true)
  cell(x,z)
  obstacle(x,z,6.15,6.15,0,true,'lighthouse')
  pool(x,z,6.77,6.77,.749)
  pool(x,z+2,4.39,4.39,.86,true)
  const ivory=0xfff9e8,red=0xcf5143,dark=0x314256
  pose(x,y,z,0,()=>{
    cyl(0,.173,0,3.248,.433,0xc3bec3,20,3.082)
    cyl(0,.617,0,2.931,.542,0x597184,20,2.762)
    cyl(0,3.45,0,2.7,5.21,ivory,28,2.237)
    cyl(0,7.368,0,2.237,2.637,red,28,2.016)
    cyl(0,10.532,0,2.025,3.744,ivory,28,1.74)
    for(let j=0;j<4;j++){
      pose(0,0,0,PI*.5*j,()=>{
        for(const h of [3.173,9.82]){
          const r=2.74-h*.081
          box(0,h,r,.573,1.096,.157,dark)
          panel([0,h,r+.086],[.193,0,0],[0,.46,0],0xfff0c1,PAPER)
          box(0,h,r+.096,.052,1.112,.034,dark)
          box(0,h,r+.096,.563,.052,.034,dark)
        }
      })
    }
    pose(0,0,0,.092,()=>{
      box(0,1.667,2.636,1.36,2.683,.448,dark)
      panel([0,1.696,2.878],[.548,0,0],[0,1.17,0],0x7899a6,PLANKS)
      box(0,3.25,2.814,1.724,.142,.962,red)
      lantern(.884,2.79,2.876,1.119)
    })
    cyl(0,12.483,0,1.736,.462,ivory,26,2.313)
    cyl(0,12.84,0,2.411,.278,dark,26)
    const pt=i=>[2.254*sin(i*TAU/24),13.916,2.254*cos(i*TAU/24)]
    for(let i=0;i<24;i++){
      const p=pt(i)
      beam(p,pt(i+1),.068,.072,dark)
      beam(p,add(p,[0,-.99,0]),.044,.044,dark)
    }
    cyl(0,13.48,0,1.477,1.16,red,18)
    cyl(0,14.806,0,1.294,1.531,0xffde9e,18,1.294,GLOW)
    for(let i=0;i<12;i++)cyl(1.35*sin(i*PI/6),14.792,1.35*cos(i*PI/6),.074,1.77,dark,8)
    cyl(0,15.703,0,1.665,.242,dark,18)
    cyl(0,16.314,0,1.592,.993,red,18,.294)
    oval(0,16.828,0,.221,.257,.221,0xffdaae)
    tube([0,16.877,0],[0,18.316,0],.037,dark,7)
    lightAt(0,14.794,0,4.447,0xffbd6e,true)
  })
  seat('beacon',257.61,219.714,.093,'bench',2.686)
  seat('village',249.318,211.684,-2.454,'bench',2.686)
  streetlight(250.528,214.049,1)
  streetlight(267.218,215.507,1)
  for(let i=0;i<41;i++){
    const x=range(261,289),z=bay(x)-range(-2.77,3.797)
    if(roadDist(x,z)<=3.73)continue
    // Set the western pair back from the tide pool so a walker can
    // return to the hillside without having to jump over the rocks.
    const inset=dist(x,z,274.25,216.7)<1.2?1.12:0
    boulder(x-inset,z,range(.45,1.67))
  }
}

// The way home. The bridge, a row of garden lanterns, and a breezy meadow
// break the climb into long stairs and flat resting places.
function upperLanes(){
  wayside(7,11.21,23.22,-2.68,'iron',.831)
  // A level turnout facing the boats. The old continuous wall separated
  // this bench from the path and the ground fell away under the exit.
  capeTerrace()
  wayside(7,29.23,32.8,2.63,'stone',.764)
  wayside(7,35.9,43.16,2.63,'stone',.764)
  staircaseGroup(7,0,2)
  wayside(7,69.77,74.52,-2.429,'timber',.82)
  streetlight(270.331,199.648)
  streetlight(266.296,182.093)
  streetlight(266.313,154.752)
  tree(268.157,193.278,6.834,'pine')
  seat('headland',266.585,188.37,-.825)
  signpost(261.664,149.26,.74,signText.alley,signText.lightLeft)
  home(271.184,144.221,-1.017,{w:6.219,d:5.127,kind:4,tile:0xc6d6da})
  home(255.132,146.32,2.948,{y:15.32,w:6.224,d:5.183,kind:5,two:false})
  home(248.77,126.616,-.009,{w:6.57,d:5.444,two:true,kind:6,tile:0x96bcdf})
  home(246.169,115.867,-1.303,{w:6.76,d:4.71,kind:3,tile:0xaedfd3})
  home(229.625,112.882,1.672,{w:6.291,d:5.672,kind:2})
  seat('evening',245.667,137.81,.062,'platform')
  streetlight(242.967,136.568,1)
  tree(242.037,139.718,7.73)
  streetlight(251.94,131.528,1)
  wayside(8,22.35,30.51,2.254,'stone',.487)
  wayside(8,32.79,35.836,2.254,'stone',.487)
  for(let j=17;j<37;j+=2.12){
    const p=routes[8].sample(j,2.814)
    hydrangea(p.x,p.z,range(.981,1.241),j%3<1?PINK:BLUE)
  }
  staircaseGroup(8)
  staircaseGroup(9)
  wayside(8,44.291,54.414,2.278,'timber',.832)
  wayside(8,57.651,69.891,-2.36,'stone',.65)
  wayside(9,22.15,34.19,-2.379,'stone',.742)
  wayside(9,47.493,58.935,2.347,'timber',.729)
  wayside(9,67.203,75.735,2.352,'timber',.814)
  for(const [x,z] of [[236.1,106.42],[232.22,98.642],[224.88,92.25],[211.746,78.613],[199.88,71.006],[193.85,58.125],[186.14,49.77],[173.29,41.086],[154.44,33.686]]){
    if(roadDist(x,z)>1.82)streetlight(x,z,1)
  }
  seat('wind',216.479,73.903,-.242,'bench',2.61)
  seat('bluff',188.641,51.666,-.067,'platform')
  tree(220.42,74.67,9.249,'pine')
  tree(191.75,62.916,6.127,'pine')
  tree(193.936,41.7,7.847)
  utility([[256.63,135.275],[239.74,129.56,8.65],[237.982,121.58],[241.94,105.22],[238.02,99.472]])
  home(187.025,38.214,.21,{w:6.41,d:4.652,kind:0,two:true,wall:0xfff3ed})
  home(204.816,58.271,-1.536,{w:5.864,d:5.178,kind:7,two:false})
  home(171.833,36.34,-.218,{w:6.59,d:4.737,kind:3,two:false})
  signpost(213.473,74.373,.206,signText.lookout,signText.squareRight)
  wayside(11,11.493,29.127,-2.277,'stone',.526)
  wayside(11,44.6,56.155,2.197,'timber',.864)
  wayside(12,22.494,36.294,2.34,'stone',.562)
  wayside(12,65.123,80.357,-2.301,'timber',.82)
}

// Reserve the sea glints from both outlooks, the beacon from the hydrangea
// terrace, the winding road, and both possible views of the tea roof.
function corridor(x,z){
  if(z>31&&z<168&&abs(x-145+(z-27)*.061)<3.34+.045*(z-26))return true
  if(z>65&&z<206&&abs(x-101.4-(z-65.96)*1.068)<4.52+.036*(z-65))return true
  if(z>66&&z<116&&abs(x-102-(z-65)*.81)<3.2)return true
  if(z>77&&z<137&&abs(x-215+(z-77)*.27)<4.1)return true
  return false
}
function away(x,z,r){
  for(const o of obstacles){
    const u=x-o.x,v=z-o.z
    if(abs(u)>o.w+o.d+r||abs(v)>o.w+o.d+r)continue
    if(abs(u*o.c-v*o.s)<o.w+r&&abs(u*o.s+v*o.c)<o.d+r)return false
  }
  return true
}
function plot(x,z,angle,w,d){
  const y=heightAt(x,z)
  if(y<3||x<31||x>282||z<14||z>156||abs(z-TRACK)<11)return false
  if(corridor(x,z)||!wireSafe(x,z,w,d,angle,y+8.26))return false
  const c=cos(angle),s=sin(angle)
  const a=w*.5+.735,b=d*.5+1.2
  for(let ix=-2;ix<=2;ix++)for(let iz=-2;iz<=2;iz++){
    const u=x+c*a*ix/2+s*b*iz/2,v=z-s*a*ix/2+c*b*iz/2
    if(roadDist(u,v)<2.415||abs(heightAt(u,v)-y)>2.25||
       !clearHomes(u,v,.89)||!away(u,v,.697))return false
  }
  if(places.some(p=>dist(x,z,p.x,p.z)<10.3))return false
  return true
}
function neighbourhood(){
  // Varied compact lots on the inhabited side of the stream and shrine.
  const lots=[
    [132.8,61.41,-1.34],[140.3,53.57,.47],[156.4,52.17,-.48],
    [168.6,58.96,.484],[181.61,55.23,-.451],[203.57,45.08,-.84],
    [85,51.07,.05],[75.81,54.49,.57],[89.57,66.786,3.29],
    [61.26,91.433,-1.29],[71.66,96.41,-.21],[82.43,95.81,-.1],
    [75.61,114.77,2.859],[97.72,95.73,-.36],[105.28,96.627,.023],
    [113.214,125.851,2.91],[123.02,127.157,.23],[94.46,111.03,3.33],
    [116.81,78.04,1.829],[138.32,88.74,-1.22],[147.4,97.69,.586],
    [151.717,114.42,-2.584],[156.45,122.36,-.15],[161.49,109.28,3.51],
    [170.88,116.31,.19],[166.33,126.21,.234],[176.69,127.54,.36],
    [178.67,143.9,3.41],[186.87,117.97,.03],[152.91,141.5,2.29],
    [158.37,148.49,.147],[194.25,148.18,-2.82],[207.731,122.54,.08],
    [207.657,139.87,2.82],[216.61,121.37,-.238],[225.436,123.68,.43],
    [227.131,140.47,2.914],[236.684,146.34,2.789],[253.669,113.209,-1.65],
    [247.27,104.337,-1.411],[257.695,101.551,.42],[226.911,85.378,-1.312],
    [211.591,95.839,1.021],[191.3,80.041,.223],[182.1,85.361,.256],
    [158.59,92.73,.42],[208.628,67.76,-.11],[173.868,77.37,.609+PI],
    [121.881,151.43,.649],[130.719,149.5,-.094],[114.606,148.892,-2.33],
    [82.35,149.338,.19],[69.37,152.08,.47],[54.735,144.299,-.013],
    [101.981,133.31,-.024],[95.84,126.54,1.11],[70.694,135.6,-.248],
    [58.1,112.804,2.614],[50.431,124.494,1.436],[43.61,97.965,1.717]
  ]
  for(const [x,z,yaw] of lots){
    for(let i=0;i<3;i++){
      const u=x+(i?range(-1.61,1.74):0),v=z+(i?range(-1.77,1.37):0)
      const w=range(5.33,7.11)-i*.368,d=range(4.939,6.142)-i*.26,ang=yaw+range(-.19,.186)
      if(plot(u,v,ang,w,d)){
        const high=z>118||z<45||x>230||x<82
        // Where the path is close below the porch, share the difference
        // in grade between the foundation and its approach.
        const ax=u+sin(ang)*(d/2+2.94),az=v+cos(ang)*(d/2+2.94)
        const level=heightAt(u,v)
        const cut=step(3.3,2,roadDist(ax,az))*clamp((level-heightAt(ax,az)-.45)*.83,0,.77)
        // Balance the uphill and downhill cuts at two deep hillside lots.
        const lift=x===236.684?.854:x===191.3?-.437:0
        home(u,v,ang,{w,d,y:level-cut+lift,two:random()<(high?.475:.21)})
        break
      }
    }
  }
}
function lanternWalk(){
  // Frequent but irregular pools of light lead the eye along both lanes.
  for(const path of routes){
    if(path.i===5||path.i===6||path.i===10)continue
    for(let s=range(8,15);s<path.length-6;s+=range(12.38,19.84)){
      for(const side of sides){
        const {x,z}=path.sample(s,side*(path.width+.857))
        if(doorstep(x,z,.461)||abs(z-166)<11||roadDist(x,z)<2.2||!away(x,z,.82)||!clearHomes(x,z,.47)||lights.some(q=>dist(x,z,q.x,q.z)<7.341))continue
        streetlight(x,z,path.i===1||path.i===2&&s<32?2:path.i>6?1:0)
        break
      }
    }
  }
}
function gardens(){
  // Nested sizes keep a hedgerow from reading as a line of identical billboards.
  const gateway=(x,z)=>abs(x-108.25)<5.91&&abs(z-158.63)<3.73||abs(x-51.19)<6.701&&abs(z-79.25)<4.841
  const safe=(x,z,r)=>!gateway(x,z)&&abs(z-TRACK)>6.111&&roadDist(x,z)>2.86&&
    !corridor(x,z)&&away(x,z,r)&&clearHomes(x,z,r*.97)&&poles.every(p=>dist(x,z,p.x,p.z)>2.86)
  const preferred=[[134,44],[119,38],[118.13,56.07],[106,67.14],[87.74,64.68],[134.767,69],[157.36,75.63],[98,110.7],[82.3,109.4],[115,110.8],[78,102.5],[183,134],[197,127],[215,134],[252.714,139],[233.03,113.572]]
  for(const [x,z] of preferred)if(safe(x,z,.66))tree(x,z,range(4.8,7.03),random()<.444?'pine':'camphor')
  for(let j=0;j<575;j++){
    const x=range(39,283),z=range(17,190)
    if(!safe(x,z,1.91)||heightAt(x,z)<2.07)continue
    if(z<55&&x>132&&x<159||z>70&&z<111&&x>115&&x<146||z>72&&z<112&&x>201&&x<217)continue
    if(trunks.some(p=>dist(x,z,p.x,p.z)<6.74))continue
    if(noise(x*.053+8,z*.049)<.38)continue
    tree(x,z,range(4.713,9.33),random()<.34?'pine':'camphor')
  }
  for(const path of routes){
    if([5,6].includes(path.i))continue
    for(let s=.48;s<path.length;s+=range(.48,1.616)){
      const k=pick(sides),p=path.sample(s,k*(path.width+range(.18,1.611)))
      if(gateway(p.x,p.z)||fields.edge[atGrid(p.x,p.z)]<-.43||abs(p.z-166)<9.3||p.z>194||roadDist(p.x,p.z)<1.801||!away(p.x,p.z,.19))continue
      const r=random()
      if(r<.088&&p.z<181&&safe(p.x,p.z,.5))hydrangea(p.x,p.z,range(.571,1.25),random()<.27?PINK:BLUE)
      else if(r<.214&&safe(p.x,p.z,.63))shrub(p.x,p.z,range(.731,1.77),range(.543,1.36))
      else tufts(p.x,p.z,range(.43,1.111))
    }
  }
  for(let i=0;i<413;i++){
    const x=range(41,272),z=range(18,183)
    if(safe(x,z,.97)&&roadDist(x,z)<9)shrub(x,z,range(1.142,2.58),range(.766,2.17))
  }
  for(let i=0;i<244;i++){
    const x=range(181,224),z=range(59,95)
    if(roadDist(x,z)>2.421&&away(x,z,.29))tufts(x,z,range(.573,1.18),true)
  }
  // Trees on the outside of the walking area soften the silhouette of the hills.
  for(let j=0;j<1460;j++){
    const x=range(-25,352),z=range(-33,187)
    if((x>44&&x<278&&z>17)||abs(z-166)<5||heightAt(x,z)<2.39||!clearHomes(x,z,1.56))continue
    const size=range(6.214,14.3)
    tree(x,z,size,random()<.32?'pine':'camphor',x<19||x>299||z<3||roadDist(x,z)>25)
  }
}

function finishingGarden(){
  // A low foreground frame for a seated eye. The middle remains deliberately open.
  for(const [x,z,size,mat] of [[101.41,68.237,1.174,BLUE],[102.032,68.753,.99,PINK],[104.215,66.795,1.106,BLUE],[104.81,67.31,.879,BLUE]]){
    hydrangea(x,z,size,mat)
  }
  for(let i=0;i<82;i++){
    const z=range(69,80),side=pick(sides),x=101.405+(z-66)*1.069+side*range(.852,6.91)
    if(roadDist(x,z)>2.75&&away(x,z,.24))tufts(x,z,range(.45,1.22),true)
  }
}

function quay(){
  // A sheer seawall with narrow coping, fenders and dock ropes replaces the
  // sandy slope here. The pier joins it flush and remains open on both sides.
  for(let x=189;x<=239;x++)for(let z=203;z<225;z++){
    const a=step(189,194,x)*step(239,233,x)
    const i=grid(x,z)
    const h=z<=213?2.04:-.64
    fields.y[i]=lerp(fields.y[i],h,a)
    if(z<214)fields.edge[i]=min(fields.edge[i],.17-(1.7*a)*step(203,207,z))
  }
  for(const [u,v] of [[194,208.5],[212.5,233]]){
    cell(u,213)
    const length=v-u, n=ceil(length/2.52)
    obstacle((u+v)/2,213.365,length,.09,0,false,'quay')
    for(let i=0;i<n;i++){
      const x=u+(i+.5)*length/n
      box(x,.667,213.41,length/n+.012,2.592,.78,0xb9b7b9,WALL,.47)
      box(x,1.997,213.263,length/n-.027,.143,1.28,0xc3c3c2,FLAGSTONE)
      if(i%2===1){
        detail(1,()=>hoop(x,1.103,213.894,.362,.129,0x363845,null,16))
        beam([x-.202,1.968,213.812],[x-.116,1.456,213.989],.032,.032,0x594c4c)
        beam([x+.202,1.968,213.812],[x+.116,1.456,213.989],.032,.032,0x594c4c)
      }
    }
  }
  // Painted rescue rings, seen in silhouette from the opposite lighthouse.
  for(const x of [196.53,217.93,231.018]){
    cell(x,212.68)
    const y=3.241,z=212.50,r=.281,section=.073,outer=r+section
    box(x,2.81,212.68,.102,1.585,.108,0x58616a)
    // The saddle touches the inner upper rim. Its raised tip sits on
    // the landward side, well clear of the tube and the upright.
    const sill=y+r-section
    box(x,sill-.017,212.521,.074,.034,.268,0x8a949a)
    box(x,sill+.026,212.399,.074,.087,.024,0x697787)
    hoop(x,y,z,r,section,0xe7633e,0xffedce,48)
    low(obstacle(x,212.68,.102,.108,0,false,'ring post'),3.6025)
    low(obstacle(x,z,2*outer,2*section,0,false,'ring'),y+outer)
  }
  for(const x of [195.21,201.11,205.84,215.82,222.64,227.41,232.49])bollard(x,212.75,2.05)
  for(const {x} of quayTies){
    cell(x,212.75,1)
    pose(x,2.26,212.75,0,()=>hoop(0,0,0,.131,LINE_RADIUS,HAWSER,null,24),PI*.5)
  }
  for(const [x,z] of [[204.418,208.43],[217.443,208.23],[230.051,209.51]]){
    cell(x,z,1)
    const y=heightAt(x,z)
    for(let j=0;j<4;j++){
      const u=x+.3*(j%2),v=z+floor(j/2)*.308
      oval(u,y+.189,v,.17,.191,.17,j%2===0?0xf08e42:0xd8c9a8,8,6)
      cyl(u,y+.39,v,.047,.084,0x584841,6)
    }
    for(let j=0;j<5;j++){
      pose(x-.513,y+.06+j*.069,z+.197,0,()=>hoop(0,0,0,.291,.048,0xb6a079,null,12),PI*.5)
    }
    low(obstacle(x-.117,z+.12,1.341,.812,0,false,'floats'),y+.437,'wood')
  }
}

function tiledTerraces(){
  // Below the lookout the roofs step down across the field of view, leaving
  // a gap between gables for the sunlight on the open water.
  home(134.56,60.55,.58,{w:6.71,d:5.42,y:33.184,two:true,rise:1.476,tile:0x87dfd8,wall:0xffefd4,kind:8})
  home(124.71,61.22,-.56,{w:5.56,d:4.65,y:31.1,two:false,rise:1.39,tile:0xe3c9b9,kind:9})
  home(145.54,70.44,-.301,{w:6.518,d:5.18,y:31.46,two:false,rise:1.273,tile:0xc5d6ed,kind:1})
  home(151.9,80.7,.28,{w:6.339,d:5.926,y:29.18,two:false,rise:1.495,tile:0xa0d1d4,kind:9})
  gradeEntries(houses.slice(-4))
  const path=[[119,68.9],[124,67.53],[130.34,67.646],[135.313,68.117],[139.7,72.844],[144.074,77.957],[146.113,84.23],[150.869,89.277],[155.521,96.496],[155.89,103.563]]
  for(let k=1;k<path.length;k++){
    const [a,b]=path[k-1],[x,z]=path[k],n=ceil(dist(a,b,x,z)/.73)
    for(let j=0;j<n;j++){
      const u=lerp(a,x,j/n),v=lerp(b,z,j/n)
      if((j+k)%2===1&&away(u+1.859,v,.641))tufts(u+1.859,v,range(.712,1.3))
    }
  }
  for(const [x,z] of [[130.27,65.19],[144.212,81.224],[152.14,94.232]]){
    if(away(x,z,.563))streetlight(x,z,1)
  }
  tree(140.288,64.831,5.879,'pine')
  tree(151.621,62.831,7.096)
}

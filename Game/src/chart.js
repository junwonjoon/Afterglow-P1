// An optional folded map, drawn from the same coordinates as the village.
// North is up. No route recommendation, task markers or visited-place count.
let paper=null,fromMenu=false,coastRings=null
function paintMap(){
  const sheet=$('chart')
  sheet.width=1600;sheet.height=1435
  const g=sheet.getContext('2d')
  g.scale(5,5);g.translate(0,5)
  g.lineCap='round';g.lineJoin='round'
  function fill(style){
    g.fillStyle=style;g.fill()
  }
  function line(style,w){
    g.strokeStyle=style;g.lineWidth=w;g.stroke()
  }
  function path(p,close=false){
    g.beginPath()
    for(const [x,y] of p)g.lineTo(x,y)
    if(close)g.closePath()
  }
  function disk(x,z,r,c){
    g.beginPath();g.arc(x,z,r,0,TAU);fill(c)
  }
  function route(p,c,w){
    path(p);line(c,w)
  }
  function set(x,z,angle,fn){
    g.save();g.translate(x,z);g.rotate(angle);fn();g.restore()
  }
  function vignette(x,z,id,scale=1){
    set(x,z,0,()=>{
      g.scale(scale,scale)
      const ink='#2e505b',warm='#b0523b'
      disk(.25,.37,4.23,'#1b55524d');disk(0,0,4.18,'#fff3d7')
      if(id==='teahouse'){
        g.beginPath();g.arc(1.27,.12,.83,0,TAU);line(ink,.54)
        path([[-1.99,-.87],[1.41,-.87],[1,1.45],[-1.58,1.45]],true);fill(ink)
        route([[-2.3,1.99],[2.01,1.99]],ink,.5)
        route([[-.61,-1.68],[-.98,-2.06],[-.61,-2.58]],warm,.46)
      }else if(id==='studio'){
        route([[-1.87,2.3],[0,-2.72],[1.87,2.3]],ink,.58)
        g.fillStyle=warm;g.fillRect(-2,-1.51,4,2.73)
        route([[-2.29,1.32],[2.29,1.32]],ink,.53)
        path([[-1.4,.64],[-.6,-.69],[0,.06],[.64,-.61],[1.5,.64]],true);fill('#ffe7ab')
      }else{
        path([[-2.9,.24],[2.96,.24],[1.77,1.73],[-1.67,1.73]],true);fill(ink)
        route([[-.89,-.4],[-.89,-2.43],[.86,-1.97],[-.89,-1.48]],warm,.6)
      }
    })
  }
  function locator(u,v){
    set(u,v,eye.yaw,()=>{
      disk(.44,.52,4.732,'#23475448')
      disk(0,0,4.628,'#fff6d7')
      disk(0,0,3.85,'#d9603f')
      path([[0,6.71],[-2.24,2.39],[2.24,2.39]],true);fill('#d9603f')
      disk(0,0,1.297,'#fffdf2')
    })
  }
  // Names are on the folded chart only. Stagger nearby labels so a group
  // sharing one bench can still find everyone without obscuring the compass.
  const party=game.party,match=party?.play?.state
  const hiding=match?.at&&match.mode==='hide'
  const friends=party?.live&&!party.play.quiet?[...party.visitors.values()].filter(p=>
    p.id!==party.myId&&p.point&&!(hiding&&match.players.includes(p.id))):[]
  const lettering=[]
  function markFriends(X,Z,u,v){
    if(!friends.length)return
    const occupied=[[u,v,7],...lettering],tags=[]
    g.save()
    g.textAlign='center';g.textBaseline='middle'
    g.font='600 5.1px system-ui,sans-serif'
    for(const p of friends){
      const a=X(p.point[0]),b=Z(p.point[2])
      const w=min(21,g.measureText(p.name).width*.5)+3.4
      const options=[-12,12,-23,23,-34,34,-45,45]
      let x,z
      for(const shift of [0,-w-11,w+11,-w-28,w+28]){
        x=clamp(a+shift,w+2,318-w)
        z=options.map(d=>b+d).find(y=>y>2&&y<249&&
          occupied.every(([i,j,h])=>abs(i-x)>h+w+1||abs(j-y)>9))
        if(z!=null)break
      }
      const coat='#'+walkLooks.fields[6][2][p.look[6]].toString(16).padStart(6,'0')
      if(z!=null){
        occupied.push([x,z,w])
        route([[a,b],[x,z]],'#fff1cf',1.25)
        tags.push({x,w,z,name:p.name})
      }
      disk(a,b,3.27,'#173e53');disk(a,b,2.6,'#fff6e1');disk(a,b,1.9,coat)
    }
    for(const {x,w,z,name} of tags){
      route([[x-w+3,z],[x+w-3,z]],'#214656',8.3)
      g.fillStyle='#fff7de';g.fillText(name,x,z+.2,42)
    }
    g.restore()
  }
  if(wideChart(eye.x,eye.z)||skiff.anchored&&wideChart(skiff.x,skiff.z)||friends.some(p=>wideChart(p.point[0],p.point[2]))){
    coastRings??=[0,7,17,28,39,50].map(islandRing)
    const xs=friends.map(p=>p.point[0]),zs=friends.map(p=>p.point[2])
    const left=min(-64,eye.x,skiff.x,...xs),top=min(-64,eye.z,skiff.z,...zs)
    const right=max(384,eye.x,skiff.x,...xs),bottom=max(235,eye.z,skiff.z,...zs)
    const scale=min(278/(right-left),214/(bottom-top))
    const X=x=>160+((right+left)*.5-x)*scale,Z=z=>132+(z-(top+bottom)*.5)*scale
    const point=([x,z])=>[X(x),Z(z)]
    const ink='#20485a',cream='#fff6de'
    const sea=g.createLinearGradient(0,0,20,283)
    sea.addColorStop(0,'#a2d8ce');sea.addColorStop(1,'#61adbf')
    g.fillStyle=sea;g.fillRect(-1,-6,322,290)
    for(let j=0;j<384;j++){
      const x=320*hash(j,624),z=284*hash(j,282)
      route([[x,z],[x+2,z-.2],[x+3.64,z+.4],[x+7.1,z]],'#edfff55c',.4+.31*hash(j,568))
    }
    const coast=coastRings[0].map(point)
    for(const [col,w] of [['#b7e5db',11],['#e3f2db',6.4],[cream,3.1]])route(coast,col,w)
    const colors=['#f2dbaa','#e2d69c','#cbce8c','#abc586','#94b57f','#80a478']
    for(let i=0;i<coastRings.length;i++){
      path(coastRings[i].map(point),true);fill(colors[i]);line('#62886d51',.39)
    }
    if(scale>.115){
      for(const r of routes)route(r.points.map(q=>point([q.x,q.z])),cream,1.44)
      route([[22,166],[292,166]].map(point),'#465e6c',1.4)
      g.setLineDash([1,2]);route([[22,166],[292,166]].map(point),cream,.66);g.setLineDash([])
      for(const [x,z] of buoyLine)disk(X(x),Z(z),.62,cream)
      if($('restToggle').checked)for(const seat of seats){
        if(!seat.room){disk(X(seat.x),Z(seat.z),1.9,cream);disk(X(seat.x),Z(seat.z),1.23,ink)}
      }
    }
    function name(text,u,v,size=6){
      g.textAlign='center';g.textBaseline='middle'
      g.font='600 '+size+'px system-ui,sans-serif'
      const h=g.measureText(text).width*.5+2
      u=clamp(u,h,320-h)
      g.lineWidth=1.74;g.strokeStyle=cream;g.strokeText(text,u,v)
      g.fillStyle=ink;g.fillText(text,u,v)
    }
    const b=BERTHS[skiff.dock],bx=X(b.landX),bz=Z(b.landZ),u=X(eye.x),v=Z(eye.z)
    if(scale>.3&&abs(u-X(147))+abs(v-Z(91))>41)name(tr('title'),X(147),Z(91),7.2)
    g.setLineDash([1.5,2.6]);route([[bx,bz],[u,v]],'#2e6575ad',.58);g.setLineDash([])
    disk(bx,bz,3.46,cream);disk(bx,bz,2.65,'#814535');disk(bx,bz,1.61,'#ffd264')
    if(skiff.anchored&&hypot(u-X(skiff.x),v-Z(skiff.z))>9)vignette(X(skiff.x),Z(skiff.z),'boatIcon',1.15)
    markFriends(X,Z,u,v)
    locator(u,v)
    set(299,12,0,()=>{
      disk(0,0,10.3,'#fff6dce3')
      name('N',0,-5.6,5)
      path([[0,-2.64],[2.93,6.77],[0,5.16],[-2.93,6.77]],true);fill('#b2523f')
    })
    const metric=d=>d<1000?round(d)+' m':(d/1000).toFixed(1)+' km'
    const caption=tr('chartPier')+'  ·  '+metric(near(b.landX,b.landZ))
    name(caption,skiff.anchored?84:160,262,6.7)
    if(skiff.anchored)name(tr('chartBoat')+'  ·  '+metric(near(skiff.x,skiff.z)),236,262,6.7)
    return
  }
  if(!paper){
    // The game camera looks along +Z with +X on its right. Reflect horizontal
    // map coordinates so a right turn also turns clockwise on the paper.
    g.save();g.translate(320,0);g.scale(-1,1)
    const sky=g.createLinearGradient(0,178,0,250)
    sky.addColorStop(0,'#a6d8ce');sky.addColorStop(1,'#70b3c4')
    g.fillStyle=sky;g.fillRect(-1,-6,322,290)
    for(let j=0;j<184;j++){
      const x=320*hash(j,624),z=176+121*hash(j,282)
      route([[x,z],[x+2,z-.2],[x+3.64,z+.4],[x+7.1,z]],'#edfff577',.4+.31*hash(j,568))
    }
    const coast=Array.from({length:321},(_,x)=>[x,x>=194&&x<234?213:bay(x)])
    for(const [c,w] of [['#b5e3d3',8],['#e2f2de',3.3],['#f8f6de',.85]])route(coast,c,w)
    path([[-2,-6],[322,-6],[322,179],...coast.slice().reverse(),[-2,175]],true)
    const land=g.createLinearGradient(0,0,0,207)
    land.addColorStop(0,'#95b984');land.addColorStop(.54,'#c1cf98');land.addColorStop(.86,'#d9d8a7');land.addColorStop(1,'#f0dda9')
    fill(land)
    g.save();g.clip()
    for(let j=0;j<310;j++){
      const x=320*hash(j,376),z=214*hash(j,166),r=5+23*hash(j,186)
      disk(x,z,r,['#fdf1c411','#5a916616','#bdd18431'][j%3])
    }
    // Hand-drawn elevation contours.
    for(let j=0;j<22;j++){
      const p=[]
      for(let x=-2;x<325;x+=2){
        const z=j*10.1-7+9*noise(x*.024,j*.29)+2.9*sin(j+x*.076)
        p.push([x,z])
      }
      route(p,'#61876633',.322)
      route(p.map(([x,z])=>[x,z+.458]),'#fff7dc47',.329)
    }
    for(let j=0;j<13;j++){
      route(coast.slice(44,188).map(([x,z])=>[x,z-j-.471]),'#f7e6be',1.093)
    }
    g.restore()
    // The railway and timber jetty read as part of the shore.
    route([[210,208],[210,233]],'#916a50',4.42)
    route([[210,225],[228,225]],'#916a50',4.42)
    route([[210,208],[210,233]],'#d6a272',3.14)
    route([[210,225],[228,225]],'#d6a272',3.14)
    for(const lane of approaches)route(lane.points,'#fff2d4',1.04)
    for(let a=0;a<2;a++)for(const r of routes){
      if(r.i===5)continue
      const base=r.i>=10?2.62:4.21
      route(r.points.map(q=>[q.x,q.z]),a?'#fff5d7':'#ba9f786b',base+(a?0:.97))
    }
    // The path across the sand follows a row of lightly pressed footprints.
    for(let j=2;j<routes[5].length-1;j+=2.666){
      const p=routes[5].sample(j)
      set(p.x,p.z,-p.yaw,()=>{
        for(const k of sides){
          g.beginPath();g.ellipse(.342*k,.587*k,.295,.457,-.13*k,0,TAU);fill('#906847a1')
        }
      })
    }
    route([[19,166],[296,166]],'#6b6a59',1.86)
    g.setLineDash([2.45,.72]);route([[19,166],[296,166]],'#e7dcca',1.133);g.setLineDash([])
    const bridgeEnds=sides.map(d=>{const z=TRACK+d*BRIDGE_END;return [bridgeX(z),z]})
    route(bridgeEnds,'#895e50',5.05)
    route(bridgeEnds,'#edd6ac',3.985)
    function crown(x,z,r,k){
      disk(x+.66,z+1,r*.91,'#345f513f')
      disk(x,z,r,['#537b55','#517360','#4f8564','#58805c'][k%4])
      disk(x-.39,z-.612,r*.816,['#8aaa60','#79a16d','#8fb16d','#82b074'][k%4])
      disk(x-.816,z-1,r*.344,'#d1db8f80')
    }
    for(let i=0;i<1240;i++){
      const x=320*hash(i,274),z=218*hash(i,512)
      if((x>43&&x<280&&z>17)||z>bay(x)-5||abs(x-HILL_STOP)<39&&z>7)continue
      crown(x,z,1.775+hash(i,752)*2.682,i)
    }
    for(const [j,p] of trunks.entries())crown(p.x,p.z,1.436+hash(j,892)*1.131,j)
    for(const [j,h] of houses.entries())set(h.x,h.z,-h.yaw,()=>{
      const w=h.w*.81,d=h.d*.73
      g.fillStyle='#6b694864';g.fillRect(1.24-w*.5,1.87-d*.5,w,d)
      g.fillStyle='#fff2cf';g.fillRect(-w*.5,-d*.5+.7,w,d)
      g.fillStyle=h.type==='tea'||h.type==='celadon'?'#32878a':['#656d77','#577287','#b37051','#7b8a85'][j%4]
      g.fillRect(-w*.56,-d*.57,w*1.12,d*1.09)
      g.fillStyle='#ffedba5e';g.fillRect(-w*.56,-d*.57,w*1.12,d*.527)
      route([[-w*.56,-.04],[w*.56,-.04]],'#4a5c61',.306)
    })
    // Small landmarks, scaled as on a picture postcard.
    const summit=hillTunnels.map(p=>[p.x,HILL_TRACK])
    route(summit,'#6b6a59',1.86)
    g.setLineDash([2.45,.72]);route(summit,'#e7dcca',1.133);g.setLineDash([])
    route([[140,17],[125,24]],'#fff3d4',1.45)
    route([[summitStair,17],[summitStair,27]],'#fff1ce',2.95)
    for(let z=19;z<=24;z++)route([[148.6,z],[151.4,z]],'#ae8b70',.3)
    set(HILL_STOP,16,0,()=>{
      g.fillStyle='#d3ba96';g.fillRect(-16,-2.4,32,4.4)
      g.fillStyle='#ebc75d';g.fillRect(-16,-2.12,32,.58)
      g.fillStyle='#375565';g.fillRect(-7.3,-2.25,14.6,4.62)
      g.fillStyle='#659291';g.fillRect(-7.3,-2.25,14.6,2.21)
    })
    set(STATION_X,STATION_Z,0,()=>{
      route([[-16,0],[0,0],[0,3.1]],'#bf9d7a',3.78)
      route([[-16,0],[0,0],[0,3.1]],'#fff1ce',2.93)
      for(let x=-14.7;x<-8;x+=1.07)route([[x,-1.37],[x,1.37]],'#b29578',.35)
      g.fillStyle='#bb9e82';g.fillRect(-7,1.55,22,2.79)
      g.fillStyle='#ebc75d';g.fillRect(-7,3.16,22,.58)
      g.fillStyle='#3e706f';g.fillRect(-5.8,-3.6,11.6,6.1)
      g.fillStyle='#72a98b';g.fillRect(-5.8,-3.6,11.6,2.74)
      route([[-6,-.77],[6,-.77]],'#284f59',.61)
    })
    set(53,78,0,()=>{
      for(const a of sides)route([[3.1*a,-3.4],[3.54*a,4.17]],'#aa4732',1.343)
      route([[-4.192,-.8],[4.192,-.8]],'#ac5338',1.017)
      route([[-5,-3.57],[5,-3.57]],'#b15d37',1.493)
      route([[-5.5,-4.938],[-3.6,-4.52],[3.6,-4.52],[5.5,-4.938]],'#354956',1.034)
    })
    set(255,209,0,()=>{
      path([[-2.9,3],[-1.58,-6],[1.58,-6],[2.9,3]],true);fill('#fff7d7');line('#966654',.43)
      g.fillStyle='#bd6548';g.fillRect(-2.27,-2.49,4.55,2.04)
      route([[-2.468,-5.56],[2.468,-5.56]],'#364555',.8)
      disk(0,-7,1.426,'#fff7a1')
      path([[-2.226,-8.193],[0,-9.73],[2.226,-8.193]],true);fill('#ba563d')
    })
    for(const [x,z] of [[168,228],[232,235],[175,215],[35,206]]){
      path([[x-3.477,z],[x+4.34,z],[x+2.83,z+1.65],[x-2.42,z+1.65]],true);fill('#4a7580')
      path([[x+.44,z-.53],[x+.44,z-5.72],[x+3.32,z-.53]],true);fill('#fcf9d9')
      route([[x,z-.1],[x,z-5.96]],'#67777b',.338)
    }
    g.restore()
    g.textAlign='center';g.textBaseline='middle'
    g.font=prefs.language==='ko'?'600 5.5px "Apple SD Gothic Neo","Malgun Gothic",sans-serif':'600 5.2px system-ui,sans-serif'
    for(const [x,z] of buoyLine)disk(320-x,z,.66,'#fff0bf')
    for(const r of visitorRooms)vignette(320-r.h.x,r.h.z,r.tea?'teahouse':'studio',1.22)
    for(const b of BERTHS){
      set(320-b.landX,b.landZ,b.yaw,()=>{
        route([[0,-2.38],[0,2.38]],'#515961',3.47)
        route([[0,-2.33],[0,2.33]],'#ffdb65',2.32)
      })
    }
    g.fillStyle='#203849'
    g.textAlign='left'
    for(const [x,id] of [[47,'teahouse'],[136,'studio'],[225,'boatIcon']]){
      vignette(x,273,id);g.fillText(tr(id),x+6.53,273)
    }
    g.textAlign='center'
    g.fillStyle='#26586c'
    g.font='5px Georgia,serif'
    g.fillText('A F T E R G L O W',235,233)
    set(293,21,0,()=>{
      disk(0,0,11.5,'#fff3d8d1');g.beginPath();g.arc(0,0,9.8,0,TAU);line('#6c796b',.303)
      g.fillText('N',0,-6.46)
      path([[0,-3.77],[2.441,5.41],[0,3.94],[-2.441,5.41]],true);fill('#bc583e')
      path([[0,-3.77],[0,3.94],[-2.441,5.41]],true);fill('#934339')
    })
    paper=document.createElement('canvas');paper.width=sheet.width;paper.height=sheet.height
    paper.getContext('2d').drawImage(sheet,0,0)
  }else g.drawImage(paper,0,-5,320,287)
  if(!game.sailing)vignette(320-skiff.x,skiff.z,'boatIcon',1.21)
  set(320-camp.x,camp.z,0,()=>{
    disk(0,0,4.01,'#fff3d9')
    for(const side of sides)route([[-2.64,1.55-side*.71],[2.64,1.55+side*.71]],'#794431',.96)
    if(weather.doused){
      for(const side of sides)disk(side*1.34,-.27,.78,'#9d8570')
    }else{
      path([[-2.3,.34],[-2.39,-1.61],[-1.15,-.78],[-.54,-4.55],[.94,-1.54],[1.71,-2.48],[2.39,.19],[.41,1.41]],true);fill('#dc5d37')
      path([[-1.12,.56],[.07,-1.82],[1.12,.51],[.09,1.41]],true);fill('#ffcc45')
    }
  })
  if($('restToggle').checked){
    for(const seat of seats){
      if(near(seat.x,seat.z)<4.05||seat===camp.seat||seat.room)continue
      set(320-seat.x,seat.z,0,()=>{
        disk(.3,.39,3.669,'#24323556');disk(0,0,3.615,'#fdf7d9')
        const ink=seat.id===game.memory?.id?'#b54b32':'#285b60'
        route([[-1.88,-1],[1.88,-1]],ink,.81)
        route([[-2.28,.269],[2.28,.269]],ink,.761)
        for(const s of sides)route([[s*1.41,.534],[s*1.41,1.567]],ink,.567)
      })
    }
  }
  // Keep the traveller on the visible part of the line while in a bore.
  const pair=actors.train.hill?hillTunnels:tunnels
  const x=game.ride?clamp(eye.x,pair[0].x,pair[1].x):eye.x
  // Lettering is drawn after the cached base. Near a landmark shift
  // its name just enough to keep the locator and the words separate.
  g.textAlign='center';g.textBaseline='middle'
  g.font=prefs.language==='ko'?'600 6px "Apple SD Gothic Neo","Malgun Gothic",sans-serif':'600 5.77px system-ui,sans-serif'
  function label(text,u,v){
    const w=g.measureText(text).width/2
    if(abs(u-(320-x))<w+6&&abs(v-eye.z)<10){
      const dz=eye.z>=v? -1:1
      v=clamp(eye.z+dz*10.4,1,254)
    }
    if(friends.length)lettering.push([u,v,w])
    g.lineWidth=1.81;g.strokeStyle='#fff3d7'
    g.strokeText(text,u,v);g.fillStyle='#1f383f';g.fillText(text,u,v)
  }
  const offsets=[[-28,-3.2],[3,12.2],[-.25,14.2],[.23,14.32],[-1,-9.73],[-1.72,9.41],[2.2,13.26],[5.54,12.62],[2.91,-11],[3.53,-12.9]]
  for(const [i,p] of places.entries()){
    label(p.name,320-(i===4?STATION_X:p.x)-offsets[i][0],(i===4?STATION_Z:p.z)+offsets[i][1])
  }
  label(tr('hillStation'),320-HILL_STOP,5)
  label(tr('fishingPier'),320-210.5,241.7)
  markFriends(a=>320-a,b=>b,320-x,eye.z)
  locator(320-x,eye.z)
}
function openMap(inMenu=false){
  if(game.phase!=='walking'&&game.phase!=='menu')return
  fromMenu=inMenu
  if(!inMenu)openMenu()
  $('menu').hidden=true;$('atlas').hidden=false
  paintMap()
  $('fold').focus({preventScroll:true})
}
function closeMap(fromKey=false){
  $('atlas').hidden=true
  if(fromMenu){$('menu').hidden=false;$('unfold').focus({preventScroll:true})}
  else resumeGame(null,fromKey)
}

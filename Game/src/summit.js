// A small halt behind the lookout. The track is level here. Keep both
// entrances off the lookout's first sight line to the sea.
const summitStair=150,summitFoot=42
function summitBank(){
  const {y,edge}=fields
  for(let z=-8;z<=26;z++)for(let x=47;x<=243;x++){
    const k=grid(x,z),d=boreDepth(x,true),r=abs(z-HILL_TRACK),u=abs(x-HILL_STOP)
    if(d>0){
      // Even the wall behind the very last carriage stays under the soil.
      const shoulder=step(TUBE+8,TUBE,d)*step(9,3,r)
      const crown=HILL_RAIL+5.8+step(1,10,d)*(.67+noise(x*.17,z*.2))
      y[k]=lerp(y[k],max(y[k],crown),shoulder)
      continue
    }
    if(z<=14){
      const bank=max(0,10-z)
      const base=HILL_RAIL-.45+bank*(.68+.27*step(0,5,bank))+.3*noise(x*.2,z)*step(1,6,bank)
      y[k]=lerp(y[k],base,step(-8,1,z))
    }else{
      const approach=step(21,16,u)
      const outer=HILL_RAIL-.45-.11*(z-14)
      const inside=HILL_PLATFORM-.025-.22*step(18,15,z)
      const landing=inside-clamp((z-18)/6)*(HILL_PLATFORM-summitFoot)
      const pad=lerp(outer,landing,approach)
      y[k]=lerp(y[k],pad,step(22,18,z))
      // Grade the bank below the actual treads, leaving a little soil
      // under the stone cheeks and a flush landing at both ends.
      const centre=abs(x-summitStair)
      y[k]=lerp(y[k],landing,step(3.3,2,centre)*step(25,24,z))
      if(z>=18)edge[k]=min(edge[k],max(centre-1.18,z-27))
    }
  }
  // The west landing leads all the way to the lookout, passing below
  // the pine and inside the lamp. The platform itself ends at z=18.
  stationWalk([[130.5,18,HILL_PLATFORM-.025],[130.72,18.98,45.09],
    [131.55,19.64,44.95],[132.6,19.92,44.68],[135,20.5,44.02],
    [138,21.11,43.42],[140.5,23.16,42.59],[142.6,26,42.04],
    [143.8,26.45,summitFoot]],(x,z)=>step(18,19,z)*step(143,142,x))
}
function summitSteps(){
  const count=17,rise=(HILL_PLATFORM-summitFoot)/count,length=6/count
  const row=i=>18+length*i
  for(let i=0;i<count;i++){
    const high=HILL_PLATFORM-i*rise,z=row(i)
    cell(summitStair,z)
    const points=[[-1,0],[1,0],[1,1],[-1,1]].map(([u,v])=>[summitStair+u*1.32,high,row(i+v)])
    registerTread(-5,points)
    box(summitStair,high-.18,z+length/2,2.64,.36,length,0xe4d6c2,crop(FLAGSTONE,.06,(i%7)*.132,.87,.129))
  }
  for(const s of sides)rail(Array.from({length:7},(_,j)=>[summitStair+s*1.373,18+j,
    HILL_PLATFORM+.08-(HILL_PLATFORM-summitFoot)*j/6]),'timber',.857)
}
function hillStation(){
  summitBank()
  railBed(true)
  for(const portal of hillTunnels)tunnelMouth(portal,true)
  const h=HILL_PLATFORM,edge=HILL_TRACK+PLATFORM_GAP
  for(let i=-16;i<16;i++){
    const x=HILL_STOP+i+.5
    cell(x,16)
    box(x,h-.696,(18+edge)/2,1,1.146,18-edge,0xa5a4a5,WALL)
    box(x,h-.0615,edge+.095,1,.123,.19,0xf7e9d7)
    box(x,h-.0615,edge+1.2065,1,.123,2.033,0xe6ded1,FLAGSTONE)
    box(x,h-.0615,16.89,1,.123,2.22,0xe6ded1,FLAGSTONE)
    for(const s of sides){
      box(x+s*.25,h+.008,edge+.37,.485,.018,.274,0xf6c15d)
      detail(2,()=>{
        for(let j=-1;j<=1;j++)box(x+s*.25,h+.02,edge+.37+.072*j,.42,.007,.025,0xe79a43)
      })
    }
  }
  summitSteps()
  // Wooden waiting shelter. Set the posts back from the four doorways.
  const z=15.98
  cell(HILL_STOP,z)
  pose(HILL_STOP,h,z,0,()=>{
    roof(3.31,14.54,4.756,1.079,0x87b8be,.56,.035)
    for(const side of sides){
      for(const x of [-6.68,-2.21,2.21,6.68]){
        box(x,1.528,side*1.629,.157,3.144,.157,0x50726d)
        box(x,.161,side*1.629,.194,.332,.191,0x41545b)
        for(const d of sides)beam([x,2.37,side*1.629],[x+.54*d,3.09,side*1.629],.081,.088,0xd5bd94)
        obstacle(HILL_STOP+x,z+side*1.629,.197,.197,0,true,'platform post')
      }
      box(0,3.025,side*1.629,14.21,.173,.179,0x644b48)
    }
    box(0,2.542,.11,2.46,.604,.109,0x3c5e5a)
    overhead(0,2.24,.11,2.46,.109)
    for(const s of sides){
      panel([0,2.542,.11+s*.062],[s*1.18,0,0],[0,.257,0],WHITE,lettering(signText.hillStation,'#2b5255','#fff0d1'))
      cyl(s*1.024,2.976,.11,.024,.32,IRON,6)
      box(s*4.384,3.022,0,1.472,.149,.257,0xffe2ad,GLOW)
      lightAt(s*4.384,2.89,0,1.48)
    }
  })
  pool(HILL_STOP,z,8.236,3.4,.753)
  seat('hill',HILL_STOP,17.281,PI,'bench',2.78,h)
  signpost(151.79,24.62,.12,signText.hillLeft,signText.lookout,1.45)
}

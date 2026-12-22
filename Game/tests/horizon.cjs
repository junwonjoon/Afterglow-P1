// Reproduce distant depth shimmer without relying on a pixel at a single
// resolution. A telescopic lens changes only XY projection. The boat and
// house still pass through exactly the game's normal depth calculation.
const {run}=require('./studio.cjs'),assert=require('node:assert/strict')
run(async page=>{
  const data=await page.evaluate(()=>{
    const {eye,game,renderer,canvas,gl,camera}=studio
    game.phase='walking';game.clock=440;game.tide=0
    const w=canvas.width,h=canvas.height
    const original=gl.uniform2fv.bind(gl),lens=camera().lens
    let mag=1
    gl.uniform2fv=(loc,v)=>original(loc,v[0]===lens[0]&&v[1]===lens[1]?[v[0]/mag,v[1]/mag]:v)
    const read=(x,y,width,height)=>{
      const a=Math.round(w*width),b=Math.round(h*height)
      const out=new Uint8Array(4*a*b)
      gl.readPixels(Math.round(w*x-a/2),Math.round(h*y-b/2),a,b,gl.RGBA,gl.UNSIGNED_BYTE,out)
      let warm=0,cool=0,red=0
      for(let p=0;p<out.length;p+=4){
        if(out[p]>out[p+2]+19)warm++
        if(out[p]<out[p+2])cool++
        red+=out[p]+(out[p+1]-out[p+2])*.5
      }
      return {warm:warm/(a*b),cool:cool/(a*b),red:red/(a*b),rgba:out}
    }
    const boat=[],room=[],night=[]
    for(const distance of [39,136,213,258]){
      for(const turn of [0,-.22,.22]){
        const yaw=turn*Math.PI/180
        mag=lens[0]*distance/5.48
        Object.assign(eye,{x:162.38,z:288.24-distance,y:distance*.21+1.42,yaw,pitch:-Math.atan(.21)})
        renderer.draw()
        boat.push(read(.5-distance*yaw/10.96,.533,.09,.026).cool)
      }
    }
    // Both door leaves must cool down with the neighbouring window. Aim
    // at the actual entrance and leave the timber pulls out of the sample.
    const home=studio.houses[0],{front,u,offset}=home.porch,door=[]
    mag=1
    Object.assign(eye,{x:home.x+(front+1.93)*home.s+u*home.c,z:home.z+(front+1.93)*home.c-u*home.s,
      y:home.y+offset+1.22,yaw:home.yaw+Math.PI,pitch:0})
    for(const clock of [90,2360,1860]){
      game.clock=clock;renderer.draw()
      for(const side of [-1,1]){
        const panel=read(.5+side*.37/(3.86*lens[0]),.548,.112/lens[0],.29)
        door.push(clock===1860?panel.warm:panel.cool)
      }
    }
    // Look directly up both bores, with the train clear. The front
    // ceiling fixtures should stay lit in sunlight as well as at night.
    const lamps=[],train=studio.actors.train
    train.x=122
    for(const [portal,dir] of [[22,-1],[292,1]]){
      const x=portal-dir*9
      Object.assign(eye,{x,y:18.65-.054*x+1.56,z:166,yaw:dir*Math.PI/2,
        pitch:Math.atan((4.411-1.56)/11.25-.054*dir)})
      for(const clock of [90,1860]){
        game.clock=clock;renderer.draw()
        lamps.push(read(.5,.5,.023/lens[0],.01).warm)
      }
    }
    // The teahouse now has actual clear windows on the ground floor.
    // Sample an occupied paper screen on the harbour lane, located from
    // its real front porch so changes in lot height can't move the probe.
    game.clock=1860
    const house=studio.houses.find(h=>Math.abs(h.x-185.12)<.02&&h.z>185)
    const {front:edge,u:jamb,offset:sill,w:width}=house.porch
    const x=house.x+(edge+.086)*house.s-jamb*house.c
    const z=house.z+(edge+.086)*house.c+jamb*house.s
    const a=house.yaw+Math.PI,paneWidth=width*.327,paneHeight=1.196
    function windowView(distance,slope,yaw=0){
      Object.assign(eye,{x:x-distance*Math.sin(a),z:z-distance*Math.cos(a),
        y:house.y+sill+1.356+distance*slope,yaw:a+yaw,pitch:-Math.atan(slope)})
    }
    studio.prefs.reduced=false
    mag=1;windowView(2,0)
    function parts(y=.481,height=.394,channel='red'){
      const span=paneWidth/(4*lens[0])
      return [-.335,0,.335].map(x=>read(.5+span*x,y,span*.134,height*paneHeight/1.62)[channel])
    }
    // Detect relative motion across the lit panes. Do not require an
    // identical floating point random sequence on all GPU vendors.
    let best=0,light=-Infinity,dim=Infinity,shadows=0,contrast=0,passes=0,last=null
    const shade=[0,0],above=.5+.46*paneHeight/(4*lens[1])
    let bleed=0,brightening=0
    for(let t=0;t<430;t+=.27){
      game.tide=t;renderer.draw()
      const sample=parts()
      night.push(sample)
      const mean=(sample[0]+sample[2])/2
      if(mean>light){light=mean;best=t}
      dim=Math.min(dim,mean)
      if(Math.abs(sample[0]-sample[2])>8&&Math.max(...sample)>144){
        // Compare to the identical instant with room motion disabled.
        // A change of light affects both images. A crossing shades one
        // side and then the other, without blacking out the paper.
        // Projected shadows only take light away. Check the head, torso
        // and cup for any bright paint showing through the screen.
        const moving=parts(.46,.53,'rgba'),top=parts(above,.025)
        studio.prefs.reduced=true;renderer.draw()
        const still=parts(),paper=parts(.46,.53,'rgba'),emptyTop=parts(above,.025)
        studio.prefs.reduced=false
        for(const i of [0,2]){
          for(let j=0;j<paper[i].length;j++){
            const loss=paper[i][j]-moving[i][j]
            shade[i/2]=Math.max(shade[i/2],loss)
            brightening=Math.max(brightening,-loss)
          }
          // The top of the paper must never sample the next pose's hem.
          bleed=Math.max(bleed,Math.abs(top[i]-emptyTop[i]))
        }
        const a=still[0]-sample[0],b=still[2]-sample[2]
        contrast=Math.max(contrast,a,b)
        if(Math.max(a,b)>8){
          shadows++
          const side=a>b?0:1
          if(last&&side!==last.side&&t-last.t<2.7)passes++
          last={side,t}
        }
      }
      if(passes&&light-dim>115&&night.length>=90)break
    }
    game.tide=best
    for(const d of [31,69,101,146,196,250]){
      for(const step of [0,-.064,.064]){
        const yaw=step*Math.PI/180
        mag=lens[1]*d/1.23
        windowView(d,.48,yaw);renderer.draw()
        const offset=yaw*mag/(2*lens[0]*Math.hypot(1,.48))
        room.push(read(.546-offset,.558,.046,.087).warm)
      }
    }
    gl.uniform2fv=original
    return {bits:gl.getParameter(gl.DEPTH_BITS),boat,door,lamps,room,light,dim,shadows,contrast,shade,brightening,bleed,passes,frames:night.length}
  })
  console.log('Depth precision, boat and window sampling, independent night lights',data)
  assert(data.boat.every(p=>p>.91),'cabin glazing disappeared')
  assert(data.door.every(p=>p>.52),'lit entry during the day or unlit at night')
  assert(data.lamps.every(p=>p>.67),'lost an all-day tunnel fixture')
  assert(data.room.every(p=>p>.91),'window disappeared during a turn')
  assert(data.light-data.dim>115&&data.shadows>=2&&data.passes>0,'no light change or crossing')
  assert(data.brightening<=2,'resident colour leaked through the paper')
  assert(data.shade.every(v=>v>12&&v<64),'missing or overly dark silhouette on a pane')
  assert(data.bleed<1,'another pose is visible above the passing resident')
  assert(data.contrast<52,'too much contrast in the passing resident')
}).catch(err=>{console.error(err);process.exitCode=1})

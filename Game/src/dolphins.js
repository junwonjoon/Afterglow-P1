// A sighting belongs to an active walk, not to the light slider. The
// first jump waits for exposed water, and a missed arc cannot spend it.
const pod={serial:0}
function beginSeaWatch(){
  Object.assign(pod,{serial:pod.serial+1,seconds:0,seen:0,next:1.15,
    testAt:0,cursor:0,depth:0,jump:null,coastDue:false,coastAt:0})
}
const farOcean=[31,39,51,68,86,111,133,157,181,204,222,244,267,294,325,354,387,425,461,493]
// A high viewpoint can see the horizon while roofs hide the whole beach.
// Sweep further out on each pass, always preferring inshore water first.
const oceanDepths=[0,294,387,461]
const offsets=[.066,-.16,.22,-.31,.397,-.468,.562,-.64,.72]
function inFrame(view,x,y,z,mx=.83,my=.83){
  const v=[x-view.eye[0],y-view.eye[1],z-view.eye[2]],d=dot(v,view.fw)
  return d>0&&abs(dot(v,view.rightV))<d*view.lens[0]*mx&&abs(dot(v,view.upV))<d*view.lens[1]*my
}
function safeWater(x,z){
  if(!offGrid(x,z)&&(heightAt(x,z,true)>-3.6||z>145&&z<bay(clamp(x,0,320))+19))return false
  if(near(x,z)<11)return false
  for(let i=0;i<moorings.length;i++){
    if(i===SKIFF_ID)continue
    const [a,b]=moorings[i]
    if(sq(x-a)+sq(z-b)<81)return false
  }
  // Reserve more than a full leap's travel even for a launch at speed.
  if(dist(x,z,skiff.x,skiff.z)<(game.sailing?20:9))return false
  for(const [a,b] of buoyLine)if(sq(x-a)+sq(z-b)<12)return false
  if(sq(x-ferry.pos[0])+sq(z-ferry.pos[1])<144)return false
  return true
}
function seaWindow(view,close){
  const first=pod.cursor
  const depth=close||eye.z>=156?0:pod.depth
  for(let i=0;i<offsets.length;i++){
    const j=(first+i)%offsets.length,k=offsets[j]*view.lens[0]
    const a=atan2(view.fw[0]+k*view.rightV[0],view.fw[2]+k*view.rightV[2])
    const dx=sin(a),dz=cos(a)
    if(dz<=.04&&eye.z<222&&!gait.swimming&&!game.sailing)continue
    for(const d of farOcean){
      if(close&&d>83)break
      if(d<oceanDepths[depth])continue
      const x=eye.x+dx*d,z=eye.z+dz*d
      if(!safeWater(x,z))continue
      const angle=a+(pod.seen%2?-.5:.5)*PI+.163*sin(pod.seconds*.092)
      const ux=sin(angle),uz=cos(angle)
      const h=2.65+.24*sin(pod.seconds*.72),span=sqrt(h/4.905)
      const speed=6.25+.21*cos(pod.seconds*.319)
      const clearance=speed*span+1.73
      if(!safeWater(x+ux*clearance,z+uz*clearance)||!safeWater(x-ux*clearance,z-uz*clearance))continue
      if(!inFrame(view,x,h+1,z)||!sides.every(s=>inFrame(view,x+s*clearance*ux,.14,z+s*clearance*uz)))continue
      pod.cursor=(j+1)%offsets.length
      if(!pod.cursor||j<first)pod.depth=(depth+1)%oceanDepths.length
      return {x,z,d,ux,uz,angle,h,span,speed,scale:1+.156*step(60,206,d)}
    }
  }
  pod.depth=(depth+1)%oceanDepths.length
  return null
}
function leapPosition(event,t){
  const dx=event.speed*t
  return [event.x+event.ux*dx,event.h-4.905*t*t,event.z+event.uz*dx]
}
function startLeap(site){
  const take=leapPosition(site,-site.span),land=leapPosition(site,site.span)
  pod.jump={...site,t:-site.span-.329,take,land,visible:0,entry:false,exit:false,credited:false}
  pod.testAt=pod.seconds
}
// Count only intervals bounded by two unobstructed observations of the same
// leap. A new sightline cannot inherit a depth result from the previous one.
function interruptSeaWatch(){
  if(!pod.serial)return
  pod.serial++
  if(pod.jump&&!pod.jump.credited){
    pod.jump.checked=null
    pod.jump.visible=0
  }
}
function confirmSeaView(event,serial,at,clear){
  if(serial!==pod.serial||event!==pod.jump||event.credited)return
  const dt=at-event.checked
  if(!clear||event.checked==null||dt<=0||dt>.15)event.visible=0
  else event.visible+=dt
  event.checked=clear?at:null
}
function seaWatch(dt){
  if(game.phase!=='walking'||!pod.serial)return
  if(dt>.15)interruptSeaWatch()
  const d=min(.125,dt)
  pod.seconds+=d
  const jump=pod.jump
  if(!jump)return
  jump.t+=d
  if(!jump.entry&&jump.t>=-jump.span){
    jump.entry=true;audio?.splash(jump.take,.55)
  }
  if(!jump.exit&&jump.t>=jump.span-.118){
    jump.exit=true;audio?.splash(jump.land,1)
  }
  if(!jump.credited&&jump.visible>=.34-1e-9){
    jump.credited=true
    pod.seen++
    // A first, very distant glint from the lookout earns a second, close
    // opportunity at the shore. Thereafter leave real stretches of quiet.
    pod.coastDue=pod.seen===1&&jump.d>88
    // After a distant glimpse, prefer clear water near the middle again.
    // A roof that forced an earlier probe sideways shouldn't also push
    // the first close pass to the edge of the seafront view.
    if(pod.coastDue){pod.cursor=0;pod.depth=0}
    pod.coastAt=pod.seconds+56
    pod.next=pod.seconds+487+123*hash(pod.seen,round(game.tide))
  }
  if(jump.t>jump.span+2.42){
    if(!jump.credited)pod.testAt=pod.seconds+1.74
    pod.jump=null
  }
}
// Check visibility asynchronously in the real scene depth buffer. The
// three small probes sit at takeoff, the apex and re-entry. The same three
// GPU query objects and buffer are reused, with no readPixels stall.
function seaVisibility(){
  const mesh=new Mesh(),queries=Array.from({length:3},()=>gl.createQuery())
  createMesh(mesh,true)
  let pending=null
  return view=>{
    if(game.phase!=='walking'||!pod.serial||game.party&&!game.party.host)return
    const current=pod.jump
    if(current&&!current.credited&&abs(current.t)<=current.span*.82&&
       !inFrame(view,...leapPosition(current,current.t),.91,.91)){
      if(current.checked!=null||pending?.serial===pod.serial)interruptSeaWatch()
      return
    }
    if(pending){
      if(!queries.every(q=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)))return
      const {site,event,serial,at}=pending
      pending=null
      const clear=queries.map(q=>gl.getQueryParameter(q,gl.QUERY_RESULT))
      if(serial===pod.serial&&pod.seconds-at<=.15){
        if(event)confirmSeaView(event,serial,at,clear[1])
        else if(!pod.jump&&clear.every(Boolean)&&inFrame(view,site.x,site.h,site.z))startLeap(site)
      }
    }
    if(pod.seconds<pod.testAt)return
    const event=pod.jump
    let site,points
    if(event){
      if(event.credited||abs(event.t)>event.span*.82)return
      const p=leapPosition(event,event.t)
      points=[-.46,0,.46].map(k=>add(p,mul(view.rightV,k)))
      site=event;pod.testAt=pod.seconds+.062
    }else{
      const close=pod.seconds<pod.next
      if(close&&(!pod.coastDue||pod.seconds<pod.coastAt||eye.z<149))return
      site=seaWindow(view,close)
      pod.testAt=pod.seconds+(site ? .088 : .24)
      if(!site)return
      points=[-site.span*.93,0,site.span*.93].map(t=>leapPosition(site,t))
    }
    mesh.reset()
    const r=clamp(site.d*1.59/canvas.height,.095,.894)
    buildInto(mesh,()=>{
      for(const p of points)panel(add(p,mul(view.fw,event?-1.21:-.09)),mul(view.rightV,r),mul(view.upV,r),WHITE)
    })
    createMesh(mesh,true)
    gl.colorMask(false,false,false,false);gl.depthMask(false)
    for(let i=0;i<3;i++){
      gl.beginQuery(gl.ANY_SAMPLES_PASSED,queries[i])
      gl.drawElements(gl.TRIANGLES,6,gl.UNSIGNED_INT,24*i)
      gl.endQuery(gl.ANY_SAMPLES_PASSED)
    }
    gl.depthMask(true);gl.colorMask(true,true,true,true)
    pending={site,event,serial:pod.serial,at:pod.seconds}
  }
}

// Longitudinal profile of the swimmer from tail stock to beak. Rings follow
// a flexible spine. The flukes flex vertically, in phase with the tail.
function dolphinModel(e){
  const t=e.t,f=e.scale
  if(abs(t)>e.span+.291)return
  const pitch=atan2(9.81*t,e.speed)
  const flap=.197*sin(6.2*t-.13)
  const spine=z=>-.14*z*z+(z<-.4?flap*sq((z+.4)/.96):0)
  const profile=[
    [-1.36,.026,.041,0],[-1.21,.067,.094,0],[-.96,.089,.114,0],
    [-.71,.142,.149,0],[-.46,.202,.209,0],[-.2,.245,.256,0],
    [.04,.276,.299,0],[.32,.283,.314,0],[.57,.263,.291,.009],
    [.8,.223,.233,.023],[.98,.201,.211,.037],[1.103,.166,.161,.032],
    [1.187,.115,.073,-.021],[1.33,.079,.057,-.019],[1.49,.058,.045,.023],
    [1.525,.025,.022,.029],[1.536,.004,.004,.028]
  ]
  const point=(x,y,z)=>[x*f,(spine(z)+y)*f,z*f]
  pose(...leapPosition(e,t),e.angle,()=>{
    const mesh=current,n=16,start=mesh.count
    mesh.ensure(n*profile.length,(profile.length-1)*n*6)
    for(let i=0;i<profile.length;i++){
      const [z,w,d,lift]=profile[i]
      const prev=profile[max(0,i-1)],next=profile[min(i+1,profile.length-1)]
      for(let j=0;j<n;j++){
        const a=TAU*j/n,c=cos(a),s=sin(a)
        const ring=([u,b,h,k])=>point(c*b,s*h+k,u)
        const tangent=sub(ring(next),ring(prev))
        const normal=rotate(norm(cross([-s*w,c*d,0],tangent)))
        const silver=step(-.21,-.62,s+.061*sin(z*5.15))
        const back=mix(rgb(0x6299b4),rgb(0x285170),step(-.38,.53,s))
        const col=mix(back,rgb(0xe0f1ee),silver)
        mesh.vert(...world(ring(profile[i])),0,0,col,0,normal)
        if(i){
          const x=start+i*n+j,y=start+i*n+(j+1)%n
          mesh.tri(x-n,x,y);mesh.tri(x-n,y,y-n)
        }
      }
    }
    // Both faces of each curved fin have thickness, with a lighter rim.
    function fin(rows,normal,paint){
      const shape=rows.map(v=>point(...v))
      const ab=mul(normal,.015*f),mid=mul(shape.reduce(add),1/shape.length)
      for(let i=0;i<shape.length;i++){
        const u=shape[i],v=shape[(i+1)%shape.length]
        for(const s of sides){
          const apex=add(mid,mul(ab,s))
          const n=norm(cross(sub(u,apex),sub(v,apex)))
          face([u,v,apex],paint,PLAIN,mul(n,dot(n,normal)*s>0?1:-1))
        }
      }
    }
    fin([[0,.226,.076],[0,.322,-.039],[0,.425,-.148],[0,.51,-.279],
      [0,.532,-.387],[0,.454,-.341],[0,.339,-.327],[0,.26,-.418],[0,.175,-.537]],X,0x325d7c)
    for(const s of sides){
      const fluke=(x,z)=>[s*x,.079*x+.5*flap*x,z]
      fin([fluke(.014,-1.172),fluke(.27,-1.27),fluke(.464,-1.381),fluke(.526,-1.495),
        fluke(.37,-1.46),fluke(.156,-1.431),fluke(.061,-1.39),fluke(0,-1.338)],Y,0x346989)
      const arm=(x,y,z)=>[x*s,y,z]
      fin([arm(.185,-.107,.725),arm(.313,-.17,.573),arm(.484,-.237,.384),
        arm(.595,-.286,.201),arm(.611,-.291,.118),arm(.485,-.259,.171),
        arm(.328,-.195,.299),arm(.179,-.115,.456)],Y,0x376886)
      oval(...point(.208*s,-.002,.914),.017*f,.031*f,.033*f,0x132738,8,5)
      oval(...point(.221*s,.007,.919),.006*f,.01*f,.01*f,0xf3fffe,5,4)
      tube(point(.145*s,-.079,1.105),point(.091*s,-.051,1.261),.007*f,0x30536b,5)
    }
  },pitch,.097*sin(4.7*t))
}
function splashSpray(p,age,power){
  if(age<0||age>1.32)return
  const n=prefs.reduced?12:43
  for(let i=0;i<n;i++){
    const a=TAU*hash(i,81),dt=age-.19*hash(i,77)
    if(dt<0)continue
    const up=(1.4+4.07*hash(i,6))*power
    const h=dt*(up-4.905*dt)
    if(h<0)continue
    const r=.21+dt*(.84+2.43*hash(i,5))*power
    const f=(.019+.059*hash(i,92))*step(.95,.12,dt)
    const x=p[0]+r*cos(a),z=p[2]+r*sin(a)
    if(f>.004)oval(x,h+.044,z,f,f*(1+abs(up-9.81*dt)*.29),f,i%2?0xebffff:0xb8e2ef,5,3)
  }
}
function seaLife(){
  const e=pod.jump
  if(!e)return
  dolphinModel(e)
  splashSpray(e.take,e.t+e.span-.013,.7)
  splashSpray(e.land,e.t-e.span+.12,1)
}
function sprayUniforms(buffer){
  const e=pod.jump
  buffer[2]=buffer[5]=-1
  if(!e)return
  buffer.set([e.take[0],e.take[2],e.t+e.span],0)
  buffer.set([e.land[0],e.land[2],e.t-e.span+.132],3)
}

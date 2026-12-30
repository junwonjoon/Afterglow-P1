// Four seasons of a single summer evening. The last key matches the first.
const palette=[
  // seconds, sky, lower sky, horizon, ocean, shade, sunlight, night, dusk, sun azimuth, height
  [   0,0x256ec4,0x72c1f6,0xffedc6,0x1068a6,0x9ba8c1,0xffe4c1,0,.02,-34,36],
  [ 330,0x256cce,0x66bdf8,0xffe5b9,0x105d9e,0x94a4c2,0xffddab,0,.09,-19,24],
  [ 570,0x1455b3,0x64b1ec,0xffcb93,0x0e5594,0x919fbe,0xffce98,0,.44,-11,15],
  [ 805,0x173f9e,0x498bdf,0xffa46f,0x134b95,0x8897ba,0xffbd85,0,.89,-2,7],
  [ 960,0x0b3296,0x3574ce,0xff9477,0x194292,0x8090b3,0xffb177,0,1,5,2.4],
  [1100,0x10256b,0x4e65b1,0xff8179,0x193575,0x7784ae,0xe58978,.12,.97,11,-2],
  [1260,0x101f65,0x4767ae,0xf19699,0x142e69,0x64759c,0x965f75,.33,.7,18,-8],
  [1490,0x0b1749,0x3255a2,0x9688c4,0x0d2351,0x4f618a,0x505384,.61,.31,25,-17],
  [1740,0x08113b,0x233773,0x616da0,0x081c44,0x45577e,0x324472,.91,.09,35,-26],
  [1990,0x050c2d,0x142957,0x455585,0x071536,0x3d5076,0x304569,1,0,47,-35],
  [2160,0x060d34,0x1d3266,0x51668e,0x0b1942,0x435779,0x334a70,.98,0,75,-48],
  [2230,0x23275a,0x6a6fad,0xffaf92,0x194171,0x6d7b99,0x84678e,.47,.38,241,-29],
  [2290,0x2a62a8,0x8fbce7,0xffd2a2,0x166698,0x959fba,0xffcead,.04,.23,289,9],
  [2400,0x256ec4,0x72c1f6,0xffedc6,0x1068a6,0x9ba8c1,0xffe4c1,0,.02,326,36]
]
const skyNames=['zenith','skyline','horizon','sea','ambient','keyLight']
let cloudMask
function prepareCloudMask(img){
  const canvas=document.createElement('canvas')
  canvas.width=192;canvas.height=128
  const g=canvas.getContext('2d',{willReadFrequently:true})
  g.drawImage(img,0,0,192,128)
  cloudMask=g.getImageData(0,0,192,128).data
}
// Sample the very same two cloud banks as sky.glsl. Only one CPU lookup per
// frame is needed for common light on the houses, beach and specular path.
function cloudCover(a,h,t){
  if(h<-.066||!cloudMask)return 0
  const vary=.82+.18*sin(a*2-t*.001),soft=sin(t*.045+a*5)
  function sample(u,v){
    const rim=step(0,.052,min(u,v,1-u,1-v))
    if(!rim)return 0
    const x=u*191,y=v*127,i=floor(x),j=floor(y)
    const p=4*(i+j*192)+3,read=k=>lerp(cloudMask[k],cloudMask[k+4],x-i)
    return lerp(read(p),read(p+768),y-j)*rim/255
  }
  const high=sample(fract((a+.46-t*.00063)/TAU*4),1.035-h/(.69*vary)+.009*soft)
  const low=sample(1-fract((a+1.55-t*.00116)/TAU*3),.973-h/(.295*lerp(.43,1,vary))+.018*soft)
  return .68*(1-(1-.8*low)*(1-.975*high))
}
function celestial(t){
  const j=max(1,palette.findIndex(a=>a[0]>=t)),a=palette[j-1],b=palette[j]
  const f=clamp((t-a[0])/(b[0]-a[0])), k=lerp(f,smooth(f),.28)
  const value=i=>lerp(a[i],b[i],k)
  const az=value(9)*RAD,h=value(10)*RAD,night=value(7),dusk=value(8)
  const sun=[sin(az)*cos(h),sin(h),cos(az)*cos(h)]
  const mAz=(t-1520)*.00084-.2,mH=(.12+.3*step(1120,2090,t))
  const moon=[sin(mAz)*cos(mH),sin(mH),cos(mAz)*cos(mH)]
  const L=mix(sun,moon,night),e=.68+.42*max(0,L[1])
  const light={night,dusk,sun,moon,air:.0036-.00146*night,
    shadowTilt:[L[0]/e,L[2]/e],veil:cloudCover(wrap(az),h,game.tide)*(1-night)}
  for(let i=0;i<6;i++)light[skyNames[i]]=mix(toFloat(a[i+1]),toFloat(b[i+1]),k)
  return light
}
function camera(){
  const g=gait,from=seatView(),pat=patPose(),yaw=from.yaw+(pat?.yaw||0),pitch=from.pitch+g.pitch+(pat?.pitch||0)
  const c=cos(yaw),s=sin(yaw),a=cos(pitch),b=sin(pitch)
  const r=cos(g.roll),q=sin(g.roll)
  const ratio=canvas.width/canvas.height,hy=clamp(.476*max(1,1.47/ratio),.43,.88)*(1+g.widen)
  const position=[from.x+c*g.across+s*g.forward+(pat?.dx||0),eye.y-(pat?.drop||0),from.z-s*g.across+c*g.forward+(pat?.dz||0)]
  const view={eye:position,pat,fw:[s*a,b,c*a],
    rightV:[r*c-q*s*b,q*a,-r*s-q*c*b],upV:[-r*s*b-q*c,r*a,-r*c*b+q*s],
    lens:[hy*ratio,hy]}
  if(game.ride&&!actors.train.hill){
    // In the dark, use the carriage floor as the horizon. This keeps
    // every seat and strap registered as the two track grades meet.
    const roll=RAIL_ROLL*step(1,16,boreDepth(actors.train.x))
    const cs=cos(roll),sn=sin(roll)
    function tilt(v){return [cs*v[0]-sn*v[1],sn*v[0]+cs*v[1],v[2]]}
    const foot=[eye.x,eye.foot,eye.z]
    view.eye=add(foot,tilt(sub(position,foot)))
    view.fw=tilt(view.fw);view.upV=tilt(view.upV);view.rightV=tilt(view.rightV)
  }
  return view
}
function linkProgram(vs,fs,depth=false){
  const p=gl.createProgram(),src=DATA.shaders
  function compile(type,name){
    const sh=gl.createShader(type)
    gl.shaderSource(sh,'#version 300 es\n'+(depth?'#define DEPTH\n':'')+src.shared+'\n'+src[name])
    gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(name+' '+gl.getShaderInfoLog(sh))
    gl.attachShader(p,sh);gl.deleteShader(sh)
  }
  compile(gl.VERTEX_SHADER,vs);compile(gl.FRAGMENT_SHADER,fs)
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  return p
}
function shaders(vs,fs,depth=false){
  const p=linkProgram(vs,fs,depth)
  gl.useProgram(p)
  const keys={}
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
    const {name,type}=gl.getActiveUniform(p,i)
    const loc=gl.getUniformLocation(p,name)
    const slot=['surfaceTex','detailTex','gardenTex','leafTex','groundTex','cloudTex','randomTex','shadeTex','signTex','shadowTex','bayTex','laneTex','residentTex'].indexOf(name)
    if(slot!==-1){gl.uniform1i(loc,slot);continue}
    if(type===gl.FLOAT_MAT4){keys[name]=v=>gl.uniformMatrix4fv(loc,false,v);continue}
    const fn=type===gl.FLOAT_VEC4?'uniform4fv':type===gl.FLOAT_VEC3?'uniform3fv':type===gl.FLOAT_VEC2?'uniform2fv':'uniform1f'
    keys[name]=v=>gl[fn](loc,v)
  }
  return vars=>{
    gl.useProgram(p)
    for(const key in keys)keys[key](vars[key])
  }
}
function createMesh(mesh,dyn=false){
  if(!mesh.vao){
    mesh.vao=gl.createVertexArray();gl.bindVertexArray(mesh.vao)
    mesh.vbo=gl.createBuffer();mesh.ebo=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vbo)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.ebo)
    for(let i=0;i<4;i++)gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0)
    gl.vertexAttribPointer(1,2,gl.FLOAT,false,28,12)
    gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,28,20)
    gl.vertexAttribPointer(3,4,gl.BYTE,true,28,24)
  }else{
    gl.bindVertexArray(mesh.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vbo)
  }
  const type=dyn?gl.STREAM_DRAW:gl.STATIC_DRAW
  gl.bufferData(gl.ARRAY_BUFFER,mesh.b.subarray(0,mesh.count*28),type)
  const indices=mesh.idx.subarray(0,mesh.size)
  mesh.short=!dyn&&mesh.count<=65535
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.short?new Uint16Array(indices):indices,type)
  mesh.bounds()
  if(!dyn){mesh.b=mesh.f=mesh.v=mesh.idx=null}
}
function paintMesh(mesh,first=0,size=mesh.size){
  if(!size)return
  gl.bindVertexArray(mesh.vao)
  if(mesh.short)gl.drawElements(gl.TRIANGLES,size,gl.UNSIGNED_SHORT,2*first)
  else gl.drawElements(gl.TRIANGLES,size,gl.UNSIGNED_INT,4*first)
  perf.draws++;perf.triangles+=size/3
}
function texture(i,image,data=null,size=0){
  const id=gl.createTexture(),target=gl.TEXTURE_2D
  gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(target,id)
  const wraps=i===6?gl.REPEAT:gl.CLAMP_TO_EDGE
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,wraps);gl.texParameteri(target,gl.TEXTURE_WRAP_T,wraps)
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  if(data){
    gl.texImage2D(target,0,i===7?gl.RG8:gl.R8,size,size,0,i===7?gl.RG:gl.RED,gl.UNSIGNED_BYTE,data)
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  }else{
    gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
    gl.generateMipmap(target)
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    const ext=gl.getExtension('EXT_texture_filter_anisotropic')
    if(ext&&i!==5)gl.texParameterf(target,ext.TEXTURE_MAX_ANISOTROPY_EXT,min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
  }
  return id
}
async function imageAssets(){
  return Promise.all(DATA.images.map(async url=>{
    const img=new Image()
    img.src=url;await img.decode()
    return img
  }))
}
// Four normalized planes in camera space, also used for the water's
// reflected camera. Expand world boxes for the maximum animated leaf sway.
function frustum(view){
  const lines=[]
  for(let axis=0;axis<2;axis++){
    const r=axis?view.upV:view.rightV
    for(const side of sides){
      const v=norm(add(mul(view.fw,view.lens[axis]),mul(r,side)))
      lines.push([...v,-dot(v,view.eye),abs(v[0]),abs(v[1]),abs(v[2])])
    }
  }
  return lines
}
function boxVisible(lines,m){
  for(const p of lines){
    const distance=p[0]*m.x+p[1]*m.y+p[2]*m.z+p[3]
    if(distance < -(p[4]*m.w+p[5]*m.h+p[6]*m.d))return false
  }
  return true
}
function sphereVisible(lines,x,y,z,r){
  for(const p of lines)if(p[0]*x+p[1]*y+p[2]*z+p[3]< -r)return false
  return true
}
function visibleLife(view,x,y,z,r){
  return sphereVisible(view.lines,x,y,z,r)||(view.mirror&&sphereVisible(view.mirror,x,y,z,r))
}
// Boats, rolling stock and all eight axles share one buffer. Bypass unseen
// sections and collect consecutive visible ranges into a single submission.
function paintFleet(mesh,lines,distant){
  let first=0,end=0,trainVisible=false
  for(const section of mesh.sections){
    const k=section.id*16
    const onTrack=section.id>=13
    const visible=onTrack
      ? sphereVisible(lines,actors.train.x,railLevel(actors.train.x,actors.train.hill)+1.7,trackZ(actors.train.hill),14)
      : sphereVisible(lines,matrices[k+12],matrices[k+13],matrices[k+14],section.radius)
    if(visible){
      if(onTrack)trainVisible=true
      end=onTrack&&distant?mesh.roomStart:section.end
      continue
    }
    if(end>first)paintMesh(mesh,first,end-first)
    first=end=section.end
  }
  if(end>first)paintMesh(mesh,first,end-first)
  return trainVisible
}
function glassFade(train,position,quality){
  const x=clamp(position[0],train.x-NOSE,train.x+NOSE)
  const distance=hypot(position[0]-x,position[1]-railLevel(x,train.hill)-1.7,position[2]-trackZ(train.hill))
  const scale=quality<.6?.78:quality>1?1.23:1
  return step(86*scale,138*scale,distance)
}
// The same meshes as the outdoor NPCs cast opaque masks at the two
// extremes of a step. Blur them once in metres, before sampling any pane.
function makeResidentSheet(){
  const tile=256,w=2*tile,h=4*tile,target=gl.TEXTURE_2D
  const frame=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
  gl.activeTexture(gl.TEXTURE0+12)
  function textureForMask(levels){
    const tex=gl.createTexture()
    gl.bindTexture(target,tex)
    gl.texStorage2D(target,levels,gl.R8,w,h)
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    return tex
  }
  const attach=tex=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,target,tex,0)
  const sheet=textureForMask(4)
  attach(sheet)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.deleteFramebuffer(frame)
    return false
  }
  const mesh=new Mesh(0,3200,12288)
  const profile=linkProgram('profile','profileMask')
  gl.useProgram(profile)
  gl.disable(gl.DEPTH_TEST)
  gl.clearColor(0,0,0,0)
  gl.clear(gl.COLOR_BUFFER_BIT)
  for(let row=0;row<indoorFolk.length;row++)for(let col=0;col<2;col++){
    mesh.reset()
    buildInto(mesh,()=>windowResident(row,col*2-1))
    createMesh(mesh,true)
    gl.viewport(col*tile,row*tile,tile,tile)
    paintMesh(mesh)
  }
  gl.bindVertexArray(null)
  gl.deleteProgram(profile)
  gl.deleteVertexArray(mesh.vao)
  gl.deleteBuffer(mesh.vbo);gl.deleteBuffer(mesh.ebo)
  const temp=textureForMask(1),blur=linkProgram('full','profileBlur')
  gl.viewport(0,0,w,h)
  gl.useProgram(blur)
  gl.uniform1i(gl.getUniformLocation(blur,'residentTex'),12)
  const axis=gl.getUniformLocation(blur,'axis')
  function spread(src,dst,x,y){
    attach(dst)
    gl.bindTexture(target,src)
    gl.uniform2f(axis,x,y)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
  spread(sheet,temp,1,0)
  spread(temp,sheet,0,1)
  gl.useProgram(null);gl.deleteProgram(blur)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  gl.deleteFramebuffer(frame);gl.deleteTexture(temp)
  gl.bindTexture(target,sheet)
  gl.generateMipmap(target)
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  return true
}
function setupRenderer(images){
  prepareCloudMask(images[5])
  const sky=shaders('full','sky'),solid=shaders('vertex','solid'),depth=shaders('vertex','depth',true)
  images.forEach((img,i)=>texture(i,img))
  const data=new Uint8Array(256*256)
  for(let i=0;i<data.length;i++)data[i]=floor(hash(i&255,i>>8)*256)
  texture(6,null,data,256);texture(7,null,shadeMap,MAPSIZE)
  texture(11,null,lanes,LANE_SIZE)
  const hasResidents=makeResidentSheet()
  const signTexture=texture(8,signCanvas)
  function syncSigns(){
    gl.activeTexture(gl.TEXTURE0+8);gl.bindTexture(gl.TEXTURE_2D,signTexture)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,signCanvas)
    gl.generateMipmap(gl.TEXTURE_2D)
  }
  const target=gl.TEXTURE_2D,shadowMap=gl.createTexture(),frame=gl.createFramebuffer()
  const res=min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE))
  gl.activeTexture(gl.TEXTURE0+9);gl.bindTexture(target,shadowMap)
  gl.texImage2D(target,0,gl.DEPTH_COMPONENT24,res,res,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(target,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
  gl.texParameteri(target,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,target,shadowMap,0)
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
  const hasDepth=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE
  // A small plane reflection for the harbour. Its alpha separates solid
  // silhouettes from sky, whose reflection is evaluated with the waves.
  const reflection=gl.createFramebuffer(),mirror=gl.createTexture(),floorBuffer=gl.createRenderbuffer()
  gl.activeTexture(gl.TEXTURE0+10);gl.bindTexture(target,mirror)
  gl.texImage2D(target,0,gl.RGBA8,704,396,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.bindFramebuffer(gl.FRAMEBUFFER,reflection)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,target,mirror,0)
  gl.bindRenderbuffer(gl.RENDERBUFFER,floorBuffer)
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,704,396)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,floorBuffer)
  const reflects=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE
  gl.bindRenderbuffer(gl.RENDERBUFFER,null)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  const solids=batches.filter(m=>m.size)
  for(const m of solids)createMesh(m)
  const living=new Mesh(),shine=new Mesh(),gesture=new Mesh(),fleet=fleetGeometry()
  createMesh(fleet)
  const invert=v=>[v[0],-v[1],v[2]]
  function scenery(view,full,secondary=false){
    for(const m of solids){
      if(secondary&&(m.level>1||m.z1<138&&view.eye[2]>138&&m.x0>18&&m.x1<300))continue
      if(!boxVisible(view.lines,m))continue
      if(m.level>0){
        const cutoff=visibility[m.level]*full+m.r+(m.shown?4:0)
        const chosen=sq(m.x-view.eye[0])+sq(m.y-view.eye[1])+sq(m.z-view.eye[2])<cutoff*cutoff
        if(!secondary)m.shown=chosen
        if(!chosen)continue
      }
      paintMesh(m)
    }
    const trainVisible=paintFleet(fleet,view.lines,view.farGlass===1)
    if(living.size||trainVisible){
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
      paintMesh(living,0,living.glassStart)
      // Clear panes should never hide the lantern glow and sea beyond,
      // even when their own reflection has faded all the way out.
      if(trainVisible||living.size>living.glassStart){
        gl.depthMask(false)
        if(trainVisible)paintMesh(fleet,fleet.glassStart,fleet.size-fleet.glassStart)
        paintMesh(living,living.glassStart,living.size-living.glassStart)
        gl.depthMask(true)
      }
      gl.disable(gl.BLEND)
    }
  }
  let shadowCentre=[20000,0,20000],direction=[0,0],last=-100
  const glow=shaders('vertex','glow')
  const ripples=new Float32Array(4*3),fishWaves=new Float32Array(4*3),spray=new Float32Array(6),bore=new Float32Array(4)
  const watchWater=seaVisibility()
  function draw(photo=false){
    const view=camera(), light=celestial(nowLight())
    weatherLight(light)
    view.lines=frustum(view)
    const quality=prefs.quality==='eco'?.48:prefs.quality==='high'?1.3:1
    const want=hasDepth&&quality>.55, range=66
    const trainX=actors.train.x,trainZ=trackZ(actors.train.hill)
    // Distance to the nearest part of the train, independent of yaw.
    view.farGlass=game.ride?0:glassFade(actors.train,view.eye,quality)
    const onBoard=game.ride?step(1.54,1.04,abs(view.eye[2]-trainZ)):0
    const vars={...view,...light,time:game.tide,trainX,trainZ,onBoard,quality,
      portal:cabinTunnel(actors.train,bore),shadowCentre,shadowCentreRange:range,shadowMix:want?1:0}
    vars.hearth=[camp.x,camp.y+.293,camp.z]
    vars.firelight=fireBrightness()
    vars.meteor=actors.scenes.star
    vars.skyWeather=[weather.cloud,weather.rain,weather.mist]
    vars.dampness=weather.wet
    vars.stillRooms=prefs.reduced||!hasResidents?1:0
    for(let i=0;i<4;i++){
      const p=footWater[i]
      if(!p||prefs.reduced){ripples[i*3+2]=-1;break}
      ripples.set([p.x,p.z,game.age-p.t],i*3)
    }
    vars['ripples[0]']=ripples
    let rings=0
    function impact(r){
      const age=game.tide-r.start
      if(age<0||age>=1.9||near(r.x,r.z)>25)return
      fishWaves[rings++]=r.x;fishWaves[rings++]=r.z;fishWaves[rings++]=age
    }
    impact(fishRing)
    if(game.party)for(const p of game.party.visitors.values())if(p.fishRing)impact(p.fishRing)
    if(rings<fishWaves.length)fishWaves[rings+2]=-1
    vars['fishWave[0]']=fishWaves
    const wake=launchPose()
    vars.boatWake=[wake.x,wake.z,wake.yaw,prefs.reduced?0:wake.foam*Math.sign(wake.speed)]
    sprayUniforms(spray)
    vars['splash[0]']=spray
    vars['poses[0]']=transit(game.tide)
    perf.draws=perf.triangles=0
    const shift=dist(...light.shadowTilt,...direction)
    // A preset jump updates lighting on this frame, even during a photo.
    if(want&&(near(shadowCentre[0],shadowCentre[2])>17||abs(eye.y-shadowCentre[1])>9||
      shift>.045||(game.age-last>.14&&shift>.007))){
      vars.shadowCentre=shadowCentre=view.eye.slice()
      direction=light.shadowTilt;last=game.age
      gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
      gl.viewport(0,0,res,res)
      gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT)
      depth(vars)
      // Orthographic bounds in the same sheared space as shadowCoord().
      // High or low ground can cast into the map from outside its footprint.
      for(const m of solids){
        if(m.level>=3)continue
        const dy=m.y-shadowCentre[1]
        if(abs(m.x-shadowCentre[0]-dy*direction[0])>range+m.w+m.h*abs(direction[0]))continue
        if(abs(m.z-shadowCentre[2]-dy*direction[1])>range+m.d+m.h*abs(direction[1]))continue
        paintMesh(m)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    }
    vars.shadowTilt=want?direction:light.shadowTilt
    vars.mirrorStrength=reflects&&quality>.55?max(step(144,185,eye.z),step(7,1.94,eye.y))*step(.56,.22,view.fw[1]):0
    const reflected=vars.mirrorStrength>0?{...vars,eye:invert(view.eye),fw:invert(view.fw),upV:invert(view.upV)}:null
    if(reflected)view.mirror=reflected.lines=frustum(reflected)
    living.reset();shine.reset()
    buildInto(living,()=>{
      drawLife(view,light)
      game.party?.world.draw(view)
      game.party?.play.draw()
      drizzle(view)
      if(game.fishing)fishingScene(view)
      else if(!photo&&gait.swimming)swimArms()
      else if(!game.ride)quietScene()
      living.glassStart=living.size
      roomGlass(view)
      teaSteam(view)
    })
    if(living.size)createMesh(living,true)
    if(reflected){
      gl.bindFramebuffer(gl.FRAMEBUFFER,reflection)
      gl.viewport(0,0,704,396)
      gl.clearColor(0,0,0,0)
      gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      solid(reflected)
      scenery(reflected,.68,true)
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    }
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.disable(gl.DEPTH_TEST)
    gl.bindVertexArray(null)
    sky(vars);gl.drawArrays(gl.TRIANGLES,0,3)
    gl.enable(gl.DEPTH_TEST)
    solid(vars)
    scenery(view,quality<.6?.67:quality)
    watchWater(view)
    buildInto(shine,()=>glints(view,light))
    if(shine.size){
      createMesh(shine,true);glow(vars)
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false)
      paintMesh(shine)
      gl.depthMask(true);gl.disable(gl.BLEND)
    }
    gesture.reset()
    buildInto(gesture,()=>waveHand(view,photo))
    if(gesture.size){
      // The hand gets a narrow foreground depth range. It uses the same
      // light and shadows, but cannot clip into a fence or the counter.
      createMesh(gesture,true)
      gl.depthRange(0,.1)
      solid(vars);paintMesh(gesture)
      gl.depthRange(0,1)
    }
    gl.bindVertexArray(null);perf.frames++
  }
  return {draw,solids,syncSigns,gesture,fleet}
}
function glints(view,light){
  fireflies(view,light)
  answeringLight(view,light)
  if(weather.fire&&near(camp.x,camp.z)<82){
    const p=[camp.x,camp.y+.376,camp.z]
    const glow=fireBrightness()*(.58+.32*light.night)
    panel(add(p,mul(view.fw,-.19)),mul(view.rightV,1.26),mul(view.upV,1.38),tint(0xff8029,glow))
  }
  const hour=step(.16,.73,light.night+.68*light.dusk)
  if(!hour)return
  for(const {x,y,z,w,c,strong} of lights){
    const v=[x-eye.x,y-eye.y,z-eye.z],d=dot(v,view.fw)
    if(d<.2||d>240||abs(dot(v,view.rightV))>d*view.lens[0]+w)continue
    const strength=(light.night*.75+light.dusk*.42+.09)*hour*(strong?1.43:1)
    const radius=w*(1+min(1,d*.012))
    const p=add([x,y,z],mul(norm(v),-min(w*.37,d*.22)))
    panel(p,mul(view.rightV,radius),mul(view.upV,radius),tint(c,strength),GLOW)
  }
}

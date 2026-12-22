// Positions, colours, indices and normals use the release's mesh layout.
function createViewer(canvas){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true})
  if(!gl)return null
  function shader(type,source){
    const part=gl.createShader(type)
    gl.shaderSource(part,source);gl.compileShader(part)
    if(!gl.getShaderParameter(part,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(part))
    return part
  }
  const program=gl.createProgram()
  const bind=(type,src)=>{
    const sh=shader(type,src)
    gl.attachShader(program,sh);gl.deleteShader(sh)
  }
  bind(gl.VERTEX_SHADER,[
    '#version 300 es',
    'layout(location=0) in vec3 p;',
    'layout(location=1) in vec3 tint;',
    'layout(location=2) in vec3 n;',
    'out vec3 normal, paint; out float height;',
    'uniform vec3 view;',
    'void main(){',
    '  float depth = 1.0 - p.z*.082;',
    '  gl_Position=vec4(p.x*view.x,(p.y-view.z-p.z*.055)*view.y,-p.z*.33,depth);',
    '  normal=n; paint=tint; height=p.y;',
    '}'
  ].join('\n'))
  bind(gl.FRAGMENT_SHADER,[
    '#version 300 es',
    'precision highp float;',
    'in vec3 normal, paint; in float height;',
    'out vec4 frag;',
    'void main(){',
    ' vec3 N=normalize(normal);',
    ' float key=dot(N,normalize(vec3(-.45,.72,.6)));',
    ' float light=.47*smoothstep(-.22,.25,key)+.51*max(key,0.0);',
    ' float fringe=pow(1.0-max(0.0,abs(N.z)),2.2)*max(0.,dot(N,normalize(vec3(1.,.8,-.15))));',
    ' vec3 base=paint*(vec3(.67,.69,.795)+vec3(.45,.354,.267)*light)+vec3(.03,.022,.03);',
    ' vec3 c=base*(.8+.20*smoothstep(.0,.125,height))+vec3(.32,.193,.082)*fringe;',
    ' frag=vec4(c,1.);',
    '}'
  ].join('\n'))
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  const mesh=new Mesh(0,16000,42000),vbo=gl.createBuffer(),ebo=gl.createBuffer()
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ebo)
  for(const [loc,type,offset] of [[0,gl.FLOAT,0],[1,gl.UNSIGNED_BYTE,20],[2,gl.BYTE,24]]){
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc,3,type,loc!==0,28,offset)
  }
  const camera=gl.getUniformLocation(program,'view')
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0,0,0,0)
  return function draw(looks,angle,mode,currentIndex,wave=0,swing=0){
    const all=mode==='all',face=mode==='face'
    const W=canvas.clientWidth,H=canvas.clientHeight
    if(!W||!H||gl.isContextLost())return
    const dpr=Math.min(2.5,Math.max(1.6,devicePixelRatio||1))
    const cw=round(W*dpr),ch=round(H*dpr)
    if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
    gl.viewport(0,0,cw,ch)
    const scale=all?min(.86,.571*W/H):face?min(2.18,2.5*W/H):min(.846,1.48*W/H)
    const centre=face?1.52:all?max(.96,.75/scale):1.004
    gl.uniform3f(camera,scale*H/W,scale,centre)
    mesh.reset()
    buildInto(mesh,()=>{
      looks.forEach((look,i)=>{
        if(!all&&i!==currentIndex)return
        const turn=angle*RAD+(all?(1.5-i)*.09:0)
        pose(all?(i-1.5)*.766:0,0,0,0,()=>dressWalker(look,turn,currentIndex===i?wave:0,swing))
      })
    })
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(mesh.v,0,mesh.count*28),gl.DYNAMIC_DRAW)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.idx.subarray(0,mesh.size),gl.DYNAMIC_DRAW)
    gl.drawElements(gl.TRIANGLES,mesh.size,gl.UNSIGNED_INT,0)
    return {width:cw,height:ch,triangles:mesh.size/3,ground:(1+centre*scale)/2}
  }
}

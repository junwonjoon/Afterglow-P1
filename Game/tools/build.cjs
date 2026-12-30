// Compile the map and the original Cottage.glb into a self-contained, file:// friendly game.
'use strict'
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib')
const sharp = require('sharp')
const base = path.resolve(__dirname, '..')
const read = (name, enc = 'utf8') => fs.readFileSync(path.resolve(base,name),enc)
function exportCottage() {
  const f=read('art/Cottage.glb',null)
  const size=f.readUInt32LE(12), j=JSON.parse(f.toString('utf8',20,20+size))
  // Surface, trim and garden atlases are already embedded in the model.
  if(j.images.length!==3)throw Error('Expected three cottage textures')
  const textures=j.images.map(({bufferView})=>{
    const v=j.bufferViews[bufferView], start=28+size+(v.byteOffset||0)
    return f.subarray(start,start+v.byteLength)
  })
  function access(i) {
    const a=j.accessors[i], v=j.bufferViews[a.bufferView]
    return [28+size+v.byteOffset+(a.byteOffset||0),a.count,v.byteStride]
  }
  const meshes=[]
  for(const mesh of j.meshes) for(const p of mesh.primitives) {
    const [o,n,b]=access(p.attributes.POSITION), [e,m]=access(p.indices)
    if(b!==44||j.accessors[p.indices].componentType!==5123||n>65535)throw Error('Unexpected Cottage layout')
    const g=Buffer.alloc(8+n*16+m*2)
    g.writeUInt32LE(n,0);g.writeUInt32LE(m,4)
    for(let i=0;i<n;i++){
      const pos=8+i*16, at=k=>f.readFloatLE(o+i*b+k*4)
      for(let c=0;c<3;c++){
        g.writeInt16LE(Math.round(at(c)*4096),pos+c*2)
        g[pos+10+c]=Math.round(Math.pow(at(8+c),1/2.2)*255)
        g.writeInt8(Math.round(127*at(3+c)),pos+13+c)
      }
      for(let c=0;c<2;c++)g.writeUInt16LE(Math.min(65535,Math.max(0,Math.round(at(6+c)*65535))),pos+6+c*2)
    }
    f.copy(g,8+n*16,e,e+m*2)
    const key=Buffer.from([[1,0,2,3][p.material],Number(/ tiles$/.test(mesh.name))])
    meshes.push(key,g)
  }
  const out = zlib.gzipSync(Buffer.concat(meshes),{level:9})
  return {bin:out.toString('base64'),textures}
}
function getRoute(){
  const lines=JSON.parse(read('art/roads.json'))
  if(lines.length!==10||lines.some((l,i)=>l.length<2||String(l.at(-1))!==String(lines[(i+1)%10][0])))throw Error('Invalid walking loop')
  return lines
}
// Packed mono PCM opens on file:// with no fetch or codec dependencies.
function soundBank(name,frames,compact=false){
  const wav=read('art/'+name+'.wav',null)
  if(wav.toString('ascii',0,4)!=='RIFF'||wav.toString('ascii',36,40)!=='data'||
    wav.readUInt16LE(20)!==1||wav.readUInt16LE(22)!==1||wav.readUInt32LE(24)!==24000||
    wav.readUInt16LE(34)!==16||wav.length!==44+frames*2)throw Error('Unexpected audio bank '+name)
  if(!compact)return wav.subarray(44).toString('base64')
  // Logarithmic 8-bit packing preserves quiet embers alongside loud splits.
  const packed=Buffer.alloc(frames)
  for(let i=0;i<frames;i++){
    const x=wav.readInt16LE(44+2*i)/32768
    packed[i]=(x<0?128:0)+Math.round(127*Math.log1p(255*Math.abs(x))/Math.log(256))
  }
  return packed.toString('base64')
}
async function build(){
  const {bin,textures}=exportCottage(), roads=getRoute(), paths=JSON.parse(read('art/paths.json'))
  const foley=soundBank('steps',25*9600),voices=soundBank('voices',8*28800)
  const fire=soundBank('fire',24*24000,true)
  const atlas=[...textures,...['leaves','earth','clouds'].map(name=>path.join(base,'art',name+'.png'))]
  const images=await Promise.all(atlas.map(async(input)=>{
    const out=await sharp(input).webp({quality:88,alphaQuality:92,effort:4}).toBuffer()
    return 'data:image/webp;base64,'+out.toString('base64')
  }))
  const cover='data:image/webp;base64,'+read('art/cover.webp','base64')
  const shaders=Object.fromEntries(fs.readdirSync(path.join(base,'src')).filter(f=>f.endsWith('.glsl')).map(f=>[f.slice(0,-5),read('src/'+f)]))
  const js=['locale','main','geo','grades','land','banks','lanes','flora','architecture','terraces','tunnel','summit','village','streets','wave','dolphins','life','carriage','fishing','boat','swim','pastimes','moments','neighbours','rooms','fireside','weather','vignettes','idle','postcard','render','acoustic','sound','chart','stride','pacing','bench','control',
    'looks','avatar','turntable','wardrobe','invitations','room-rules','round-rules','rounds','peers','party','coast','companions','lobby','play']
    .map(n=>'\n// '+n+'\n'+read('src/'+n+'.js')).join('\n')
  const body='(()=>{\n"use strict";\nconst DATA='+JSON.stringify({bin,roads,paths,images,shaders,foley,voices,fire})+';\n'+js+'\n})();'
  new Function(body)
  const styles=(read('src/style.css')+'\n'+read('src/together.css'))
    .replace(/url\(fonts\/(\w+\.woff2)\)/g,(_,file)=>'url(data:font/woff2;base64,'+read('src/fonts/'+file,'base64')+')')
  const html=read('src/shell.html')
    .replace('LAMP_ICON',()=> 'data:image/svg+xml;base64,'+read('src/favicon.svg','base64'))
    .replace('<!-- WORDMARK -->',()=>read('src/wordmark.svg'))
    .replace('<!-- TOGETHER -->',()=>read('src/together.html'))
    .replace('/* STYLE */',()=> '/*\n'+read('src/fonts/OFL.txt')+'*/\n'+styles)
    .replace('COVER_WEBP',()=>cover).replace('/* BUNDLE */',()=>body)
  if(!html.includes(fire)||!html.includes(voices)||!html.includes(foley)||!html.includes(bin)||!html.includes(cover)||!images.every(url=>html.includes(url))) throw Error('Incomplete embedded assets')
  // Only the local test build accepts the PCM measurement worklet URL.
  const policy=(script,meter=false)=>{
    const digest=require('node:crypto').createHash('sha256').update(script.replace(/\r\n/g,'\n')).digest('base64')
    const rules=["default-src 'none'", "script-src 'sha256-"+digest+"'"+(meter?" data:":""), "style-src 'unsafe-inline'",
      "img-src data: blob:", "font-src data:", "media-src blob: data:", "connect-src wss://broker.emqx.io:8084",
      "base-uri 'none'", "object-src 'none'", "form-action 'none'"]
    return '<meta http-equiv="Content-Security-Policy" content="'+rules.join('; ')+'">'
  }
  fs.writeFileSync(path.join(base,'index.html'),html.replace('<!-- POLICY -->',policy(body,true)))
  // The local development camera and writable world handles stay off Pages.
  const release=body.replace(/  if\(location.hash==='#studio'\)\{[\s\S]+?\n  \}\n\}\n\$\('retry'\)/,"}\n$('retry')")
  if(release.includes('window.studio')||release===body)throw Error('Check development hooks')
  new Function(release)
  fs.mkdirSync(path.join(base,'..','docs'),{recursive:true})
  fs.writeFileSync(path.join(base,'..','docs','index.html'),html.replace(body,()=>release).replace('<!-- POLICY -->',policy(release)))
  console.log('Afterglow  ·  '+(Buffer.byteLength(html)/1e6).toFixed(2)+' MB  ·  '+(zlib.gzipSync(html).length/1e6).toFixed(2)+' MB gzip  ·  '+roads.length+' walks + 3 shortcuts + '+paths.length+' entrances')
}
build().catch(e=>{console.error(e);process.exitCode=1})

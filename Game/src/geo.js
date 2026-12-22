// All solid geometry shares one packed vertex layout and one set of atlases.
// A cell is drawn together. Near trim and distant silhouettes have separate bounds.
const PLAIN=[0,0,0,1,1]
const rect=(id,x,z,w,h)=>[id,x,z,w,h]
const tile=(id,x,y,d=.007)=>rect(id,x*.5+d,y*.5+d,.5-d*2,.5-d*2)
const crop=([id,x,y,w,h],a,b,c,d)=>rect(id,x+w*a,y+h*b,w*c,h*d)
const CELADON=tile(1,0,0),PLASTER=tile(1,1,0),PLANKS=tile(1,0,1),WALL=tile(1,1,1)
const WINDOW=tile(2,0,0),DOOR=tile(2,1,0),PAPER=tile(2,0,1),NOREN=tile(2,1,1)
const BLUE=tile(3,0,0,.002),PINK=tile(3,1,0,.002),VINE=tile(3,0,1,.002),BUSH=tile(3,1,1,.002)
const CROWN=tile(4,0,0,.002),PINE=tile(4,1,0,.002),BAMBOO=tile(4,0,1,.002),DAISY=tile(4,1,1,.002)
const FLAGSTONE=tile(5,0,0),GRASS=tile(5,1,0),SAND=tile(5,0,1),TILES=tile(5,1,1)
const GLOW=rect(7,0,0,1,1), ROOF=rect(8,0,0,1,1), SHADE=rect(9,0,0,1,1)
const CABIN=rect(10,0,0,1,1)
const grain=()=>crop(PLANKS,0,.01+floor(random()*5)*.196,1,.166)
const cells=new Map(), batches=[]
const CELL=32, visibility=[Infinity,98,38,19]
let current=null,layer=0,focus=[0,0],pinned=false
// Bit six marks timber and furniture lit by a paper pendant. Reuse the
// existing material and batch when drawing the shaded side of an opening.
let interiorBit=0
function interior(draw){
  const saved=interiorBit
  interiorBit=64
  try{draw()}finally{interiorBit=saved}
}
class Mesh {
  constructor(level=0,vc=64,ic=96){
    this.level=level
    this.v=new ArrayBuffer(28*vc)
    this.f=new Float32Array(this.v); this.b=new Uint8Array(this.v)
    this.idx=new Uint32Array(ic)
    this.reset()
  }
  reset(){
    this.count=0;this.size=0
    this.x0=this.y0=this.z0=1e6;this.x1=this.y1=this.z1=-1e6
  }
  ensure(n,m){
    if((this.count+n)*28>this.v.byteLength){
      this.v=new ArrayBuffer(max((this.count+n)*28,this.v.byteLength*2))
      this.f=new Float32Array(this.v)
      const b=new Uint8Array(this.v);b.set(this.b);this.b=b
    }
    if(this.size+m>this.idx.length){
      const a=new Uint32Array(max(this.size+m,this.idx.length*2));a.set(this.idx);this.idx=a
    }
  }
  vert(x,y,z,u,v,c,id,n,a=0,k=1){
    const j=this.count++*7, f=this.f,b=this.b,l=j*4
    f[j]=x;f[j+1]=y;f[j+2]=z;f[j+3]=u;f[j+4]=v
    b[l+20]=clamp(c[0]*k+.5,0,255);b[l+21]=clamp(c[1]*k+.5,0,255);b[l+22]=clamp(c[2]*k+.5,0,255);b[l+23]=id|interiorBit
    b[l+24]=round(n[0]*127);b[l+25]=round(n[1]*127);b[l+26]=round(n[2]*127);b[l+27]=round(a*127)
    this.x0=min(this.x0,x);this.x1=max(this.x1,x)
    this.y0=min(this.y0,y);this.y1=max(this.y1,y)
    this.z0=min(this.z0,z);this.z1=max(this.z1,z)
  }
  tri(a,b,c){
    const idx=this.idx,q=this.size;idx[q]=a;idx[q+1]=b;idx[q+2]=c;this.size+=3
  }
  bounds(){
    this.x=(this.x0+this.x1)*.5;this.y=(this.y0+this.y1)*.5;this.z=(this.z0+this.z1)*.5
    this.w=.5*(this.x1-this.x0)+.56
    this.h=.5*(this.y1-this.y0)+.1
    this.d=.5*(this.z1-this.z0)+.26
    this.r=.5*hypot(this.x1-this.x0,this.y1-this.y0,this.z1-this.z0)+.45
  }
}
function cell(x,z,detail=0){
  if(pinned)return
  const key=(floor(x/CELL)+12)*1000+(floor(z/CELL)+12)*10+detail
  if(!cells.has(key)){const m=new Mesh(detail);cells.set(key,m);batches.push(m)}
  current=cells.get(key);layer=detail;focus=[x,z]
}
function detail(n,f){
  if(pinned||layer===n){f();return}
  const before=current,l=layer
  cell(focus[0],focus[1],n);f()
  current=before;layer=l
}
function buildInto(mesh,fn){
  const old=current,lock=pinned
  current=mesh;pinned=true
  fn()
  pinned=lock;current=old
}
let origin=O,xAxis=X,yAxis=Y,zAxis=Z
function rotate([x,y,z]){
  return [x*xAxis[0]+y*yAxis[0]+z*zAxis[0],x*xAxis[1]+y*yAxis[1]+z*zAxis[1],x*xAxis[2]+y*yAxis[2]+z*zAxis[2]]
}
const world=p=>add(origin,rotate(p))
function pose(x,y,z,yaw,fn,pitch=0,roll=0){
  const op=origin,ox=xAxis,oy=yAxis,oz=zAxis
  origin=world([x,y,z])
  const c=cos(yaw),s=sin(yaw),a=cos(pitch),b=sin(pitch),d=cos(roll),e=sin(roll)
  const xx=rotate([c*d+s*b*e,a*e,-s*d+c*b*e])
  const yy=rotate([-c*e+s*b*d,a*d,s*e+c*b*d])
  zAxis=rotate([s*a,-b,c*a]);xAxis=xx;yAxis=yy
  fn()
  origin=op;xAxis=ox;yAxis=oy;zAxis=oz
}
const baseUV=[[0,0],[1,0],[1,1],[0,1]]
function face(ps,c=WHITE,tex=PLAIN,n=null,ao=null,wind=0,uv=baseUV){
  const m=current,idx=m.count,color=rgb(c),[id,x,y,w,h]=tex
  m.ensure(ps.length,(ps.length-2)*3)
  const N=rotate(n||norm(cross(sub(ps[2],ps[0]),sub(ps[1],ps[0]))))
  for(let i=0;i<ps.length;i++){
    const p=world(ps[i]),st=uv[i]
    m.vert(p[0],p[1],p[2],x+w*st[0],y+h*st[1],color,id,N,typeof wind==='number'?wind:wind[i],ao?ao[i]:1)
    if(i>=2)m.tri(idx,idx+i-1,idx+i)
  }
}
function panel(p,r,t,c=WHITE,tex=PLAIN,n=null,ao=null,wind=0){
  const a=add(p,t),b=sub(p,t)
  face([sub(a,r),add(a,r),add(b,r),sub(b,r)],c,tex,n,ao,wind)
}
function block(p,u,v,w,c=WHITE,tex=PLAIN,base=1){
  const factors=base===1?null:[1,1,base,base]
  const x=norm(u),y=norm(v),z=norm(w)
  panel(add(p,u),w,v,c,tex,x,factors)
  panel(sub(p,u),w,v,c,tex,mul(x,-1),factors)
  panel(add(p,v),u,w,c,tex,y)
  panel(sub(p,v),u,w,c,tex,mul(y,-1))
  panel(add(p,w),u,v,c,tex,z,factors)
  panel(sub(p,w),u,v,c,tex,mul(z,-1),factors)
}
function box(x,y,z,w,h,d,c=WOOD,tex=PLAIN,base=1){
  block([x,y,z],[w/2,0,0],[0,h/2,0],[0,0,d/2],c,tex,base)
}
function beam(a,b,w,d=w,c=WOOD,tex=PLAIN){
  const diff=sub(b,a),dir=norm(diff),q=norm(cross(abs(dir[1])>.98?Z:Y,dir))
  block(mix(a,b,.5),mul(diff,.5),mul(cross(q,dir),w*.5),mul(q,d*.5),c,tex)
}
// A tapered beam, including horizontal ridges and the overhead wires.
// Flat, untextured ends use the rim itself as a triangle fan. The lateral
// facets keep their split normals and the same shaded cross-section.
const rings=new Map()
function circle(k){
  if(!rings.has(k))rings.set(k,Array.from({length:k},(_,i)=>[cos(TAU*i/k),sin(TAU*i/k)]))
  return rings.get(k)
}
function rim(points,c,normal){
  const first=current.count,col=rgb(c),n=rotate(normal)
  current.ensure(points.length,(points.length-2)*3)
  for(let i=0;i<points.length;i++){
    current.vert(...world(points[i]),0,0,col,0,n)
    if(i>=2)current.tri(first,first+i-1,first+i)
  }
}
function tube(a,b,r,c=WOOD,k=7,r2=r,tex=PLAIN,caps=true){
  const dir=norm(sub(b,a)),x=norm(cross(dir,abs(dir[1])>.95?X:Y)),y=cross(dir,x)
  const plain=caps&&tex===PLAIN
  const base=plain&&r>0?[]:null,top=plain&&r2>0?[]:null,arc=circle(k)
  let v=x,p=add(a,mul(v,r)),q=add(b,mul(v,r2))
  const start=p,end=q
  for(let i=1;i<=k;i++){
    const [cs,sn]=arc[i%k],next=add(mul(x,cs),mul(y,sn))
    const s=i===k?start:add(a,mul(next,r)),h=i===k?end:add(b,mul(next,r2))
    face([q,h,s,p],c,tex,norm(add(next,v)))
    if(plain){
      if(base)base.push(p)
      if(top)top.push(q)
    }else if(caps){
      if(r>0)face([p,s,a],c,tex,mul(dir,-1))
      if(r2>0)face([q,h,b],c,tex,dir)
    }
    v=next;p=s;q=h
  }
  if(base)rim(base,c,mul(dir,-1))
  if(top)rim(top,c,dir)
}
function cyl(x,y,z,r,h,c,k=10,r2=r,tex=PLAIN){
  tube([x,y-h/2,z],[x,y+h/2,z],r,c,k,r2,tex)
}
// Indexed ovoid with smooth normals. Used for rocks, lanterns and characters.
function oval(x,y,z,w,h,d,c,k=9,l=6,tex=PLAIN){
  const m=current,start=m.count,col=rgb(c)
  const arc=circle(k)
  m.ensure((k+1)*(l+1),l*k*6)
  for(let b=0;b<=l;b++){
    const a=(.5-b/l)*PI,ca=cos(a),yy=sin(a)
    for(let i=0;i<=k;i++){
      const [cs,sn]=arc[i%k],xx=ca*sn,zz=ca*cs
      const p=world([x+w*xx,y+h*yy,z+d*zz]),n=rotate(norm([xx/w,yy/h,zz/d]))
      m.vert(...p,tex[1]+tex[3]*i/k,tex[2]+tex[4]*b/l,col,tex[0],n,0,1-.13*b/l)
      if(b&&i){
        const j=start+b*(k+1)+i
        if(b!==1)m.tri(j-k-2,j-k-1,j)
        if(b!==l)m.tri(j-k-2,j,j-1)
      }
    }
  }
}
function card(x,y,z,w,h,angle,tex,c=WHITE,sway=.1,tilt=0){
  const a=[cos(angle)*w*.5,0,-sin(angle)*w*.5]
  const b=[tilt*sin(angle)*h*.5,h*.5,tilt*cos(angle)*h*.5]
  panel([x,y,z],a,b,c,tex,[0,1,0],[1,1,.81,.81],[sway,sway,sway*.07,sway*.07])
}
function readBase64(dat){
  if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(dat)
  const bytes=atob(dat),buf=new Uint8Array(bytes.length)
  for(let i=0;i<buf.length;i++)buf[i]=bytes.charCodeAt(i)
  return buf
}
async function cottageData(){
  const dat=DATA.bin
  if(!dat||dat.length%4)throw Error(tr('data'))
  if(typeof DecompressionStream!=='function')throw Error(tr('decode'))
  try{
    const buf=readBase64(dat)
    const stream=new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))
    return new DataView(await new Response(stream).arrayBuffer())
  }catch{throw Error(tr('data'))}
}
function cottage(data,x,y,z,yaw){
  cell(x,z)
  pose(x,y,z,yaw,()=>{
    for(let o=0;o<data.byteLength;){
      const id=data.getUint8(o),tiles=data.getUint8(o+1),n=data.getUint32(o+2,true),m=data.getUint32(o+6,true)
      o+=10
      detail(tiles?2:0,()=>{
        const g=current,i0=g.count
        g.ensure(n,m)
        for(let i=0;i<n;i++,o+=16){
          const p=world([0,2,4].map(k=>data.getInt16(o+k,true)/4096))
          const normal=rotate([13,14,15].map(k=>data.getInt8(o+k)/127))
          const c=[10,11,12].map(k=>data.getUint8(o+k))
          g.vert(...p,data.getUint16(o+6,true)/65535,data.getUint16(o+8,true)/65535,c,id,normal,0,id===1?1.06:1)
        }
        for(let i=0;i<m;i++,o+=2)g.idx[g.size++]=data.getUint16(o,true)+i0
      })
    }
  })
}

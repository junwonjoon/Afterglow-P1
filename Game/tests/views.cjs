// Same viewpoints by day and at night. Contact sheets are inspection aids:
// visible geometry problems and navigation choices still need a viewer.
const {execFileSync}=require('node:child_process')
const path=require('node:path'),fs=require('node:fs'),os=require('node:os')
const assert=require('node:assert/strict')
const sharp=require('sharp')
const root=path.resolve(process.env.SHOTS||path.join(os.tmpdir(),'afterglow-walk'),'views')

// Successful draw calls alone cannot catch a blank framebuffer. Decode
// each sheet once, then test each view independently, including dark scenes.
async function inspect(folder,views){
  const sheets=new Map()
  for(const view of views){
    const label=view.label||view.set+Math.floor(view.i/8)
    if(!sheets.has(label))sheets.set(label,[])
    sheets.get(label).push(view)
  }
  let lowest=Infinity
  for(const [name,group] of sheets){
    const {data,info}=await sharp(path.join(folder,name+'.png')).removeAlpha().raw().toBuffer({resolveWithObject:true})
    const w=info.width/4,h=w*9/16
    assert.equal(info.channels,3)
    assert.equal(info.height,h*group.length/4,name)
    for(const [i,view] of group.entries()){
      const left=i%4*w,top=Math.floor(i/4)*h
      let sum=0,squares=0,n=0
      for(let y=top;y<top+h;y+=3)for(let x=left;x<left+w;x+=3){
        const j=3*(y*info.width+x),v=.22*data[j]+.71*data[j+1]+.07*data[j+2]
        sum+=v;squares+=v*v;n++
      }
      const contrast=Math.sqrt(squares/n-(sum/n)**2)
      assert(contrast>=1,'Blank or nearly flat image in '+folder+'/'+name+' #'+i+' at '+(view.eye||view.v))
      lowest=Math.min(lowest,contrast)
    }
  }
  return +lowest.toFixed(3)
}
async function capture(phase,light,reference){
  const folder=path.join(root,phase)
  const env={...process.env,SHOTS:folder,LIGHT:String(light)}
  if(!process.argv.includes('--inspect'))for(const task of ['survey','offpath']){
    execFileSync(process.execPath,[path.join(__dirname,task+'.cjs')],{env,stdio:'inherit'})
  }
  const load=name=>JSON.parse(fs.readFileSync(path.join(folder,name,'log.json'),'utf8'))
  const streets=load('survey'),homes=load('lots')
  const cameras=streets.map(p=>p.v).concat(homes.map(p=>p.eye))
  assert(cameras.every(v=>v[4]===light&&v.every(Number.isFinite)))
  const pose=cameras.map(([x,z,yaw,pitch,,lift,y])=>[x,z,yaw,pitch,lift,y])
  if(reference)assert.deepEqual(pose,reference,'day and night camera mismatch')
  const totals=Object.fromEntries(['loop','side','chairs','roofs','banks'].map(k=>[k,streets.filter(p=>p.set===k).length]))
  assert.equal(totals.roofs/4,homes.length/8)
  assert(Object.values(totals).every(n=>n>0&&n%4===0))
  const minContrast=Math.min(await inspect(path.join(folder,'survey'),streets),await inspect(path.join(folder,'lots'),homes))
  const report={phase,light,...totals,houses:homes.length,total:pose.length,minContrast}
  fs.writeFileSync(path.join(folder,'summary.json'),JSON.stringify(report,null,2)+'\n')
  console.log(report)
  return pose
}
capture('day',180).then(pose=>capture('night',1930,pose)).catch(e=>{console.error(e);process.exitCode=1})

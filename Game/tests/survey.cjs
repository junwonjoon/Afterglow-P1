// Four views every fifteen metres, from seats and roofs, and below the deck.
const {run}=require('./studio.cjs')
const fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
const sharp=require('sharp')
run(async(page,shot,dir)=>{
  const points=await page.evaluate(()=>{
    const {routes,seats,houses,supportAt,heightAt,platformAt,hasClearance}=studio,a=[],branches=[]
    let n=0
    for(const r of routes){
      for(let s=0;s<r.length;s+=.1){
        const p=r.sample(s),b=r.sample(s+.1)
        if(n<=0){
          const [u,v]=[r.sample(s-1.61),r.sample(s+1.61)]
          const yaw=180/Math.PI*Math.atan2(v.x-u.x,v.z-u.z)
          const q=[p.x,p.z,yaw,-7,960,1.6,r.i,s,supportAt(p.x,p.z)+1.6]
          if(r.i<10)a.push(q)
          else branches.push(q)
          n+=15
        }
        n-=Math.hypot(b.y-p.y,.1)
      }
    }
    const chairs=seats.map(s=>[s.x,s.z,s.yaw*180/Math.PI,-6,960,1.14,s.id,0,s.y+1.14])
    const roofs=houses.map((house,id)=>{
      const {x,z}=house.model||house
      const {y,ob}=platformAt(x,z,Infinity,supportAt(x,z))
      if(!ob?.roof||!hasClearance(x,z,y+.001))throw Error('Blocked roof '+id)
      return [x,z,0,-23,960,1.6,id,0,y+1.6]
    })
    // On both banks, sample the terrain beneath the bridge instead of
    // projecting the eye to the upper walking surface.
    const banks=[162,163.4,168.6,170].flatMap(z=>[-1.8,0,1.8].map(offset=>{
      const x=264.9+.29*(z-166)+offset,y=heightAt(x,z,true)
      if(heightAt(x,z)-y<2||!hasClearance(x,z,y+.01))throw Error('Blocked bank '+[x,z])
      return [x,z,0,11,960,1.6,z,offset,y+1.6]
    }))
    return {loop:a,side:branches,chairs,roofs,banks}
  })
  const out=path.join(dir,'survey')
  fs.mkdirSync(out,{recursive:true})
  const w=320,h=180
  await page.evaluate(({w,h})=>{
    studio.canvas.width=w;studio.canvas.height=h
  },{w,h})
  const data=[]
  for(const [set,list] of Object.entries(points)){
    const frames=[]
    for(let i=0;i<list.length;i++){
      const [x,z,yaw,pitch,t,h,route,s,y]=list[i]
      for(const j of [0,90,180,270]){
        const v=[x,z,yaw+j,pitch,Number(process.env.LIGHT||t),h,y]
        assert(v.every(Number.isFinite))
        const result=await page.evaluate(v=>{
          const d=studio.photo(...v)
          return [d,studio.perf.draws,studio.perf.triangles,studio.gl.getError()]
        },v)
        assert(result[3]===0&&result[1]>1&&result[2]>5000,set+' '+i+' / '+j)
        data.push({set,i,j,route,s,v,draws:result[1],triangles:result[2]})
        const bytes=Buffer.from(result[0].split(',')[1],'base64')
        frames.push({input:bytes,top:Math.floor(frames.length/4)*180,left:frames.length%4*320})
      }
      if(frames.length===32||i===list.length-1){
        const label=set+Math.floor(i/8)
        await sharp({create:{width:w*4,height:180*frames.length/4,channels:3,background:'#12243a'}}).composite(frames).png().toFile(path.join(out,label+'.png'))
        frames.length=0
        console.log(label,i+1)
      }
    }
  }
  fs.writeFileSync(path.join(out,'log.json'),JSON.stringify(data))
  for(const [set,list] of Object.entries(points)){
    assert(list.length>0)
    assert.equal(data.filter(p=>p.set===set).length,list.length*4)
  }
  console.log('total views',data.length)
}).catch(e=>{console.error(e);process.exitCode=1})

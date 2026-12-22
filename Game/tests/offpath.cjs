// Inspect the four faces AND low oblique angles of every site. Candidate
// eyes must be occupiable, even if a hedge or foreground fence hides the view.
'use strict'
const {run}=require('./studio.cjs')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const sharp=require('sharp')
run(async(page,shot,dir)=>{
  const out=path.join(dir,'lots')
  fs.mkdirSync(out,{recursive:true})
  const w=384,h=216
  const points=await page.evaluate(([w,h])=>{
    const {houses,hasClearance,canWalk,supportAt,canvas}=studio
    canvas.width=w;canvas.height=h
    const views=[]
    for(const [id,home]of houses.entries()){
      const at=(u,v)=>[home.x+u*home.c+v*home.s,home.z-u*home.s+v*home.c]
      for(const side of [0,2,4,6,1,3,5,7]){
        const corner=!!(side%2)
        let eye
        // Prefer an open view, with slight changes of angle and distance
        // around trees or when standing on a close neighbour's foundation.
        for(const extra of [5.25,4.31,3.18,2.15,1.3,.61,6.72]){
          for(const offset of [0,.064,-.064,.156,-.156,.245,-.245,.31,-.31]){
            const a=Math.PI*side/4+offset
            const u=Math.sin(a),v=Math.cos(a)
            const back=Math.min(home.w*.5/Math.abs(u),home.d*.5/Math.abs(v))
            const [x,z]=at((back+extra)*u,(back+extra)*v)
            const ground=supportAt(x,z)
            if(!hasClearance(x,z)||!canWalk(x,z,ground))continue
            const y=ground+(corner?1.14:1.6)
            const [tx,tz]=at(back*u*.78,back*v*.78)
            const yaw=Math.atan2(tx-x,tz-z),pitch=Math.atan2(home.y+(corner?.18:.72)-y,Math.hypot(tx-x,tz-z))
            eye=[x,z,yaw*180/Math.PI,pitch*180/Math.PI,corner?320:887,1.6,y]
            break
          }
          if(eye)break
        }
        if(!eye)throw Error('No occupiable viewpoint for '+id+' side '+side)
        views.push({id,side,eye})
      }
    }
    return views
  },[w,h])
  const log=[]
  for(let i=0;i<points.length;i+=32){
    const part=points.slice(i,i+32),frames=[]
    for(const [j,{id,side,eye}] of part.entries()){
      if(process.env.LIGHT)eye[4]=Number(process.env.LIGHT)
      const [photo,triangles,calls,err]=await page.evaluate(v=>{
        const png=studio.photo(...v)
        return [png,studio.perf.triangles,studio.perf.draws,studio.gl.getError()]
      },eye)
      assert.equal(err,0)
      assert(calls>1&&triangles>5000)
      const input=Buffer.from(photo.split(',')[1],'base64')
      const label='sites-'+String(i/32).padStart(2,'0')
      frames.push({input,top:Math.floor(j/4)*h,left:(j%4)*w})
      log.push({id,side,eye,triangles,calls,label,index:j})
    }
    await sharp({create:{width:w*4,height:h*part.length/4,channels:3,background:'#12243a'}})
      .composite(frames).png().toFile(path.join(out,log.at(-1).label+'.png'))
    console.log(log.at(-1).label,part[0].id,'through',part.at(-1).id)
  }
  fs.writeFileSync(path.join(out,'log.json'),JSON.stringify(log))
  assert.equal(log.length,8*await page.evaluate(()=>studio.houses.length))
  console.log('views',log.length)
}).catch(e=>{console.error(e);process.exitCode=1})

// Reproduce the same scene at the same clock, tide, pose and lens. Compare
// steady submissions, not frame times (which are measured by timing.cjs).
const {run}=require('./studio.cjs')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
run(async(page,_,dir)=>{
  const tag=process.env.COMPARE||'current'
  const out=path.join(dir,'scenery',tag)
  fs.mkdirSync(out,{recursive:true})
  const stats=await page.evaluate(capture=>{
    const {renderer,canvas,routes,game,seats,perf,eye,gl,heightAt,updateLife}=studio
    canvas.width=512;canvas.height=288
    game.clock=1149;game.tide=33;game.age=12.4
    updateLife(0)
    const data=[],images=[],points=[]
    for(const r of routes)for(let s=8;s<r.length;s+=36){
      const p=r.sample(s)
      for(let i=0;i<4;i++)points.push([p.x,p.z,p.yaw+i*Math.PI*.5,-.13,1.6])
    }
    for(const p of seats)points.push([p.x,p.z,p.yaw,-.083,1.14])
    let stream=0
    const put=gl.bufferData.bind(gl)
    gl.bufferData=(tgt,data,usage,...args)=>{
      if(usage===gl.STREAM_DRAW)stream+=data.byteLength
      return put(tgt,data,usage,...args)
    }
    for(const [x,z,yaw,pitch,h] of points){
      Object.assign(eye,{x,z,y:heightAt(x,z)+h,yaw,pitch})
      renderer.draw()
      const first=perf.triangles
      stream=0
      renderer.draw()
      data.push({x,z,yaw,first,tri:perf.triangles,calls:perf.draws,stream})
      if(capture)images.push(canvas.toDataURL())
    }
    return {data,images,staticBytes:renderer.solids.reduce((s,m)=>s+m.count*28+m.size*(m.short?2:4),0)}
  },!!process.env.CAPTURE)
  const {data,staticBytes}=stats
  assert(data.length>100)
  const measures={}
  for(const key of ['first','tri','calls','stream']){
    const v=data.map(row=>row[key]).sort((a,b)=>a-b)
    measures[key]={mean:Math.round(v.reduce((a,b)=>a+b,0)/v.length),p50:v[v.length>>1],p95:v[Math.floor(.95*v.length)]}
  }
  const result={views:data.length,staticBytes,measures}
  console.log(result)
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({...result,data},null,2))
  stats.images.forEach((s,i)=>fs.writeFileSync(path.join(out,i+'.png'),Buffer.from(s.split(',')[1],'base64')))
}).catch(e=>{console.error(e);process.exitCode=1})

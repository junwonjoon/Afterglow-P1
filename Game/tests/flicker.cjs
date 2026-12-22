// Track a fixed patch of stone through the camera motion. A screen-space
// diff alone would interpret the moving edges of each riser as a flash.
// The clock and weather are frozen. This threshold is for these opaque,
// uniformly lit surfaces, never for the sea, fire or moving room shadows.
const {run}=require('./studio.cjs')
const path=require('node:path')
const fs=require('node:fs'),assert=require('node:assert/strict')
run(async (page,shot,dir)=>{
  const report=await page.evaluate(()=>{
    const {game,canvas,renderer,camera,eye,settleStride,updateLife,stairCells,heightAt,gl}=studio
    const {sin,cos,atan,PI,round,min,max,abs,floor}=Math
    const w=canvas.width,h=canvas.height,rad=PI/180
    const stairs=[...new Set([...stairCells.values()].flat())].filter(s=>s.route===-4)
    stairs.sort((a,b)=>a.points[0][0]-b.points[0][0])
    Object.assign(game,{phase:'walking',clock:440,age:56,tide:12,hud:false,hidden:false,seat:null,fixed:true})
    updateLife(0)
    if(stairs.length!==18)throw Error('Missing station staircase')
    const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0)
    const probe=(view,data)=>{
      const points=data.map(p=>{
        const v=p.xyz.map((k,i)=>k-view.eye[i]),lens=h*.5/(view.lens[1]*dot(v,view.fw))
        return [w*.5+lens*dot(v,view.rightV),h*.5+lens*dot(v,view.upV)]
      })
      const x0=floor(min(...points.map(a=>a[0])))-3, x1=floor(max(...points.map(a=>a[0])))+4
      const y0=floor(min(...points.map(a=>a[1])))-3, y1=floor(max(...points.map(a=>a[1])))+4
      if(x0<0||y0<0||x1>w||y1>h)throw Error('probe outside view '+[x0,y0,x1,y1])
      const W=x1-x0,H=y1-y0,pixels=new Uint8Array(W*H*4)
      gl.readPixels(x0,y0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      for(let i=0;i<data.length;i++){
        const [x,y]=points[i]
        let light=0,area=0
        for(let r=-2;r<=2;r++)for(let c=-2;c<=2;c++){
          const u=floor(x)+c,v=floor(y)+r
          const wt=max(0,2-abs(u+.5-x))*max(0,2-abs(v+.5-y))
          const index=4*((v-y0)*W+u-x0)
          light+=wt*(pixels[index]*.25+pixels[index+1]*.63+pixels[index+2]*.12)
          area+=wt
        }
        data[i].trace.push(round(10*light/area)/10)
      }
    }
    const views=[]
    for(const name of ['stairs','east','west']){
      const steps=name==='stairs',east=name==='east'
      const data=[] // Keep probes away from silhouettes and mortar seams.
      if(steps)for(const i of [1,2,3,4,5])for(const z of [159.76,160.24,160.74,161.23]){
        data.push({xyz:[103+(i+.48)*8/18,stairs[i].y,z],trace:[]})
      }
      else for(let i=0;i<11;i++){
        const x=east?130.28+i*.24:114.03-i*.239
        data.push({xyz:[x,13.25-.054*(x-100)+.542/cos(atan(-.054))-.057,164.443],trace:[]})
      }
      const x=steps?101.45:east?129.6:114.65,z=steps?160.5:165.7
      const y=steps?11.6:east?13.13:14
      Object.assign(eye,{x,y,z,foot:heightAt(x,z),lift:1.6})
      settleStride()
      for(let frame=0;frame<=80;frame++){
        const a=PI*(frame-40)/40
        Object.assign(eye,{x:x+.072*sin(2*a),z:z+.102*sin(a),y:y+.021*cos(a*1.5),
            yaw:rad*((steps?90:east?124:-124)+sin(a)*6.5),pitch:rad*((steps?-17:-26)+2.1*sin(2.1*a))})
        renderer.draw()
        probe(camera(),data)
      }
      for(const point of data){
        const p=point.trace
        point.range=round(max(...p)-min(...p))
        point.peak=round(max(...p.slice(1).map((v,i)=>abs(v-p[i]))))
        point.flashes=p.slice(1).filter((v,i)=>abs(v-p[i])>35).length
      }
      views.push({name,frames:data[0].trace.length,points:data.length,range:max(...data.map(p=>p.range)),peak:max(...data.map(p=>p.peak)),flashes:data.reduce((s,p)=>s+p.flashes,0),data})
    }
    return {w,h,views,gl:gl.getError()}
  })
  const file=path.join(dir,'station-motion-'+report.w+'.json')
  fs.writeFileSync(file,JSON.stringify(report))
  assert.equal(report.gl,0)
  for(const {name,frames,points,peak,range,flashes,data} of report.views){
    console.log(name,report.w,{frames,points,peak,range,flashes})
    assert.equal(frames,81)
    assert.equal(points,name==='stairs'?20:11)
    assert.equal(flashes,0,'station flicker on '+name+'; world points and luminance trace in '+file)
    // A black frame or a missing pale rim can be perfectly stable too.
    const values=data.flatMap(p=>p.trace)
    const mean=values.reduce((sum,x)=>sum+x,0)/values.length
    if(name==='stairs'){
      assert(mean>85&&mean<232&&Math.max(...values)-Math.min(...values)>12,'lost textured treads '+file)
    }else assert(mean>180&&mean<255,'lost platform trim '+file)
  }
}).catch(err=>{console.error(err);process.exitCode=1})

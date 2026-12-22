// Pure geometry tests run the same placement functions as the game, without a GPU.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..')
const read=n=>fs.readFileSync(path.join(root,n),'utf8')
const roads=JSON.parse(read('art/roads.json'))
const f=()=>{},document={getElementById:f,createElement:()=>({getContext:()=>new Proxy({},{get:()=>f})})}
const src=['locale','main','geo','grades','land','banks','lanes','flora','architecture','terraces','tunnel','summit','village','streets','wave','dolphins','life','carriage','fishing','boat','swim','pastimes','moments','neighbours','rooms','fireside','weather','vignettes','idle','postcard','acoustic','sound','stride','pacing','bench','control'].map(k=>read('src/'+k+'.js')).join('\n')
function check(script,gen=true,paths=JSON.parse(read('art/paths.json'))){
  const c=vm.createContext({DATA:{roads,paths},document,console,assert,Math,Map})
  return vm.runInContext(src+'\ncottage=()=>{}; generateLand();'+(gen?'village(null);':'')+'\n'+script,c)
}
module.exports={check}
if(require.main===module){
  check(String.raw`
    let walk=0,blocked=0,steep=0
    for(const p of routes){
      let s=0,bad=0,maxSlope=0,collision='',h0=p.sample(0),a=heightAt(h0.x,h0.z),stuck=0
      for(let i=1;i<=Math.ceil(p.length*10);i++){
        const q=p.sample(i/10),h=heightAt(q.x,q.z)
        let m=h-a
        maxSlope=max(maxSlope,abs(m)*10)
        s+=hypot(q.x-h0.x,q.z-h0.z,m)
        if(abs(m)>.075)steep++
        const [x,z]=resolve(q.x,q.z)
        if(!canWalk(q.x,q.z,h)||dist(q.x,q.z,x,z)>.001){
          bad++;blocked++
          if(!stuck++)collision+=' '+q.x.toFixed(1)+','+q.z.toFixed(1)+' @ '+q.s.toFixed(1)
        }else stuck=0
        h0=q;a=h
      }
      console.log(p.i,'length',s.toFixed(2),'slope',maxSlope.toFixed(2),'blocked',bad,collision)
      if(p.i<10)walk+=s
    }
    console.log('Main loop',walk.toFixed(2),'m',(walk/1.4).toFixed(2),'s. Obstacles',obstacles.length,'seats',seats.length,'houses',houses.length)
    assert.equal(blocked,0,'blocked sections')
    assert.equal(steep,0,'steep sections')

    // Test the tread interior and every edge, including the side that
    // used to float over the sand and the side embedded in the hillside.
    const faces=new Set([...stairCells.values()].flat().filter(t=>t.route>=0))
    let checked=0,bayChecks=0,beachTreads=0
    for(const {points:[a,b,c,e],route} of faces){
      if(route===4)beachTreads++
      for(const u of [.01,.1,.25,.5,.75,.9,.99])for(const v of [.01,.25,.5,.75,.99]){
        const [x,y,z]=mix(mix(a,b,u),mix(e,c,u),v)
        checked++;if(route===4)bayChecks++
        const gap=y-heightAt(x,z)
        assert(gap>0&&gap<.29,'floating or buried tread at '+x+','+z+' / '+gap)
        assert(abs(supportAt(x,z)-y)<.0001&&canWalk(x,z,y),'support at '+x+','+z)
        assert(dist(x,z,...resolve(x,z))<.001,'blocked tread at '+x+','+z)
      }
    }
    assert.equal(beachTreads,45)
    console.log(faces.size,'treads,',checked,'surface probes including',bayChecks,'on the beach approach')

    // Clip each actual cable segment against the full oriented roof envelope.
    // A vertex-only test misses lines which cross just one corner of the eaves.
    function hitsRoof(a,b,h,pad){
      let enter=0,exit=1
      const local=([x,y,z])=>[(x-h.x)*h.c-(z-h.z)*h.s,y,(x-h.x)*h.s+(z-h.z)*h.c]
      const from=local(a),to=local(b)
      const lo=[-h.w/2-pad,h.y-2,-h.d/2-pad],hi=[h.w/2+pad,h.top+pad,h.d/2+pad]
      for(let i=0;i<3;i++){
        const d=to[i]-from[i]
        if(abs(d)<1e-7){
          if(from[i]<lo[i]||from[i]>hi[i])return false
          continue
        }
        const t0=(lo[i]-from[i])/d,t1=(hi[i]-from[i])/d
        enter=max(enter,min(t0,t1))
        exit=min(exit,max(t0,t1))
        if(exit<enter)return false
      }
      return true
    }
    let ground=Infinity,spans=0
    const ends=new Set(poles.flatMap(p=>p.ends))
    for(const h of houses){
      const where=h.type+' at '+h.x+', '+h.z
      for(const p of poles)assert.ok(separation(p.x,p.z,h)>1.22,'crossarm at '+where)
      for(const t of trunks)assert.ok(separation(t.x,t.z,h)>t.r+.25,'trunk at '+where)
      for(const line of cables)for(let i=1;i<line.length;i++){
        assert.ok(!hitsRoof(line[i-1],line[i],h,.375),'cable near '+where)
      }
    }
    for(const line of cables){
      assert(ends.has(line[0]),'disconnected start')
      assert([...ends].some(q=>hypot(...sub(q,line.at(-1)))<.0001),'disconnected end')
      for(let i=1;i<line.length;i++){
        spans++
        for(let j=0;j<=12;j++){
          const [x,y,z]=mix(line[i-1],line[i],j/12)
          ground=min(ground,y-heightAt(x,z))
        }
      }
    }
    assert(ground>4,'cable too low')
    let under=0,bridge=0,west=0,east=0
    for(let x=18;x<299;x+=.25)for(let z=TRACK-1.8;z<=TRACK+1.8;z+=.18){
      const h=heightAt(x,z)
      if(!canWalk(x,z,h)||!away(x,z,.22))continue
      if(onPlatform(x,z)){
        assert(abs(h-platformLevel(x))<1e-6&&TRACK-z>1.49,'platform clearance')
      }else if(isDeck(x,z)){
        assert(h-railway(x)>4.15,'train too high under deck')
        bridge++
      }else if(boreDepth(x)>=1){
        assert(h-railway(x)>SPRING+ARCH+.93,'soil too thin over arch')
        if(x<100)west++
        else east++
      }else{
        assert(railway(x)-h>2.75,'headroom under railway')
        under++
      }
    }
    assert(under&&bridge&&west&&east,'missing crossing above or below railway')
    console.log('Clear crossings under railway / on bridge / over both portals',under,bridge,west,east)
    console.log(poles.length,'poles,',cables.length,'wires,',spans,'segments,',trunks.length,'trunks. Sampled ground clearance',ground.toFixed(2),'m')

    for(const c of batches){
      for(let k=0;k<c.count;k++){
        const j=k*7
        for(let w=0;w<5;w++)assert.ok(Number.isFinite(c.f[j+w]))
      }
    }
    for(const c of seats){
      const [x,z]=resolve(c.exit[0],c.exit[1])
      assert.ok(dist(x,z,...c.exit)<.003,'No free space to stand up at '+c.id)
    }
  `)
}

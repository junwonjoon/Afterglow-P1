// Follow the actual ground, not a list of collision-free sample points.
// Survey each approach independently of the terrain generation code.
const {check}=require('./layout.cjs')
check(String.raw`
{
  residents()
  game.phase='walking';game.hidden=false;game.ready=false;refreshHud=()=>{}
  const shore=[[102,155.7],[104,155.7],[110,154.7],[114,154.4],[115.5,154.7],[116.85,155.5],[117.7,156.7],[118,158],[118,158.9]]
  const summit=[[130.5,17.6],[130.7,19],[131.6,19.6],[132.7,20],[135,20.45],[138,21.1],[140.5,23.2],[142.6,26],[143.8,26.45]]
  for(const [name,route] of [['shore',shore],['summit',summit]]){
    let highest=0,cross=0,probes=0
    for(let i=1;i<route.length;i++){
      const [a,b]=route[i-1],[u,v]=route[i],len=dist(a,b,u,v),dx=(u-a)/len,dz=(v-b)/len
      const n=ceil(len*10)
      for(let j=0;j<=n;j++){
        const midX=lerp(a,u,j/n),midZ=lerp(b,v,j/n)
        for(const side of [-.55,0,.55]){
          const x=midX+side*dz,z=midZ-side*dx,y=heightAt(x,z)
          const where=name+' approach at '+[x,z].map(a=>a.toFixed(2))
          assert.equal(surfaceAt(x,z),'stone','broken paving on '+where)
          assert(dist(x,z,...resolve(x,z))<.001&&canWalk(x,z,y),'blocked '+where)
          assert(abs(y-supportAt(x,z))<.01,'hidden step on '+where)
          if(!hillPlatform(x,z)){
            const rise=abs(heightAt(x+.1*dx,z+.1*dz,true)-heightAt(x,z,true))*10
            highest=max(highest,rise)
            assert(rise<.33,'steep '+where+' '+rise)
          }
          if(side)cross=max(cross,abs(y-heightAt(midX,midZ))/.55)
          probes++
        }
      }
    }
    console.log(name,probes,'stone and clearance probes. Max grade',highest,'crossfall',cross)
    assert(cross<.18,name+' sloping verge on walking surface')
    for(const hz of [15,60,120])for(const dir of [route,route.slice().reverse()]){
      const [x,z]=dir[0],foot=heightAt(x,z)
      Object.assign(eye,{x,z,yaw:0,pitch:0,lift:1.6,y:foot+1.6,foot})
      held.clear();settleStride();held.add('KeyW')
      for(const [u,v] of dir.slice(1)){
        let budget=ceil(hz*(dist(eye.x,eye.z,u,v)/prefs.speed+1))
        while(dist(eye.x,eye.z,u,v)>.115){
          assert(budget-->0,'stuck on '+name+' at '+[eye.x,eye.z,hz])
          eye.yaw=atan2(u-eye.x,v-eye.z)
          advance(1/hz)
          assert(!gait.air&&!game.ride,'unexpected transition at '+[eye.x,eye.z])
        }
      }
    }
  }
  console.log('Both approaches walkable up and down at 15, 60 and 120 Hz')
}
`)

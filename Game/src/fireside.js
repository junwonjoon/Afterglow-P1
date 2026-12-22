// A driftwood fire below the station. The pit follows the sloping dry
// sand. Both the light and sound come from the centre of the stone ring.
const camp={x:97.64,z:204.38,y:0,seat:null,kindled:-10}
function nearFire(){
  return !gait.air&&!gait.platform?.roof&&
    (game.seat===camp.seat||near(camp.x,camp.z)<.87||interest(camp.x,camp.z,3.55))
}
function canRekindle(){
  return weather.doused&&weather.mode!=='rain'&&weather.rain<.002
}
function rekindle(){
  if(!canRekindle()||!nearFire())return
  if(game.party&&!game.party.host)game.party.command('fire')
  weather.doused=false
  weather.fire=max(.16,weather.fire)
  camp.kindled=game.tide
  remember()
}
const EMBER=rect(32,0,0,1,1),COALS=rect(34,0,0,1,1)
function beachHearth(){
  const {x,z}=camp
  const yaw=.075,y=camp.y=heightAt(x,z)
  const bx=x-2.49*sin(yaw),bz=z-2.49*cos(yaw)
  camp.seat=seat('camp',bx,bz,yaw,'bench',2.14,heightAt(bx,bz))
  cell(x,z)
  pose(x,y,z,yaw,()=>{
    cyl(0,-.048,0,.622,.139,0x534346,19,.577)
    for(let i=0;i<15;i++){
      const a=i*TAU/15,r=.625+.038*hash(i,532),h=.124+.051*hash(62,i)
      const u=x+r*cos(a),v=z+r*sin(a)
      const color=[0x82766e,0xaea294,0xa69084,0x948078,0x7e777b][i%5]
      const p=world([u-x,0,v-z])
      oval(u-x,(heightAt(p[0],p[2])-p[1]+.044)/cos(.189),v-z,.161,h,.142,color,7,4)
    }
    for(let i=0;i<6;i++){
      const a=i*TAU/6+.06,r=.493
      const u=[r*cos(a),.118+.031*sin(a*2),r*sin(a)],v=[-.11*cos(a),.311+.099*hash(51,i),-.11*sin(a)]
      tube(u,v,.081,0x57322b,9,.068,PLANKS)
      const end=add(u,mul(norm(sub(u,v)),.006))
      tube(u,end,.063,0xc5824e,8)
      tube(mix(u,v,.452),v,.082,0x3d2728,8,.073)
    }
    for(let i=0;i<31;i++){
      const a=i*2.4,r=.404*sqrt(hash(153,i))
      oval(r*cos(a),.108,r*sin(a),.063,.029,.058,i%3?0xff6020:0xffb63f,5,3,COALS)
    }
  },.189)
  // Each short log and stone can be stepped over from the open beach.
  low(obstacle(x,z,1.35,1.35,0,true,'camp stones'),y+.172)
  low(obstacle(x,z,.67,.67,0,true,'driftwood'),y+.352,'wood')
  pool(x,z,1.27,1.25,.55)
}
function fireBrightness(){
  const t=game.tide
  return (.83+(prefs.reduced?.026:.112)*(sin(t*4.7)+.49*sin(t*8.34+.42)+.24*sin(t*13.16)))*smooth(weather.fire)
}
function drawCampfire(view){
  const {x,y,z}=camp,d=near(x,z)
  if(!weather.fire||d>116||!visibleLife(view,x,y+.62,z,1.67))return
  const t=game.tide*(prefs.reduced?.34:1),pulse=fireBrightness()
  const kindling=game.tide-camp.kindled
  // A brief spray starts down in the coals, before the flames grow tall.
  if(!prefs.reduced&&kindling<1.3&&d<15)for(let i=0;i<13;i++){
    const u=(kindling-.32*hash(440,i))*(1.1+.42*hash(i,62))
    if(u<0||u>=1)continue
    const size=.015*(1-u)
    const p=[x+.244*sin(4.7*i)+.17*u,y+.166+u*(.36+.36*hash(i,40)),z+.188*cos(i*8.)]
    panel(p,mul(view.rightV,size),mul(view.upV,1.73*size),0xffda74,EMBER)
  }
  const count=d<18?13:d<48?8:4
  // Each tongue has a curved spine and a tapered, coloured cross section.
  // The root is fixed between the logs and the tip leans into the breeze.
  for(let i=0;i<count;i++){
    const seed=hash(i,374),a=i*2.4,r=i?.314*sqrt(seed):0
    const phase=t*(4.4+1.68*seed)+i*3.18
    const length=(.87-r*1.47)*(.84+.18*sin(phase)+.12*pulse+.082*sin(phase*2.34))*weather.fire
    const start=current.count,k=d<22?7:4
    current.ensure(k*5,24*k)
    for(let j=0;j<5;j++){
      const u=j/4,drift=u*u
      const cx=x+r*cos(a)*(1-.44*u)+drift*(.122+.086*sin(phase-u*3)+.11*weather.rain)
      const cz=z+r*sin(a)*(1-.44*u)+drift*.082*cos(phase-u*3)
      const cy=y+.141+u*length
      const width=(i?.099:.174)*[.77,1,.63,.32,.007][j]*(1+.12*sin(phase+j))*sqrt(weather.fire)
      const color=rgb((i%3?[0xffad25,0xffec83,0xffbd32,0xff7818,0xe74910]:
        [0xff7218,0xffb622,0xff8e17,0xff5b0c,0xe9470a])[j])
      for(let n=0;n<k;n++){
        const b=TAU*n/k+.35*i
        current.vert(cx+width*cos(b),cy,cz+width*sin(b),0,0,color,32,Y)
        if(!j)continue
        const u=start+j*k+n,v=start+j*k+(n+1)%k
        current.tri(u-k,v-k,v);current.tri(u-k,v,u)
      }
    }
  }
  if(!prefs.reduced&&d<31)for(let i=0;i<17;i++){
    const a=fract(t*(.38+.23*hash(i,12))+hash(i,481))
    const size=(.009+.008*hash(i,6))*(1-a)*step(.55,1,weather.fire)
    if(size<.001)continue
    const p=[x+.19*sin(i*7+a*6)+a*a*.46,y+.36+a*(.72+hash(i,88)),z+.204*cos(i+a*6)]
    panel(p,mul(view.rightV,size),mul(view.upV,size*1.62),0xffce5a,EMBER)
  }
}

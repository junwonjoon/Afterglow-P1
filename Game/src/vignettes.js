// Small moments with no invitation prompt or collection log.
// The clocks live on this visit. A light preview never winds them on.
const REPLY_BOAT=10
function localScenes(){
  let wire,d=Infinity
  for(const line of cables){
    const [x,y,z]=line[6]
    const gap=dist(x,z,110.56,148)
    if(gap<d){d=gap;wire=line}
  }
  return {wire,passed:false,trips:0,flights:0,departed:99,
    answers:0,answerTime:999,starTime:999,stars:0,clearFor:0,
    nextStar:27+Math.random()*33,star:[0,0,-1,1]}
}
function villageScenes(dt){
  const q=actors.scenes,t=actors.train
  // Even when a train yields, the second bird waits for the tail.
  q.departed+=dt
  const past=!t.hill&&t.x-NOSE>q.wire[6][0]+.35
  const dry=weather.rain<.06
  if(past&&!q.passed){
    const take=q.trips++%5
    if(take!==1&&take!==3&&dry&&(game.clock<1520||game.clock>2220)){
      q.flights++
      q.departed=0
    }
  }
  q.passed=past
  if(game.phase!=='walking'||game.hidden)return
  q.starTime+=dt;q.answerTime+=dt
  const calm=dry&&weather.mist<.27&&weather.cloud<.46
  if(calm&&game.clock>=1110&&game.clock<=2220&&q.answerTime>98){
    // The lamp answers just after the rotating beacon crosses the mast.
    const [x,z]=moorings[REPLY_BOAT]
    const since=wrap((game.tide-1.24)*.67-atan2(x-254.69,z-209.47))
    const breeze=sin(game.tide*.132)+.62*sin(game.tide*.311)
    if(since>=0&&since<dt*.67&&abs(breeze)<.87){
      q.answerTime=since/.67
      q.answers++
    }
  }
  const gazing=calm&&game.clock>=1590&&game.clock<2200&&!prefs.reduced&&!game.ride&&
    !eye.moving&&!game.fishing&&eye.pitch>-.235&&(game.sailing||beach(eye.x,eye.z)>.48)&&cos(eye.yaw)>.2
  q.clearFor=gazing?q.clearFor+dt:0
  if(q.clearFor>q.nextStar&&q.starTime>159&&!stillness.active){
    // Pick a gap between the same cloud banks as the renderer.
    let heading=wrap(eye.yaw),height=clamp(.26+eye.pitch,.215,.78),best=Infinity
    for(const delta of [-.23,.19,-.075,.27]){
      const angle=wrap(eye.yaw+delta)
      const cover=typeof cloudCover==='function'?cloudCover(angle,asin(height),game.tide):0
      if(cover<best){best=cover;heading=angle}
    }
    q.star[0]=heading;q.star[1]=height;q.star[3]=q.stars%2?1:-1
    q.stars++;q.starTime=0;q.clearFor=0;q.nextStar=48+Math.random()*36
  }
  q.star[2]=prefs.reduced||q.starTime>1.67?-1:q.starTime
}
function answeringLight(view,light){
  const t=actors.scenes.answerTime
  if(t>2.83||weather.rain>.14)return
  // Follow the actual roll and heave of the fishing boat at anchor.
  const k=16*REPLY_BOAT,p=[0,1,2].map(j=>matrices[k+12+j]+3.252*matrices[k+4+j]+.32*matrices[k+8+j])
  const ahead=dot(sub(p,view.eye),view.fw)
  if(ahead<=.2||!visibleLife(view,...p,4))return
  const wave=step(0,.36,t)*step(1.34,.65,t)+.8*step(1.42,1.86,t)*step(2.83,2.05,t)
  const strength=wave*(light.night+.51*light.dusk)*(prefs.reduced?.48:1)
  const radius=.53+min(.014*ahead,4.5)
  const centre=add(p,mul(view.fw,-.143))
  panel(centre,mul(view.rightV,radius),mul(view.upV,radius),tint(0xffbc78,strength),GLOW)
  panel(centre,mul(view.rightV,radius*.36),mul(view.upV,radius*.36),tint(0xfff9dc,strength),GLOW)
}
function swallowFlight(q,i,elapsed){
  const p=q.wire[6+i],t=clamp((elapsed-.39*i-.19)/(12.85+.56*i))
  const a=t*TAU,c=cos(a),s=sin(a),k=sin(PI*t),r=1+.082*i
  // The tangent at both ends faces across the cable. Both feet come
  // back to the original sagged wire, even after a long frame.
  const x=p[0]+r*(9.96*s-7.21*(1-c)),z=p[2]+r*(9.45*s+10.66*(1-c))
  const y=p[1]+.103+k*(10.68+.94*i+1.13*sin(2*a))
  return {x,y,z,yaw:atan2(9.96*c-7.21*s,9.45*c+10.66*s),air:step(0,.082,k),t}
}
function swallows(view){
  const q=actors.scenes
  if(near(107,158)>95)return
  for(let i=0;i<2;i++){
    const {x,y,z,yaw,air,t}=swallowFlight(q,i,q.departed)
    if(!visibleLife(view,x,y,z,.56))continue
    const beat=sin(t*TAU*(prefs.reduced?32:67))*(.25+.75*step(-.32,.52,cos(t*34.)))
    const blue=0x222942
    pose(x,y,z,yaw,()=>{
      oval(0,.002,0,.068,.072,.15,blue,7,5)
      oval(0,-.026,.041,.059,.057,.108,0xf2ebd6,7,4)
      oval(0,.061,.108,.058,.058,.067,blue,7,5)
      oval(0,.038,.148,.037,.038,.036,0xc87549,5,4)
      tube([0,.063,.149],[0,.059,.212],.02,0x221f30,5,.002)
      for(const a of sides){
        const b=[(.057+.177*air)*a,.016+air*(.09+.12*beat),.039]
        const tip=[(.045+.368*air)*a,-.004+air*(.063+.26*beat),-.191]
        face([[0,.035,.103],b,tip,[.042*a,.016,-.128]],blue,PLAIN,Y)
        face([[0,.024,-.035],[.05*a,.016,-.086],[.097*a,-.032,-.298]],blue,PLAIN,Y)
        if(air<.9)tube([.033*a,-.043,0],[.033*a,-.102,.001],.007,INK,4)
      }
    },-.16*(1-air)-.19*air*cos(t*PI),air*(.28+.071*sin(t*23)))
  }
}

// The player and the person being greeted share a start time. Ordinary
// encounters still get a nod. Only an intentional E brings up the hand.
let wavedAt=-10,pat=null
function greeting(person){
  return {id:'greet',label:tr('greet'),act(){
    pat=null
    wavedAt=person.last=game.age
    person.met=true
    befriend(person.id)
    if(game.age-person.when>3)person.when=game.age+.177
    if(person===actors.neighbour){game.known=true;remember()}
  }}
}
function wavePose(elapsed){
  const up=step(0,.421,elapsed)*step(1.84,1.348,elapsed)
  const swing=step(.23,.44,elapsed)*step(1.499,1.26,elapsed)
  return {up,wrist:swing*sin((elapsed-.371)*11.63)*(prefs.reduced?.39:1)}
}
// Curved sections, with a shared normal along each flank. All dimensions are
// in metres. The palm faces the neighbour and the back of the hand faces us.
function handSections(rows,paint,n=12){
  const m=current,start=m.count
  m.ensure(n*rows.length,n*(rows.length-1)*6)
  for(let i=0;i<rows.length;i++){
    const [x,y,z,w,d,color=paint]=rows[i],prev=rows[max(0,i-1)],next=rows[min(rows.length-1,i+1)]
    for(let j=0;j<n;j++){
      const t=TAU*j/n,c=cos(t),s=sin(t)
      const tangent=[next[0]-prev[0]+(next[3]-prev[3])*c,next[1]-prev[1],next[2]-prev[2]+(next[4]-prev[4])*s]
      const normal=norm(cross(tangent,[-w*s,0,d*c]))
      const p=world([x+w*c,y,z+d*s])
      m.vert(...p,0,0,rgb(color),0,rotate(normal))
      if(i){
        const a=start+(i-1)*n+j,b=start+(i-1)*n+(j+1)%n
        m.tri(a,a+n,b);m.tri(b,a+n,b+n)
      }
    }
  }
}
function openHand(spread,curl=0,side=1){
  const skin=game.outfit?walkLooks.fields[0][2][game.outfit[0]]:0xffc49d
  handSections([[0,-.031,0,.027,.021,0xe8a281],[0,0,0,.027,.02],
    [-.002,.027,0,.037,.017],[-.001,.061,.0005,.041,.015],
    [0,.078,.001,.039,.012],[0,.087,.002,.027,.006],[0,.089,.002,.003,.002]],skin,18)
  // Lengths, knuckle offsets and bends differ for all four fingers.
  for(const [x,y,len,w,fan] of [[-.028,.077,.077,.0107,.176],[-.009,.08,.084,.0103,.044],
    [.01,.078,.078,.0099,-.092],[.028,.069,.063,.0088,-.252]]){
    pose(x*side,y,.001,0,()=>{
      const r=w*.77,bend=curl*(.91+x*4)
      handSections([[0,-.012,0,w,.009],[0,.003,-.001,w,.01],
        [0,len*.42,0,w*.85,.0083],[0,len*.51,.0006+.001*bend,w*.9,.0085],
        [0,len*.79,.002+.006*bend,r,.007],[0,len-.007,.003+.01*bend,r,.0069,0xffba9b],
        [0,len-.002,.004+.012*bend,r*.73,.0048,0xffba9b],[0,len,.004+.013*bend,.001,.0009,0xffba9b]],skin,10)
      pose(0,len-.011,-.0037+.009*bend,0,()=>oval(0,0,0,r*.69,.0067,.00155,0xffdfc3,8,5),.37*bend)
    },.034+.06*(1-spread)+.11*curl,fan*spread*side)
  }
  pose(-.023*side,.026,.004,0,()=>{
    handSections([[0,-.014,.003,.013,.011],[0,.015,0,.016,.014],
      [.002,.036,.001,.011,.01],[.008,.056,.002,.01,.0093],
      [.011,.063,.003,.007,.006,0xffbc9b],[.012,.066,.003,.001,.001,0xffbc9b]],skin)
    oval(.009,.055,-.006,.006,.007,.0018,0xffdcc3,8,5)
  },.126+.22*curl,side*(.898+.14*spread-.24*curl))
}
function sleeve(arm,hand,shoulder=arm){
  const skin=game.outfit?walkLooks.fields[0][2][game.outfit[0]]:0xf9b996
  const coat=game.outfit?walkLooks.fields[6][2][game.outfit[6]]:0x45657b
  tube(mix(arm,hand,.75),hand,.031,skin,20,.026)
  const cuff=mix(arm,hand,.815)
  tube(shoulder,cuff,.065,coat,20,.041)
  tube(mix(arm,hand,.683),cuff,.057,tint(coat,1.16),20,.053)
  tube(mix(arm,hand,.717),mix(arm,hand,.736),.0569,0xabc7c7,20,.056)
  tube(mix(arm,hand,.794),mix(arm,hand,.819),.0546,0x587387,20,.053)
}
// The forward cuff follows the opposite foot. Keep it entirely below
// the sight line, even when looking down or running at a narrow FOV.
function walkingSleeve(view){
  const g=gait
  if(!prefs.sleeves||prefs.reduced||game.seat||game.ride||game.sailing||game.fishing||view.pat||
     game.phase!=='walking'||g.air||g.weight<.01)return
  const strength=max(g.run,step(.38,1.04,-eye.pitch))*g.weight*prefs.motion*.01
  const swing=cos(PI*g.phase)*g.side
  const rise=strength*abs(swing)
  if(rise<.05)return
  const side=swing>0?-1:1,z=.35+.083*rise
  const y=-view.lens[1]*z-.057+.051*rise
  const x=min(.29,.65*z*view.lens[0])*side
  pose(...view.eye,eye.yaw,()=>{
    tube([x+.092*side,y-.105,z-.21],[x,y,z],.079,0x45657b,14,.052)
    tube([x+.023*side,y-.026,z-.054],[x,y,z+.002],.064,0x7392a3,14,.057)
    tube([x+.014*side,y-.016,z-.033],[x+.011*side,y-.013,z-.026],.062,0xabc7c7,14,.061)
  },-eye.pitch-g.pitch,g.roll)
}
function waveHand(view,photo=false){
  if(!photo&&tossHand())return
  const t=game.age-wavedAt
  if(t<0||t>=1.84||game.phase!=='walking'){
    if(!photo&&!gait.swimming)walkingSleeve(view)
    return
  }
  const {up,wrist}=wavePose(t)
  const k=view.lens[1]/.476,z=.517/k
  const x=min(.317,.568*z*view.lens[0])+.066*(1-up)-.026*wrist
  const y=-.105-(1-up)*.385-.006*sq(wrist)
  const arm=[x+.069+.018*wrist,y-.288,z-.126],hand=[x,y,z]
  pose(...view.eye,eye.yaw,()=>{
    sleeve(arm,hand)
    pose(...hand,-.22+.091*wrist,()=>openHand(.73+.27*up),.129+.379*(1-up),.132+.235*wrist)
  },-eye.pitch-gait.pitch,gait.roll)
}
// The glance is a temporary camera offset. It never moves the player's feet
// or changes the saved seat direction. A deliberate turn takes over at once.
function beginPat(a){
  wavedAt=-10
  const d=near(a.x,a.z),drop=prefs.reduced?0:clamp(eye.y-a.y-1.16,0,.46)
  const facing=atan2(a.x-eye.x,a.z-eye.z),lean=prefs.reduced?0:clamp(d-.94,0,.47)
  // A cat's last visit can change in a snapshot while this hand is moving.
  pat={target:a,at:game.age,seat:game.seat,x:eye.x,z:eye.z,drop,dx:lean*sin(facing),dz:lean*cos(facing),
    yaw:prefs.reduced?0:wrap(facing+.08-eye.yaw),
    pitch:prefs.reduced?0:clamp(atan2(a.y+.435-eye.y+drop,d-lean),-1.42,.71)-eye.pitch}
}
function patPose(){
  if(!pat)return null
  const t=game.age-pat.at
  if(t<-.12||t>=3.1||game.phase!=='walking'||game.seat!==pat.seat||dist(eye.x,eye.z,pat.x,pat.z)>.87)return pat=null
  if((gait.air||eye.moving)&&pat.end==null)pat.end=t
  const fade=pat.end==null?1:step(.24,0,t-pat.end)
  if(!fade)return pat=null
  const look=step(0,.73,t)*step(3.1,2.34,t)*fade
  const reach=step(.11,.66,t)*step(2.94,2.19,t)*fade
  return {yaw:pat.yaw*look,pitch:pat.pitch*look,drop:pat.drop*look,dx:pat.dx*look,dz:pat.dz*look,reach,t}
}
function steerPat(){
  const p=patPose()
  if(!p)return
  eye.yaw+=p.yaw;eye.pitch+=p.pitch
  pat.yaw=pat.pitch=0
}
// Called in the animated head's frame. Follow the ellipsoid between the
// ears, rotating with its tangent so the fingertips skim the fur.
function petHand(view){
  const {t,reach}=view.pat
  if(reach<=0)return
  const phase=TAU*clamp((t-.64)/1.61)*2
  const arc=.51+(prefs.reduced?.135:.337)*cos(phase)
  const lift=max(0,-sin(phase))
  const tangent=atan2(.137*sin(arc),.133*cos(arc))
  pose(0,.137*cos(arc),.133*sin(arc),0,()=>{
    const local=v=>[dot(v,xAxis),dot(v,yAxis),dot(v,zAxis)]
    const right=local(view.rightV),up=local(view.upV),fwd=local(view.fw)
    const shoulder=add(local(sub(view.eye,origin)),add(mul(right,.47),add(mul(up,-.259),mul(fwd,.12))))
    const dir=add(mul(fwd,.44),mul(right,-.91))
    const yaw=atan2(dir[0],dir[2])+.07*sin(phase)
    const rest=add(shoulder,add(mul(fwd,.15),mul(up,-.071)))
    const wrist=[-.118*sin(yaw),.027+.02*lift,-.118*cos(yaw)]
    const hand=mix(rest,wrist,reach)
    hand[1]+=.114*sin(PI*reach)
    const arm=mix(shoulder,hand,max(0,1-.57/hypot(...sub(hand,shoulder))))
    sleeve(arm,hand,shoulder)
    pose(...hand,yaw,()=>openHand(.14+.09*lift,.64-.31*lift),PI/2+.062-.29*(1-reach),-.05)
  },tangent)
}
// Neighbours keep the tray, book, rope or watering can supported by the
// other hand. A short delay lets the reply follow the player's gesture.
function waveBack(person,shoulder,elbow,hand,cloth,skin){
  const {up,wrist}=wavePose(game.age-person.last-.283)
  if(up<=0)return false
  const mid=mix(elbow,add(shoulder,[.224,-.116,.117]),up)
  const tip=mix(hand,add(mid,[.079*wrist,.254-.014*wrist*wrist,.107]),up)
  tube(shoulder,mid,.092,cloth,10,.081)
  oval(...shoulder,.09,.093,.096,cloth)
  oval(...mid,.079,.083,.078,cloth,8,5)
  tube(mid,tip,.049,skin,9,.03)
  pose(...tip,0,()=>{
    oval(0,.042,0,.05,.062,.027,skin,10,6)
    for(let j=0;j<4;j++){
      const a=j-1.5
      oval(a*.023,.094-.008*a*a,0,.0116,.041,.012,skin,7,5)
    }
    oval(-.046,.039,.006,.017,.03,.017,skin,7,5)
  },.17,.122-.41*wrist)
  return true
}

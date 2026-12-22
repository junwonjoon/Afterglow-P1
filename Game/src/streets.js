// Small things to notice on the second walk. Kept apart from the placement
// seed of the houses, with their own near-detail and collision bounds.
function streetDetails(){
  function stop(x,z,yaw,w,d,name,fn){
    const y=heightAt(x,z)
    cell(x,z,1)
    pose(x,y,z,yaw,fn)
    const item=obstacle(x,z,w,d,yaw,false,name)
    if(name==='dinghy')low(item,y+.764,'wood')
    pool(x,z,w*1.23+.23,d*1.34+.3,.69,false,yaw)
  }
  // A cast-iron postbox beside the stairs, with a rounded cap and a brass slot.
  stop(130,36.1,.174,.535,.549,'postbox',()=>{
    cyl(0,.028,0,.324,.41,0x797681,14,.306,WALL)
    cyl(0,.365,0,.151,.376,0x9d3430,12)
    cyl(0,.462,0,.259,.075,0x8f3130,16,.272)
    cyl(0,.888,0,.253,.816,0xd94631,18,.246)
    cyl(0,1.296,0,.287,.065,0x902d32,18,.264)
    oval(0,1.312,0,.281,.133,.281,0xe35236,20,8)
    detail(2,()=>{
      box(0,1.137,.238,.364,.157,.087,0xc43c29)
      box(0,1.142,.282,.278,.044,.014,0x332b32)
      box(0,1.212,.28,.357,.029,.11,0xb43c32)
      for(const y of [.967,.916])box(0,y,.251,.147,.019,.014,0xfff7de)
      box(0,.865,.252,.021,.103,.013,0xfff7de)
      box(0,.674,.237,.241,.152,.046,0x9c3736)
      box(0,.673,.261,.211,.133,.018,0xffedd6)
      for(let j=0;j<3;j++)box(0,.697-.022*j,.271,.153,.007,.003,0x94745d)
      for(const s of sides)box(.086*s,.602,.265,.021,.029,.023,0x604645)
    })
  })

  // Handwritten votive plaques under the trees, away from the shrine steps.
  stop(53.8,75.2,.751,2.51,.698,'ema',()=>{
    for(const s of sides){
      box(s*1.11,.982,0,.14,2.217,.14,0x805440)
      box(s*1.11,.127,0,.218,.329,.29,0x7b797b,WALL)
    }
    box(0,2.025,0,2.763,.145,.158,0x74433b)
    for(const s of sides){
      for(let j=0;j<2;j++)beam([s*1.11,1.645,0],[s*1.11,2.095,.327*(j-.5)*2],.07,.079,WOOD)
      face([[-1.382,2.308,0],[1.382,2.308,0],[1.382,2.067,.438*s],[-1.382,2.067,.438*s]],0x86bfb8,ROOF,norm([0,.438,.241*s]))
      box(0,2.029,s*.425,2.82,.091,.096,0x485257)
      overhead(0,1.9835,s*.425,2.82,.096)
    }
    tube([-1.41,2.312,0],[1.41,2.312,0],.082,0x405861,9)
    for(let i=0;i<3;i++){
      const height=1.81-.411*i
      box(0,height,0,2.29,.061,.068,0x654339)
      detail(2,()=>{
        for(let j=0;j<8;j++){
          if((i*3+j)%9===5)continue
          const u=(j-3.5)*.255
          const col=pick([0xe4b783,0xf2c999,0xd09b6a,0xffdeab])
          pose(u,height,.066,0,()=>{
            for(const s of sides)beam([0,0,0],[s*.05,-.144,0],.008,.009,0xd03f34)
            box(0,-.222,0,.22,.158,.033,col)
            for(const s of sides){
              face([[-.111,-.147,.017*s],[0,-.083,.017*s],[.111,-.147,.017*s]],col,PLAIN,[0,0,s])
              const x=range(-.058,.058)
              tube([x,-.161,.016*s],[x,-.161,.021*s],.026,j%3?0xbc5140:0x826456,6)
              for(let k=0;k<3;k++){
                const v=(k-1)*.041
                beam([v,-.212,.018*s],[v+.013,-.214-range(.032,.068),.018*s],.009,.01,0x724b3f)
              }
            }
          },.07,range(-.155,.155))
        }
      })
    }
  })
  // A small fruit stand. The ochre-and-cream scallops move in the breeze.
  stop(96,99.2,.164,2.77,1.16,'fruit stall',()=>{
    const wood=0x926244
    overhead(0,2.066,.764,3.102,.051)
    overhead(0,2.29,.008,3.102,1.492)
    for(const s of sides)for(const t of sides){
      const a=s*1.271,b=t*.462
      box(a,1.034,b,.089,2.831-t*.224,.089,wood)
      beam([a,1.733,b],[a-.389*s,2.33-.106*t,b],.071,.068,wood)
    }
    box(0,.724,0,2.782,.121,1.12,0xc99665)
    box(0,.413,.473,2.534,.586,.075,0xf7e7ca,PLANKS)
    box(0,.416,-.467,2.591,.647,.09,0xe0c9ae,PLANKS)
    for(let k=0;k<11;k++){
      const a=(k-5.5)*.281,b=a+.282,c=(a+b)/2
      const col=k%2?0xffefc8:0xf7a044
      face([[a,2.619,-.739],[b,2.619,-.739],[b,2.298,.754],[a,2.298,.754]],col,PLAIN,[0,.974,.215])
      face([[a,2.299,.755],[b,2.299,.755],[b,2.114,.771],[c,2.066,.782],[a,2.114,.771]],col,PLAIN,Z,null,[0,0,.067,.08,.053],[[0,0],[1,0],[1,1],[.5,1],[0,1]])
    }
    for(const sign of sides){
      box(0,2.394-.11*sign,.474*sign,2.942,.072,.082,WOOD)
      box(0,1.717,.459*sign,1.334,.344,.044,0x926041)
      panel([0,1.717,.483*sign],[sign*.627,0,0],[0,.142,0],WHITE,lettering(signText.fruit,'#fff8cd','#be5733'))
      for(const s of sides)box(s*.529,2.055,.461*sign,.013,.414,.014,0x5a4341)
    }
    for(let j=-1;j<=1;j++){
      const x=j*.827
      box(x,.831,0,.795,.087,.844,0xa77248)
      for(const s of sides){
        box(x+.386*s,.93,0,.037,.182,.858,0xb97a4b)
        box(x,.93,.407*s,.774,.192,.044,0xdba875)
        box(x,.94,.431*s,.715,.013,.009,0xad7352)
      }
      detail(2,()=>{
        for(let n=0;n<34;n++){
          const hi=n>=25,m=hi?n-25:n
          const u=x+(m%(hi?3:5)-(hi?1:2))*.145+range(-.02,.02)
          const v=(floor(m/(hi?3:5))-(hi?1:2))*.15+range(-.01,.01)
          const y=hi?1.076:.961
          const r=range(.071,.087)
          oval(u,y,v,r,r*.934,r,j===1?pick([0xffd756,0xffeb81,0xecd23a]):pick([0xff9726,0xf68021,0xffb13a]),7,4)
          if(n%3)oval(u+.017,y+r*.88,v,.029,.009,.011,0x648646,5,3)
        }
      })
    }
  })
  // Open ticket window at the rear of the little railway shelter.
  stop(STATION_X-2.933,STATION_Z-1.99,0,2.655,.625,'ticket window',()=>{
    box(0,1.165,0,2.651,2.34,.34,0x537675)
    box(0,1.478,.132,2.196,1.163,.117,0x302b37)
    for(const s of sides){
      box(0,.5,s*.181,2.627,1,.068,0xf6eddb,PLANKS)
      box(0,1.505,s*.211,2.408,1.114,.024,0x2d4554)
      for(const t of [-1,0,1]){
        box(t*.725,1.547,s*.231,.685,.914,.033,t?0x719695:0x344352)
      }
      box(0,1.007,s*.179,2.618,.084,.472,0xc69571)
      box(0,1.806,s*.246,2.198,.027,.04,0x233c44)
      for(const v of [-.76,.76]){
        box(v,1.473,s*.255,.371,.487,.024,0xffe9c4)
        for(let k=0;k<6;k++)box(v,1.633-.064*k,s*.269,k%3?.312:.2,.017,.011,k?0x6c807f:0xc06848)
      }
      panel([0,2.189,s*.183],[.541*s,0,0],[0,.115,0],WHITE,lettering(signText.ticket,'#f7e7c2','#42655c'))
    }
    flowerPot(.944,1.047,.29,.546,DAISY)
  })
  // A dinghy pulled up beyond the high tide line. The open strand and both
  // directions of the walking loop remain clear.
  stop(174.27,197.08,1.102,1.84,5.66,'dinghy',()=>{
    pose(0,.169,0,0,()=>boatShape(0x30778b,false,true),-.018,-.096)
    for(const s of sides){
      tube([.113*s,.728,-1.947],[.361*s,.749,1.721],.031,0xb7754c,7)
      beam([.358*s,.749,1.665],[.363*s,.769,2.177],.043,.167,0xe4b276)
    }
    for(let j=0;j<5;j++)pose(-.293,.686+.043*j,-.667,0,()=>hoop(0,0,0,.196,.029,0xe0b683,null,12),PI*.5)
  })
}

// An open wooden trellis, with gaps to see the sky between the climbers.
function wisteriaWalk(){
  const p=routes[11].sample(61.8),h=heightAt(p.x,p.z)
  cell(p.x,p.z)
  pose(p.x,h,p.z,p.yaw,()=>{
    const wood=0x794e40
    for(const s of sides){
      for(const j of sides){
        const x=2.207*s,z=1.612*j,top=3.117+j*.207
        box(x,top*.5-.169,z,.155,top+.39,.148,wood)
        beam([x,top-.675,z],[x-.618*s,top-.074,z],.083,.102,wood)
        beam([x,top-.726,z],[x,top-.064,z-.596*j],.079,.118,wood)
        box(x,.092+j*.209,z,.257,.421,.257,0x7c7e81,WALL)
        const [u,v]=toXZ([x,0,z])
        obstacle(u,v,.276,.272,p.yaw,false,'wisteria post')
        pool(u,v,.803,.813,.571)
        for(let i=0;i<4;i++){
          const k=i*.807+j
          card(x+.092*s,top-.583-i*.492,z+.102*j,.668,.92,k,BUSH,0xb8d8ae,.118,.056)
        }
      }
      beam([2.207*s,2.858,-2.065],[2.207*s,3.389,2.065],.167,.143,WOOD)
      for(let j=-2;j<3;j++){
        const z=j*.808
        card(s*2.256,2.814+.13*z,z,1.097,range(.728,1.44),PI*.5,VINE,pick([0xd4e0f2,0xfde6ff,0xfff2f8]),.24,.079)
      }
    }
    for(let j=-3;j<=3;j++){
      const z=.552*j,y=3.221+.129*z
      box(0,y,z,5.396,.162,.114,wood)
      overhead(0,y-.081,z,5.396,.114)
      for(let i=-2;i<=2;i++){
        const x=1.03*i+range(-.147,.145)
        const k=range(0,PI)
        panel([x,y+.103,z],[.73,.066,0],[0,.06,.558],0xd5e2b4,BUSH,Y)
        if(abs(i)===2||j%3===0){
          const ht=range(.615,1.114)
          card(x,y+.226-ht*.5,z+.081,range(.997,1.323),ht,j%3===0?k*.2:k,VINE,pick([0xffeffc,0xe8ddff,0xe7ffff]),.191,.13)
        }
      }
      if(abs(j)===2){
        for(const x of [-1.424,-.419,.489,1.443]){
          const v=2.686+.128*z+.055*sin(3*j+x)
          tube([x,y-.039,z],[x,v+.195,z],.007,0x4f4650,4)
          windBell(x,v,z)
        }
      }
    }
  })
  pool(p.x,p.z,4.2,3.41,.49,false,p.yaw)
}
// Small cedar trellises at the gaps between plots. Keep the openings
// between them walkable and bed each plinth into the downhill corner.
function yards(){
  function fence(x,z,angle,width){
    const u=cos(angle),v=-sin(angle),n=ceil(width/1.3),step=width/n
    const point=k=>[x+(k-n*.5)*step*u,z+(k-n*.5)*step*v]
    for(let i=0;i<n;i++){
      const [a,b]=point(i+.5)
      if(doorstep(a,b,width/n*.55)||!away(a,b,.712)||roadDist(a,b)<2.18||!clearHomes(a,b,.329))continue
      const y=heightAt(a,b)
      cell(a,b,1)
      pose(a,y,b,angle,()=>{
        let foot=-.158
        for(const side of sides)for(let j=-3;j<=3;j++){
          const [x,,z]=world([j*(step+.009)/6,0,side*.106])
          foot=min(foot,heightAt(x,z)-y-.095)
        }
        box(0,(foot+.374)*.5,0,step+.009,.374-foot,.212,0xc4c1be,WALL,.722)
        for(const s of sides)box(0,.589+s*.187,0,step+.012,.066,.068,0x674342)
        for(let j=0;j<6;j++){
          const x=(j-2.5)*step/6
          box(x,.581,.035,.152,.579,.061,j%2?0xac7052:0xb77d5b,PLANKS)
        }
        box(0,.901,0,step+.008,.086,.153,0x744b3a)
        for(const s of sides)box(s*(step*.5-.049),.672,0,.088,.703,.129,WOOD)
        // Wooden troughs and climbers anchor the free-standing
        // panels without extending the wall across the gaps.
        for(const s of sides){
          box(0,.443,s*.13,step*.869,.149,.181,0xa25e46,PLANKS)
          box(0,.519,s*.131,step*.812,.017,.142,0x59413b)
          for(let j=-1;j<=1;j++){
            const p=hash(a+j,b+s),h=.363+p*.29
            const x=j*step*.264
            card(x,.489+h*.41,s*.16,.518,h,p*.49,BUSH,0xafcbaa,.041,s*.19)
            card(x,.515+h*.47,s*.213,.484,h*.971,.417-p,DAISY,0xffedc2,.067,s*.23)
          }
        }
      })
      low(obstacle(a,b,step,.187,angle,false,'garden wall'),y+.944,'wood')
      pool(a,b,step*1.2,.74,.41,false,angle)
    }
  }
  // Windows opening onto herb boxes, bamboo sun blinds and cedar screens.
  for(const [index,o] of houses.entries()){
    if(o.type!=='house'&&o.type!=='wharf')continue
    const w=o.w-.81,d=o.d-1.44
    for(const side of [1,2,3]){
      const kind=(index+side*2)%7
      if(kind>3)continue
      const angle=o.yaw+side*PI*.5
      const faceWidth=side===2?w:d
      const front=(side===2?d:w)*.5+.041
      const span=faceWidth*.45
      const x=o.x+sin(angle)*front,z=o.z+cos(angle)*front
      const half=side===2?.6165:.493,top=1.744+half
      if(!away(x+sin(angle)*.35,z+cos(angle)*.35,.169))continue
      cell(x,z,1)
      pose(x,o.y,z,angle,()=>{
        if(kind===0){
          const base=1.69-half
          for(const s of sides){
            const u=span*.368*s
            box(u,base-.257,.139,.064,.068,.394,IRON)
            beam([u,base-.456,-.058],[u,base-.266,.276],.054,.051,IRON)
          }
          box(0,base-.112,.223,span+.244,.244,.335,0x9c6250)
          box(0,base+.001,.224,span+.264,.061,.367,0xe0a480)
          box(0,base+.035,.228,span+.137,.014,.304,0x58463b)
          for(let j=-2;j<=2;j++){
            const u=span*j/5
            card(u,base+.182,.235,.814,.517,.013,BUSH,0x93bea2,.043,.121)
            card(u,base+.294,.291,.618,.512,.304,DAISY,0xffedbd,.104,.143)
          }
          const p=world([0,0,.21])
          low(obstacle(p[0],p[2],span+.226,.4,angle,false,'window box'),o.y+base+.042,'wood')
        }else if(kind===1){
          for(const s of sides)box(s*.433*span,top+.136,.099,.062,.068,.328,0x765345)
          beam([-span*.54,top+.136,.243],[span*.54,top+.136,.243],.088,.081,0x765345)
          detail(2,()=>{
            const len=side===3?span*.55:span*.927
            const dx=side===3?-.215*span:0
            const count=14+index%9
            for(let i=0;i<count;i++)box(dx,top+.074-i*.046,.242,len,.037,.029,i%2?0xd39d69:0xdcb481)
            for(const s of sides)box(dx+s*.365*len,top+.09-count*.023,.262,.026,count*.046,.016,0x6d5544)
            tube([dx-len*.507,top+.08-count*.046,.24],[dx+len*.507,top+.08-count*.046,.24],.041,0xa66d46,6)
          })
        }else if(kind===2){
          detail(2,()=>{
            for(const s of sides)for(const t of sides)box(s*.422*span,1.748+t*.534*half,.092,.057,.066,.279,0x7a5544)
            const n=round(span/.144)
            for(let j=0;j<=n;j++)box(span*(j/n-.5),1.748,.223,.035,half*2,.047,0x5a4139)
            for(const s of sides)box(0,1.748+.534*half*s,.237,span,.047,.042,0x7a5544)
          })
        }else{
          for(const s of sides){
            const c=index%2?0x628b87:0x915742
            const u=(.661*span)*s
            for(const t of sides)box(s*.552*span,1.744+t*half*.77,.036,.063,.07,.16,IRON)
            box(u,1.744,.124,span*.263,2*half+.129,.056,c)
            for(let i=0;i<10;i++)box(u,1.744+(i-4.5)*.191*half,.158,span*.223,.035,.032,tint(c,.694))
          }
        }
      })
    }
  }
  for(const [x,z,yaw,w] of [[133.1,34.14,.374,3.61],[123.9,36.43,.02,4.618],[114.9,46.59,-1.554,3.75],
    [94.942,57.426,.312,3.79],[74.59,101.53,-.22,3.24],[91.82,99.597,.22,3.691],
    [110.74,121.53,2.657,5.736],[122.324,123.503,.202,4.91],[143.142,132.68,-1.371,4.39],
    [96.011,160.092,1.1,3.39],[158.028,110.026,.236,4.628],[169.016,133.47,.02,3.98],
    [223.38,133.84,.178,5.41],[233.784,116.57,1.912,4.42],[253.27,136.76,-1.24,4.93],
    [240.865,103,-1.427,3.93],[202.36,62.47,-.378,4.68],[182.417,42.281,-.443,4.87]])fence(x,z,yaw,w)
}

// Two panels of glazed tiles under the railway, in the same atlas as the
// street lettering. No runtime network requests or separate decal materials.
function ceramicPanel(side){
  const tex=lettering('',side>0?'#fcefb7':'#f8ffff',side>0?'#ffcd90':'#67c2ce')
  const x=tex[1]*1024-2,y=tex[2]*1024-2,g=signCtx
  g.save();g.translate(x,y)
  g.beginPath();g.rect(0,0,256,64);g.clip()
  function shape(col,p){
    g.beginPath()
    for(const [a,b] of p)g.lineTo(a,b)
    g.closePath();g.fillStyle=col;g.fill()
  }
  function disk(x,y,r,c){
    g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
  }
  function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
  const ivory='#fff6d3',dark='#214a59',tomato='#ce5d44'
  const sun=side>0?164:88
  disk(sun,27,19,ivory)
  for(let k=0;k<19;k++){
    const x=256*hash(46,k),y=6+hash(76,k)*17
    rect(x,y,6+21*hash(47,k),.7+hash(78,k),ivory+'c0')
  }
  for(let j=0;j<3;j++){
    const pts=[[0,46]]
    for(let i=0;i<27;i++){
      const h=(.5+.5*cos(i*.226+.721*j))*(.46+hash(131+j,i)*.72)
      pts.push([i*10,39-13*h-6+j*3])
    }
    pts.push([258,49]);shape(['#92aca0','#477e78','#2b5e63'][j],pts)
  }
  rect(0,37,256,28,side>0?'#308b93':'#27738a')
  for(let i=0;i<170;i++){
    const a=hash(i,13)*256,b=38+hash(19,i)*26
    const spec=abs(a-sun)<5+(b-37)*.61
    rect(a,b,1+hash(i,5)*12,.52+hash(i,6)*.73,spec?ivory:'#8ddde2aa')
  }
  if(side>0){
    shape(dark,[[0,46],[40,45],[60,39],[96,44],[123,64],[0,64]])
    shape(ivory,[[62,42],[65,13],[74,13],[77,42]])
    shape(tomato,[[64.3,21],[74.6,21],[75.6,29],[63.5,29]])
    rect(64,9,11,7,dark);rect(66,10,7,4,ivory);rect(62,15,15,2,dark)
    shape(tomato,[[61,9],[69.5,3],[78,9]])
    rect(69,32,3,5,dark)
    shape(ivory,[[195,37],[200,27],[200,37]])
    shape(dark,[[193,38],[207,38],[204,41],[196,41]])
  }else{
    for(const [a,b,k] of [[175,51,1],[114,44,.53],[53,51,.31]]){
      const tri=p=>p.map(([u,v])=>[a+u*k,b+v*k])
      shape(ivory,tri([[-18,-3],[-2,-39],[-2,-3]]))
      shape('#ffe5a7',tri([[1,-3],[1,-32],[21,-3]]))
      shape(dark,tri([[-23,-1],[25,-1],[17,6],[-16,6]]))
      rect(a-11*k,b,18*k,2*k,tomato)
    }
  }
  for(const [u,v,r] of [[113,11,7],[124,18,4],[137,9,5],[202,22,3]]){
    shape(dark,[[u-r,v-1],[u-r*.48,v-1],[u,v+1],[u+r*.52,v-1],[u+r,v-1],[u,v+3]])
  }
  for(let i=0;i<16;i++)for(let j=0;j<4;j++){
    rect(16*i,16*j,16,16,hash(i,j)>.5?'#faebd315':'#0921490b')
    rect(16*i,16*j,.74,16,'#27374f82')
    rect(16*i,16*j,16,.67,'#f6f4e2af')
  }
  g.restore()
  return tex
}
function coastalUnderpass(){
  for(const s of sides){
    const x=99.8+s*3.138
    cell(x,165.71,1)
    pose(x,9.427,165.71,-s*PI*.5,()=>{
      box(0,1.327,.155,3.181,.933,.095,0xefe8d4)
      panel([0,1.327,.206],[1.522,0,0],[0,.393,0],WHITE,ceramicPanel(s),Z)
      for(const t of sides){
        box(0,1.327+t*.466,.174,3.298,.082,.137,0x45616a)
        box(t*1.617,1.327,.174,.079,.875,.137,0x45616a)
      }
      box(.28*s,2.005,.159,.729,.398,.133,0x394f5f)
      box(.28*s,2.005,.226,.562,.282,.073,0xffecb3,GLOW)
      for(const t of sides)box(.28*s+t*.178,2.005,.268,.018,.317,.023,0x566377)
      box(0,.014,.087,3.847,.954,.199,0x7c868d)
    })
  }
}

// Mesh builder shared by the wardrobe and the other walkers in the village.
// All looks share the same eye, hip, hand and sole positions. Local adapters
// use the village's own geometry, skin expression, jacket and limb routines.
function dressWalker(look,direction=0,greet=0,sway=0,blink=false,far=false,seated=0,stride=0,pitch=0,air=false,angling=false){
  const [skinID,hairShape,hairID,glasses,hat,jacket,coatID,lower,pantsID,shoes,bag]=look
  const color=(field,n)=>walkLooks.fields[field][2][n]
  const skin=color(0,skinID),hair=color(2,hairID),coat=color(6,coatID),pants=color(8,pantsID)
  const milk=0xffefd1,blue=0x243957,trim=coatID===6||coatID===5?blue:milk
  const leather=0x834d38,brass=0xffcd72,shoe=[0x724437,0xf7ebd4,0xbf4a3e,0x365657][shoes]
  const hip=seated?seated+.094:.77+.024*abs(stride),w=.213
  function head(){
    const job=['post','artist','flowers',hat>0&&hat<4?'artist':'reader','artist'][hairShape]
    residentHead({job,hair,top:trim},skin,far,blink)
    if(hairShape===3&&hat>0&&hat<4)oval(0,.015,-.213,.076,.078,.072,hair)
    if(hairShape===4){
      for(let i=0;i<9;i++){
        const a=i*TAU/9
        oval(.138*sin(a),.091+.023*cos(2*a),.14*cos(a),.071,.081,.079,hair,9,6)
      }
    }
    if(hairShape===1)for(const s of sides)oval(.154*s,-.025,-.024,.052,.145,.104,hair)
    if(!far&&glasses){
      const rim=glasses===1?0x352e42:0xd19954
      for(const side of sides){
        hoop(.067*side,-.018,.208,.054,.0058,rim,null,20)
        beam([side*.12,-.018,.208],[side*.164,.018,.03],.009,.009,rim)
      }
      box(0,-.017,.208,.029,.008,.008,rim)
    }
    if(hat){
      const job=['','shells','artist','post','music'][hat]
      streetHat({job,coat})
      if(hat===1)cyl(0,.162,0,.214,.043,coat,20)
      if(hat===2){
        oval(.034,.204,-.01,.223,.098,.221,0xa94649,18,8)
        cyl(.063,.302,-.02,.014,.022,0x793e43)
      }
      if(hat===4)for(const s of sides)oval(s*.214,0,0,.028,.059,.056,brass)
    }
  }
  function gear(){
    if(bag===1){
      const belt=0x61393a
      for(const side of sides)beam([-.149,.54,.097*side],[.145,.092,.184*side],.04,.022,belt)
      box(.148,.083,.189,.211,.164,.085,leather)
      box(.148,.112,.233,.212,.093,.016,0xa95f39)
      box(.148,.073,.245,.033,.034,.009,brass)
    }else if(bag===2){
      for(const side of sides)beam([side*.121,.524,.087],[side*.078,.245,.184],.019,.012,leather)
      box(0,.217,.186,.217,.142,.092,0x313848)
      box(0,.275,.186,.218,.043,.095,0xdbbe8f)
      box(-.033,.301,.176,.058,.03,.064,0x3c3846)
      tube([0,.214,.225],[0,.214,.259],.061,brass,14)
      tube([0,.214,.258],[0,.214,.273],.05,0x202737,14)
      oval(-.011,.227,.274,.013,.013,.004,0xb7d2d2)
    }else if(bag===3){
      const bagShade=0xba7139
      oval(0,.246,-.161,.192,.258,.116,bagShade,13,8)
      box(0,.229,-.188,.322,.357,.102,bagShade)
      box(0,.188,-.26,.266,.172,.064,leather)
      box(0,.241,-.291,.274,.062,.02,0xdd9b4d)
      box(0,.204,-.304,.04,.036,.013,brass)
      for(const side of sides){
        const x=.151*side
        beam([x,.52,.094],[x,.098,.113],.042,.044,leather)
        beam([x,.52,.103],[x,.486,-.21],.043,.043,leather)
        beam([x,.104,.12],[x,.128,-.142],.042,.04,leather)
        box(x,.35,.111,.048,.036,.024,brass)
      }
    }
  }
  pose(0,0,0,direction,()=>{
    for(const s of sides){
      const step=stride*s,up=seated?0:air?(s>0?.163:.058):max(0,step)*.077
      const foot=[s*.116,.098+up,seated?.432:.038*s+.245*step],knee=[s*.111,seated?hip:.394+up,.041+.017*s+(seated?.348:.095*step)]
      const shorts=lower===1,cuff=lower===3
      tube(foot,knee,cuff||shorts?.063:.082,cuff||shorts?skin:pants,10,cuff?.071:.084)
      tube(knee,[s*.111,hip,0],.092,pants,10,.111)
      if(!shorts)oval(...knee,.093,.083,.093,pants,10,6)
      if(shorts||cuff){
        tube(foot,mix(foot,knee,.36),.069,milk,10,.074)
        if(cuff){
          tube(mix(foot,knee,.49),knee,.088,pants,10,.091)
          tube(mix(foot,knee,.45),mix(foot,knee,.61),.094,tint(pants,1.28),10)
        }
      }
      const [x,,z]=foot
      oval(x,.059+up,z+.04,.087,.059,.151,shoes===0?0x422e39:milk,12,5)
      oval(x,.083+up,z+.034,.086,.066,.143,shoe,12,5)
      if(shoes===3)cyl(x,.199+up,z,.091,.222,shoe,10,.097)
      else if(!far&&shoes!==0)for(const j of [0,1])box(x,.144+up-.01*j,z+.051+j*.03,.089,.009,.014,shoes===2?milk:0xd5b496)
    }
    if(lower===2&&seated){
      oval(0,hip,.184,.235,.113,.302,pants,14,7)
      cyl(0,hip-.101,.397,.218,.278,pants,16,.19)
    }else if(lower===2){
      cyl(0,hip-.197,0,.27,.556,pants,20,.188)
      cyl(0,hip-.432,0,.27,.025,trim,20,.267)
    }
    pose(0,hip,0,0,()=>{
      if(jacket===0)residentCoat({job:'walk',coat,top:trim},w,skin,far)
      else{
        oval(0,.266,0,w,.335,.152,coat,14,9)
        cyl(0,.135,0,.176,.299,coat,14,.151)
        cyl(0,.562,0,.074,.16,skin,10)
      }
      if(!far){
        const gold=coatID===2?0x654530:brass
        if(jacket===0||jacket===2){
          for(let i=0;i<4;i++){
            const y=.11+.084*i
            oval(.008,y,y<.2?.177:.154,.012,.013,.009,gold,8,4)
          }
          if(jacket===2){
            for(const side of sides)beam([side*.122,.511,.073],[side*.047,.424,.142],.074,.023,trim)
            box(.104,.345,.137,.082,.023,.024,trim)
          }
        }else if(jacket===1){
          for(const side of sides){
            beam([side*.147,.518,.073],[0,.344,.17],.08,.048,trim)
            beam([side*.148,.517,.102],[0,.346,.197],.015,.014,coat)
          }
          box(0,.331,.18,.064,.049,.05,0xc14e46)
          beam([0,.33,.177],[-.047,.205,.197],.044,.02,0xc14e46)
          box(0,.435,-.115,.318,.167,.064,trim)
          box(0,.381,-.15,.303,.016,.014,coat)
          for(const y of [.016,.059])cyl(0,y,0,.179,.019,trim,14)
        }else{
          oval(0,.49,-.09,.208,.124,.176,tint(coat,.8),14,8)
          oval(0,.148,.136,.139,.082,.045,tint(coat,.87),12,6)
          for(const side of sides)beam([.044*side,.52,.084],[side*.049,.313,.163],.012,.012,trim)
        }
        gear()
      }
      for(const s of sides){
        const rise=s>0?greet:0
        const shoulder=[s*.17,.469,0]
        const elbow=[s*(.266+.12*rise),.216+.192*rise,.064+.12*rise]
        const hand=[s*(.29+.094*rise+.061*sway*rise),.016+.639*rise,.131+.173*rise]
        if(!rise){
          if(seated){elbow[0]=s*.231;elbow[2]=.139;hand[0]=s*.154;hand[1]=.112;hand[2]=.321}
          else{elbow[2]-=s*stride*.122;hand[2]-=s*stride*.244;hand[1]+=.08*abs(stride)}
          if(air){hand[0]+=s*.157;hand[1]+=.126}
          if(angling){hand[0]=.223;hand[2]=.30;hand[1]=.226}
        }
        const long=jacket===0||jacket===3
        if(long)residentArm(shoulder,elbow,hand,coat,skin,true)
        if(!long){
          const cuff=mix(shoulder,elbow,.72)
          tube(mix(shoulder,elbow,.54),elbow,.073,skin,10,.061)
          oval(...elbow,.062,.062,.061,skin,10,6)
          tube(elbow,hand,.061,skin,10,.047)
          oval(...hand,.055,.058,.058,skin)
          tube(shoulder,cuff,.103,coat,11,.1)
          oval(...shoulder,.105,.102,.103,coat,11,7)
          tube(mix(shoulder,cuff,.86),cuff,.101,trim,11,.101)
        }else{
          const end=mix(elbow,hand,.65)
          tube(mix(elbow,hand,.49),end,.079,trim,9,.072)
        }
        if(rise>.05){
          oval(...hand,.061,.078,.038,skin,10,6)
          for(let j=0;j<4;j++){
            const dx=(j-1.5)*.028
            tube([hand[0]+dx,hand[1]+.031,hand[2]],[hand[0]+dx*1.36,hand[1]+.112-.012*abs(j-1.5),hand[2]],.014,skin,7,.012)
          }
          tube([hand[0]-.024,hand[1],hand[2]],[hand[0]-.093,hand[1]+.047,hand[2]],.019,skin,8,.016)
        }
      }
      pose(0,.735,.051,-.075*greet,head,-.028*greet-pitch,.07*greet)
    })
  })
}

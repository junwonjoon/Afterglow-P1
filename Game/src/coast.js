// Fixed fields only. Never merge arbitrary network properties into a model.
// Fast group motion and slower world snapshots have independent sequence clocks.
function sharedScene(s,driver,setDriver,boatState,applyBoat){
  let revision=0,latest=0,targets=[]
  const numbers=(model,keys)=>keys.map(k=>rounded(model[k]||0))
  const folkKeys=['x','z','yaw','step','walk','pause','bow','turn','tilt','last','when']
  const catKeys=['x','y','z','yaw','step','walk','rest','nap','stretch','petAt','look']
  const skyKeys=['cloud','rain','mist','fire','wet']
  const leapKeys=['x','z','d','ux','uz','angle','h','span','speed','scale','t']
  const sceneKeys=['departed','answerTime','starTime']
  const players=()=>[actors.neighbour,...actors.folk]
  function snapshot(){
    const tr=actors.train,b=pastimes.box,q=actors.scenes
    return {
      revision:++revision,age:rounded(game.age),tide:rounded(game.tide),clock:rounded(game.clock),
      fixed:game.fixed,mode:weather.mode,forecast:prefs.weather,wet:weather.doused,sky:numbers(weather,skyKeys),
      train:[tr.delay,tr.pace,Number(tr.yielding)].map(rounded),ferry:rounded(ferry.time),
      folk:players().map(p=>numbers(p,folkKeys)),cats:actors.cats.map(p=>numbers(p,catKeys)),
      boat:boatState(),driver:driver(),leap:pod.jump?numbers(pod.jump,leapKeys):null,
      doors:visitorRooms.map(r=>[r.target,rounded(r.open),r.page]),flowers:prefs.flowers,
      box:[Number(b.playing),rounded(b.t),b.note,rounded(b.angle)],
      tea:teaVisit?.order&&game.age-teaTime<18?[rounded(teaTime),Number(teaVisit.inside),teaVisit.cup,...teaVisit.order,...teaVisit.sips.map(rounded)]:null,
      coast:numbers(q,sceneKeys),star:q.star.map(rounded)
    }
  }
  function valid(data){
    const rows=(array,n,cols)=>Array.isArray(array)&&array.length===n&&array.every(row=>finiteRow(row,cols))
    const validWeather=k=>typeof k==='string'&&Object.hasOwn(forecasts,k)
    return data&&Number.isSafeInteger(data.revision)&&data.revision>latest&&
      [data.clock,data.age,data.tide,data.ferry].every(x=>companionNumber(x)&&x>=0)&&data.clock<=2400&&
      typeof data.fixed==='boolean'&&typeof data.wet==='boolean'&&validWeather(data.mode)&&
      (data.forecast==='auto'||validWeather(data.forecast))&&finiteRow(data.sky,5)&&data.sky.every(x=>x>=0&&x<=1)&&
      rows(data.folk,players().length,folkKeys.length)&&rows(data.cats,actors.cats.length,catKeys.length)&&
      [...data.folk,...data.cats].every(row=>row.slice(0,3).every(n=>abs(n)<1000))&&
      finiteRow(data.train,3)&&data.train[0]>=0&&data.train[0]<=data.age+1&&data.train[1]>=0&&data.train[1]<=1&&
      rows(data.doors,visitorRooms.length,3)&&data.doors.every(([target,f,page],i)=>[0,1].includes(target)&&
        f>=0&&f<=1&&Number.isInteger(page)&&page>=0&&page<(visitorRooms[i].pictures?.length||1))&&
      (data.driver===null||RoomRules.memberId(data.driver))&&finiteRow(data.boat,9)&&
      (data.leap===null||finiteRow(data.leap,leapKeys.length)&&data.leap[7]>.1&&data.leap[7]<2)&&
      finiteRow(data.box,4)&&data.box[1]>=0&&Number.isInteger(data.box[2])&&data.box[2]>=0&&data.box[2]<=boxTune.length&&
      Number.isInteger(data.flowers)&&data.flowers>=0&&data.flowers<bouquets.length&&
      (data.tea===null||finiteRow(data.tea,11)&&[0,1].includes(data.tea[1])&&data.tea[2]>=0&&
        data.tea.slice(2,7).every(n=>Number.isInteger(n)&&n>=-1&&n<cups.length))&&
      finiteRow(data.coast,3)&&finiteRow(data.star,4)
  }
  function restore(data,first=false){
    if(s.host||!valid(data))return false
    latest=data.revision
    const jump=first||abs(game.age-data.age)>.75
    const drift=jump?0:clamp(game.age-data.age,0,.085)
    game.age=data.age+drift;game.tide=data.tide+drift
    game.fixed=data.fixed;game.clock=(data.clock+(data.fixed?0:drift))%2400
    weather.mode=data.mode;weather.transition=null;weather.doused=data.wet
    prefs.weather=data.forecast
    skyKeys.forEach((k,i)=>{weather[k]=data.sky[i]})
    if(game.phase==='menu'&&$('atlas').hidden){$('weather').value=prefs.weather;showTime()}
    const train=actors.train
    train.delay=data.train[0]+drift*(1-data.train[1]);train.pace=data.train[1];train.yielding=!!data.train[2]
    trainJourney(game.age-train.delay,train);train.speed*=train.pace
    ferry.time=data.ferry;ferry.pos=ferryPose(ferry.time)
    const me=driver()===s.myId&&game.sailing
    if(!me){setDriver(data.driver);applyBoat(data.boat)}
    data.doors.forEach(([target,f,page],i)=>{
      const r=visitorRooms[i]
      r.page=page;r.target=target
      if(!target&&inThreshold(r))r.target=1
      else if(jump||abs(f-r.open)>.22){r.open=f;slidePanels(r)}
    })
    prefs.flowers=data.flowers
    if(data.tea){
      const [time,inside,cup]=data.tea
      if(time!==teaTime)sharedTea(!!inside,cup,time)
      teaVisit.order=data.tea.slice(3,7)
      teaVisit.sips=data.tea.slice(7)
    }
    const b=pastimes.box,[playing,t,note,angle]=data.box
    if(b.playing&&!playing)stopMusicBox()
    if(playing&&!b.playing){b.t=t;b.note=note;b.playing=true}
    if((jump||abs(b.t-t)>.4)&&playing){b.t=t;b.note=note}
    b.angle=angle
    if(data.leap){
      const entry=Object.fromEntries(leapKeys.map((k,i)=>[k,data.leap[i]]))
      if(!pod.jump||abs(entry.x-pod.jump.x)>.03){
        startLeap(entry)
        pod.jump.entry=entry.t>=-entry.span;pod.jump.exit=entry.t>=entry.span-.118
      }
      pod.jump.t=entry.t
    }else pod.jump=null
    const scenes=actors.scenes
    sceneKeys.forEach((k,i)=>{scenes[k]=data.coast[i]})
    scenes.star=data.star
    targets=[]
    function assign(models,rows,keys){
      models.forEach((p,j)=>{
        if(p.job==='tea'&&teaVisit&&!!p.home===teaVisit.inside&&game.age-teaTime<6.23)return
        const target=rows[j]
        const snap=jump||abs(p.x-target[0])>1.8
        keys.forEach((key,i)=>{
          if(snap||['step','petAt','last','when'].includes(key))p[key]=target[i]
          else targets.push({p,key,to:target[i]})
        })
      })
    }
    assign(actors.cats,data.cats,catKeys)
    assign(players(),data.folk,folkKeys)
    return true
  }
  function follow(dt){
    if(s.host)return
    const f=1-exp(-dt*15)
    for(const {p,key,to} of targets){
      const from=p[key]||0
      p[key]=key==='yaw'?from+wrap(to-from)*f:lerp(from,to,f)
    }
  }
  return {snapshot,restore,follow,valid}
}

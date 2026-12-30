function resize(){
  const ratio=innerWidth/innerHeight
  const limit=prefs.quality==='eco'?1024:prefs.quality==='high'?2560:1920
  const w=min(limit,innerWidth*min(devicePixelRatio,1.5))*perf.scale
  canvas.width=round(w);canvas.height=round(w/ratio)
}
async function init(){
  const start=wallClock()
  loadStay();localizePage()
  if(!game.visited)game.tide=15
  gl=canvas.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:false,powerPreference:'high-performance'})
  if(!gl)throw Error(tr('graphics'))
  const [imgs,model]=await Promise.all([imageAssets(),cottageData()])
  generateLand()
  village(model)
  meshLand()
  verifySavedSeat()
  if(game.trip)game.voyage=null
  residents()
  resize()
  renderer=setupRenderer(imgs)
  game.phase='title'
  bindControls()
  settingsValues()
  updateTitle()
  game.ready=true
  closet.bind();bindLobby()
  $('together').hidden=false
  if(location.hash==='#studio'){
    window.studio={mapPoint,closet,benchSlots,game,eye,signCanvas,soundPath,gullPosition,brushes,brushing,platformAt,pod,beginSeaWatch,seaWindow,leapPosition,startLeap,approaches,laneValue,soundState:()=>audio?.live,soundMix:()=>audio?.channels,cardAudio:()=>audio?.cardStream(),gait,camera,surfaceAt,treadAt,stairCells,supportAt,footprints,footWater,settleStride,jump,prefs,perf,fields,canvas,seats,houses,poles,cables,lights,obstacles,routes,places,renderer,gl,
      skiff,BERTHS,Mesh,buildInto,transit,SKIFF_ID,HELM_Z,BOAT_SEATS,hullClear,castAfloat,dockApproach,boatLevel,visitorRooms,roomAt,updateRooms,actors,advance,held,TRAIN_PERIOD,FIRST_STOP,trainJourney,platformWait,trainSeat,onTrainLane,trackFloor,trackZ,NOSE,TRAIN_STOP,railLevel,followCarriage,openDoors,onSill,carDoors,uphill,downhill,
      pastimes,stonePosition,castLine,cancelFishing,fishingRig,fishRing,updateFishing,move,interaction,refreshHud,stand,sit,openMenu,resumeGame,remember,updateLife,resolve,hasClearance,heightAt,canWalk,roadDist,resize,readyIn:wallClock()-start,
      tea:()=>teaVisit,sipping,shrineBell,localizePage,weather,selectWeather,villageScenes,swallowFlight,advanceWeather,rainFloor,camp,stillness,beginStillness,waterAt,shell,
      photo(x,z,yaw,pitch=-7,t=960,h=1.6,y){
        game.clock=t
        Object.assign(eye,{x,z,yaw:yaw*RAD,pitch:pitch*RAD,y:y??(heightAt(x,z)+h)})
        renderer.draw()
        return canvas.toDataURL('image/png')
      }}
  }
}
$('retry').onclick=()=>location.reload()
init().catch(fail)

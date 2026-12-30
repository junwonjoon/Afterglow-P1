// The default language is independent of the operating system. Keep IDs
// stable: changing the words never resets the camera or a saved encounter.
const copy={
  title:['The Road to the Sea','바다로 가는 길'],
  places:[
    ['Hilltop Lookout','Hydrangea Steps','Little Shrine','Village Square','Seaside Station','Sandy Beach','Little Harbour','Lighthouse Bench','Dusk Alley','Windy Hill'],
    ['언덕 전망대','수국 계단','작은 신사','마을 광장','해안역','모래사장','작은 항구','등대 벤치','저녁 골목','바람 언덕']
  ],
  phases:[
    ['Late afternoon','Golden hour','Blue hour','Starlight','Morning light'],
    ['늦은 오후','금빛 해넘이','푸른 저녁','별밤','아침빛']
  ],
  loading:['Waking the village…','마을을 불러오는 중…'],
  begin:['Walk solo','혼자 걷기'],continue:['Continue','이어서 걷기'],
  mute:['Mute sound','소리 끄기'],unmute:['Unmute sound','소리 켜기'],
  hillStation:['Hilltop Station','언덕역'],trainName:['Coastal Line','바닷길 전철'],
  board:['Walk aboard','걸어서 탑승'],alight:['Walk out to the platform','승강장으로 걸어서 내리기'],
  clearDoor:['Step inside or back onto the platform','객실이나 승강장 쪽으로 한 걸음 더 이동하세요'],
  resumeRide:['Continue ride','전철에서 이어가기'],nextStop:['Next stop · ','다음 역 · '],
  windMusicBox:['Wind the music box','오르골 감기'],stopMusicBox:['Stop the music box','오르골 멈추기'],
  seaFlowers:['Arrange blue hydrangeas','푸른 수국 꽂기'],sunFlowers:['Arrange white daisies','하얀 데이지 꽂기'],
  pinkFlowers:['Arrange pink cosmos','분홍 코스모스 꽂기'],skipStone:['Skip a stone','물수제비 뜨기'],
  sit:['Sit down','앉기'],stand:['Stand up','일어서기'],
  due:['Train in ','열차 도착까지 '],depart:['Departs in ','출발까지 '],seconds:['s','초'],
  waiting:['The train is waiting for the track to clear','선로가 비기를 기다리고 있어요'],
  pet:['Pet the cat','쓰다듬기'],greet:['Wave hello','손 흔들기'],
  teahouse:['Evening Tea','저녁 찻집'],studio:['Hydrangea Studio','수국 화실'],
  openTea:['Open the teahouse','찻집 문 열기'],openStudio:['Visit the open studio','이웃의 열린 화실 방문하기'],
  closeDoor:['Slide door shut','미닫이문 닫기'],openDoor:['Slide door open','미닫이문 열기'],
  nextPainting:['Turn the sketchbook page','스케치북 넘기기'],
  bell:['Ring the bell','방울 울리기'],tea:['Have some tea','차 한 잔'],
  chooseCup:['Change cup','잔 바꾸기'],celadonCup:['Celadon','청자 잔'],
  plumCup:['Plum blossom','매화 잔'],seaCup:['Blue waves','푸른 물결 잔'],
  cast:['Cast a line','낚싯줄 던지기'],reel:['Pull back','줄 거두기'],
  sail:['Take the boat','배 타기'],moor:['Tie up and step ashore','배를 매고 잔교로 내리기'],
  passage:['Join the boat','함께 배 타기'],ashore:['Step onto the pier','잔교로 내리기'],
  aboard:['Riding along','배에 함께 탔어요'],takeHelm:['Take the helm','운전대 잡기'],
  boatIcon:['Boat · yellow landings','배 · 노란 접안 지점'],
  bayName:['Evening Bay','저녁빛 만'],returnBoat:['Continue by boat','배에서 이어가기'],
  steer:['Steer','방향'],throttle:['Ahead / astern','전진 · 후진'],slowBoat:['Slow down to moor','속도를 줄여 접안하기'],
  swim:['Swim','수영'],swimFast:['Swim faster','빠르게 수영'],
  openSea:['Open sea','먼바다'],swimOut:['Go for a swim','물에 뛰어들기'],
  ladder:['Climb the ladder','사다리로 올라가기'],reboard:['Climb aboard','배에 올라타기'],
  returnWithBoat:['Return with the boat to the last landing','배와 함께 마지막 잔교로 돌아가기'],
  resumeSwim:['Continue swimming','수영 이어가기'],returnPier:['Return to the pier','잔교로 돌아가기'],
  chartPier:['Fishing pier','낚시 잔교'],chartBoat:['Your boat','내 배'],chartMap:['Chart','해도'],
  faceWater:['Look towards open water to fish','탁 트인 바다를 보고 낚시하기'],
  horseMackerel:['A golden horse mackerel','금빛 전갱이'],
  watchFloat:['Watch the float','찌를 지켜보세요'],
  bite:['A bite! Reel in','입질이 왔어요 · 줄 감기'],
  mackerel:['A young mackerel','어린 고등어'],bream:['A little sea bream','작은 참돔'],
  fishingPier:['Fishing Pier','낚시 잔교'],
  byFire:['Sit by the fire','모닥불 앞에 앉기'],
  rekindle:['Relight the campfire','모닥불 다시 피우기'],
  fireRain:['Wait for the rain to stop','비가 그치면 불을 피울 수 있어요'],
  look:['Move the mouse to look around','마우스로 둘러보기'],
  drag:['Drag to look around','마우스를 끌어 둘러보기'],
  menu:['Time & settings','시간과 설정'],pause:['A quiet moment','잠시 쉬어가기'],
  settings:['Settings','설정'],done:['Done','완료'],
  resume:['Back to the walk','산책으로 돌아가기'],cancel:['Cancel preview','미리 보기 취소'],
  saved:['Your view, light and last seat or ride are saved here.','쉬던 자리나 타던 배와 전철, 시선과 빛이 이곳에 저장돼요.'],
  noStorage:['You can still walk, but this browser can’t save your place or settings.','이 브라우저에서는 자리와 설정이 저장되지 않아요. 산책은 계속할 수 있어요.'],
  preview:['Previewing this light.','선택한 빛을 미리 보고 있어요.'],
  fixed:['The light is still.','지금 이 빛에 머물고 있어요.'],
  flowing:['A full cycle takes 40 minutes.','40분 동안 풍경의 빛이 한 바퀴 흘러요.'],
  held:['The light will stay like this','이 빛에 머물러요'],
  released:['Time is moving again','다시 시간이 흘러요'],
  snapped:['Photo captured','풍경을 사진으로 담았어요'],
  soundCard:['Sound postcard','소리 엽서'],
  photoWithSound:['Photo saved. Press O to capture six seconds of wind and waves.','사진을 저장했어요. O로 바람과 파도 소리를 6초간 담을 수 있어요.'],
  makingCard:['Listening to the wind and waves…','바람과 파도 소리를 담고 있어요…'],
  cardSaved:['Sound postcard captured','소리 엽서를 만들었어요'],
  cardFallback:['Saved a photo without sound','소리 없이 사진을 저장했어요'],
  photoError:['Couldn’t save the photo.','사진을 저장할 수 없어요.'],
  walk:['Walk','산책'],
  graphics:['Turn on graphics acceleration in a browser that supports WebGL 2.','WebGL 2를 지원하는 브라우저에서 그래픽 가속을 켜 주세요.'],
  graphicsLost:['The graphics connection was lost. Reopen to return to your last seat.','그래픽 연결이 끊겼어요. 다시 열면 마지막 쉼터에서 시작할 수 있어요.'],
  data:['Couldn’t read the cottage. Check that the game file is complete.','수국집을 읽을 수 없어요. 저장된 게임 파일이 온전한지 확인해 주세요.'],
  decode:['Please open the game in a browser with built-in gzip support.','게임을 열려면 압축을 풀 수 있는 최신 브라우저가 필요해요.']
}
const tr=key=>copy[key][prefs.language==='ko'?1:0]
// In-world lettering is a separate choice from menu and map language.
const signText={
  stepsRight:{ja:'紫陽花坂  →',en:'Steps  →',ko:'수국 계단  →'},
  lookout:{ja:'←  展望台',en:'←  Lookout',ko:'←  전망대'},
  shrine:{ja:'←  神社',en:'←  Shrine',ko:'←  작은 신사'},
  squareRight:{ja:'広場  →',en:'Square  →',ko:'광장  →'},
  stepsLeft:{ja:'←  紫陽花坂',en:'←  Steps',ko:'←  수국 계단'},
  stationDown:{ja:'海岸駅  ↓',en:'Station  ↓',ko:'해안역  ↓'},
  hill:{ja:'↑  風の丘',en:'↑  Windy Hill',ko:'↑  바람 언덕'},
  hillStation:{ja:'見晴台駅',en:'Hilltop Station',ko:'언덕역'},
  hillLeft:{ja:'← 見晴台駅',en:'← Hilltop',ko:'← 언덕역'},
  station:{ja:'海 岸 駅',en:'Seaside Station',ko:'해 안 역'},
  beachDown:{ja:'↓  砂浜',en:'↓  Beach',ko:'↓  모래사장'},
  squareUp:{ja:'↑  村の広場',en:'↑  Square',ko:'↑  마을 광장'},
  lightRight:{ja:'灯台  →',en:'Lighthouse  →',ko:'등대  →'},
  beachLeft:{ja:'←  砂浜',en:'←  Beach',ko:'←  해변'},
  alley:{ja:'夕暮れ小路  →',en:'Dusk Alley  →',ko:'저녁 골목  →'},
  lightLeft:{ja:'←  灯台',en:'←  Lighthouse',ko:'←  등대'},
  boats:{ja:'貸しボート',en:'Boat landing',ko:'나룻배'},
  fishingPier:{ja:'釣り場',en:'Fishing',ko:'낚시터'},
  studio:{ja:'紫陽花のアトリエ',en:'Open studio',ko:'열린 수국 화실'},
  tea:{ja:'夕 凪 茶 屋',en:'Evening Tea',ko:'저녁 찻집'},
  fruit:{ja:'み か ん',en:'Mandarins',ko:'감 귤'},
  ticket:{ja:'き っ ぷ',en:'Tickets',ko:'매 표 소'}
}
function localizePage(){
  const ko=prefs.language==='ko'
  document.documentElement.lang=prefs.language
  document.title='Afterglow Together · '+tr('title')
  // Translate leaf elements only, preserving focus, handlers and slider values.
  for(const node of document.querySelectorAll('[data-ko]')){
    node.dataset.en??=node.textContent
    node.textContent=ko?node.dataset.ko:node.dataset.en
  }
  for(const node of document.querySelectorAll('[data-aria-ko]')){
    node.dataset.ariaEn??=node.getAttribute('aria-label')
    node.setAttribute('aria-label',ko?node.dataset.ariaKo:node.dataset.ariaEn)
  }
  for(const button of document.querySelectorAll('[data-tooltip]')){
    button.title=button.getAttribute('aria-label')+button.dataset.tooltip
  }
  if(game.phase==='loading')$('status').textContent=tr('loading')
  $('startText').textContent=tr(startLabel())
  $('locationText').textContent=game.place<0?'':placeLabel(game.place)
  $('language').value=prefs.language
  paper=null
  $('signs').value=prefs.signs
}

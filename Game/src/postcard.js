// An optional six-second still with only the game's wind and water bus.
// No device input, upload or retained gallery. P always saves a plain PNG.
let cardJob=null
function saveView(blob,extension){
  const url=URL.createObjectURL(blob),a=document.createElement('a')
  const k=locationAt(eye.x,eye.z,1000)
  a.href=url
  a.download=tr('title')+' - '+(k<0?tr('walk'):placeLabel(k))+' - '+
    new Date().toISOString().slice(0,19).replaceAll(':','-')+'.'+extension
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),18000)
}
function picture(){
  renderer.draw(true)
  canvas.toBlob(blob=>{
    if(!blob){message('photoError');return}
    saveView(blob,'png')
    message(game.seat&&canMakeCard()?'photoWithSound':'snapped',3.8)
  },'image/png')
}
function canMakeCard(){
  return !!(audio&&!quiet&&prefs.ambient&&window.MediaRecorder&&canvas.captureStream&&audio.cardStream)
}
function stopCard(){
  if(cardJob)cardJob.cancel()
}
function postcard(){
  if(!game.seat||cardJob)return
  if(!canMakeCard()){picture();return}
  const still=document.createElement('canvas')
  const ratio=min(1600/canvas.width,1)
  still.width=round(canvas.width*ratio/2)*2
  still.height=round(canvas.height*ratio/2)*2
  const paper=still.getContext('2d',{alpha:false})
  renderer.draw(true)
  paper.drawImage(canvas,0,0,still.width,still.height)
  let sound,film,record,redraw,stop,closed=false
  function release(){
    clearInterval(redraw);clearTimeout(stop)
    sound?.close()
    film?.getTracks().forEach(track=>track.stop())
    cardJob=null
  }
  function finish(movie,ext,cancel=false){
    if(closed)return
    closed=true;release()
    if(cancel)return
    if(movie?.size){saveView(movie,ext);message('cardSaved')}
    else still.toBlob(blob=>{
      if(blob)saveView(blob,'png')
      message(blob?'cardFallback':'photoError')
    })
  }
  try{
    const mimeType=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/mp4','video/webm'].find(v=>MediaRecorder.isTypeSupported(v))
    if(!mimeType){finish();return}
    sound=audio.cardStream()
    // Always copy the immutable snapshot. Do not feed the previous video
    // frame back into the canvas or sample the live world a second time.
    const screen=document.createElement('canvas')
    screen.width=still.width;screen.height=still.height
    const output=screen.getContext('2d',{alpha:false})
    const frame=()=>output.drawImage(still,0,0)
    film=screen.captureStream(4)
    film.addTrack(sound.track)
    const pieces=[]
    record=new MediaRecorder(film,{mimeType,videoBitsPerSecond:max(3800000,still.width*still.height*8),audioBitsPerSecond:128000})
    record.ondataavailable=e=>{if(e.data.size)pieces.push(e.data)}
    record.onerror=()=>finish()
    record.onstop=()=>finish(new Blob(pieces,{type:mimeType}),mimeType.startsWith('video/mp4')?'mp4':'webm')
    record.start()
    cardJob={cancel(){
      if(record.state!=='inactive')record.stop()
      finish(null,null,true)
    }}
    // A new frame keeps still-image encoders alive without recording the
    // moving world or its interface.
    frame()
    redraw=setInterval(frame,250)
    stop=setTimeout(()=>{if(record.state==='recording')record.stop()},6000)
    message('makingCard',6)
  }catch{finish()}
}

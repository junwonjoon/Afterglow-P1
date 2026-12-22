// Take the first in-game view without overlays. Run after building the
// world, then rebuild to embed the photo. No copy of the game is edited.
'use strict'
const {run}=require('../tests/studio.cjs')
const path=require('node:path'),fs=require('node:fs'),sharp=require('sharp')
const width=2560,height=1440

run(async page=>{
  const data=await page.evaluate(()=>{
    const {prefs,game,canvas,resize,selectWeather,updateLife,renderer}=studio
    Object.assign(prefs,{quality:'high',drag:true,ambient:0,steps:0,music:0})
    resize()
    selectWeather('clear',true)
    game.tide=15
    document.getElementById('start').click()
    updateLife(0)
    renderer.draw()
    if(studio.gl.getError()!==0)throw Error('Cannot photograph this view')
    return canvas.toDataURL()
  })
  const image=sharp(Buffer.from(data.split(',')[1],'base64'))
  const info=await image.metadata()
  if(info.width!==width||info.height!==height)throw Error('Unexpected photograph size')
  const photo=await image.removeAlpha().webp({quality:93,effort:6,smartSubsample:true}).toBuffer()
  const target=path.resolve(__dirname,'../art/cover.webp')
  fs.writeFileSync(target,photo)
  console.log('Hilltop Lookout',width,height,photo.length,'bytes')
},{viewport:{width,height}}).catch(e=>{console.error(e);process.exitCode=1})

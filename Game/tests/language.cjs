// A Korean browser should still open an English menu with Japanese signs.
// Sign textures and menu language must be independent in both directions.
const {run}=require('./studio.cjs'),assert=require('node:assert/strict')
run(async(page,shot)=>{
  const choose=(id,lang)=>page.locator(id).selectOption(lang)
  const click=id=>page.locator(id).click()
  const signs=()=>page.evaluate(()=>{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=1024
    const g=canvas.getContext('2d',{willReadFrequently:true})
    g.drawImage(studio.signCanvas,0,0)
    const tiles=[]
    for(let i=0;i<64;i++){
      const p=g.getImageData(i%4*256,Math.floor(i/4)*64,256,64).data
      if(!p[3])continue
      let hash=1
      for(let j=0;j<p.length;j++)hash=Math.imul(hash^p[j],16777619)
      tiles.push(hash)
    }
    return tiles
  })
  const state=()=>page.evaluate(()=>({
    lang:document.documentElement.lang,signs:studio.prefs.signs,
    place:studio.places[0].name,title:document.title,preview:studio.game.preview,
    clock:studio.game.clock,fixed:studio.game.fixed
  }))
  const menus=async()=>{
    const sizes=[[1280,720],[1366,768],[1440,900],[1152,700],[1024,600],[1088,612],[1920,1080],
      [1440,816],[1536,864],[1600,921],[1920,1081],[1920,1200]]
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height})
      for(const id of ['time','help','options']){
        await click('[data-tab='+id+']')
        const flow=await page.evaluate(()=>{
          const el=document.querySelector('aside')
          return {over:el.scrollHeight-el.clientHeight,wide:el.scrollWidth-el.clientWidth}
        })
        assert(flow.over<=1&&flow.wide<=1,'overflow '+JSON.stringify({width,height,id,flow,lang:(await state()).lang}))
      }
    }
    await page.setViewportSize({width:1280,height:720})
  }
  const ja=await signs()
  // Two murals and five paintings share the atlas with 23 text panels.
  assert.equal(ja.length,30)
  let info=await state()
  assert.equal(info.lang,'en');assert.equal(info.place,'Hilltop Lookout')
  assert.equal(info.signs,'ja')
  await page.waitForTimeout(1750);await shot('coverEN')
  await click('#titleSettings')
  await choose('#language','ko')
  info=await state()
  assert.equal(info.lang,'ko');assert.equal(info.place,'언덕 전망대')
  assert(info.title.includes('바다로 가는 길'))
  assert.deepEqual(await signs(),ja)
  await page.waitForTimeout(260);await shot('settingsKO')
  await choose('#signs','en')
  const en=await signs()
  assert.equal(en.length,ja.length)
  assert.equal(en.filter((v,i)=>v!==ja[i]).length,23)
  await choose('#signs','ko')
  const ko=await signs()
  assert.equal(ko.length,en.length)
  assert.equal(ko.filter((v,i)=>v!==en[i]&&v!==ja[i]).length,23)
  assert.equal(ko.filter((v,i)=>v===en[i]&&v===ja[i]).length,7)
  await choose('#signs','ja');assert.deepEqual(await signs(),ja)
  await click('#walkOptions summary')
  await page.locator('#drag').check()
  await click('#resume')
  assert.equal(await page.locator('#startText').textContent(),'혼자 걷기')
  await shot('coverKO')
  await click('#start')
  assert.equal(await page.locator('#locationText').textContent(),'언덕 전망대')
  await page.keyboard.press('m')
  assert.equal(await page.locator('#chart').getAttribute('aria-label'),'산책로와 전철역, 열린 집과 나루를 그린 마을 지도')
  await page.waitForTimeout(300);await shot('mapKO')
  await page.keyboard.press('m')
  await page.keyboard.press('Escape')
  await click('[data-at="1420"]')
  await click('[data-tab=options]')
  const light=await state()
  await menus()
  await choose('#language','en')
  assert.deepEqual(await signs(),ja)
  await choose('#signs','ko')
  assert.equal((await state()).preview,1420)
  assert.equal((await state()).clock,light.clock)
  await menus()
  await shot('settingsEN')
  await click('[data-tab=time]');await click('#hold')
  await page.reload()
  await page.waitForFunction(()=>window.studio)
  info=await state()
  assert.equal(info.lang,'en');assert.equal(info.signs,'ko')
  assert(info.fixed&&info.clock===1420)
  assert.deepEqual(await signs(),ko)
  console.log('Independent languages, persisted time, map and menus OK. Sign panels:',ja.length-7)
},{locale:'ko-KR',viewport:{width:1440,height:810}}).catch(e=>{console.error(e);process.exitCode=1})

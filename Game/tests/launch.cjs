// The exact offline file, without studio hooks. Includes browsers which only
// have atob and sessions which deny persistent storage or mouse capture.
'use strict'
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url')
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const zlib=require('node:zlib'),http=require('node:http')
const file=process.env.GAME_FILE?path.resolve(process.env.GAME_FILE):path.resolve(__dirname,'../index.html')
const google='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const chrome=process.env.CHROME||(fs.existsSync(google)?google:undefined)
async function main(){
  const browser=await chromium.launch({executablePath:chrome,headless:true})
  let server
  try{
    console.log('Browser',browser.version())
    const local=pathToFileURL(file).href
    const report=[]
    async function enter(url,mode,context){
      const page=context?await context.newPage():await browser.newPage({viewport:{width:1280,height:720}})
      const errors=[],external=[]
      page.on('pageerror',err=>errors.push(err.message))
      page.on('request',r=>{if(!r.url().startsWith('data:')&&r.url()!==url)external.push(r.url().slice(0,100))})
      if(mode==='fallback')await page.addInitScript(()=>{
        const nativeAtob=window.atob
        window.decoded=0
        Object.defineProperty(Uint8Array,'fromBase64',{value:undefined})
        window.atob=function(bytes){const s=nativeAtob(bytes);window.decoded=s.length;return s}
        Object.defineProperty(window,'localStorage',{get:()=>{throw new DOMException('Denied','SecurityError')}})
        Object.defineProperty(HTMLCanvasElement.prototype,'requestPointerLock',{value:undefined})
        Object.defineProperty(window,'AudioContext',{value:undefined})
        Object.defineProperty(window,'webkitAudioContext',{value:undefined})
      })
      if(mode==='unsupported')await page.addInitScript(()=>{
        const get=HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext=function(k,...args){return k==='webgl2'?null:get.call(this,k,...args)}
      })
      if(mode==='badSave')await page.addInitScript(()=>{
        localStorage.setItem('afterglow.p1.walk.v1',JSON.stringify({prefs:{ambient:-37,quality:'bad'},memory:{id:'old',yaw:0,pitch:0},fixed:false,clock:9999}))
      })
      if(url.startsWith('http:')){
        const cdp=await page.context().newCDPSession(page)
        await cdp.send('Network.enable')
        await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:45,downloadThroughput:2500000,uploadThroughput:1000000,connectionType:'wifi'})
      }else await page.context().setOffline(true)
      await page.goto(url,{waitUntil:'domcontentloaded'})
      await page.waitForFunction(()=>!document.querySelector('#start').hidden||!document.querySelector('#retry').hidden)
      if(mode==='unsupported'){
        assert.match(await page.locator('#status').textContent(),/WebGL 2/)
        assert(await page.locator('#retry').isVisible())
      }else{
        assert(await page.locator('#start').isVisible(),await page.locator('#status').textContent())
        const time=await page.evaluate(()=>Math.round(performance.now()))
        assert(await page.evaluate(()=>!window.studio))
        if(mode==='badSave')assert.equal(await page.locator('#startText').innerText(),'Begin walk')
        await page.locator('#start').click()
        await page.waitForFunction(()=>!document.getElementById('hud').hidden)
        const ms=await page.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res(Math.round(performance.now()))))))
        await page.keyboard.down('w')
        await page.waitForTimeout(180)
        await page.keyboard.up('w')
        if(mode==='fallback'){
          assert(await page.evaluate(()=>window.decoded>10000))
          await page.mouse.move(240,350);await page.mouse.down()
          await page.mouse.move(460,292,{steps:5});await page.mouse.up()
          await page.locator('#settings').click()
          await page.locator('[data-tab=help]').click()
          assert.match(await page.locator('#saving').textContent(),/can’t save/)
          await page.locator('[data-tab=time]').click()
        }else await page.keyboard.press('Escape')
        await page.locator('#menu').waitFor({timeout:3500})
        await page.locator('[data-at="2270"]').click()
        assert.equal(await page.locator('#skyName').innerText(),'Morning light')
        await page.locator('#hold').click()
        await page.locator('#title').waitFor({state:'hidden',timeout:3500})
        assert(await page.locator('#hud').isVisible())
        await page.keyboard.press('m')
        await page.locator('#atlas').waitFor({timeout:3500})
        await page.keyboard.press('m')
        assert(await page.locator('#hud').isVisible())
        const bytes=await page.evaluate(()=>{
          const {encodedBodySize,transferSize}=performance.getEntriesByType('navigation')[0]
          return {encodedBodySize,transferSize}
        })
        report.push({mode,startButtonMs:time,afterTwoFramesMs:ms,...bytes})
        if(context){
          assert(ms<=5000,mode+' took '+ms+' ms to display two frames')
          assert(bytes.transferSize<8e6)
          assert.equal(bytes.transferSize===0,mode.startsWith('warm'),mode+' unexpected cache state')
        }
      }
      assert.deepEqual(errors,[])
      assert.deepEqual(external,[])
      await page.close()
    }
    for(const mode of ['file','fallback','badSave','unsupported'])await enter(local,mode)
    if(process.env.WITH_HTTP==='1'||process.argv.includes('--http')){
      const content=zlib.gzipSync(fs.readFileSync(file))
      assert(content.length<8e6)
      let downloads=0
      server=http.createServer((req,res)=>{
        if(req.url!=='/'){res.writeHead(404);res.end();return}
        downloads++
        res.writeHead(200,{'Cache-Control':'public, max-age=600','Content-Type':'text/html;charset=utf-8','Content-Encoding':'gzip','Content-Length':content.length})
        res.end(content)
      })
      await new Promise((resolve,reject)=>server.on('error',reject).listen(0,'127.0.0.1',resolve))
      for(let j=1;j<=3;j++){
        const context=await browser.newContext({viewport:{width:1280,height:720}})
        const url='http://127.0.0.1:'+server.address().port+'/'
        await enter(url,'cold 20Mbps '+j,context)
        await enter(url,'warm 20Mbps '+j,context)
        assert.equal(downloads,j,'the warm visit must not fetch the file again')
        await context.close()
      }
    }
    console.table(report)
    if(process.env.LAUNCH_REPORT)fs.writeFileSync(process.env.LAUNCH_REPORT,JSON.stringify(report,null,2))
    console.log('file://, fallback atob, restricted storage, stale seat, unsupported WebGL message and zero extra requests OK')
  }finally{
    if(server)server.close()
    await browser.close()
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})

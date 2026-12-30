// Drive only the published surface, with no studio hook, real mic or clipboard.
// WALK_SITE can point at the deployed GitHub Pages URL to compare real bytes.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {chromium}=require('playwright')
const pages=path.resolve(__dirname,'../../docs')
const html=fs.readFileSync(path.join(pages,'index.html'),'utf8')
const site=process.env.WALK_SITE||'https://p1.test/Afterglow-P1/'
const digest=data=>crypto.createHash('sha256').update(data).digest('base64')
async function check(){
  assert.deepEqual(fs.readdirSync(pages).sort(),['.nojekyll','index.html'])
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  assert.equal(scripts.length,1)
  const policy=html.match(/Content-Security-Policy" content="([^"]+)"/)[1].split('; ')
  assert(policy.includes("script-src 'sha256-"+digest(scripts[0][1])+"'"))
  assert(policy.includes('connect-src wss://broker.emqx.io:8084'))
  assert(policy.includes("default-src 'none'")&&policy.includes("font-src data:"))
  assert(html.includes('data:image/svg+xml;base64,'+fs.readFileSync(path.resolve(__dirname,'../src/favicon.svg'),'base64')))
  assert(html.includes(fs.readFileSync(path.resolve(__dirname,'../src/wordmark.svg'),'utf8').trim()))
  assert(!html.includes('window.studio')&&!html.includes('#studio')&&!html.includes('/Users/'))
  assert(html.includes('name="referrer" content="no-referrer"'))
  const google='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  const browser=await chromium.launch({executablePath:process.env.CHROME||(fs.existsSync(google)?google:undefined)})
  try{
    const p=await browser.newPage({viewport:{width:1180,height:710},locale:'ko-KR'})
    const errors=[],extra=[]
    p.setDefaultTimeout(12000)
    p.on('pageerror',e=>errors.push(e.message.slice(0,160)))
    p.on('request',r=>{if(!r.isNavigationRequest()&&/^https?:/.test(r.url()))extra.push(r.resourceType())})
    p.on('websocket',()=>extra.push('socket'))
    if(!process.env.WALK_SITE)await p.route(site,route=>route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html}))
    await p.addInitScript(()=>{
      localStorage.setItem('afterglow.walk.v1','original walk')
      window.policyErrors=[]
      addEventListener('securitypolicyviolation',e=>window.policyErrors.push(e.effectiveDirective))
      window.micCalls=0
      Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{window.micCalls++;throw new Error('Unexpected capture')}})
    })
    const open=async fragment=>{
      const response=await p.goto(site+fragment,{timeout:45000})
      if(response){
        assert.equal(response.status(),200)
        assert.equal(digest(await response.body()),digest(html),'Remote release differs from local build')
      }
      await p.locator('#together').waitFor({timeout:20000})
      assert.equal(await p.evaluate(()=>typeof window.studio),'undefined')
    }
    const stillPrivate=async()=>{
      assert.deepEqual(await p.evaluate(()=>[micCalls,localStorage.getItem('afterglow.walk.v1'),...policyErrors]),[0,'original walk'])
      assert.deepEqual(extra,[])
      assert.deepEqual(errors,[])
    }
    await open('#studio')
    assert.equal(await p.locator('html').getAttribute('lang'),'en')
    await p.click('#titleSettings')
    await p.selectOption('#language','ko')
    await p.click('#dismiss')
    await p.click('#outfit')
    assert.equal(await p.locator('#lookTitle').textContent(),'산책 옷장')
    await p.selectOption('#preset','2')
    const look=await p.inputValue('#lookCode')
    await p.click('#keepLook')
    assert.equal(await p.evaluate(()=>localStorage.getItem('afterglow.p1.outfit.v1')),look)
    await stillPrivate()
    await p.reload()
    await p.locator('#together').waitFor()
    assert.equal(await p.locator('html').getAttribute('lang'),'ko')
    await p.click('#outfit')
    assert.equal(await p.inputValue('#lookCode'),look)
    await p.click('#cancelLook')
    await open('#walk-incomplete')
    await p.locator('#seaNotice').waitFor()
    assert(await p.locator('#seaNotice').evaluate(notice=>{
      const box=notice.getBoundingClientRect()
      return [...document.querySelectorAll('#title button:not([hidden])')].every(b=>{
        const r=b.getBoundingClientRect()
        return r.left>=box.right||r.right<=box.left||r.top>=box.bottom||r.bottom<=box.top
      })
    }),'An incomplete invitation must not cover the title controls')
    assert.equal(await p.evaluate(()=>location.hash||document.querySelector('#social').open),false)
    await p.click('#together')
    assert.equal(await p.locator('#roomTitle').textContent(),'함께 걷기')
    await p.evaluate(()=>document.fonts.ready)
    assert.deepEqual(await p.evaluate(()=>[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family.replaceAll('"','')).sort()),['Gowun Dodum','Wanted Sans'])
    assert.equal(await p.inputValue('#linkMode'),'online')
    await p.click('#hideSocial')
    await p.click('#start')
    await p.locator('#hud').waitFor()
    await p.keyboard.press('v')
    await p.keyboard.press('g')
    await stillPrivate()
    console.log('Verified release digest, CSP, no studio, private solo launch, malformed link, Korean UI, persisted outfit and separate save keys.')
  }finally{await browser.close()}
}
check().catch(e=>{console.error(e.message.slice(0,400));process.exitCode=1})

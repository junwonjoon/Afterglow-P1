// Offline development camera. Only available with the #studio fragment.
const {chromium}=require('playwright'), {pathToFileURL}=require('node:url'),fs=require('node:fs'),path=require('node:path')
const temp=process.platform==='darwin'?'/private/tmp':require('node:os').tmpdir()
const home=path.resolve(__dirname,'..'),where=process.env.SHOTS||path.join(temp,'afterglow-walk')
const assert=require('node:assert/strict')
const views={
  start:[146.57,26.92,-5,-6], cottage:[105,63,-161,5], foot:[100,62.1,20,-6],
  shore:[114,209,4,-5], evening:[114,209,5,2,1390], night:[101,62,28,2,1920],
  grass:[148,32,84,0,320], inland:[144,193,182,7,970]
}
async function run(fn,opts={}){
  const google='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  const browser=await chromium.launch({executablePath:process.env.CHROME||(fs.existsSync(google)?google:undefined),headless:true,args:['--disable-background-timer-throttling']})
  try{
    const context=await browser.newContext({viewport:{width:Number(process.env.WIDTH||1088),height:Math.round(Number(process.env.WIDTH||1088)*9/16)},...opts})
    const page=await context.newPage()
    const errors=[]
    page.on('pageerror',e=>{errors.push(e);console.error('page error',e.message.slice(0,700))})
    page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text().slice(0,700))})
    fs.mkdirSync(where,{recursive:true})
    const file=process.env.GAME_FILE?path.resolve(process.env.GAME_FILE):path.join(home,'index.html')
    const url=pathToFileURL(file).href+'#studio'
    await page.goto(url)
    await page.waitForFunction(()=>window.studio||!document.getElementById('retry').hidden,null,{timeout:30000})
    if(!await page.evaluate(()=>!!window.studio))throw Error((await page.locator('#status').textContent()).slice(0,700))
    console.log(await page.evaluate(()=>{
      const {renderer,houses,gl,seats,readyIn,game,poles}=studio;game.tide=15
      return {seconds:readyIn.toFixed(3),chunks:renderer.solids.length,triangles:renderer.solids.reduce((n,m)=>n+m.size/3,0),homes:houses.length,seats:seats.length,poles:poles.length,error:gl.getError()}
    }))
    const shot=async(name,view)=>{
      if(!view)await page.screenshot({path:path.join(where,name+'.png')})
      else{
        const data=await page.evaluate(v=>studio.photo(...v),view)
        fs.writeFileSync(path.join(where,name+'.png'),Buffer.from(data.split(',')[1],'base64'))
      }
    }
    await fn(page,shot,where,url)
    assert.deepEqual(errors,[])
    const report=await page.evaluate(()=>[studio.perf,studio.gl.getError()])
    console.log('last frame',report[0]);assert.equal(report[1],0)
  }finally{await browser.close()}
}
module.exports={run,views}
if(require.main===module)run(async (page,shot)=>{
  const list=process.argv.slice(2)
  if(!list.length||list.includes('title'))await shot('title')
  for(const name of (list.length?list:Object.keys(views))){
    if(name==='title')continue
    if(name.includes('=')){
      const [n,q]=name.split('=');await shot(n,q.split(',').map(Number))
    }else await shot(name,views[name])
  }
}).catch(e=>{console.error(String(e).slice(0,700));process.exitCode=1})

// Local, isolated Convex responses. No reports or profile changes leave the test.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
try {
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  let offline=false
  await page.route('https://reports.invalid/**',async route=>{
    const req=route.request()
    const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type'}
    if(req.method()==='OPTIONS')return route.fulfill({headers,status:204})
    const {path,args}=req.postDataJSON()
    const status=args.status||'open'
    const view={x:-4200,y:5100,dist:65,tilt:55,heading:80}
    const rows=Array.from({length:status==='open'?117:status==='fixed'?70:1},(_,i)=>({
      id:status+i,status,name:'Survey',target:'building #'+(1000+i)+' · on Via '+(i%2?'Roma':'San Nicola')+' (street, 6 m)',
      note:'Review '+i,kind:i%3?'wall':'house',at:Date.now()-i*1000,x:view.x,y:view.y,z:4,view,mine:false
    }))
    if(offline&&path==='pantelleria:reports')return route.fulfill({headers,json:{status:'error',errorMessage:'offline'}})
    const value=path==='pantelleria:reports'?rows:path==='pantelleria:me'?{owner:true,updated:0}:null
    return route.fulfill({headers,json:{status:'success',value}})
  })
  const url=process.env.PAN_URL||'http://localhost:3000/pantelleria-3d/index.html'
  await page.goto(url+'?nowelcome&lang=en&cx=https://reports.invalid')
  await page.waitForFunction(()=>window.__ready,null,{timeout:160000})
  await page.locator('#qRep').click()
  const waitCount=n=>page.waitForFunction(n=>document.querySelectorAll('#repList .ri').length===n,n)
  await waitCount(117)
  await page.selectOption('#repStreet','Via San Nicola')
  await waitCount(59)
  await page.selectOption('#repCategory','house')
  await waitCount(20)
  await page.fill('#repFind','1006')
  await waitCount(1)
  await page.click('#repNext')
  assert.equal(await page.evaluate(()=>window.__pan.REP.sel),'open6')
  await page.click('#repDoneBox')
  await waitCount(71)
  await page.click('#repNext')
  await page.click('#repNext')
  await page.click('#repPrev')
  await page.waitForSelector('#repPins.closed .sel')
  assert.equal(await page.locator('#repCount').textContent(),'1 / 71')
  offline=true
  await page.click('#repRefresh')
  await page.waitForFunction(()=>document.querySelector('#repScope').textContent.includes('failed'))
  await waitCount(71)
  assert.deepEqual(errors,[])
  console.log('Report filters, closed history, pins and refresh passed')
} finally { await browser.close() }

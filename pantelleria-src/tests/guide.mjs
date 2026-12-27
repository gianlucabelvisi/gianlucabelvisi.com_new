// Run with Playwright, against a local static build, or set PAN_URL to the standalone viewer.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
try {
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(/fonts\.(googleapis|gstatic)/,r=>r.abort())
  const url=process.env.PAN_URL || 'http://localhost:3000/pantelleria-3d/index.html'
  await page.goto(url+'?welcome&lang=en')
  const ready=()=>page.waitForFunction(()=>window.__ready,null,{timeout:160000})
  await ready()
  const run=await page.evaluate(()=>{
    const a=window.__pan, $=id=>document.getElementById(id)
    function act(text){
      const b=[...$('pages').querySelectorAll('button')].find(b=>b.textContent===text)
      if(!b)throw Error(text+' missing from '+$('pages').textContent.slice(0,250))
      b.click()
    }
    const start=id=>document.querySelector('[data-go='+id+']').click()
    start('town')
    const walk=a.VEH.mode, park=a.VEH.car.type
    $('guideBtn').click();act('Activities');act('Know the island?')
    const quiz=!!$('pages').querySelector('canvas')
    act('‹ Guide');act('Activities');act('Coast by Vespa')
    const vehicle=a.VEH.car.type
    a.vSim(.02,[])
    const x=a.VEH.car.x
    $('guideBtn').click();act('Welcome screen');$('resume').click()
    const resumed=Math.abs(x-a.VEH.car.x)<.01
    $('hudExitCar').click()
    const exited=a.VEH.mode==='walk'
    a.vSim(.1,[])
    $('guideBtn').click();act('My island');act('Set home here')
    const home=JSON.parse(localStorage.getItem('pan.guide1')).home
    act('‹ Guide');act('Meet me here')
    const link=$('pages').querySelector('input').value
    $('shutGuide').click()
    return {walk,park,vehicle,resumed,quiz,exited,home,link}
  })
  assert.equal(run.walk,'walk');assert.equal(run.park,'vespa');assert.equal(run.vehicle,'vespa')
  assert.ok(run.resumed && run.quiz && run.exited)
  assert.equal(run.home.m,'walk')
  assert.ok(!run.link.includes('player')&&!run.link.includes('cx='))
  await page.goto(run.link)
  await ready()
  assert.equal(await page.evaluate(()=>window.__pan.VEH.mode),'walk')
  assert.ok(await page.evaluate(x=>Math.abs(window.__pan.WALK.x-x)<1,run.home.x))
  assert.deepEqual(errors,[])
  console.log('Welcome, walk, guide, quiz, drive, resume, parking, home and shared view passed')
} finally { await browser.close() }

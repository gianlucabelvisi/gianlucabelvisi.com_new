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
  await page.goto(url+'?nowelcome&lang=en')
  const ready=()=>page.waitForFunction(()=>window.__ready,null,{timeout:160000})
  await ready()
  const coverage=await page.evaluate(()=>{
    const a=window.__pan, $=id=>document.getElementById(id)
    const names=a.TOWN.data.pois.filter(p=>p.kind==='food').map(p=>p.name)
    const act=(title,node=$('pages'))=>{
      const b=[...node.querySelectorAll('button')].find(b=>b.textContent===title)
      if(!b)throw Error('Missing '+title)
      b.click()
    }
    function visit(name,action){
      $('guideBtn').click()
      act('Restaurants in town')
      const row=[...$('pages').querySelectorAll('article')].find(el=>el.querySelector('strong').textContent.includes(name+' ·'))
      if(!row)throw Error('No guide entry for '+name)
      act(action,row)
    }
    for(const name of names){
      visit(name,'At the door')
      const door=$('dineDoor'),{x,y}=a.WALK
      if(door.hidden||!door.textContent.includes(name)||a.walkBlocked2(x,y))throw Error('Bad approach for '+name)
      door.click()
      if(name==='La Risacca'){
        if(Math.hypot(a.WALK.x-x,a.WALK.y-y)<4||a.walkBlocked2(a.WALK.x,a.WALK.y))throw Error('Deck inaccessible')
        continue
      }
      if(!document.body.classList.contains('dining'))throw Error('Entry failed for '+name)
      a.vSim(.6,['w'])
      door.click()
      if(document.body.classList.contains('dining')||Math.hypot(x-a.WALK.x,y-a.WALK.y)>.05)throw Error('Exit failed for '+name)
    }
    visit('Il Cappero','Enter')
    a.vSim(.7,['w'])
    $('guideBtn').click()
    act('Meet me here')
    const view=JSON.parse(new URL($('pages').querySelector('input').value).searchParams.get('view'))
    act('‹ Guide')
    act('Welcome screen')
    $('resume').click()
    return {count:names.length,view,resumed:document.body.classList.contains('dining')}
  })
  assert.equal(coverage.count,15)
  assert.equal(coverage.view.restaurant,'cappero')
  assert.ok(coverage.view.v<3)
  assert.ok(coverage.resumed)
  await page.keyboard.press('f')
  await page.waitForFunction(()=>!document.body.classList.contains('dining'))
  assert.deepEqual(errors,[])
  console.log(coverage)
} finally { await browser.close() }

// Run on a standalone viewer in a fresh Playwright context, with no Convex URL.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
try {
  const p=await b.newPage({viewport:{width:1080,height:720}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort())
  const url=process.env.PAN_URL || 'http://localhost:3000/pantelleria-3d/index.html'
  await p.goto(url+'?welcome&lang=en')
  await p.waitForFunction(()=>window.__ready && window.__pan,null,{timeout:160000})
  const result=await p.evaluate(async()=>{
    const a=window.__pan,$=id=>document.getElementById(id),click=id=>$(id).click()
    function btn(text){const b=[...$('pages').querySelectorAll('button')].find(x=>x.textContent===text);if(!b)throw Error(text+' missing in '+$('pages').innerText);b.click()}
    const outside=(target=document.body)=>target.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:1,clientY:1}))
    function check(ok,msg){if(!ok)throw Error(msg)}
    check(!$('wCreate').hidden,'no first time CTA')
    localStorage.setItem('pan.rally','{"vespa":99}')
    click('wCreate')
    check(!$('creator').hidden && !$('cSkip').hidden,'no tutorial creator')
    const roll=$('cBody').querySelector('.cmore'),before=$('cName').value
    check(roll.textContent==='Roll again','preset button label')
    const presets=()=>[...$('cBody').querySelectorAll('[aria-label="Start from this islander"]')]
    const old=presets()
    roll.click()
    check(old.length===8 && old.every(el=>!el.isConnected) && presets().length===8,'preset redraw')
    check($('cName').value===before && $('cUndo').disabled,'reroll changed the character')
    check($('cTabs').children.length===6,'creator tabs')
    click('cSkip')
    check(a.VEH.mode==='walk' && !$('lesson').hidden,'tutorial failed')
    click('skipLesson')
    click('guideBtn');outside($('journal'));check(!$('journal').open,'journal outside')
    click('qMenu');outside();check($('menu').hidden,'menu outside')
    click('qTime');outside();check($('menu').hidden,'weather outside')
    const modes=[]
    for(const key of ['1','2','2','3','4','5','1']){
      document.body.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
      document.body.dispatchEvent(new KeyboardEvent('keyup',{key,bubbles:true}))
      modes.push(a.VEH.mode)
    }
    check(modes.join()==='map,map,car,walk,plane,heli,map','shortcuts '+modes)
    click('qPlaces');outside();check($('places').hidden,'search outside')
    click('guideBtn');btn('My island');btn('Reset progress');btn('Cancel')
    check($('journal').open,'cancel should keep guide open')
    btn('Reset progress');btn('Reset progress')
    check(!localStorage.getItem('pan.visit1') && !localStorage.getItem('pan.rally') && $('resume').hidden,'reset progress')
    check(!Object.keys(JSON.parse(localStorage.getItem('pan.guide1')).garage).length,'garage')
    click('wCreate')
    $('cName').value='Isola';click('cSave')
    return modes
  })
  console.log(result)
  await p.waitForFunction(()=>window.__pan.VEH.mode==='walk' && !document.getElementById('lesson').hidden)
  console.log(await p.evaluate(()=>{
   const $=id=>document.getElementById(id)
   function btn(s){[...$('pages').querySelectorAll('button')].find(x=>x.textContent===s).click()}
   const me=JSON.parse(localStorage.getItem('pan.me'))
   $('guideBtn').click();btn('My island');btn('Reset character');btn('Reset character')
   if(me.name!=='Isola'||JSON.parse(localStorage.getItem('pan.me')) || $('creator').hidden || $('cName').value)throw Error('character reset')
   $('creatorShade').click()
   window.__pan.setWeather('storm')
   return 'both resets passed'
  }))
  await p.waitForFunction(()=>document.getElementById('windBadge').classList.contains('strong'))
  assert.match(await p.locator('#windReadout').textContent(),/from NW.*58 km.h.*94 km.h/)
  assert.deepEqual(errors,[])
} finally { await b.close() }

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
  const survey=await page.evaluate(()=>{
    const {TOWN,facTest,walkBlocked2}=window.__pan
    const {STREETS}=window.__dbg
    const buildings=TOWN.data.blds.filter(d=>d.survey)
    const meshes=TOWN.group.children.filter(o=>o.name.startsWith('Survey '))
    const samples=[
      [-4427,5048,1],[-4393.84,4851.2,1],[-4105.6,5225.9,0],
      [-3768.01,5345.73,0],[-3665,5595,0],[-3698.17,5144.99,5],
      [-4831,5162,1],[-4716,5144.6,5],[-3794.8,5013.5,1],
    ]
    const walls=[[-4537,4957.3],[-4599.8,4997.7],[-4281.5,5040.88],[-3861,5023.6]]
    return {
      floors:Object.fromEntries(buildings.map(d=>[d.num,d.st])),
      failed:buildings.flatMap(d=>{
        const result=facTest(d.id)
        return Array.isArray(result)&&result[3]>0?[]:[[d.num,result]]
      }),
      meshes:meshes.length,
      invalid:meshes.filter(o=>!o.geometry.attributes.position.array.every(Number.isFinite)).map(o=>o.name),
      surfaces:samples.filter(([x,y,type])=>STREETS.at(x,y)!==type),
      missing:walls.filter(([x,y])=>!walkBlocked2(x,y)),
    }
  })
  assert.ok(Object.keys(survey.floors).length>=60)
  for(const [id,n] of [[206,2],[269,1],[14797,4],[1066,6],[5483,4],[5502,1]])
    assert.equal(survey.floors[id],n,'building '+id)
  assert.ok(survey.meshes>0)
  for(const key of ['failed','invalid','surfaces','missing'])assert.deepEqual(survey[key],[],key)
  const roads=await page.evaluate(()=>{
    const {nearestRoad,carZ}=window.__pan
    // Straddle the join between the two through-road segments at Scauri.
    const slopes=[]
    for(let y=-1794;y<=-1756;y+=.5){
      const {r,px,py,ang}=nearestRoad(-1786-.38*(y+1776),y,0)
      if(r.w!==7)continue
      const x=3*Math.sin(ang),dy=3*Math.cos(ang)
      slopes.push(Math.abs(carZ(px-x,py+dy)-carZ(px+x,py-dy))/6)
    }
    const marks=[]
    for(const mesh of window.__dbg.STREETS.group.children){
      const {rd,position}=mesh.geometry.attributes
      if(!rd)continue
      for(let j=0;j<rd.count;j++)if(rd.getZ(j)===7)marks.push([position.getX(j),-position.getZ(j)])
    }
    return {
      slope:Math.max(...slopes), samples:slopes.length,
      asphalt:nearestRoad(-1431.89,-1905.95,2).r.surf,
      crossings:[[-4444,4893],[-3901,5113],[-4107,5324]].map(([x,y])=>
        marks.filter(([u,v])=>Math.hypot(x-u,y-v)<3.8).length),
    }
  })
  assert.ok(roads.samples>=70 && roads.slope<.04,'Scauri crossfall')
  assert.equal(roads.asphalt,0,'Via Amedeo D’Aietti')
  assert.ok(roads.crossings.every(n=>n>450),'town crossing stripes')
  const coast=await page.evaluate(()=>{
    const {BLD,walkBlocked2,nearestRoad,groundTop,carZ}=window.__pan
    const strip=[]
    for(let x=-2232;x<=-2208;x+=2){
      const {px,py,ang}=nearestRoad(x,5721-(x+2220)*.35,0)
      const tyre={}
      carZ(px-5*Math.sin(ang),py+5*Math.cos(ang),tyre)
      strip.push(tyre.surface)
    }
    const heights=Array.from({length:13},(_,i)=>groundTop(-3021.65,5848+i*.5))
    return {
      // The old cut crossed these footprints with up to 28 m of relief.
      buried:[4063,4064,4065,4066,4067,4116,4117,4119,4120,6897,7020,7021].filter(num=>{
        const d=BLD.find(b=>b.num===num)
        const z=d.pts.map(([x,y])=>groundTop(x,y))
        return Math.max(...z)-Math.min(...z)>=d.h
      }),
      strip,
      seam:Math.max(...heights.slice(1).map((z,i)=>Math.abs(z-heights[i]))),
      climb:Math.abs(carZ(-883.25,-3620.75)-carZ(-887.25,-3617.75))/5,
      dammuso:BLD.find(d=>d.num===4182)?.kind,
      blocked:walkBlocked2(-1468.2,4703.85),
    }
  })
  assert.ok(coast.strip.every(s=>s===0),'Harúçia seaward asphalt')
  assert.ok(coast.seam<.15,'Bue Marino terrain boundary')
  assert.ok(coast.climb<.15,'Cala delle Capre turnoff')
  assert.equal(coast.dammuso,0,'Campobello roof type')
  assert.equal(coast.blocked,false,'Campobello veranda')
  assert.deepEqual(coast.buried,[],'Via Kelima foundations')
  assert.deepEqual(errors,[])
  console.log(Object.keys(survey.floors).length,'surveyed buildings and',survey.meshes,'street meshes checked')
} finally {
  await browser.close()
}

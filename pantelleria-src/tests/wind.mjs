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
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.evaluate(()=>window.__pan.setView({x:-3220,y:5946,dist:24,heading:15,tilt:70}))
  async function wind(from,speed){
    return page.evaluate(async({from,speed})=>{
      const a=window.__pan
      Object.assign(a.WEATHER.now,{wind:speed,gust:speed,from})
      const cloth=['Wind flag','Windsock'].flatMap(name=>a.scene.getObjectsByProperty('name',name))
      const p=cloth[0].geometry.attributes.position
      const version=p.version
      for(let i=0;p.version===version&&i<12;i++)await new Promise(requestAnimationFrame)
      if(p.version===version)throw Error('Weather did not advance')
      const bends={}
      a.scene.traverse(o=>{
        if(!o.isInstancedMesh||!o.userData.mats)return
        const m=o.userData.mats.cel,key=m.customProgramCacheKey()
        if(!/PalmWind|LeafWind/.test(key)||key in bends)return
        const shader={uniforms:{},vertexShader:'void main() { #include <project_vertex> }'}
        m.onBeforeCompile(shader)
        bends[key]=shader.uniforms.uSway.value.toArray()
      })
      const trails=a.scene.getObjectByName('Wind strokes')
      return {
        bends:Object.values(bends),visible:!!trails?.visible, count:trails?.geometry.drawRange.count,
        finite:!trails||trails.geometry.attributes.position.array.every(Number.isFinite),
        cloth:cloth.map(o=>{
          const p=o.geometry.attributes.position
          const v=i=>o.localToWorld(new a.THREE.Vector3().fromBufferAttribute(p,i))
          const tip=v(p.count-p.count/25).sub(v(0))
          const angle=from*Math.PI/180
          return {along:-Math.sin(angle)*tip.x+Math.cos(angle)*tip.z,drop:-tip.y}
        })
      }
    },{from,speed})
  }
  const calm=await wind(0,0)
  assert.equal(calm.visible,false)
  assert.ok(calm.bends.every(([,force])=>force===0))
  assert.equal(calm.cloth.length,4)
  for(const from of [0,90,180,270]){
    const gust=await wind(from,17)
    assert.ok(gust.visible&&gust.count>0&&gust.finite)
    assert.ok(gust.bends.length>=2)
    for(const [,force,x,z] of gust.bends){
      const angle=from*Math.PI/180
      assert.ok(force>1&&Math.abs(x+Math.sin(angle))<.001&&Math.abs(z-Math.cos(angle))<.001)
    }
    gust.cloth.forEach(({along,drop},i)=>{
      assert.ok(along>1 && along>calm.cloth[i].along)
      assert.ok(drop<calm.cloth[i].drop)
    })
  }
  await page.emulateMedia({reducedMotion:'reduce'})
  assert.equal((await wind(305,16)).visible,false)
  assert.deepEqual(errors,[])
  console.log('Both flags and windsocks, four wind bearings, calm, strong and reduced motion passed')
} finally {
  await browser.close()
}

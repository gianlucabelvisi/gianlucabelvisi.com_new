// node ../tests/shelter.mjs (from web/): calm water in the harbours and in the lee, with the sea from three sides. env OUT
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 560 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
p.on('console', (m) => { if (/Shader Error|VALIDATE|GL_INVALID|ERROR:|feedback/i.test(m.text())) console.log('GL', m.text().slice(0, 900)); });
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort()); await p.goto('http://localhost:8765/test.html'); await p.waitForFunction(() => window.__ready, null, { timeout: 170000 });
const V = { port: { x: -4350, y: 5330, dist: 900, tilt: 45, heading: 160 }, scauri: { x: -2380, y: -1830, dist: 700, tilt: 50, heading: 20 }, isle: { x: 0, y: 300, dist: 21000, tilt: 40, heading: 0 } };
let bad = 0;
for (const from of (process.env.FROM || '304,200,45').split(',').map(Number)) {
  await p.evaluate((f) => { const P = window.__pan; P.setMode('map'); P.updateSun(12); P.WEATHER.now = { ...P.WEATHER.now, cover: 0.1, rain: 0, storm: false, fog: 0, wind: 13, gust: 18, from: f, waveFrom: f, wave: 2.6, period: 7, vis: 60000 }; }, from);
  await p.waitForTimeout(3000); await p.waitForFunction((f) => { const S = window.__pan.SHELTER; return S.strip < 0 && S.mix >= 1 && S.dir && S.dir[0] === f; }, from, { timeout: 120000 });
  const r = await p.evaluate(() => { const at = (x, y) => +window.__pan.shelterNear(x, y, 60)(x, y).toFixed(2); return { portoVecchio: at(-4330, 5150), portoNuovo: at(-4500, 5250), scauri: at(-2385, -1790), west: at(-6400, 1500), south: at(-1500, -5600), northEast: at(3500, 3900) }; });
  console.log(from, JSON.stringify(r)); if (r.portoVecchio > 0.1 || r.scauri > 0.1) bad++;
  for (const [n, v] of Object.entries(V)) { await p.evaluate((v) => window.__pan.setView(v), v); await p.waitForTimeout(6000); await p.screenshot({ path: `${S}sea_${n}_${from}.png` }); }
}
console.log(bad ? 'WAVES IN A HARBOUR' : 'harbours calm'); await b.close();

// node ../tests/sea.mjs (from web/): the sea at four strengths, from the shore and from the air
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_/.test(m.text())) console.log(m.text().slice(0, 600)); });
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort()); await p.goto('http://localhost:8765/test.html'); await p.waitForFunction(() => window.__ready, null, { timeout: 170000 });
for (const [n, wave, wind] of [['calm', 0.3, 8], ['mid', 1.4, 28], ['rough', 3, 55]]) {
  await p.evaluate(([wave, wind]) => { const P = window.__pan; P.updateSun(11); P.setWeather('few'); for (const [k, v] of [['cover', 30], ['wind', wind], ['from', 315], ['wave', wave]]) { const i = document.querySelector(`#wRows [data-k=${k}]`); i.value = v; i.dispatchEvent(new Event('input')); } }, [wave, wind]);
  for (const [t, v] of [['coast', { x: -3250, y: 5960, dist: 170, heading: 150, tilt: 60 }], ['air', { x: -3400, y: 6300, dist: 2600, heading: 170, tilt: 62 }], ['far', { x: -600, y: -300, dist: 21000, heading: 20, tilt: 48 }]]) { await p.evaluate((v) => { const P = window.__pan; P.setMode('map'); P.setView(v); }, v); await p.waitForTimeout(t === 'coast' ? 14000 : 5000); await p.screenshot({ path: S + `sea_${n}_${t}.png` }); } }
await b.close();

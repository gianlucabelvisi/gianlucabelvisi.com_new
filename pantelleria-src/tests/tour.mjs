// node ../tests/tour.mjs (from web/): one picture per mode and condition, desktop and phone, for a look over
import { chromium } from 'playwright';
const S = './';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function page(o) { const c = await b.newContext(o), p = await c.newPage(); p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) console.log('ERR', m.text().slice(0, 200)); }); await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort()); await p.goto('http://localhost:8765/test.html'); await p.waitForFunction(() => window.__ready, null, { timeout: 300000 }); return p; }
const D = await page({ viewport: { width: 1000, height: 640 } }), sh = async (p, n, t = 6000) => { await p.waitForTimeout(t); await p.screenshot({ path: S + `t_${n}.png` }); };
const go = (p, v, m, h = 11) => p.evaluate(([v, m, h]) => { const P = window.__pan; P.setMode('map'); P.updateSun(h); P.setView(v); if (m) P.setMode(m); }, [v, m, h]);
await go(D, { x: -4395, y: 5120, dist: 90, heading: 60, tilt: 60 }, 'car'); await sh(D, 'car');
await go(D, { x: -4150, y: 5205, dist: 90, heading: 200, tilt: 60 }, 'walk'); await sh(D, 'walk');
await go(D, { x: -1500, y: 3400, dist: 400, heading: 60, tilt: 60 }, 'plane'); await sh(D, 'plane');
await go(D, { x: -4300, y: 5200, dist: 300, heading: 60, tilt: 60 }, 'heli'); await sh(D, 'heli');
await go(D, { x: -4250, y: 5150, dist: 380, heading: 200, tilt: 68 }, null, 21.5); await sh(D, 'night', 9000);
await go(D, { x: -4250, y: 5150, dist: 380, heading: 200, tilt: 68 }, null, 18.2); await sh(D, 'dusk', 9000);
await D.evaluate(() => { const P = window.__pan; P.updateSun(13); P.setWeather({ on: true, cloud: 1, rain: 0.9, wind: 25, sea: 4, dir: 300 }); }).catch((e) => console.log('w', e.message.slice(0, 200))); await sh(D, 'storm', 9000); await D.close();
const M = await page({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
await go(M, { x: -4250, y: 5150, dist: 500, heading: 200, tilt: 60 }); await sh(M, 'pm', 9000); await M.evaluate(() => { document.getElementById('qRep').click(); }); await sh(M, 'pr', 1500); await M.evaluate(() => document.getElementById('repX').click()); await M.evaluate(() => window.__pan.setMode('car')); await sh(M, 'pc'); 
await b.close();

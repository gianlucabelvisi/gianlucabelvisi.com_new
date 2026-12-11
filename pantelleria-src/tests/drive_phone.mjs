import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/test.html');
await p.waitForFunction(() => window.__ready, null, { timeout: 150000 }); await p.waitForTimeout(2000);
await p.evaluate(() => { const P = window.__pan; P.setView({ x: -1700, y: 4900, dist: 300, tilt: 60, heading: 0 }); });
await p.waitForTimeout(1500);
await p.click('#modes button[data-mode="car"], #modes [data-m="car"]').catch(async () => { await p.evaluate(() => [...document.querySelectorAll('#modes button')].find((x) => /Drive/.test(x.textContent)).click()); });
await p.waitForTimeout(2500); await p.evaluate(() => [...document.querySelectorAll('#modes button')].find((x) => /Drive/.test(x.textContent)).click()); await p.waitForTimeout(6000); await p.screenshot({ path: S + 'ph_drive.png' });
for (const sel of (process.env.CLICK || '').split(',').filter(Boolean)) { await p.click(sel); await p.waitForTimeout(1200); await p.screenshot({ path: S + 'ph_' + sel.replace(/\W/g, '') + '.png' }); }
await b.close();

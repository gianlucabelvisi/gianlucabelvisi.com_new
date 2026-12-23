// node ../tests/wide.mjs (from web/): the interface on very wide, ordinary and phone screens; every control inside the frame
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [n, w, h] of [['wide', 3357, 1713], ['mid', 1440, 810]]) {
  const p = await br.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 200)));
  await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort()); await p.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => !window.__human }));
  await p.addInitScript(() => { if (location.search.includes('human')) window.__human = true; localStorage.setItem('pan.me', JSON.stringify({ name: 'T', look: { v: 1 }, updated: 1 })); });
  await p.route(/open-meteo/, (r) => r.abort());
  await p.goto('http://localhost:8765/test.html?human'); await p.waitForFunction(() => window.__ready, null, { timeout: 170000 }); await p.waitForTimeout(6000); await p.screenshot({ path: S + `wd_${n}_welcome.png`, timeout: 120000 });
  await p.close();
  const q = await br.newPage({ viewport: { width: w, height: h } }); q.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 200))); await q.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  await q.goto('http://localhost:8765/test.html'); await q.waitForFunction(() => window.__ready, null, { timeout: 170000 });
  const L = Math.max(0, (w - 1760) / 2) - 1, chk = (mode) => q.evaluate(([L, w]) => [...document.querySelectorAll('button, #coord, #gauge, .panel, #hudKeys, #menu, #rep')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden' && !e.closest('#touch') && (r.left < L || r.right > w - L); }).map((e) => e.id || e.className || e.textContent.slice(0, 20)), [L, w]).then((x) => console.log(n, mode, x.length ? 'OUTSIDE ' + x.join(', ') : 'all inside'));
  await q.evaluate(() => { window.__pan.updateSun(11); document.getElementById('qTime').click(); }); await q.waitForTimeout(3000); await chk('map'); await q.screenshot({ path: S + `wd_${n}_map.png`, timeout: 120000 });
  await q.evaluate(() => { window.__pan.setView({ x: -2115, y: 3436, dist: 110, heading: 80, tilt: 55 }); window.__pan.setMode('car'); }); await q.waitForTimeout(5000); await chk('car'); await q.screenshot({ path: S + `wd_${n}_car.png`, timeout: 120000 });
  await q.close(); }
await br.close();

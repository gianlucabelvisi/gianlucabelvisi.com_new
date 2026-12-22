// node ../tests/mp_bots.mjs (from web/): test bots rendered locally (no backend): walkers on the harbour, cars, heli, plane
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 620 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300))); p.on('console', (m) => /multiplayer/.test(m.text()) && console.log(m.text()));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/test.html?bots=16');
await p.waitForFunction(() => window.__ready, null, { timeout: 150000 }); await p.waitForTimeout(4000);
await p.evaluate(() => { const P = window.__pan; P.STYLE.date = '2026-07-10'; P.updateSun(11); P.setView({ x: -3980, y: 5260, dist: 160, tilt: 62, heading: 20 }); });
await p.waitForTimeout(6000); await p.screenshot({ path: S + 'mp_1.png' });
console.log(await p.evaluate(() => window.__pan.MP.bots.map((b) => b.kind + ' ' + b.vehicle + ' ' + Math.round(b.x) + ',' + Math.round(b.y)).join(' | ') + ' others=' + window.__pan.MP.others.size));
for (const [n, kind] of [[2, 'walk'], [3, 'car'], [4, 'heli']]) {
  await p.evaluate((kind) => { const P = window.__pan, b = P.MP.bots.find((q) => q.kind === kind); P.setView({ x: b.x, y: b.y, dist: kind === 'heli' ? 60 : 18, tilt: 68, heading: 30 }); }, kind);
  for (let i = 0; i < 8; i++) { await p.waitForTimeout(500); await p.evaluate((kind) => { const P = window.__pan, b = P.MP.bots.find((q) => q.kind === kind); P.setView({ x: b.x, y: b.y, dist: kind === 'heli' ? 140 : 18, tilt: kind === 'heli' ? 40 : 68, heading: 30 }); }, kind); }
  await p.screenshot({ path: S + `mp_${n}.png` }); }
await b.close();

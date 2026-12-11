import { chromium } from 'playwright';
const S = '/tmp/claude-0/s/077023472890/scratchpad/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 560 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/test.html');
await p.waitForFunction(() => window.__ready, null, { timeout: 150000 });
const at = await p.evaluate(() => { const D = window.__dbg; let best = null;
  for (let x = -1900; x < -1300 && !best; x += 7) for (let y = 4700; y < 5200 && !best; y += 7) { const r = D.nearestRoad(x, y, 2); if (r && r.d < 0.5 && r.r.surf === 1 && r.r.w > 2) { let ok = true; for (let s = 5; s <= 25; s += 5) { const q = D.nearestRoad(r.px + Math.cos(r.ang) * s, r.py + Math.sin(r.ang) * s, 3); if (!q || q.r !== r.r || q.d > 1) ok = false; } if (ok) best = { x: r.px, y: r.py, h: r.ang }; } }
  return best; });
console.log(JSON.stringify(at));
await p.evaluate((at) => { const P = window.__pan; P.setView({ x: at.x, y: at.y, dist: 120, tilt: 50, heading: 0 }); }, at); await p.waitForTimeout(3000);
const r = await p.evaluate(({ at, car }) => { const P = window.__pan; P.setMode('car', true); P.VEH.cam = 'free'; P.VEH.freeAz = at.h + 2.0; P.VEH.pitch = 0.35; P.makeCar(car, true); const c = P.VEH.car; c.x = at.x; c.y = at.y; c.h = at.h; c.phi = at.h; let a; for (let t = 0; t < 2.6; t += 0.05) { a = P.vSim(0.05, t > 1.8 ? ['w', 'a'] : ['w']); P.updateFx(0.05); } P.VEH.keys = new Set(); return { a, slip: c.slip, dust: P.DUST.i }; }, { at, car: process.env.CAR || 'panda' });
console.log(JSON.stringify(r));
await p.waitForTimeout(300); await p.screenshot({ path: S + 'dirt_' + (process.env.CAR || 'panda') + '.png' });
console.log(JSON.stringify(await p.evaluate(() => { const c = window.__pan.VEH.car; return { v: c.v, slip: c.slip, surf: c.surface, dust: window.__pan.DUST.i }; })));
await b.close();

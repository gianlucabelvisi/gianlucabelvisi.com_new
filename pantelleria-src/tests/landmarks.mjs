// node ../tests/landmarks.mjs (from web/): walks up both flights of the church parvis with the real keys, and takes pictures of
// the Chiesa Madre and the castle from the street and from the air
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300))); p.on('console', (m) => { if (m.type() === 'warning' && /town|error/i.test(m.text())) console.log(m.text().slice(0, 300)); });
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/test.html'); await p.waitForFunction(() => window.__ready, null, { timeout: 170000 });
await p.evaluate(() => { window.__pan.updateSun(11); window.__pan.setView({ x: -4090, y: 5190, dist: 90, heading: 0, tilt: 50 }); }); await p.waitForTimeout(6000);
await p.evaluate(() => window.__pan.setMode('walk')); await p.waitForTimeout(6000);
for (const [name, x, y, yaw, run] of [['from the Corso', -4034, 5160, 2.55, 14], ['from the west', -4089, 5196, -0.38, 24]]) {
  const r = await p.evaluate(([x, y, yaw, run]) => { const P = window.__pan, W = P.WALK; Object.assign(W, { x, y, yaw }); W.z = P.walkGround2(x, y); const z0 = W.z; let mx = 0, last = W.z, up = 0; for (let k = 0; k < run * 10; k++) { P.vSim(0.1, ['w']); const g = P.walkGround2(W.x, W.y); up = Math.max(up, Math.abs(g - last)); last = g; mx = Math.max(mx, g); } return { from: +z0.toFixed(2), to: +P.walkGround2(W.x, W.y).toFixed(2), moved: +Math.hypot(W.x - x, W.y - y).toFixed(1), step: +up.toFixed(2) }; }, [x, y, yaw, run]);
  console.log(name, JSON.stringify(r), r.to > 8.5 ? 'OK' : 'STUCK');
}
const V = [['ch_e', -4018, 5188, 3.45, 0.12], ['ch_n', -4030, 5222, -2.2, 0.15], ['ch_steps', -4036, 5151, 2.0, 0.1], ['ch_w', -4100, 5202, -0.45, 0.1], ['cs_n', -4128, 5212, -1.9, 0.22], ['cs_nw', -4186, 5196, -1.1, 0.25], ['cs_s', -4120, 5098, 2.0, 0.15], ['via_c', -4085, 5237, 1.2, 0.05]];
for (const [o, x, y, yaw, pitch] of V) { await p.evaluate(([x, y, yaw, pitch]) => { const P = window.__pan, W = P.WALK; Object.assign(W, { x, y, yaw, pitch }); W.z = P.walkGround2(x, y); P.vSim(1, []); }, [x, y, yaw, pitch]); await p.waitForTimeout(7000); await p.screenshot({ path: S + `lm_${o}.png` }); }
await p.evaluate(() => { const P = window.__pan; P.setMode('map'); P.setView({ x: -4105, y: 5160, dist: 150, heading: 200, tilt: 50 }); }); await p.waitForTimeout(9000); await p.screenshot({ path: S + 'lm_air.png' });
await b.close();

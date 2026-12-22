// node ../tests/walk3p.mjs (from web/): third-person walking: idle, walk, run (real-time key presses), side view of the cycle
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 560 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/test.html');
await p.waitForFunction(() => window.__ready, null, { timeout: 150000 }); await p.waitForTimeout(1500);
await p.evaluate(() => { localStorage.setItem('pan.me', JSON.stringify({ name: 'T', look: { hair: 'pony', hairCol: 4, top: 'shirt', topCol: 5, pattern: 'stripes', patCol: 0, bottom: 'shorts', botCol: 2, shoes: 'sneakers', shoeCol: 13, hat: 'straw', extra: 'backpack', extraCol: 14 }, updated: 1 })); });
await p.reload(); await p.waitForFunction(() => window.__ready, null, { timeout: 150000 }); await p.waitForTimeout(1500);
await p.evaluate(() => { const P = window.__pan; P.STYLE.date = '2026-07-10'; P.updateSun(11); P.setView({ x: -4176, y: 5172, dist: 120, tilt: 60, heading: 0 }); P.setMode('walk', true); });
await p.waitForTimeout(3500); await p.screenshot({ path: S + 'w3_idle.png' });
await p.keyboard.down('w'); await p.waitForTimeout(1600); await p.screenshot({ path: S + 'w3_walk.png' });
await p.keyboard.down('Shift'); await p.waitForTimeout(1400); await p.screenshot({ path: S + 'w3_run.png' }); await p.keyboard.up('Shift'); await p.keyboard.up('w');
// side views: freeze the rig at phases
for (const [n, v, ph] of [['a', 1.4, 1.57], ['b', 1.4, 0], ['c', 5.2, 1.57]]) {
  await p.evaluate(([v, ph]) => { const P = window.__pan; P.WALK.yaw = P.WALK.h + 1.57; const R = P.WALK.rig; R.ph = ph; for (let k = 0; k < 30; k++) { R.ph = ph; P.animRig(R, 0.05, v, 0); } R.ph = ph; P.animRig(R, 0.0001, v, 0); P.WALK.freeze = true; }, [v, ph]);
  await p.waitForTimeout(800); await p.screenshot({ path: S + `w3_side_${n}.png` });
}
await b.close();

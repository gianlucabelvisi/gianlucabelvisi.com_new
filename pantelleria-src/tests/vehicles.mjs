// node ../tests/vehicles.mjs (from web/): every vehicle with the islander aboard, side view + chase view
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const only = (process.env.ONLY || 'panda,rally,vespa,kart,plane,heli').split(',');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 560 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/test.html');
await p.waitForFunction(() => window.__ready, null, { timeout: 150000 }); await p.waitForTimeout(2500);
await p.evaluate(() => window.__pan.setView({ x: -1640, y: 4830, dist: 200, tilt: 60, heading: 0 })); await p.waitForTimeout(2000);
for (const k of only) {
  await p.evaluate((k) => { const P = window.__pan;
    if (k === 'plane' || k === 'heli') { P.setMode(k, true); } else { P.setMode('car', true); P.makeCar(k, true); P.VEH.car.group.visible = true; }
  }, k);
  await p.waitForTimeout(3000);
  for (const [tag, az, pit] of [['side', 1.75, 0.18], ['chase', 0, 0.35]]) {
    await p.evaluate(({ az, pit, k }) => { const P = window.__pan, V = P.VEH; const h = k === 'plane' ? V.plane.s.psi : k === 'heli' ? V.heli.s.psi : V.car.h;
      V.cam = az ? 'free' : 'follow'; V.freeAz = h + az; V.yaw = 0; V.pitch = pit; }, { az, pit, k });
    await p.waitForTimeout(2500); await p.screenshot({ path: `${S}veh_${k}_${tag}.png` });
  }
}
await b.close();

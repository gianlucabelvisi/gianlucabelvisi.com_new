import { chromium } from 'playwright';
const S = process.env.OUT || './';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 560 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load')) console.log('ERR', m.text().slice(0, 300)); });
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/test.html');
await p.waitForFunction(() => window.__ready, null, { timeout: 120000 });
console.log(await p.evaluate(() => { const P = window.__pan, S = P.STYLE, d0 = S.date, out = { date: d0, hour: S.hour };
  S.date = '2026-12-09'; for (const h of [7.5, 12, 16.7]) { P.updateSun(h); out['dec' + h] = [P.SKY.el.toFixed(1)]; }
  S.date = '2026-06-21'; P.updateSun(13.2); out.jun = P.SKY.el.toFixed(1); S.date = '2026-12-24'; P.updateSun(23); out.moon24 = [P.SKY.moonEl.toFixed(1), P.SKY.moonFrac.toFixed(2)]; S.date = d0; return JSON.stringify(out); }));
const shots = [['nc_back.png', 0.6]];
for (const [out, az] of shots) {
  await p.evaluate(([az]) => { const P = window.__pan, x = -4170, y = 5180, h = 0.9; P.STYLE.date = '2026-12-24'; P.updateSun(22.5); P.setView({ x, y, dist: 60, heading: 0, tilt: 50 }); P.setMode('car', true); P.makeCar('panda', true); const c = P.VEH.car; Object.assign(c, { x, y, h, phi: h, v: 0 }); P.vSim(1.5, []);
    if (az) { P.VEH.cam = 'free'; P.VEH.freeAz = h + az; P.VEH.pitch = 0.15; } else P.VEH.cam = 'follow'; }, [az]);
  await p.waitForTimeout(9000); await p.screenshot({ path: S + out });
}
await b.close();

// node ../tests/ui12.mjs (from web/): time-only panel, map options, folded vehicle card, rally card, photo mode, phone dock
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [W, H, tag, mobile] of [[1100, 690, 'desk', false], [375, 700, 'phone', true]]) {
  const p = await b.newPage({ viewport: { width: W, height: H }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
  await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  await p.goto('http://localhost:8765/test.html');
  await p.waitForFunction(() => window.__ready, null, { timeout: 150000 }); await p.waitForTimeout(1500);
  await p.screenshot({ path: `${S}u_${tag}_map.png` });
  if (!mobile) { await p.click('#qTime'); await p.waitForTimeout(500); await p.screenshot({ path: `${S}u_${tag}_time.png` }); await p.click('#qMenu'); await p.waitForTimeout(500); await p.screenshot({ path: `${S}u_${tag}_opts.png` }); await p.click('#qMenu'); }
  await p.evaluate(() => { const P = window.__pan; P.setView({ x: -1640, y: 4830, dist: 150, tilt: 60, heading: 0 }); P.setMode('car', true); P.makeCar('rally', true); P.VEH.car.group.visible = true; });
  await p.waitForTimeout(3000);
  await p.click('#vehBtn'); await p.waitForTimeout(500); await p.screenshot({ path: `${S}u_${tag}_card.png` });
  await p.click('#hudRally'); await p.waitForTimeout(800); await p.screenshot({ path: `${S}u_${tag}_rally.png` });
  await p.click('#rcNo');
  await p.close();
}
await b.close();

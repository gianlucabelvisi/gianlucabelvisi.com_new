// node ../tests/creator.mjs (from web/): the character creator (desktop + phone) and the islander on the Vespa / kart
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [W, H, tag, mobile] of [[1280, 800, 'desk', false], [390, 760, 'phone', true]]) {
  const p = await b.newPage({ viewport: { width: W, height: H }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300))); p.on('console', (m) => m.type() === 'warning' && /islander|convex/.test(m.text()) && console.log('WARN', m.text()));
  await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  await p.goto('http://localhost:8765/test.html');
  await p.waitForFunction(() => window.__ready, null, { timeout: 150000 }); await p.waitForTimeout(1500);
  await p.click('#qMenu'); await p.waitForTimeout(400); await p.click('#mMe'); await p.waitForTimeout(2500);
  await p.screenshot({ path: S + 'cr_' + tag + '_1.png' });
  await p.click('#cTabs button[data-t="clothes"]'); await p.click('#cRand'); await p.waitForTimeout(1500); await p.screenshot({ path: S + 'cr_' + tag + '_2.png' });
  if (!mobile) {
    await p.fill('#cName', 'Gianluca'); await p.click('#cSave'); await p.waitForTimeout(800);
    await p.evaluate(() => { const P = window.__pan; P.setView({ x: -1700, y: 4900, dist: 200, tilt: 60, heading: 0 }); P.setMode('car', true); P.makeCar('vespa', true); P.VEH.cam = 'free'; P.VEH.freeAz = (P.VEH.car.h || 0) + 1.9; P.VEH.pitch = 0.25; });
    await p.waitForTimeout(3500); await p.screenshot({ path: S + 'cr_vespa.png' });
    await p.evaluate(() => { const P = window.__pan; P.makeCar('kart', true); P.VEH.car.group.visible = true; });
    await p.waitForTimeout(2500); await p.screenshot({ path: S + 'cr_kart.png' });
  }
  await p.close();
}
await b.close();

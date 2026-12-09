// node ../tests/ux_shots.mjs (from web/): welcome card, map UI with settings, phone portrait welcome + map
import { chromium } from 'playwright';
const S = process.env.OUT || './';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [W, H, tag, mobile] of [[1280, 800, 'desk', false], [390, 760, 'phone', true]]) {
  const p = await b.newPage({ viewport: { width: W, height: H }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
  await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  await p.goto('http://localhost:8765/test.html?welcome');
  await p.waitForTimeout(2500); await p.screenshot({ path: S + 'ux_' + tag + '_loading.png' });
  await p.waitForFunction(() => window.__ready, null, { timeout: 150000 }); await p.waitForTimeout(5000);
  await p.screenshot({ path: S + 'ux_' + tag + '_welcome.png' });
  await p.click('#loading .wmodes button[data-go="map"]'); await p.waitForTimeout(3000);
  await p.screenshot({ path: S + 'ux_' + tag + '_map.png' });
  await p.click('#qMenu'); await p.waitForTimeout(800); await p.screenshot({ path: S + 'ux_' + tag + '_menu.png' });
  await p.close();
}
await b.close();

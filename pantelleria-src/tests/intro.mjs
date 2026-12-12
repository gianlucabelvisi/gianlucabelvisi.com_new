// node ../tests/intro.mjs (from web/): the loading sky and the descent onto the island (welcome on)
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1100, height: 690 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/test.html?welcome');
await p.waitForTimeout(1800); await p.screenshot({ path: S + 'intro_0.png' });
await p.waitForFunction(() => window.__ready, null, { timeout: 150000 });
for (const [t, n] of [[300, 1], [1800, 2], [4500, 3]]) { await p.waitForTimeout(t); await p.screenshot({ path: S + `intro_${n}.png` }); }
await b.close();

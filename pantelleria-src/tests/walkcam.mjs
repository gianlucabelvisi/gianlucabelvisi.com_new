// node ../tests/walkcam.mjs (from web/): third-person camera beside walls, houses and in town: how often is it squeezed in?
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await br.newPage({ viewport: { width: 640, height: 420 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 200)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/test.html'); await p.waitForFunction(() => window.__ready, null, { timeout: 150000 });
for (const [name, x, y] of [['country', -1699, 3680], ['town', -3980, 5260]]) {
  await p.evaluate(([x, y]) => { const P = window.__pan; P.setMode('map'); P.updateSun(11); P.setView({ x, y, dist: 30, tilt: 55, heading: 0 }); P.setMode('walk'); }, [x, y]); await p.waitForTimeout(9000);
  const x0 = await p.evaluate(() => [window.__pan.WALK.x, window.__pan.WALK.y]); let n = 0, tight = 0;
  for (let i = 0; i < 8; i++) for (const pitch of [0, 0.45]) {
    await p.evaluate(([x, y, a, pitch]) => { const W = window.__pan.WALK; W.x = x; W.y = y; W.yaw = a; W.pitch = pitch; W.camD = 4.4; W.camEl = undefined; }, [name === 'country' ? x : x0[0], name === 'country' ? y : x0[1], i * Math.PI / 4, pitch]);
    await p.waitForTimeout(900); const d = await p.evaluate(() => window.__pan.WALK.camD); n++; if (d < 2) tight++;
    if (i % 2 === 0) await p.screenshot({ path: S + `wc_${name}_${i}_${pitch ? 'low' : 'level'}.png` }); }
  console.log(name, x0.map(Math.round).join(), 'views', n, 'squeezed under 2 m', tight); }
await br.close();

// node ../tests/at.mjs '[[name, x, y, dist, heading, tilt], …]' (from web/): map-view pictures of spots; or ["name","walk",x,y,yaw,pitch]
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/', V = JSON.parse(process.argv[2]);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort()); await p.goto('http://localhost:8765/test.html'); await p.waitForFunction(() => window.__ready, null, { timeout: 170000 });
for (const v of V) {
  if (v[1] === 'walk') { await p.evaluate(([, , x, y, yaw, pitch]) => { const P = window.__pan; if (!document.body.classList.contains('walking')) { P.setMode('map'); P.setView({ x, y, dist: 60, heading: 0, tilt: 55 }); P.setMode('walk'); } const W = P.WALK; Object.assign(W, { x, y, yaw, pitch }); W.z = P.walkGround2(x, y); P.vSim(1, []); }, v); }
  else await p.evaluate(([, x, y, dist, heading, tilt]) => { const P = window.__pan; P.setMode('map'); P.updateSun(11); P.setView({ x, y, dist, heading, tilt }); }, v);
  await p.waitForTimeout(8000); await p.screenshot({ path: S + `at_${v[0]}.png` }); }
await b.close();

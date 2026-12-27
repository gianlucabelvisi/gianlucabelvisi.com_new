// node ../tests/walk80.mjs (from web/): walk into the wine bar's patio and shop, up the church steps beside the wall, over the yard
import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 600, height: 400 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort()); await p.goto('http://localhost:8765/test.html'); await p.waitForFunction(() => window.__ready, null, { timeout: 170000 });
const run = (name, pts) => p.evaluate(([name, pts]) => { const P = window.__pan; if (!document.body.classList.contains('walking')) { P.setView({ x: pts[0][0], y: pts[0][1], dist: 60, heading: 0, tilt: 55 }); P.setMode('walk'); } const W = P.WALK; W.x = pts[0][0]; W.y = pts[0][1]; W.z = P.walkGround2(W.x, W.y); const o = [W.z.toFixed(2)];
  for (const [x, y] of pts.slice(1)) { let k = 0; while (Math.hypot(W.x - x, W.y - y) > 0.5 && k++ < 200) { W.yaw = Math.atan2(y - W.y, x - W.x); P.vSim(0.1, ['w']); } o.push((k > 199 ? 'STUCK at ' + W.x.toFixed(1) + ',' + W.y.toFixed(1) : 'ok') + ' z ' + W.z.toFixed(2)); } return name + ': ' + o.join(' | '); }, [name, pts]);
const Q = (s, t) => [-4496.38 + .8596 * s - .511 * t, 5070.99 + .511 * s + .8596 * t];
console.log(await run('wine bar: street, patio, shop', [Q(-3.4, 6.2), Q(0.9, 5.3), Q(5.6, 5.0), Q(6.2, 4.4), Q(6.3, 2.2)]));
console.log(await run('west steps by the wall', [[-4086.6, 5190.5], [-4079, 5185.5], [-4072.5, 5183.5], [-4070.5, 5181.5]]));
console.log(await run('yard', [[-4490, 5122], [-4496, 5137], [-4500, 5141.8]]));
await b.close();

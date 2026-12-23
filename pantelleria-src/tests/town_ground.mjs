// node ../tests/town_ground.mjs (from web/): the drawn ground against the ground people and wheels use, all over town: a ray straight
// down onto everything drawn at ground level must meet walkGround within a few centimetres; and pictures of several streets
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await br.newPage({ viewport: { width: 900, height: 500 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300))); await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/test.html'); await p.waitForFunction(() => window.__ready, null, { timeout: 170000 });
const SPOTS = [[-4150, 5190], [-4060, 5250], [-3960, 5190], [-3900, 5350], [-4250, 5000], [-3800, 5000], [-4020, 4900], [-4420, 5060], [-3600, 5250], [-4100, 5120]];
let bad = 0, all = 0; const worst = [], every = [];
for (const [x, y] of SPOTS) {
  await p.evaluate(([x, y]) => { const P = window.__pan; P.setMode('map'); P.updateSun(11); P.setView({ x, y, dist: 70, tilt: 40, heading: 20 }); }, [x, y]); await p.waitForTimeout(5000);
  const r = await p.evaluate(([x0, y0]) => { const P = window.__pan, out = [], sc = window.__dbg.rayDown;
    for (let a = -36; a <= 36; a += 4.5) for (let b = -36; b <= 36; b += 4.5) { const x = x0 + a, y = y0 + b; if (P.BLD.some((q) => x > q.x0 - 1 && x < q.x1 + 1 && y > q.y0 - 1 && y < q.y1 + 1) || P.walkBlocked2(x, y)) continue;
      const g = P.walkGround2(x, y), z = sc(x, y, g); if (z !== null) out.push([+(z - g).toFixed(3), +x.toFixed(1), +y.toFixed(1), window.__dbg.STREETS.at(x, y), z === null ? '' : window.__dbg.last]); } return out; }, [x, y]);
  all += r.length; const w = r.filter((q) => Math.abs(q[0]) > 0.07); bad += w.length; every.push(...w); worst.push(...w.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, 3)); console.log(x, y, 'points', r.length, 'off by more than 7 cm:', w.length);
}
{ const by = {}; for (const w of every) by[w[4]] = (by[w[4]] || 0) + 1; console.log('what it is:', JSON.stringify(by)); }
console.log('total', all, 'off', bad, JSON.stringify(worst.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, 10)));
if (process.env.NOPIC) { await br.close(); process.exit(0); }
let k = 0; for (const [x, y, yaw] of [[-4124, 5227, -0.5], [-4060, 5252, 2.6], [-3965, 5195, 0.3], [-4100, 5122, 1.5], [-4155, 5180, 0.8], [-3900, 5352, -2]]) {
  await p.evaluate(([x, y, yaw]) => { const P = window.__pan; P.setMode('map'); P.setView({ x, y, dist: 30, tilt: 55, heading: 0 }); P.setMode('walk'); P.updateSun(11); if (!P.walkBlocked2(x, y)) { P.WALK.x = x; P.WALK.y = y; } P.WALK.z = P.walkGround2(P.WALK.x, P.WALK.y); Object.assign(P.WALK, { yaw, pitch: -0.05, camEl: undefined }); }, [x, y, yaw]);
  await p.waitForTimeout(6000); await p.screenshot({ path: S + `tg_${++k}.png` }); }
await br.close();

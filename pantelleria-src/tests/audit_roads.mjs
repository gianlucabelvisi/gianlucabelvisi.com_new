// node ../tests/audit_roads.mjs (from web/): at sample spots all over the island, plants and walls standing on a carriageway
import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 500, height: 320 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort()); await p.goto('http://localhost:8765/test.html'); await p.waitForFunction(() => window.__ready, null, { timeout: 300000 });
const spots = await p.evaluate(() => { const P = window.__pan, L = [], seen = new Set(); P.ROADS2.forEach((r) => { if (r.tier > 2 || r.w < 2.4 || r.pts.length < 30) return; const i = Math.floor(r.pts.length / 6) * 3, x = r.pts[i], y = r.pts[i + 1], k = Math.floor(x / 1300) + ',' + Math.floor(y / 1300); if (!seen.has(k)) { seen.add(k); L.push([x, y]); } }); return L; });
let tot = [0, 0, 0, 0], ex = [];
for (const [x, y] of spots) { await p.evaluate(([x, y]) => window.__pan.setView({ x, y, dist: 200, heading: 0, tilt: 40 }), [x, y]); await p.waitForTimeout(5000);
  const r = await p.evaluate(() => { const P = window.__pan, T = P.THREE, M = new T.Matrix4(), v = new T.Vector3(); let n = 0, bad = 0, w = 0, wb = 0; const ex = [];
    for (const g of P.DETAIL.tiles.values()) { g.traverse((m) => { if (!m.isInstancedMesh || m.userData.done) return; m.userData.done = 1; for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); v.setFromMatrixPosition(M); n++; const q = P.nearestRoad(v.x, -v.z, 2); if (q && q.r.w >= 2.4 && q.d < q.r.w / 2 - 0.1) { bad++; if (ex.length < 3) ex.push('plant ' + v.x.toFixed(0) + ',' + (-v.z).toFixed(0)); } } });
      const S = g.userData.walls || []; if (g.userData.wd) continue; g.userData.wd = 1; for (let i = 0; i < S.length; i += 6) for (const f of [0, .5, 1]) { const a = S[i] + (S[i + 2] - S[i]) * f, c = S[i + 1] + (S[i + 3] - S[i + 1]) * f, q = P.nearestRoad(a, c, 2); w++; if (q && q.r.w >= 2.4 && q.d < q.r.w / 2 - 0.1) { wb++; if (ex.length < 6) ex.push('wall ' + a.toFixed(0) + ',' + c.toFixed(0)); } } }
    return [n, bad, w, wb, ex]; }); for (let i = 0; i < 4; i++) tot[i] += r[i]; ex.push(...r[4]); }
console.log('spots', spots.length, 'plants', tot[0], 'on roads', tot[1], '| wall points', tot[2], 'on roads', tot[3]); console.log([...new Set(ex)].slice(0, 40).join(' | '));
await b.close();

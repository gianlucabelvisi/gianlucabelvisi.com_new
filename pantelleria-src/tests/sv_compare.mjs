// node ../tests/sv_compare.mjs OUTDIR '[["name",lat,lon,heading], …]' (from web/): our view from a Street View panorama's position (pitch +3, 90° lens), for comparing side by side
import { chromium } from 'playwright';
const [, , OUT, A] = process.argv, V = JSON.parse(A);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 541, height: 560 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort()); await p.goto('http://localhost:8765/test.html'); await p.waitForFunction(() => window.__ready, null, { timeout: 170000 });
await p.evaluate(() => { const P = window.__pan; P.setMode('map'); P.updateSun(12); if (P.setWeather) P.setWeather('clear'); const s = document.createElement('style'); s.textContent = 'body > *:not(#stage):not(canvas) { visibility: hidden !important; } #stage { visibility: visible !important; } #labels { visibility: hidden !important; }'; document.head.append(s);
  (window.__anim = window.__anim || []).push(() => { const C = window.__cam; if (!C) return; const c = P.camera; c.position.set(C.x, C.z, -C.y); c.fov = 92; c.near = 0.2; const h = C.h * Math.PI / 180, t = 3 * Math.PI / 180; c.up.set(0, 1, 0); c.lookAt(C.x + Math.sin(h) * Math.cos(t), C.z + Math.sin(t), -(C.y + Math.cos(h) * Math.cos(t))); c.updateProjectionMatrix(); c.updateMatrixWorld(true); }); });
for (const [n, la, lo, h] of V) {
  const r = await p.evaluate(([la, lo, h]) => { const P = window.__pan, [x, y] = P.fromLatLon(la, lo), g = Math.max(P.carZ(x, y), P.groundTop(x, y)); window.__cam = null; P.setView({ x: x + Math.sin(h * Math.PI / 180) * 25, y: y + Math.cos(h * Math.PI / 180) * 25, dist: 40, heading: h, tilt: 70 }); window.__cam = { x, y, z: g + 2.4, h }; return [x.toFixed(1), y.toFixed(1), g.toFixed(1)].join(' '); }, [la, lo, h]);
  await p.waitForTimeout(7000); for (let i = 0; i < 3; i++) { await p.evaluate(() => window.dispatchEvent(new Event('resize'))); await p.waitForTimeout(500); } await p.screenshot({ path: OUT + '/' + n + '.png' }); console.log(n, r); }
await b.close();

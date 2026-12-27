// node ../tests/sv_pin.mjs VIEWS.json FINDINGS.json OUT.json DIR (from web/): turn "pixel x, y in view n" findings into reports, using the map's own picker
import { chromium } from 'playwright'; import fs from 'fs';
const [, , VF, FF, OF, DIR] = process.argv, V = JSON.parse(fs.readFileSync(VF)), F = JSON.parse(fs.readFileSync(FF)), out = [];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 541, height: 560 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort()); await p.goto('http://localhost:8765/test.html'); await p.waitForFunction(() => window.__ready, null, { timeout: 170000 });
await p.evaluate(() => { const P = window.__pan; P.setMode('map'); P.updateSun(12); const s = document.createElement('style'); s.textContent = 'body > *:not(#stage):not(canvas) { visibility: hidden !important; pointer-events: none !important; } #stage { visibility: visible !important; }'; document.head.append(s);
  (window.__anim = window.__anim || []).push(() => { const C = window.__cam; if (!C) return; const c = P.camera; c.position.set(C.x, C.z, -C.y); c.fov = 92; c.near = 0.2; const h = C.h * Math.PI / 180, t = 3 * Math.PI / 180; c.up.set(0, 1, 0); c.lookAt(C.x + Math.sin(h) * Math.cos(t), C.z + Math.sin(t), -(C.y + Math.cos(h) * Math.cos(t))); c.updateProjectionMatrix(); c.updateMatrixWorld(true); }); });
for (const [n, la, lo, h] of V) { const L = F.filter((f) => String(f[0]) === n); if (!L.length) continue;
  await p.evaluate(([la, lo, h]) => { const P = window.__pan, [x, y] = P.fromLatLon(la, lo), g = Math.max(P.carZ(x, y), P.groundTop(x, y)); window.__cam = null; P.setView({ x: x + Math.sin(h * Math.PI / 180) * 25, y: y + Math.cos(h * Math.PI / 180) * 25, dist: 40, heading: h, tilt: 70 }); window.__cam = { x, y, z: g + 2.4, h }; }, [la, lo, h]); await p.waitForTimeout(7000);
  for (const [, px, py, kind, note] of L) { await p.evaluate(() => { const P = window.__pan; if (!P.REP.on) document.getElementById('qRep').click(); else document.getElementById('repAgain').click(); }); await p.mouse.click(px, py); await p.waitForTimeout(250);
    const r = await p.evaluate(() => { const q = window.__pan.REP.pt; return q && { x: q.x, y: q.y, z: q.z, what: q.what, auto: window.__pan.REP.kind }; }); if (!r) { console.log('MISS', n, px, py, note.slice(0, 50)); continue; }
    const cam = await p.evaluate(() => window.__cam); out.push({ v: n, px, py, kind, auto: r.auto, d: Math.hypot(r.x - cam.x, r.y - cam.y), x: r.x, y: r.y, z: r.z, what: r.what, note, h }); }
  await p.evaluate(() => document.getElementById('repX').click()); }
fs.writeFileSync(OF, JSON.stringify(out)); console.log(out.length); await b.close();

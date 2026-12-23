// node ../tests/dirt_feel.mjs [page] (from web/): how each vehicle takes a bend on asphalt and dirt: 1.2 s of full lock on the
// power at 15 m/s, then hands off. Peak slide angle, how long it takes to settle, how far it runs wide, speed kept; and what
// lifting off or opposite lock does. Numbers only; run it on two builds to compare.
import { chromium } from 'playwright';
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await br.newPage({ viewport: { width: 400, height: 300 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 200)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/' + (process.argv[2] || 'test.html')); await p.waitForFunction(() => window.__ready, null, { timeout: 150000 });
console.log(await p.evaluate(() => { const P = window.__pan, V = P.VEH, { stepCar, resetRide } = window.__dbg, out = []; P.setView({ x: -2115, y: 3436, dist: 110, heading: 80, tilt: 55 }); P.setMode('car');
  if (P.setRallyStyle) P.setRallyStyle('rally');
  const run = (type, surf, after) => { P.makeCar(type, true); const c = V.car, h = Math.atan2(407, 1688), dt = 0.02; resetRide(c); V.forceSurf = surf; V.keys.clear();
    Object.assign(c, { x: -2115, y: 3436, h, phi: h, steer: 0, v: 15, gas: 0.8, brk: 0, air: false, z: undefined, vz: 0, drift: 0, tumble: null, slip: 0 });
    let peak = 0, settle = 0, end = 0, vEnd = 0, bad = false; V.keys.add('w'); V.keys.add('a');
    for (let i = 0; i < 200; i++) { if (i === 60) { V.keys.delete('a'); if (after === 'lift') V.keys.delete('w'); if (after === 'counter') V.keys.add('d'); end = c.slip; vEnd = c.v; } if (i === 85) V.keys.delete('d'); stepCar(c, dt); if (!Number.isFinite(c.h + c.v + c.slip)) bad = true; peak = Math.max(peak, Math.abs(c.slip)); if (i >= 60 && Math.abs(c.slip) > 0.06) settle = (i - 60) * dt; }
    return `peak ${(peak * 57.3).toFixed(0).padStart(3)}°  settles ${settle.toFixed(2)} s  turned ${((c.h - h) * 57.3).toFixed(0).padStart(4)}°  speed ${vEnd.toFixed(1)}${bad ? ' NaN!' : ''}${c.hit ? ' hit ' + c.hit : ''}`; };
  for (const t of ['rally', 'panda', 'vespa', 'kart']) for (const s of ['asphalt', 'dirt']) for (const a of s === 'dirt' ? ['power', 'lift', 'counter'] : ['power']) out.push(`${t.padEnd(6)} ${s.padEnd(8)} ${a.padEnd(8)} ` + run(t, s, a)); V.forceSurf = null; return out.join('\n'); }));
await br.close();

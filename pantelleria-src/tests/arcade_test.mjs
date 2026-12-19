import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 500, height: 320 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/test.html');
await p.waitForFunction(() => window.__ready, null, { timeout: 90000 });
await p.evaluate(() => window.__pan.setView({ x: -2115, y: 3436, dist: 200, heading: 60, tilt: 50 })); await p.waitForTimeout(2500);
console.log(JSON.stringify(await p.evaluate(() => { const P = window.__pan, out = {}; P.setMode('car', true); P.makeCar('rally', true); P.VEH.forceSurf = 'asphalt';
  // The old straight-line run hit a harbour wall before the first turn.
  // Use the runway axis and reset the suspension and pedal state for each run.
  const h = Math.atan2(407, 1688);
  const launch = c => {
    window.__dbg.resetRide(c);
    Object.assign(c, { x: -2115, y: 3436, h, phi: h, v: 0, steer: 0, drift: 0, slip: 0, gas: 0, brk: 0, z: undefined, vz: 0, air: false, tumble: null });
    P.vSim(5, ['w']);
    if (c.hit || c.v < 20) throw Error('Run-up blocked before drift test');
  };
  for (const st of ['rally', 'arcade']) { P.setRallyStyle(st); const c = P.VEH.car; launch(c);
    const v0 = c.v * 3.6; const tr = [];
    P.vSim(0.6, ['a']); tr.push(['lift+A 0.6s', +c.drift.toFixed(2), Math.round(c.slip * 57.3)]);
    P.vSim(1.5, ['w', 'a']); tr.push(['gas+A 1.5s', +c.drift.toFixed(2), Math.round(c.slip * 57.3), Math.round(c.v * 3.6)]);
    P.vSim(1.5, ['w', 'a']); tr.push(['gas+A 3s', +c.drift.toFixed(2), Math.round(c.slip * 57.3), Math.round(c.v * 3.6)]);
    P.vSim(0.8, ['w', 'd']); tr.push(['opposite 0.8s', +c.drift.toFixed(2), Math.round(c.slip * 57.3)]);
    P.vSim(1.0, ['w']); tr.push(['straight 1s', +c.drift.toFixed(2), Math.round(c.slip * 57.3)]);
    launch(c); P.vSim(3, ['w', 'a']); tr.push(['gas+A only (no lift) 3s', +c.drift.toFixed(2), Math.round(c.slip * 57.3)]);
    out[st] = { kmh: Math.round(v0), tr }; } return out; })));
await b.close();

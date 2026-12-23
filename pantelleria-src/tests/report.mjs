// node ../tests/report.mjs (from web/): the report tool without a backend: click a house, a road, send, pins and list
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/test.html');
await p.waitForFunction(() => window.__ready, null, { timeout: 150000 }); await p.waitForTimeout(3000);
// a village house (not town), and a main road point
const tgt = await p.evaluate(() => { const P = window.__pan, h = P.BLD.find((q) => !q.town && Math.hypot(q.cx - -3300, q.cy - 5000) < 900 && q.x1 - q.x0 > 9);
  const r = P.ROADS2.find((q) => q.tier <= 1 && q.pts.length > 30 && Math.hypot(q.pts[0] + 3000, q.pts[1] - 4500) < 1500); const k = Math.floor(r.pts.length / 6) * 3;
  P.updateSun(11); return { h: [h.cx, h.cy, h.num], r: [r.pts[k], r.pts[k + 1]] }; });
console.log(JSON.stringify(tgt));
async function at(x, y, what, note) {
  await p.evaluate(([x, y]) => window.__pan.setView({ x, y, dist: 70, tilt: 45, heading: 20 }), [x, y]); await p.waitForTimeout(2500);
  await p.mouse.click(550, 350); await p.waitForTimeout(400);
  const r = await p.evaluate(() => ({ kind: window.__pan.REP.kind, what: document.getElementById('repWhat').textContent }));
  console.log(what, '->', JSON.stringify(r));
  await p.click('#repWhy button'); await p.fill('#repNote', note); await p.screenshot({ path: S + `rep_${what}.png` }); await p.click('#repSend'); await p.waitForTimeout(600);
}
await p.keyboard.press('i'); await p.waitForTimeout(300);
await at(tgt.h[0], tgt.h[1], 'house', 'This house has two floors, not one');
await at(tgt.r[0], tgt.r[1], 'road', 'This stretch is a dirt track');
await p.evaluate(() => window.__pan.setView({ x: -3200, y: 4800, dist: 900, tilt: 50, heading: 20 })); await p.waitForTimeout(2500);
console.log('list', await p.evaluate(() => window.__pan.REP.list.map((r) => r.kind + ':' + r.note).join(' | ')), 'pins', await p.evaluate(() => document.querySelectorAll('#repPins div').length));
await p.screenshot({ path: S + 'rep_list.png' });
await p.keyboard.press('Escape'); await p.evaluate(() => { window.__pan.setView({ x: -2115, y: 3436, dist: 110, heading: 80, tilt: 55 }); window.__pan.setMode('car'); }); await p.waitForTimeout(4000); await p.keyboard.press('i'); await p.waitForTimeout(500); await p.mouse.click(420, 420); await p.waitForTimeout(700);
console.log('in the car ->', await p.evaluate(() => window.__pan.VEH.mode + ' · ' + window.__pan.REP.kind + ' · ' + document.getElementById('repT').textContent));
await p.screenshot({ path: S + 'rep_car.png' });
await b.close();

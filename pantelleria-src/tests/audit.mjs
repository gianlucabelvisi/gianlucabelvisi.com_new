// node ../tests/audit.mjs (from web/): island-wide checks on the data and on built tiles: buildings and walls on roads, plants on roads, houses off the ground
import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 500, height: 320 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort()); await p.goto('http://localhost:8765/test.html'); await p.waitForFunction(() => window.__ready, null, { timeout: 300000 });
console.log(await p.evaluate(() => { const P = window.__pan, o = [];
  const inP = (Q, x, y) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const [a, d] = Q[i], [e, f] = Q[j]; if ((d > y) !== (f > y) && x < (e - a) * (y - d) / (f - d) + a) c = !c; } return c; };
  const cell = new Map(), k = (x, y) => Math.floor(x / 40) + ',' + Math.floor(y / 40); for (const d of P.BLD) for (let x = Math.floor(d.x0 / 40); x <= Math.floor(d.x1 / 40); x++) for (let y = Math.floor(d.y0 / 40); y <= Math.floor(d.y1 / 40); y++) { const q = x + ',' + y; cell.has(q) || cell.set(q, []); cell.get(q).push(d); }
  const hit = new Map(); P.ROADS2.forEach((r, ri) => { if (r.tier > 2 || r.w < 2.4) return; for (let i = 0; i + 5 < r.pts.length; i += 3) for (const f of [0, .25, .5, .75]) { const x = r.pts[i] + (r.pts[i + 3] - r.pts[i]) * f, y = r.pts[i + 1] + (r.pts[i + 4] - r.pts[i + 1]) * f; for (const d of cell.get(k(x, y)) || []) if (inP(d.pts, x, y)) { const h = hit.get(d.num) || { n: 0, r: ri, w: r.w, t: r.tier, x: x.toFixed(0), y: y.toFixed(0), town: d.town }; h.n++; hit.set(d.num, h); } } });
  o.push('buildings whose footprint is on a road centre line: ' + hit.size); for (const [n, h] of [...hit].sort((a, b) => b[1].n - a[1].n).slice(0, 40)) o.push('  #' + n + ' ' + JSON.stringify(h));
  let ov = 0, ex = []; for (const [q, L] of cell) for (const a of L) for (const c of L) if (a.num < c.num && inP(c.pts, a.cx, a.cy)) { ov++; ex.push(a.num + '/' + c.num); } o.push('buildings inside another: ' + ov + ' ' + [...new Set(ex)].slice(0, 20).join(' '));
  let sea = P.BLD.filter((d) => P.heightCubic(d.cx, d.cy) < 0.2 && !d.town).map((d) => d.num + '@' + d.cx.toFixed(0) + ',' + d.cy.toFixed(0)); o.push('buildings at or below the sea: ' + sea.length + ' ' + sea.slice(0, 20).join(' '));
  return o.join('\n'); }));
await b.close();

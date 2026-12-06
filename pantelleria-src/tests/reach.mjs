// walkability probe (2026-12-06): flood-fill on a 0.5 m grid from a start point with the walk rules (walkBlocked, step up
// <= 0.45 m); reports which target points can be reached on foot. Usage (from web/): node ../tests/reach.mjs '[{name,start:[x,y],box:[x0,y0,x1,y1],targets:{label:[x,y]}}]'
import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 400, height: 300 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/test.html');
await p.waitForFunction(() => window.__ready, null, { timeout: 120000 });
for (const S of JSON.parse(process.argv[2])) {
  await p.evaluate((S) => window.__pan.setView({ x: S.start[0], y: S.start[1], dist: 120, heading: 0, tilt: 40 }), S);
  await p.waitForTimeout(6000);
  const r = await p.evaluate((S) => {
    const P = window.__pan, G = 0.5, [x0, y0, x1, y1] = S.box, nx = Math.round((x1 - x0) / G), ny = Math.round((y1 - y0) / G);
    const key = (i, j) => j * nx + i, seen = new Uint8Array(nx * ny), q = [];
    const gr = (x, y) => P.walkGround2(x, y), bl = (x, y) => P.walkBlocked2(x, y);
    const si = Math.round((S.start[0] - x0) / G), sj = Math.round((S.start[1] - y0) / G);
    if (bl(S.start[0], S.start[1])) return { err: 'start blocked' };
    seen[key(si, sj)] = 1; q.push([si, sj]); let n = 0;
    while (q.length) { const [i, j] = q.pop(); n++; const x = x0 + i * G, y = y0 + j * G, g = gr(x, y);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, c = j + dj; if (a < 0 || c < 0 || a >= nx || c >= ny || seen[key(a, c)]) continue;
        const xx = x0 + a * G, yy = y0 + c * G; if (bl(xx, yy) || gr(xx, yy) - g > 0.45) continue; seen[key(a, c)] = 1; q.push([a, c]); } }
    const out = { cells: n };
    for (const [k, [x, y]] of Object.entries(S.targets)) { const i = Math.round((x - x0) / G), j = Math.round((y - y0) / G); out[k] = !!seen[key(i, j)] + (bl(x, y) ? ' (blocked cell)' : '') + ' z ' + gr(x, y).toFixed(2); }
    return out;
  }, S);
  console.log(S.name, JSON.stringify(r));
}
await b.close();

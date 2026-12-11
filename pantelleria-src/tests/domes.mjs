import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 400, height: 300 } });
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/test.html');
await p.waitForFunction(() => window.__ready, null, { timeout: 120000 });
const r = await p.evaluate(async () => {
  const D = window.__dbg, buf = await D.bin('assets/instances.bin');
  const hdr = new Uint32Array(buf, 0, 2), nd = hdr[0], nt = hdr[1]; let o = 8;
  const dxyz = new Int16Array(buf, o, nd * 3); o += nd * 6; const drh = new Uint8Array(buf, o, nd * 2); o += nd * 2; o += nt * 8;
  const down = new Int16Array(buf, o, nd * 2);
  // owner -> building
  const byC = new Map(); for (const b of D.BLD) byC.set(Math.round(b.cx * 2) + ',' + Math.round(b.cy * 2), b);
  let orphan = 0, town = 0, zbad = [], over = [];
  for (let k = 0; k < nd; k++) {
    const ox = down[k * 2], oy = down[k * 2 + 1]; let b = byC.get(ox + ',' + oy);
    if (!b) for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) b = b || byC.get((ox + dx) + ',' + (oy + dy));
    if (!b) { orphan++; continue; }
    if (b.town) { town++; continue; }
  }
  // close-up cupola overhang check
  let nb = 0; var skipped = 0;
  for (const d0 of D.BLD) {
    if (d0.town || d0.kind !== 0 || D.homeRole(d0)) continue;
    const pts = D.ccw(d0.pts), n = pts.length, o = D.obb(pts); if (!o) continue;
    const area = Math.abs(pts.reduce((s, p, i) => s + p[0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * p[1], 0) / 2); if (area >= 420) continue;
    const nw = Math.max(1, Math.min(3, Math.round(o.W / 5.6))), ndd = Math.max(1, Math.min(6, Math.round(o.L / Math.max(o.W / nw, 4.2))));
    const ra = o.L / ndd - 0.7, rw = o.W / nw - 0.8; if (rw <= 1.6) continue; nb++;
    for (let k = 0; k < ndd; k++) for (let q = 0; q < nw; q++) {
      const off = ((k + 0.5) / ndd - 0.5) * o.L, offw = ((q + 0.5) / nw - 0.5) * o.W, cx = o.cx + o.ux * off - o.uy * offw, cy = o.cy + o.uy * off + o.ux * offw;
      if (!D.inPoly(pts, cx, cy)) continue;
      const F = D.fitDome(D.inset(pts, 0.1), cx, cy, o.ux, o.uy, ra, rw); if (!F) { skipped = (skipped||0)+1; continue; } const [cx2, cy2, ra2, rw2] = F;
      let bad = 0; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]]) { const x = cx2 + o.ux * s * ra2 * 0.42 - o.uy * t * rw2 * 0.42, y = cy2 + o.uy * s * ra2 * 0.42 + o.ux * t * rw2 * 0.42; if (!D.inPoly(pts, x, y)) bad++; }
      if (bad) over.push([Math.round(cx), Math.round(cy), bad, n]);
    }
  }
  return { nd, orphan, town, nb, nover: over.length, skipped, over: over.slice(0, 15) };
});
console.log(JSON.stringify(r));
await b.close();

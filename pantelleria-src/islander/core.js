// ---------------------------------------------------------------- sculpting: signed distances, a mesher, paint
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hyp = Math.hypot, sqrt = Math.sqrt, abs = Math.abs, max = Math.max, min = Math.min, sin = Math.sin, cos = Math.cos, atan2 = Math.atan2, PI = Math.PI;
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };   // a soft weld between two forms
const smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, rx, ry, rz) => { const a = x / rx, b = y / ry, c = z / rz, k0 = sqrt(a * a + b * b + c * c); if (k0 < 1e-4) return -min(rx, ry, rz); const u = a / rx, v = b / ry, w = c / rz; return k0 * (k0 - 1) / sqrt(u * u + v * v + w * w); };
function cone(ax, ay, az, bx, by, bz, r1, r2) {   // a limb: two balls and the skin between them
  const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => { const px = x - ax, py = y - ay, pz = z - az, t = clamp((px * dx + py * dy + pz * dz) / l2, 0, 1), qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t; return sqrt(qx * qx + qy * qy + qz * qz) - (r1 + (r2 - r1) * t); };
}
const box = (x, y, z, a, b, c, r) => { const qx = abs(x) - a + r, qy = abs(y) - b + r, qz = abs(z) - c + r; return hyp(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r; };
function table(rows) {   // a smooth profile: rows [y, v1, v2 …] → f(y, column), looked up every 2 mm
  const y0 = rows[0][0], y1 = rows[rows.length - 1][0], n = Math.ceil((y1 - y0) / 0.002) + 1, w = rows[0].length - 1, T = Array.from({ length: w }, () => new Float32Array(n + 1));
  for (let i = 0; i <= n; i++) { const y = min(y1, y0 + i * 0.002); let k = 0; while (k < rows.length - 2 && y > rows[k + 1][0]) k++; const a = rows[max(0, k - 1)], b = rows[k], c = rows[k + 1], d = rows[min(rows.length - 1, k + 2)], h = c[0] - b[0], t = (y - b[0]) / h;
    for (let q = 0; q < w; q++) { const m1 = (c[q + 1] - a[q + 1]) / max(1e-4, c[0] - a[0]) * h, m2 = (d[q + 1] - b[q + 1]) / max(1e-4, d[0] - b[0]) * h, t2 = t * t, t3 = t2 * t; T[q][i] = (2 * t3 - 3 * t2 + 1) * b[q + 1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c[q + 1] + (t3 - t2) * m2; } }
  return (y, q) => { const u = clamp((y - y0) / 0.002, 0, n - 1), i = u | 0; return T[q][i] + (T[q][i + 1] - T[q][i]) * (u - i); };
}
const outward = (p) => { let v = 0; const { P, N, I } = p; for (let k = 0; k < I.length; k += 3 * max(1, (I.length / 300) | 0)) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2]; v += (uy * wz - uz * wy) * N[a] + (uz * wx - ux * wz) * N[a + 1] + (ux * wy - uy * wx) * N[a + 2] > 0 ? 1 : -1; } return v; };
const newPiece = () => ({ P: [], N: [], I: [], C: null, B: null });
// surface nets on a grid, skipping blocks far from the surface; vertices are pulled onto the exact surface afterwards
function sculpt(f, lo, hi, h) {
  const B = 4, nx = Math.ceil((hi[0] - lo[0]) / h / B) * B + 1, ny = Math.ceil((hi[1] - lo[1]) / h / B) * B + 1, nz = Math.ceil((hi[2] - lo[2]) / h / B) * B + 1, G = new Float32Array(nx * ny * nz).fill(NaN), sy = nx, sz = nx * ny, act = [];
  const far = 3.47 * h * 1.5;
  for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
    if (abs(f(lo[0] + (i + 2) * h, lo[1] + (j + 2) * h, lo[2] + (k + 2) * h)) > far) continue; act.push(i, j, k);
    for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) { let q = i + (j + b) * sy + (k + c) * sz; for (let a = 0; a <= B; a++, q++) if (G[q] !== G[q]) G[q] = f(lo[0] + (i + a) * h, lo[1] + (j + b) * h, lo[2] + (k + c) * h); }
  }
  const O = newPiece(), id = new Map(), P = O.P, N = O.N, I = O.I, cv = new Float32Array(8);
  for (let q = 0; q < act.length; q += 3) for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) {
    const i = act[q] + a, j = act[q + 1] + b, k = act[q + 2] + c, o = i + j * sy + k * sz; let m = 0;
    for (let e = 0; e < 8; e++) { cv[e] = G[o + (e & 1) + ((e >> 1) & 1) * sy + (e >> 2) * sz]; if (cv[e] < 0) m |= 1 << e; }
    if (m === 0 || m === 255) continue;
    let X = 0, Y = 0, Z = 0, n = 0;
    for (let e = 0; e < 8; e++) for (let d = 1; d < 8; d <<= 1) if (!(e & d)) { const g = e | d; if (((m >> e) & 1) !== ((m >> g) & 1)) { const t = cv[e] / (cv[e] - cv[g]); X += (e & 1) + (d === 1 ? t : 0); Y += ((e >> 1) & 1) + (d === 2 ? t : 0); Z += (e >> 2) + (d === 4 ? t : 0); n++; } }
    let x = lo[0] + (i + X / n) * h, y = lo[1] + (j + Y / n) * h, z = lo[2] + (k + Z / n) * h, gx, gy, gz; const e = h * 0.35;
    for (let s = 0; s < 2; s++) { const f0 = f(x, y, z); gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); const l = sqrt(gx * gx + gy * gy + gz * gz) || 1; if (s === 0) { const st = clamp(f0 * 2 * e / l, -h * 0.5, h * 0.5) / l; x -= gx * st; y -= gy * st; z -= gz * st; } gx /= l; gy /= l; gz /= l; }
    id.set(o, P.length / 3); P.push(x, y, z); N.push(gx, gy, gz);
  }
  const quad = (a, b, c, d, fl) => { if (a === undefined || b === undefined || c === undefined || d === undefined) return; if (fl) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c); };
  for (const o of id.keys()) { const s = G[o] < 0;
    const s1 = G[o + 1] < 0, s2 = G[o + sy] < 0, s3 = G[o + sz] < 0;
    if (s !== s1) quad(id.get(o), id.get(o - sy), id.get(o - sy - sz), id.get(o - sz), s);
    if (s !== s2) quad(id.get(o), id.get(o - sz), id.get(o - sz - 1), id.get(o - 1), s);
    if (s !== s3) quad(id.get(o), id.get(o - 1), id.get(o - 1 - sy), id.get(o - sy), s); }
  return O;
}
// ---- paint: whole pieces, soft tints, and crisp shapes cut into the mesh along their outline
const _c = new THREE.Color(), hex = (c) => { _c.set(c); return [_c.r, _c.g, _c.b]; };
function paint(p, col) { const n = p.P.length / 3, C = p.C = new Array(n * 3); if (typeof col === 'function') { for (let i = 0; i < n; i++) { const c = col(p.P[i * 3], p.P[i * 3 + 1], p.P[i * 3 + 2]); C[i * 3] = c[0]; C[i * 3 + 1] = c[1]; C[i * 3 + 2] = c[2]; } } else { const c = hex(col); for (let i = 0; i < n; i++) { C[i * 3] = c[0]; C[i * 3 + 1] = c[1]; C[i * 3 + 2] = c[2]; } } return p; }
const copyPiece = (p) => ({ P: p.P.slice(), N: p.N.slice(), I: p.I.slice(), C: p.C && p.C.slice(), B: p.B, W: p.W && p.W.slice() });
let FINEST = 0.0016;   // no triangle side is cut below this
const placeIds = (p) => { const n = p.P.length / 3, W = (p.W ||= []); for (let i = W.length; i < n; i++) W.push(i); return W; };   // which vertices sit in the same place (a colour edge doubles them)
function refine(p, g, depth) {   // cut the mesh finer near the line g = 0, so lines thinner than a cell come out whole. A cut side is cut in both triangles that share it: no cracks
  placeIds(p); for (let d = 0; d < depth; d++) { const { P, N, C, I, W } = p, n = P.length / 3, v = new Float32Array(n), out = [], M = new Map(), S = new Map(); for (let i = 0; i < n; i++) v[i] = g(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    const len = (a, b) => hyp(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]), key = (a, b) => (a < b ? a * 4e6 + b : b * 4e6 + a); let any = false;
    for (let k = 0; k < I.length; k += 3) { const a = I[k], b = I[k + 1], c = I[k + 2], m = min(abs(v[a]), abs(v[b]), abs(v[c])); if (m > 0.2) continue; const ab = len(a, b), bc = len(b, c), ca = len(c, a), e = max(ab, bc, ca); if (m < e * 0.62 && e > FINEST) { any = true; if (ab > e * 0.55) S.set(key(W[a], W[b]), -1); if (bc > e * 0.55) S.set(key(W[b], W[c]), -1); if (ca > e * 0.55) S.set(key(W[c], W[a]), -1); } }
    if (!any) return;
    const mid = (a, b) => { const wk = key(W[a], W[b]), w = S.get(wk); if (w === undefined) return -1; const k = key(a, b); let m = M.get(k); if (m === undefined) { m = P.length / 3; for (let q = 0; q < 3; q++) { P.push((P[a * 3 + q] + P[b * 3 + q]) / 2); N.push((N[a * 3 + q] + N[b * 3 + q]) / 2); C.push((C[a * 3 + q] + C[b * 3 + q]) / 2); } if (w < 0) S.set(wk, m); W.push(w < 0 ? m : w); M.set(k, m); } return m; };
    for (let k = 0; k < I.length; k += 3) { const T = [I[k], I[k + 1], I[k + 2]], H = [mid(T[0], T[1]), mid(T[1], T[2]), mid(T[2], T[0])], c = (H[0] >= 0) + (H[1] >= 0) + (H[2] >= 0);
      if (!c) out.push(T[0], T[1], T[2]); else if (c === 3) out.push(T[0], H[0], H[2], H[0], T[1], H[1], H[2], H[1], T[2], H[0], H[1], H[2]);
      else if (c === 1) { const r = H.findIndex((x) => x >= 0), a = T[r], b = T[(r + 1) % 3], q = T[(r + 2) % 3]; out.push(a, H[r], q, H[r], b, q); }
      else { const r = H.findIndex((x) => x < 0), a = T[r], b = T[(r + 1) % 3], q = T[(r + 2) % 3], x = H[(r + 1) % 3], y = H[(r + 2) % 3]; out.push(x, q, y); if (len(a, x) < len(b, y)) out.push(a, b, x, a, x, y); else out.push(a, b, y, b, x, y); } }
    p.I = out; } }
function stencil(p, g, col, fine = 0) {
  if (fine) refine(p, g, fine);   // where g(x, y, z) < 0 the piece takes the colour, with a clean edge
  const { P, N, C } = p, W = placeIds(p), n = P.length / 3, v = new Float32Array(n), out = [], c = hex(col), at = new Map(), aw = new Map(); for (let i = 0; i < n; i++) v[i] = g(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  const twin = new Map(), inn = (i) => { let t = twin.get(i); if (t === undefined) { t = P.length / 3; for (let q = 0; q < 3; q++) { P.push(P[i * 3 + q]); N.push(N[i * 3 + q]); C.push(c[q]); } W.push(W[i]); twin.set(i, t); } return t; };
  const mid = (a, b) => { const key = a < b ? a * 4e6 + b : b * 4e6 + a; let m = at.get(key); if (!m) { const t = v[a] / (v[a] - v[b]); m = []; const wk = W[a] < W[b] ? W[a] * 4e6 + W[b] : W[b] * 4e6 + W[a]; let w = aw.get(wk); if (w === undefined) aw.set(wk, w = P.length / 3); for (let s = 0; s < 2; s++) { m.push(P.length / 3); W.push(w); for (let q = 0; q < 3; q++) P.push(P[a * 3 + q] + (P[b * 3 + q] - P[a * 3 + q]) * t); for (let q = 0; q < 3; q++) N.push(N[a * 3 + q] + (N[b * 3 + q] - N[a * 3 + q]) * t); const o = v[a] < 0 ? b : a; for (let q = 0; q < 3; q++) C.push(s ? c[q] : C[o * 3 + q]); } at.set(key, m); } return m; };
  for (let k = 0; k < p.I.length; k += 3) { const T = [p.I[k], p.I[k + 1], p.I[k + 2]], s = T.map((i) => v[i] < 0), m = s[0] + s[1] + s[2];
    if (m === 0) out.push(...T); else if (m === 3) out.push(inn(T[0]), inn(T[1]), inn(T[2]));
    else { const lone = m === 1 ? s.indexOf(true) : s.indexOf(false), a = T[lone], b = T[(lone + 1) % 3], d = T[(lone + 2) % 3], ab = mid(a, b), ad = mid(a, d), A = m === 1 ? 1 : 0, Z = 1 - A, f = (i) => (m === 1 ? i : inn(i)), fa = m === 1 ? inn(a) : a; out.push(fa, ab[A], ad[A], ab[Z], f(b), f(d), ab[Z], f(d), ad[Z]); } }
  p.I = out; return p;
}
// ---- made pieces: ribbons of hair, turned shapes, anything from three.js
function sweep(pts, wd, th, out, { n = 12, m = 8, twist = 0 } = {}) {   // a tapered strand along pts; wd/th: half width and thickness along 0…1; out: which way its face looks
  const cv = new THREE.CatmullRomCurve3(pts.map((q) => (q.isVector3 ? q : new THREE.Vector3(...q)))), O = newPiece(), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { const t = i / n; cv.getPoint(t, c); cv.getTangent(t, T); const o = typeof out === 'function' ? out(c, t) : out; N.copy(o).addScaledVector(T, -o.dot(T)).normalize(); if (twist) N.applyAxisAngle(T, twist * t); B.crossVectors(T, N); const w = max(1e-4, wd(t)), h = max(1e-4, th(t));
    for (let k = 0; k < m; k++) { const a = k / m * 2 * PI, x = cos(a), y = sin(a); O.P.push(c.x + B.x * x * w + N.x * y * h, c.y + B.y * x * w + N.y * y * h, c.z + B.z * x * w + N.z * y * h); const l = hyp(x / w, y / h); O.N.push((B.x * x / w + N.x * y / h) / l, (B.y * x / w + N.y * y / h) / l, (B.z * x / w + N.z * y / h) / l); } }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * m + k, b = i * m + (k + 1) % m, d = a + m, e = b + m; O.I.push(a, b, e, a, e, d); }
  for (const [r, s] of [[0, 1], [n, 0]]) { cv.getPoint(r / n, c); cv.getTangent(r / n, T); const z = s ? -1 : 1, i0 = O.P.length / 3; O.P.push(c.x, c.y, c.z); O.N.push(T.x * z, T.y * z, T.z * z); for (let k = 0; k < m; k++) { const a = r * m + k, b = r * m + (k + 1) % m; s ? O.I.push(i0, b, a) : O.I.push(i0, a, b); } }
  return O;
}
function solid(g) { if (!g.attributes.normal) g.computeVertexNormals(); const n = g.attributes.position.count; return { P: Array.from(g.attributes.position.array), N: Array.from(g.attributes.normal.array), I: g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i), C: null, B: null }; }
function turned(pts, seg = 40) { const v = pts.map(([r, y]) => new THREE.Vector2(r, y)); return solid(new THREE.LatheGeometry(v, seg)); }
function xf(p, m) { const a = new THREE.Vector3(), n = new THREE.Matrix3().getNormalMatrix(m); for (let i = 0; i < p.P.length; i += 3) { a.set(p.P[i], p.P[i + 1], p.P[i + 2]).applyMatrix4(m); p.P[i] = a.x; p.P[i + 1] = a.y; p.P[i + 2] = a.z; a.set(p.N[i], p.N[i + 1], p.N[i + 2]).applyMatrix3(n).normalize(); p.N[i] = a.x; p.N[i + 1] = a.y; p.N[i + 2] = a.z; } if (m.determinant() < 0) for (let k = 0; k < p.I.length; k += 3) { const t = p.I[k]; p.I[k] = p.I[k + 1]; p.I[k + 1] = t; } return p; }
const mat = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

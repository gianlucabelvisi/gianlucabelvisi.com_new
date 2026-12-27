// ---------------------------------------------------------------- the figure (canonical, metres; feet y 0, faces +z)
const J0 = { hip: [0.082, 0.76, 0], knee: [0.09, 0.425, 0.012], ank: [0.092, 0.085, -0.012], sh: [0.168, 1.235, -0.008], elb: [0.212, 1.005, -0.022], wri: [0.238, 0.785, 0.022], hand: [0.246, 0.705, 0.04], head: [0, 1.545, 0], neck: [0, 1.33, -0.005], pel: [0, 0.76, 0] };
const HY = 1.545;   // the middle of the head
// half width, half depth, centre z of the trunk by height
const TRUNK = {
  w: [[0.62, 0.07, 0.07, 0], [0.67, 0.125, 0.095, -0.004], [0.75, 0.152, 0.112, -0.01], [0.84, 0.132, 0.1, -0.002], [0.94, 0.107, 0.084, 0.004], [1.04, 0.124, 0.096, 0.004], [1.13, 0.138, 0.102, 0], [1.2, 0.142, 0.088, -0.006], [1.26, 0.118, 0.068, -0.012], [1.3, 0.066, 0.056, -0.012], [1.36, 0.046, 0.046, -0.006]],
  m: [[0.62, 0.07, 0.07, 0], [0.67, 0.118, 0.092, -0.002], [0.75, 0.134, 0.104, -0.004], [0.84, 0.133, 0.102, 0.002], [0.94, 0.137, 0.102, 0.004], [1.04, 0.16, 0.114, 0.003], [1.13, 0.181, 0.121, 0], [1.2, 0.187, 0.106, -0.008], [1.26, 0.16, 0.083, -0.014], [1.3, 0.09, 0.068, -0.012], [1.36, 0.063, 0.061, -0.006]],
  n: [[0.62, 0.07, 0.07, 0], [0.67, 0.12, 0.094, -0.003], [0.75, 0.142, 0.108, -0.007], [0.84, 0.13, 0.1, 0], [0.94, 0.117, 0.09, 0.004], [1.04, 0.133, 0.1, 0.003], [1.13, 0.15, 0.106, 0], [1.2, 0.156, 0.093, -0.007], [1.26, 0.13, 0.072, -0.013], [1.3, 0.072, 0.059, -0.012], [1.36, 0.05, 0.05, -0.006]],
};
const BUILDS = { slim: [0.93, 0.92, 0, 0, 0.9], reg: [1, 1, 0, 0, 1], round: [1.12, 1.1, 0.058, 0.09, 1.2], strong: [1.09, 1.06, 0.008, 0, 1.18], soft: [1.05, 1.05, 0.022, 0.03, 1.08] };   // width, depth, waist, belly, limbs
function makeFigure(gender, build) {
  const G = { w: 'w', m: 'm', n: 'n' }[gender], [bw, bd, wa, be, li] = BUILDS[build] || BUILDS.reg;
  const rows = TRUNK[G].map(([y, w, d, z]) => { const mid = Math.exp(-(((y - 0.88) / 0.12) ** 2)); return [y, w * (y > 1.29 ? 1 : bw) + wa * mid, d * (y > 1.29 ? 1 : bd) + be * 0.55 * mid, z + be * 0.42 * mid]; });
  const T = table(rows), st = build === 'strong' ? 1 : 0;
  const shX = J0.sh[0] * (G === 'm' ? 1.21 : G === 'w' ? 0.95 : 1.03) * lerp(1, bw, 0.75) - 0.002, armO = max(0, wa * 0.7) + (bw - 1) * 0.1;
  const S = [shX, J0.sh[1], J0.sh[2]], E = [J0.elb[0] + shX - J0.sh[0] + armO, J0.elb[1], J0.elb[2]], W = [J0.wri[0] + shX - J0.sh[0] + armO * 1.25, J0.wri[1], J0.wri[2]];
  const lg = li * (G === 'm' ? 1.05 : G === 'w' ? 0.95 : 1), lm = li * (G === 'm' ? 1.15 : G === 'w' ? 0.95 : 1), hx = J0.hip[0] * lerp(1, bw, 0.6), H = [hx, 0.76, 0], K = [hx + 0.006, J0.knee[1], J0.knee[2]], A = [hx + 0.008, J0.ank[1], J0.ank[2]];
  const trunk = (o) => (x, y, z) => { const yy = clamp(y, 0.62, 1.36), a = T(yy, 0) + o, b = T(yy, 1) + o, zz = z - T(yy, 2), u = abs(x) / a, v = abs(zz) / b, p = 2.35, k0 = Math.pow(Math.pow(u, p) + Math.pow(v, p), 1 / p); const d = (k0 - 1) * min(a, b) * (k0 > 1 ? 1 : 1) * lerp(1, a / b, 0.35 * u / (u + v + 1e-6)); return max(d, 0.62 - o - y, y - 1.36); };
  const tr0 = trunk(0), bust = G === 'w' ? (x, y, z) => ell(abs(x) - 0.052 * bw, y - 1.115, z - 0.07 * bd, 0.05, 0.052, 0.045) : null;
  const F = { G, build, T, S, E, W, H, K, A, bw, lm, lg, shX, armO, be, st };
  F.trunk = (o = 0) => { const t = o ? trunk(o) : tr0, kn = cone(0.03, 1.31, -0.018, S[0] - 0.012, 1.247, -0.014, 0.036 + o, 0.042 * lm + o); return (x, y, z) => { let d = smin(t(x, y, z), kn(abs(x), y, z), 0.04); if (bust && y > 1.02 && y < 1.21) d = smin(d, bust(x, y, z) - o, 0.045); return d; }; };
  F.arm = (o = 0, o2 = o) => { const a = cone(...S, ...E, 0.046 * lm + o, 0.036 * lm + lerp(o, o2, 0.5)), b = cone(...E, ...W, 0.037 * lm + lerp(o, o2, 0.5), 0.025 * lerp(1, lm, 0.6) + o2); return (x, y, z) => smin(a(x, y, z), b(x, y, z), 0.02); };
  F.leg = (o = 0, o2 = o) => { const a = cone(H[0], H[1] - 0.05, H[2], ...K, 0.079 * lg + o, 0.052 * lg + lerp(o, o2, 0.5)), b = cone(K[0], K[1], K[2], ...A, 0.05 * lg + lerp(o, o2, 0.5), 0.032 * lerp(1, lg, 0.6) + o2), c = cone(K[0], K[1] - 0.07, K[2] - 0.016, K[0], K[1] - 0.16, -0.02, 0.045 * lg + o, 0.036 * lg + o); return (x, y, z) => smin(smin(a(x, y, z), b(x, y, z), 0.03), c(x, y, z), 0.05); };
  F.isArm = (X, y) => { if (y < 0.7 || y > 1.3) return false; if (y > 1.17) return X > F.shX + 0.008; const u = proj(X, y, 0, S, E), v = proj(X, y, 0, E, W), ax = u < 0.999 ? lerp(S[0], E[0], u) : lerp(E[0], W[0], v); return X > (T(y, 0) + 0.022 + ax - 0.04) / 2; };
  F.armT = (x, y, z) => { const X = abs(x), t1 = proj(X, y, z, S, E), t2 = proj(X, y, z, E, W); return t1 < 0.999 ? t1 * 0.5 : 0.5 + t2 * 0.5; };   // 0 shoulder … 1 wrist
  return F;
}
const proj = (x, y, z, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; return clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); };
// a hand: palm, four fingers a little curled, a thumb
function handF(F) {
  const [wx, wy, wz] = F.W, dx = (F.W[0] - F.E[0]) * 0.3, dy = -1, q = [], s = lerp(1, F.lm, 0.7) * 1.06, L = (a, b, c) => [wx + a * s + dx * b * 0.12, wy - b * s, wz + c * s];
  const palm = (x, y, z) => { const p = L(0.002, 0.04, 0.006); return ell(x - p[0], y - p[1], z - p[2], 0.0155 * s, 0.036 * s, 0.031 * s); };
  [[-0.022, 0.071, 0.095], [-0.008, 0.076, 0.103], [0.007, 0.075, 0.1], [0.021, 0.07, 0.09]].forEach(([c, a, b], i) => { const z = 0.027 - i * 0.0145 - 0.004; q.push(cone(...L(0.002, 0.052, z), ...L(0.0, a, z * 1.12), 0.0092 * s, 0.0086 * s), cone(...L(0.0, a, z * 1.12), ...L(-0.011, b, z * 1.12), 0.0086 * s, 0.0074 * s)); });
  const t1 = cone(...L(-0.003, 0.022, 0.024), ...L(-0.012, 0.05, 0.046), 0.0125 * s, 0.0098 * s), t2 = cone(...L(-0.012, 0.05, 0.046), ...L(-0.015, 0.071, 0.05), 0.0098 * s, 0.0082 * s);
  const wr = cone(...F.E, ...F.W, 0.037 * F.lm, 0.025 * lerp(1, F.lm, 0.6)), end = L(0, 0.016, 0.002), w2 = cone(...F.W, ...end, 0.025 * lerp(1, F.lm, 0.6), 0.019 * s);
  return (x, y, z) => { let d = smin(palm(x, y, z), w2(x, y, z), 0.02); let f = 1; for (const g of q) f = min(f, g(x, y, z)); d = smin(d, f, 0.008); d = smin(d, smin(t1(x, y, z), t2(x, y, z), 0.006), 0.012); return smin(d, wr(x, y, z), 0.01); };
}
// a foot (bare), and the last every shoe is built on
const footF = (F, o = 0) => { const X = F.A[0] + 0.004, a = cone(X, 0.04, -0.035, X + 0.004, 0.036, 0.07, 0.033 + o, 0.03 + o), toes = [[-0.026, 0.128, 0.0155], [-0.004, 0.13, 0.0118], [0.0125, 0.123, 0.011], [0.0265, 0.112, 0.0102], [0.039, 0.098, 0.0098]].map(([x, z, r]) => [X + 0.002 + x, 0.012 + r * 0.55, z, r + o]), sh = cone(...F.A, F.A[0], 0.06, -0.012, 0.031 * lerp(1, F.lm, 0.6) + o, 0.034 + o);
  return (x, y, z) => { let d = smin(a(x, y, z), ell(x - X - 0.002, y - 0.027, z - 0.075, 0.041 + o, 0.024 + o, 0.05 + o), 0.03); d = smin(d, sh(x, y, z), 0.035); let t = 1; for (const [tx, ty, tz, r] of toes) t = min(t, ell(x - tx, y - ty, z - tz, r, r * 0.95, r * 1.5)); d = smin(d, t, 0.012); return smax(d, 0.004 - o - y, 0.006); }; };
// ---------------------------------------------------------------- the head
const FACES = {   // jaw half width, chin height (down), jaw depth, cheeks, corners, chin point
  round: [0.122, 0.1, 0.108, 0.014, 0, 0], oval: [0.104, 0.118, 0.106, 0.006, 0, 0], square: [0.11, 0.106, 0.106, 0.002, 0.026, 0.001], heart: [0.09, 0.112, 0.1, 0.018, 0, 0.002], long: [0.1, 0.129, 0.105, 0, 0.008, 0.001], strong: [0.114, 0.114, 0.108, 0, 0.03, 0.005],
};
const NOSES = {
  none: null, button: [[0, -0.032, 0.158, 0.0165, 0.0145, 0.016]], long: [[0, 0.008, 0.154, 0.0095, 0.034, 0.012], [0, -0.03, 0.166, 0.015, 0.014, 0.018]], snub: [[0, -0.012, 0.15, 0.0085, 0.022, 0.01], [0, -0.027, 0.166, 0.014, 0.012, 0.016]], wide: [[0, -0.032, 0.158, 0.019, 0.014, 0.016], [0.018, -0.037, 0.147, 0.012, 0.01, 0.012]],
  pointed: [[0, -0.004, 0.156, 0.0085, 0.028, 0.012], [0, -0.028, 0.172, 0.0115, 0.0105, 0.02]], strong: [[0, 0.014, 0.158, 0.0115, 0.026, 0.014], [0, -0.028, 0.166, 0.0175, 0.016, 0.018], [0.015, -0.036, 0.15, 0.01, 0.009, 0.011]],
};
function headF(face, nose, G) {   // in head space (0,0,0 = middle of the head)
  const [jw, jh, jd, ck0, co0, pt0] = FACES[face] || FACES.round, M = G === 'm', ck = M ? ck0 * 0.4 : ck0, co = M ? co0 + 0.014 : co0, pt = M ? max(pt0, 0.004) : pt0, m = M ? 1.075 : G === 'w' ? 0.975 : 1, nz = NOSES[nose];
  return (X, y, z) => { const x = abs(X);
    let d = ell(x, y - 0.036, z + 0.012, 0.154, 0.166, 0.172);
    d = smin(d, ell(x, y + (M ? 0.068 : 0.062), z - 0.034, jw * m, jh * (M ? 1.05 : 1.02), jd), 0.075);
    if (M) d = smin(d, ell(x - 0.05, y - 0.052, z - 0.138, 0.05, 0.012, 0.018), 0.04);   // a brow ridge, a squarer jaw
    if (ck) d = smin(d, ell(x - 0.074, y + 0.052, z - 0.092, 0.042 + ck, 0.036 + ck, 0.034), 0.05);
    if (co) d = smin(d, ell(x - 0.066, y + 0.1, z - 0.024, 0.02 + co, 0.028 + co * 0.5, 0.055), 0.065);
    if (pt) d = smin(d, ell(x, y + 0.062 + jh * 0.76, z - 0.074, 0.026 + pt * 2, 0.024 + pt, 0.034), 0.06);
    d = smax(d, -ell(x - 0.064, y - 0.0, z - 0.196, 0.044, 0.034, 0.05), 0.05);   // shallow eye sockets, a hint of brow
    if (x > 0.1 && y < 0.09 && y > -0.1) { const ex = x - 0.158, ey = y + 0.006, ez = z + 0.014; let e = ell(ex - ez * -0.25, ey, ez, 0.0165, 0.04 - 0.004 * sstep(0, -0.04, ey), 0.027); e = smax(e, -ell(ex - 0.017, ey - 0.004, ez - 0.004, 0.011, 0.024, 0.0145), 0.008); d = smin(d, e, 0.014); }
    if (nz && z > 0.08 && x < 0.07) for (const q of nz) d = smin(d, ell(q[0] ? x - q[0] : X, y - q[1], z - q[2], q[3], q[4], q[5]), 0.017);
    return d; };
}

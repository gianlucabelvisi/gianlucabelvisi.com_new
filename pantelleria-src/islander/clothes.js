// ---------------------------------------------------------------- clothes: a layer over the body, cut and hemmed
const planeAt = (a, b, t) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hyp(...d), p = [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t]; return (x, y, z) => ((x - p[0]) * d[0] + (y - p[1]) * d[1] + (z - p[2]) * d[2]) / l; };
const armCut = (F, s) => { const a = planeAt(F.S, F.E, min(1, s * 2)), b = planeAt(F.E, F.W, max(0, s * 2 - 1)); return s < 0.5 ? a : b; };
const hole = (a, b, y0, z0) => (x, y, z) => { const dy = y - y0, dz = z - z0, v = dz * 0.77 - dy * 0.64, w = dy * 0.77 + dz * 0.64; return max((hyp(x / a, v / b) - 1) * min(a, b), -0.045 - w); }, NCK = hole(0.066, 0.068, 1.305, 0.006);   // a round opening, bored at a slant so its edge meets the skin cleanly
const NECKS = {   // what is cut away at the neck
  crew: hole(0.07, 0.076, 1.3, 0.012), scoop: hole(0.085, 0.108, 1.288, 0.03), v: (x, y, z) => min(NCK(x, y, z), max(abs(x) * 0.93 - (y - 1.135) * 0.36, 0.0 - z)), deep: (x, y, z) => min(NCK(x, y, z), max(abs(x) * 0.93 - (y - 1.075) * 0.34, 0.0 - z)),
  boat: hole(0.12, 0.07, 1.305, 0.0), high: () => 1, square: (x, y, z) => max(abs(x) - 0.074, 1.185 - y, -z - 0.02),
};
function topF(F, { o = 0.012, hem = 0.73, flare = 0.008, sl = 0.42, so = 0.012, se = so, neck = 'crew', strap = 0, body = 0, puff = 0, fold = 0.0025, cuff = 0 } = {}) {
  const T = F.trunk(o), A = F.arm(so, se), cut = sl > 0 ? armCut(F, sl) : null, N = NECKS[neck], t0 = armCut(F, max(0.02, sl - 0.055)), hip = F.leg(o + flare * 0.5 + 0.007);   // the hem goes round the hips and thighs, so shorts never show through it
  return (X, y, z) => { const x = abs(X); let d = T(X, y, z) - flare * sstep(1.05, hem, y) - body * sstep(1.2, 0.98, y) - fold * sstep(0.98, 0.8, y) * sin(X * 38 + y * 22) * sstep(0.05, 0.1, x + abs(z)); if (y < 0.88 && hem < 0.8) d = smin(d, hip(x, y, z) - body * 0.6, 0.05);
    if (cut) { let a = A(x, y, z); if (puff) a = min(a, 9), a -= puff * Math.exp(-(((F.armT(x, y, z) - sl * 0.55) / (sl * 0.5)) ** 2)); if (cuff) a -= cuff * sstep(0, 0.006, t0(x, y, z)); a = smax(a, cut(x, y, z), 0.005); d = smin(d, a, 0.03); } else d = smax(d, strap + x - (F.shX - 0.02) - 9 * max(0, 1.185 - y) ** 2, 0.012);
    d = smax(d, hem - y, 0.006); return smax(d, -N(X, y, z), 0.005); };
}
function legsF(F, { o = 0.01, o2 = o, to = 0.09, top = 0.89, cuff = 0, pleat = 0, knee = 0 } = {}) {
  const T = F.trunk(o), G = F.leg(o, o2);
  return (X, y, z) => { const x = abs(X); let g = G(x, y, z); if (pleat) g -= pleat * sstep(0.62, 0.3, y) * (0.5 + 0.5 * sin(atan2(z, x - F.H[0]) * 5)); if (cuff) g -= cuff * sstep(to + 0.05, to + 0.044, y); let d = smin(y > 0.6 ? T(X, y, z) : 1, g, 0.035); d = smax(d, y - top, 0.005); return smax(d, to - y, 0.005); };
}
function skirtF(F, { hem = 0.5, R = 0.2, waist = 0.88, n = 9, a = 0.055, o = 0.012, pow = 1 } = {}) {
  const w = F.T(waist, 0) + o, d = F.T(waist, 1) + o, hpw = F.T(0.75, 0) + o + 0.004, hpd = F.T(0.75, 1) + o + 0.004, L = waist - hem;
  return (x, y, z) => { const t = clamp((waist - y) / L, 0, 1), th = clamp((waist - y) / (waist - 0.75), 0, 1), q = Math.pow(t, pow), W = max(lerp(w, hpw, sstep(0, 1, th)), lerp(w, R, q)), D = max(lerp(d, hpd, sstep(0, 1, th)), lerp(d, R * 0.92, q)), ph = atan2(x / W, z / D), k = 1 + a * t * cos(ph * n) + a * 0.35 * t * cos(ph * (n * 2 + 1) + 1), zz = z - F.T(clamp(y, 0.75, 1), 2) * (1 - t);
    let f = (hyp(x / (W * k), zz / (D * k)) - 1) * min(W, D) * 0.92; f = smax(f, y - waist, 0.005); f = smax(f, hem - y, 0.005); const inn = (hyp(x / (W * k), zz / (D * k)) - 1) * min(W, D) + 0.02; return max(f, -max(inn, y - hem - 0.05)); };
}
const TBOX = (F, lo, hi) => [[-F.shX - 0.16, lo, -0.21], [F.shX + 0.16, hi, 0.27]];

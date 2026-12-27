// ---------------------------------------------------------------- the islander
const KEEP = new Map();   // finished shapes, by what they depend on (least recently used go first)
function memo(key, make) { let p = KEEP.get(key); if (p) KEEP.delete(key); else p = make(); KEEP.set(key, p); if (KEEP.size > 260) KEEP.delete(KEEP.keys().next().value); return p; }
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const up = (p, dy) => { for (let i = 1; i < p.P.length; i += 3) p.P[i] += dy; return p; };
const only = (p, f, all = 0) => { const { P, I } = p, k = new Uint8Array(P.length / 3); for (let i = 0; i < k.length; i++) k[i] = f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) ? 1 : 0; const o = []; for (let i = 0; i < I.length; i += 3) if (all ? k[I[i]] && k[I[i + 1]] && k[I[i + 2]] : k[I[i]] || k[I[i + 1]] || k[I[i + 2]]) o.push(I[i], I[i + 1], I[i + 2]); p.I = o; return p; };
const fair = (p) => (outward(p) < 0 ? flip(p) : p);
function buildParts(L, q, stand) {   // → [piece with C and .bind]
  const h = 0.0085 * q, kq = '|' + q.toFixed(2), F = memo('F' + L.gender + L.build, () => makeFigure(L.gender, L.build)), fk = L.gender + L.build + kq, hk = [L.face, L.nose, L.gender].join() + kq, P = (k) => PAL[COLORS[k]][L[k]], skin = P('skin'), hairC = P('hairCol'), hf = headF(L.face, L.nose, L.gender), out = [];
  const lite = new THREE.Color(skin).getHSL({}).l, S0 = hex(skin), rosy = hex(mixC(skin, '#e2604e', lite > 0.4 ? 0.5 : 0.36)), shade = hex(mixC(skin, '#6a2a1e', 0.35)), pale = hex(mixC(skin, '#ffffff', 0.25));
  const top = P('topCol'), K = { top, top2: mixC(top, new THREE.Color(top).getHSL({}).l > 0.55 ? '#6a3a24' : '#ffffff', 0.13), pat: P('patCol'), bot: P('botCol') };
  K.add = (p, bind, col) => { if (col) paint(p, col); p.bind = bind; out.push(fair(p)); return p; };
  K.piece = (id, make) => copyPiece(memo(id + fk, make)); K.cloth = (id, make, col = K.top) => paint(K.piece(id, make), col);
  K.dress = ['dress', 'sundress', 'maxi', 'kaftan'].includes(L.top); const skirtB = ['skirt', 'pleated', 'longskirt', 'pareo'].includes(L.bottom); K.tuck = !K.dress && (skirtB || (['wide', 'culottes'].includes(L.bottom) && ['tee', 'tank', 'rollneck', 'blouse', 'crop', 'swimtop'].includes(L.top))) || L.top === 'overalls' || (L.belt !== 'none' && L.belt !== 'pouch' && ['tee', 'tank', 'rollneck', 'blouse'].includes(L.top)) ? 1 : 0;
  K.outer = F.trunk({ hoodie: 0.034, sweater: 0.025, puffer: 0.044, cardigan: 0.024, jacket: 0.026, blazer: 0.024, openshirt: 0.024, apron: 0.032, overalls: 0.026, vest: 0.022, kaftan: 0.026, swimtop: 0.006, camp: 0.016, shirt: 0.015, sailor: 0.02 }[L.top] || 0.0135);
  K.inner = (L2, F2, h2, o) => K.add(paint(K.piece('inner' + JSON.stringify(o), () => sculpt(topF(F, { o: 0.009, hem: 0.8, flare: 0, fold: 0, ...o }), ...TBOX(F, 0.79, 1.33), h)), K.pat === K.top ? '#fbf5ea' : K.pat), 'body');
  // --- head and face
  const nk = F.G === 'm' ? 0.063 : F.G === 'w' ? 0.043 : 0.048, neck = cone(0, -0.3, -0.012, 0, -0.1, -0.008, nk * 1.08, nk), hd = copyPiece(memo('head' + hk, () => sculpt((x, y, z) => smin(hf(x, y, z), neck(x, y, z), 0.028), [-0.19, -0.27, -0.2], [0.19, 0.215, 0.21], h * 0.85)));
  const ck = ['blush', 'both'].includes(L.cheeks) ? (F.G === 'm' ? 0.26 : 0.55) : L.cheeks === 'sun' ? 0.75 : 0.12, burnt = L.cheeks === 'sun', stub = L.facial === 'stubble' ? hex(mixC(skin, hairC, 0.3)) : null;
  paint(hd, (x, y, z) => { const X = abs(x); let c = S0; c = mix3(c, rosy, ck * Math.exp(-(((X - 0.083) / (burnt ? 0.036 : 0.026)) ** 2 + ((y + 0.036) / (burnt ? 0.024 : 0.02)) ** 2)) * (z > 0.03 ? 1 : 0)); c = mix3(c, rosy, (burnt ? 0.9 : 0.3) * Math.exp(-((x / (burnt ? 0.024 : 0.016)) ** 2 + ((y + 0.028) / (burnt ? 0.024 : 0.014)) ** 2)) * sstep(0.145, 0.16, z)); if (X > 0.152 && z < 0.02) c = mix3(c, rosy, 0.3); if (stub && z > -0.02) { const a = atan2(X, z), m = max(sstep(lerp(-0.074, 0.04, sstep(0.5, 1.4, a)) + 0.012, lerp(-0.074, 0.04, sstep(0.5, 1.4, a)) - 0.012, y) * sstep(-0.21, -0.16, y), Math.exp(-(((y + 0.064) / 0.0085) ** 2)) * sstep(0.055, 0.035, X)); c = mix3(c, stub, 0.85 * m * (1 - Math.exp(-((x / 0.034) ** 2 + ((y + 0.088) / 0.012) ** 2)))); } return mix3(c, shade, 0.45 * sstep(-0.14, -0.185, y) * sstep(0.1, 0.02, z)); });
  K.add(up(hd, HY), 'headneck');
  const lift = (list, bind = 'head') => { for (const [p, c] of list) { if (c) paint(p, c); K.add(up(p, HY), bind); } };
  const fkey = 'face' + hk + [L.eyes, L.eyeCol, L.brows, L.mouth, L.lips, L.mark, L.cheeks, L.skin, L.hairCol].join(); for (const p of memo(fkey, () => { const o = []; drawFace(L, hf, skin, hairC, o); return o; })) K.add(up(copyPiece(p), HY), 'head');
  if (!['none', 'stubble'].includes(L.facial)) lift(memo('beard' + L.facial + hk, () => facialOf(L.facial, L, hf, h, '#000000').map(([p]) => p)).map((p) => [copyPiece(p), hairC]));
  // --- hair, minus what a hat covers
  const h2 = P('hair2Col'), D0 = new THREE.Color(hairC).getHSL({}).l < 0.16, hb = hex(hairC), hl = hex(mixC(hairC, D0 ? '#a06a48' : '#ffe2a8', D0 ? 0.13 : 0.2)), hdk = hex(mixC(hairC, '#140c0a', 0.22)), h2c = hex(h2), long = HAIR_LONG.has(L.hair), hat = L.hat, coverY = HAT_OPEN.has(hat) ? null : hat;
  const locks = memo('hair' + L.hair + kq, () => HAIR[L.hair](h)), scalp = ['buzz', 'fade', 'undercut', 'mohawk', 'cornrows'].includes(L.hair) ? hex(mixC(hairC, skin, L.hair === 'buzz' ? 0.3 : 0.42)) : null;
  locks.forEach((p0, i) => { const p = copyPiece(p0), sc = scalp && i === 0;
    if (coverY) { const sh = HAT_SHELL[coverY]; if (sh) { if (p0.tie || ['bun', 'buns', 'topknot', 'halo'].includes(L.hair) && i > 0) { if (L.hair !== 'halo' || true) { only(p, (x, y, z) => sh(x, y, z) > 0.004 && y < 0.02); } } else for (let k = 0; k < p.P.length; k += 3) { let d = sh(p.P[k], p.P[k + 1], p.P[k + 2]); const f = coverY === 'headscarf' ? 1 : sstep(-0.09, coverY === 'helmet' ? -0.03 : 0.015, p.P[k + 1]); if (d > -0.012 && f > 0) { const e = 0.003, gx = sh(p.P[k] + e, p.P[k + 1], p.P[k + 2]) - sh(p.P[k] - e, p.P[k + 1], p.P[k + 2]), gy = sh(p.P[k], p.P[k + 1] + e, p.P[k + 2]) - sh(p.P[k], p.P[k + 1] - e, p.P[k + 2]), gz = sh(p.P[k], p.P[k + 1], p.P[k + 2] + e) - sh(p.P[k], p.P[k + 1], p.P[k + 2] - e), l = hyp(gx, gy, gz) || 1, s = (d + 0.012) / l * f; p.P[k] -= gx * s; p.P[k + 1] -= gy * s; p.P[k + 2] -= gz * s; } } }
      else { const flat = p0.tie || (['bun', 'buns', 'topknot'].includes(L.hair) && i > 0); only(p, (x, y, z) => hatY(x, y, z) < (flat ? -0.03 : 0.004), 1); for (let k = 0; k < p.P.length; k += 3) { const y = hatY(p.P[k], p.P[k + 1], p.P[k + 2]), t = sstep(-0.1, 0.0, y); if (t > 0) { const X = p.P[k], Z = p.P[k + 2] + 0.012, r = hyp(X / 0.178, Z / 0.196); if (r > 1) { const s = lerp(1, 1 / r, t); p.P[k] = X * s; p.P[k + 2] = Z * s - 0.012; } } } } }
    if (hat === 'crown' || hat === 'headphones' || hat === 'catears') { const lim = hat === 'crown' ? 0.0 : 0; void lim; }
    if (p0.tie) paint(p, L.hairCol === 14 ? '#f2c879' : '#d9453a'); else { const lo = p0.lo ?? (p0.lo = p0.P.reduce((m, v, k) => (k % 3 === 1 ? min(m, v) : m), 9)); paint(p, (x, y, z) => { let c = mix3(mix3(hb, hl, 0.9 * Math.exp(-(((y - 0.125 + 0.03 * abs(x) / 0.15) / 0.022) ** 2)) * sstep(-0.13, 0.03, z)), hdk, 0.75 * sstep(0, -0.13, y)); if (sc) c = L.hair === 'cornrows' ? mix3(scalp, hb, 0.25 + 0.75 * sstep(0.35, 0.7, abs(cos(x * 88)))) : scalp; if (L.streak === 'tips') { const t = long ? sstep(-0.05, -0.2, y) : sstep(0.17, 0.215, y); c = mix3(c, h2c, t); } else if (L.streak === 'roots') c = mix3(h2c, c, long ? sstep(0.2, 0.1, y) : sstep(0.19, 0.13, y)); return c; }); if (L.streak === 'streak' && !sc) stencil(p, (x, y, z) => max(abs(x - 0.072 - max(0, 0.14 - y) * 0.45) - 0.0165, -z - 0.03), h2); }
    K.add(up(p, HY), p0.tie || !long ? 'head' : 'hairlong'); });
  // --- on the head
  const grow = ['headband', 'flowers', 'laurel', 'headphones', 'catears', 'crown', 'shades', 'visor'].includes(hat) ? { afro: hat === 'crown' ? 1.12 : 1.27, curly: 1.17, bigcurls: 1.06, shag: 1.04, coils: 1.04 }[L.hair] : 0, gm = grow ? new THREE.Matrix4().makeTranslation(0, L.hair === 'afro' ? 0.03 : 0, L.hair === 'afro' ? -0.02 : 0).multiply(mat(0, 0.05 - 0.05 * grow, -0.012 + 0.012 * grow, 0, 0, 0, grow)) : null;   // over big hair
  if (hat !== 'none') lift(memo(['hat', hat, L.hatCol].join() + kq, () => HATS[hat](P('hatCol'), h).map(([p, c]) => (c ? paint(p, c) : p))).map((p) => [gm ? xf(copyPiece(p), gm) : copyPiece(p)]));
  if (L.glasses !== 'none') lift(memo(['gl', L.glasses].join() + hk, () => glassesOf(L.glasses, hf, h, L).map(([p, c]) => (c ? paint(p, c) : p))).map((p) => [copyPiece(p)]));
  if (L.ears !== 'none') lift(memo('ear' + L.ears, () => EARS[L.ears]().map(([p, c]) => paint(p, c))).map((p) => [copyPiece(p)]));
  // --- clothes
  const n0 = out.length, T = TOPS[L.top](L, F, h, K); for (let i = n0; i < out.length; i++) out[i].sl = T.over ? 0.4 : T.sl; K.waist = (K.tuck && ['tee', 'tank', 'rollneck', 'blouse'].includes(L.top)) || T.belly || ['openshirt', 'cardigan', 'jacket', 'blazer'].includes(L.top); const sideOut = (p, bind) => { for (const s of [1, -1]) { const m = s > 0 ? p : copyPiece(p); if (s < 0) xf(m, mat(0, 0, 0, 0, 0, 0, -1, 1, 1)); m.bind = bind + (s > 0 ? 1 : 0); out.push(m); } };
  let legTop = T.dress ? -T.dress : BOTTOMS[L.bottom](L, F, h, K);
  // --- shoes and socks
  let foot = null; K.foot = (dy = 0) => { foot = dy; return 1; }; K.skinFoot = (dy = 0) => { foot = dy; }; K.shoe = (id, make, col) => paint(K.piece('S' + id, make), col); K.addShoe = (p, b = 'foot') => sideOut(fair(p), b);
  SHOES[L.shoes](P('shoeCol'), F, h, K); const sockTop = L.socks !== 'none' && !SHOE_SKIN.has(L.shoes) ? socksOf(L, F, h, K) : L.shoes === 'boots' ? 0.17 : L.shoes === 'wellies' ? 0.3 : 0;
  // --- skin that shows
  if (foot !== null) { const p = K.piece('foot', () => sculpt(footF(F), ...shoeBox(F, 0.13), h * 0.65)); paint(p, (x, y, z) => mix3(S0, rosy, 0.3 * sstep(0.1, 0.13, z))); if (foot) up(p, foot); sideOut(fair(p), 'foot'); }
  const legHi = legTop < 0 ? min(0.76, -legTop + 0.12) : legTop + 0.03, legLo = max(sockTop - 0.02, foot === null ? 0.1 : 0.06);
  if (legHi > legLo + 0.03) { const p = K.piece('leg', () => sculpt(F.leg(), [F.H[0] - 0.1, 0.06, -0.11], [F.H[0] + 0.12, 0.8, 0.11], h)); paint(p, (x, y, z) => mix3(S0, rosy, 0.3 * Math.exp(-(((y - 0.425) / 0.035) ** 2)) * sstep(0.02, 0.05, z))); only(p, (x, y) => y < legHi && y > legLo); sideOut(fair(p), 'leg'); }
  const sl = T.sl, arms = T.over ? 0.4 : sl; { const p = K.piece('skin', () => sculpt(((t, a) => (x, y, z) => smin(t(x, y, z), a(abs(x), y, z), 0.035))(F.trunk(), F.arm()), [-F.W[0] - 0.06, 0.74, -0.18], [F.W[0] + 0.06, 1.37, 0.2], h)), lo = T.belly ? 0.8 : 1.0; paint(p, (x, y, z) => mix3(S0, rosy, 0.22 * Math.exp(-(((F.armT(x, y, z) - 0.5) / 0.06) ** 2)) * (z < -0.01 && abs(x) > F.shX ? 1 : 0))); only(p, (x, y, z) => { const X = abs(x), t = F.armT(x, y, z); if (F.isArm(X, y) || (y > 1.12 && X > F.shX - 0.035 && t > 0.02)) return t > arms - 0.07; if (sl > 0.12 && !T.belly && X > 0.1 && y < 1.22) return false; return y > lo; }); K.add(p, 'body'); }
  const hand = K.piece('hand', () => sculpt(handF(F), [F.W[0] - 0.07, 0.63, -0.065], [F.W[0] + 0.08, 0.82, 0.15], max(0.005, h * 0.62))); paint(hand, (x, y) => mix3(S0, rosy, 0.28 * sstep(0.735, 0.7, y))); sideOut(fair(hand), 'hand');
  // --- everything else
  if (L.belt !== 'none' && T.sl !== undefined) beltOf(L, F, h, K); if (L.neck !== 'none') neckOf(L, F, h, K); if (L.wrist !== 'none') wristOf(L, F, K, sl > 0.75); if (L.back !== 'none') backOf(L, F, h, K); if (L.extra !== 'none') extraOf(L, F, h, K, stand);
  return { out, F };
}
// ---------------------------------------------------------------- the skeleton: 0 hips, 1 spine, 2/3 leg, 4/5 leg, 6/7 arm, 8/9 arm, 10 head, 11/12 feet, 13/14 hands (first of each pair at -x)
const PARENTS = [-1, 0, 0, 2, 0, 4, 1, 6, 1, 8, 1, 3, 5, 7, 9];
function jointsOf(F) { const m = (p) => V3(-p[0], p[1], p[2]), v = (p) => V3(...p); return [V3(0, 0.8, 0), V3(0, 0.84, 0), m(F.H), m(F.K), v(F.H), v(F.K), m(F.S), m(F.E), v(F.S), v(F.E), V3(0, 1.33, -0.008), m(F.A), v(F.A), m(F.W), v(F.W)]; }
function weigh(F, sit) {   // (bind, x, y, z, out) → up to four bones
  const trunkW = (y) => sstep(0.78, 0.99, y), shd = F.S, elb = F.E, ax = elb[0] - shd[0], ay = elb[1] - shd[1], al = hyp(ax, ay);
  return (bind, x, y, z, B, W, sl = 2) => { let n = 0; const put = (b, w) => { if (w > 0.004 && n < 4) { B[n] = b; W[n] = w; n++; } }, s = x > 0 ? 1 : 0;
    if (bind === 'head') put(10, 1); else if (bind === 'headneck' || bind === 'neck') { const t = bind === 'neck' ? 0.25 * sstep(1.28, 1.38, y) : sstep(1.3, 1.385, y); put(10, t); put(1, 1 - t); } else if (bind === 'hairlong') { const t = sstep(1.14, 1.34, y); put(10, 0.35 + 0.65 * t); put(1, 0.65 * (1 - t)); }
    else if (bind === 'hip') put(0, 1); else if (bind === 'spine') put(1, 1);   // hard things on the back or shoulders: they must not bend with the hips and legs
     else if (bind === 'cape') { const t = sstep(0.6, 1.0, y); put(1, 0.4 + 0.6 * t); put(0, 0.6 * (1 - t)); }
    else if (bind === 'foot0') put(11, 1); else if (bind === 'foot1') put(12, 1); else if (bind === 'hand0' || bind === 'hand1' || bind === 'fore0' || bind === 'fore1') { const k = +bind[4], t = bind[0] === 'f' ? 0 : sstep(F.W[1] + 0.02, F.W[1] - 0.012, y); put(13 + k, t); put(7 + 2 * k, 1 - t); }
    else if (bind === 'leg0' || bind === 'leg1' || bind === 'shin0' || bind === 'shin1') { const k = +bind[bind.length - 1], kn = sstep(0.47, 0.38, y), an = sstep(0.125, 0.075, y), th = sstep(0.82, 0.7, y); put(11 + k, an); put(3 + 2 * k, kn * (1 - an)); put(2 + 2 * k, (1 - kn) * th); put(0, (1 - kn) * (1 - th)); }
    else if (bind === 'skirt' || bind === 'apron') { if (y > 0.86) return weighBody(x, y, z, put, s, sl), n; const d = clamp((0.86 - y) / 0.3, 0, 1), w = (sit ? 0.94 : 0.62) * sstep(0, 1, d), sh = sstep(0.05, -0.05, x), kn = sit ? sstep(0.46, 0.36, y) : 0.3 * sstep(0.46, 0.1, y); put(0, 1 - w); const a = w * sh, b = w * (1 - sh); if (kn > 0.01) { if (a > b) { put(2, a * (1 - kn)); put(3, a * kn); put(4, b); } else { put(4, b * (1 - kn)); put(5, b * kn); put(2, a); } } else { put(2, a); put(4, b); } }
    else weighBody(x, y, z, put, s, sl);
    return n; };
  function weighBody(x, y, z, put, s, sl) {
    const X = abs(x), u = ((X - shd[0]) * ax + (y - shd[1]) * ay) / (al * al), px = shd[0] + ax * clamp(u, 0, 1), py = shd[1] + ay * clamp(u, 0, 1), below = y < elb[1] ? 1 : 0, dist = below ? 0 : hyp(X - px, y - py, (z - shd[2]) * 0.8);
    let arm = 0; if (X > F.shX - 0.07 && y > 0.66) { const u2 = proj(X, y, z, F.E, F.W), ex = lerp(F.E[0], F.W[0], u2), nearA = below ? hyp(X - ex, z - lerp(F.E[2], F.W[2], u2)) : dist, tr = F.T(clamp(y, 0.66, 1.3), 0); arm = sstep(-0.22, 0.2, u) * sstep(0.105, 0.062, nearA) * (y < 1.19 ? sstep(tr - 0.012, tr + 0.03, X + (y - 1.19) * 0.0) : 1); if (below && X > ex - 0.06 && nearA < 0.09) arm = max(arm, sstep(0.09, 0.06, nearA)); }
    if (arm > 0 && y < 1.15 && (!F.isArm(X, y) || F.armT(x, y, z) > sl + 0.09)) arm = 0;
    if (arm > 0) { const e = clamp(((X - elb[0]) * 0.1 + (elb[1] - y)) / 0.09 + 0.5, 0, 1), f = e * e * (3 - 2 * e); put(7 + 2 * s, arm * f); put(6 + 2 * s, arm * (1 - f)); }
    const r = 1 - arm; if (r < 0.004) return; if (y > 0.86) { const t = trunkW(y); put(1, r * t); put(0, r * (1 - t)); return; }
    const th = sstep(0.83, 0.69, y), sh = sstep(0.022, -0.022, x), kn = sstep(0.47, 0.38, y); if (y > 0.5) { put(0, r * (1 - th)); put(2, r * th * sh); put(4, r * th * (1 - sh)); } else { const k = x > 0 ? 4 : 2; put(k, r * (1 - kn)); put(k + 1, r * kn); } }
}
const PELVIS = 0.62, SHIFT = 0.8 - PELVIS;   // vehicles speak of a pelvis 0.62 above the soles (the first islanders')
function ik(root, target, l1, l2, hint) { const d = target.clone().sub(root), dir = d.clone().normalize(), L = clamp(d.length(), abs(l1 - l2) + 0.01, l1 + l2 - 1e-3), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), hh = sqrt(max(0, l1 * l1 - a * a)), q = hint.clone().addScaledVector(dir, -hint.dot(dir)); if (q.lengthSq() < 1e-6) q.set(0, 0, 1); q.normalize(); return root.clone().addScaledVector(dir, a).addScaledVector(q, hh); }
function poseMatrices(J, pose) {   // bone matrices that carry the standing body into a pose (hands on the wheel, feet on the pedals)
  const sit = !!pose.ankles, sh = V3(0, sit ? SHIFT : 0.16, 0), M = J.map(() => new THREE.Matrix4()), Q0 = new THREE.Quaternion(), qs = new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), pose.lean || 0), place = (i, q, at) => M[i].makeRotationFromQuaternion(q).setPosition(at.clone().sub(J[i].clone().applyQuaternion(q)));
  place(0, Q0, J[0]); place(1, qs, J[1]); const spine = (v) => v.clone().applyMatrix4(M[1]); place(10, new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), (pose.lean || 0) * 0.35), spine(J[10]));
  const limb = (a, b, c, e, root, target, hint, q0, reach = 0) => { const l1 = J[b].distanceTo(J[a]), l2 = J[c].distanceTo(J[b]), mid = ik(root, target, l1, l2 + reach, hint), d1 = J[b].clone().sub(J[a]).normalize().applyQuaternion(q0), q1 = new THREE.Quaternion().setFromUnitVectors(d1, mid.clone().sub(root).normalize()).multiply(q0); place(a, q1, root); const d2 = J[c].clone().sub(J[b]).normalize().applyQuaternion(q1), q2 = new THREE.Quaternion().setFromUnitVectors(d2, target.clone().sub(mid).normalize()).multiply(q1); place(b, q2, mid); const end = J[c].clone().applyMatrix4(M[b]); return [end, q2]; };
  for (const k of [0, 1]) {
    if (sit) { const [end] = limb(2 + 2 * k, 3 + 2 * k, 11 + k, 0, J[2 + 2 * k].clone(), pose.ankles[k].clone().add(sh), pose.kneeHint || V3(0, 0, 1), Q0); place(11 + k, new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), pose.toe ?? -0.12), end); }
    if (pose.wrists) { const [end, q2] = limb(6 + 2 * k, 7 + 2 * k, 13 + k, 0, spine(J[6 + 2 * k]), pose.wrists[k].clone().add(sh), pose.elbowHint || V3(k ? 0.4 : -0.4, 0, -1), qs, 0.055); place(13 + k, q2, end); }
    else for (const i of [6 + 2 * k, 7 + 2 * k, 13 + k]) place(i, qs, spine(J[i])); }
  if (sit) for (const m of M) m.premultiply(new THREE.Matrix4().makeTranslation(0, -SHIFT, 0));
  return M;
}
export function islanderGeo(look, pose = {}, opts = {}) {
  const L = cleanLook(look), posed = !!(pose.ankles || pose.wrists), { out, F } = buildParts(L, opts.q || 1, !pose.wrists), J = jointsOf(F), sc = { s: 0.88, m: 0.95, t: 1.03 }[L.height]; let n = 0, m = 0; for (const p of out) { n += p.P.length; m += p.I.length; }
  const P = new Float32Array(n), N = new Float32Array(n), C = new Float32Array(n), I = new Uint32Array(m), nv = n / 3, need = posed || opts.rig, SI = need ? new Uint16Array(nv * 4) : null, SW = need ? new Float32Array(nv * 4) : null; let o = 0, q = 0;
  const W = weigh(F, !!pose.sit), B = [0, 0, 0, 0], w = [0, 0, 0, 0];
  for (const p of out) { P.set(p.P, o); N.set(p.N, o); C.set(p.C, o); const b = o / 3; for (let i = 0; i < p.I.length; i++) I[q + i] = p.I[i] + b; if (need) for (let i = 0; i < p.P.length / 3; i++) { const k = W(p.bind, p.P[i * 3], p.P[i * 3 + 1], p.P[i * 3 + 2], B, w, p.sl); let s = 0; for (let a = 0; a < k; a++) s += w[a]; for (let a = 0; a < k; a++) { SI[(b + i) * 4 + a] = B[a]; SW[(b + i) * 4 + a] = w[a] / s; } } o += p.P.length; q += p.I.length; }
  if (posed) { const M = poseMatrices(J, pose).map((x) => x.elements); for (let i = 0; i < nv; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2]; let X = 0, Y = 0, Z = 0, A = 0, D = 0, E = 0; for (let k = 0; k < 4; k++) { const s = SW[i * 4 + k]; if (!s) continue; const e = M[SI[i * 4 + k]]; X += s * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += s * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += s * (e[2] * x + e[6] * y + e[10] * z + e[14]); A += s * (e[0] * a + e[4] * b + e[8] * c); D += s * (e[1] * a + e[5] * b + e[9] * c); E += s * (e[2] * a + e[6] * b + e[10] * c); } const l = hyp(A, D, E) || 1; P[i * 3] = X; P[i * 3 + 1] = Y; P[i * 3 + 2] = Z; N[i * 3] = A / l; N[i * 3 + 1] = D / l; N[i * 3 + 2] = E / l; } }
  for (let i = 0; i < n; i++) P[i] *= sc;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.userData = { scale: sc };
  if (opts.rig) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.userData.joints = J.map((v) => v.clone().multiplyScalar(sc)); g.userData.parents = PARENTS.slice(); }
  g.computeBoundingSphere(); return g;
}
// poses for vehicles, in the frame with the pelvis at y 0.62; the caller works them out from the seat
export const POSES = {
  stand: {},
  wave: { wrists: [V3(-0.3, 0.62, 0.05), V3(0.4, 1.33, 0.1)], elbowHint: V3(1, -0.3, 0) },
  vespa: { sit: true, lean: 0.3, ankles: [V3(-0.14, 0.12, 0.2), V3(0.14, 0.12, 0.2)], kneeHint: V3(0, 0.4, 1), wrists: [V3(-0.36, 0.8, 0.74), V3(0.36, 0.8, 0.74)], elbowHint: V3(0, -1, -0.2) },
  kart: { sit: true, lean: 0.3, ankles: [V3(-0.13, 0.47, 0.9), V3(0.13, 0.47, 0.9)], kneeHint: V3(0, 1, 0), wrists: [V3(-0.12, 0.81, 0.61), V3(0.12, 0.81, 0.61)], elbowHint: V3(0, -1, -0.3) },
};
// the creator's preview: soft light in three steps and an ink line, on the skinned figure (the map's animRig moves it)
let _pmat = null;
export function previewRig(look, q = 1) {
  const g = islanderGeo(look, POSES.stand, { rig: true, q }), J = g.userData.joints, P = g.userData.parents;
  if (!_pmat) { const grad = new THREE.DataTexture(new Uint8Array([128, 200, 255]), 3, 1, THREE.RedFormat); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
    _pmat = [new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad, side: THREE.DoubleSide }), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { w: { value: 0.0042 } },
      vertexShader: 'uniform float w;\n#include <common>\n#include <skinning_pars_vertex>\nvoid main(){ vec3 transformed = position;\n vec3 objectNormal = normal;\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <skinning_vertex>\n transformed += normalize(objectNormal) * w;\n gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.17, 0.12, 0.10, 1.0); }' })]; }
  const bones = J.map(() => new THREE.Bone()); bones.forEach((b, i) => { const p = P[i]; b.position.copy(p < 0 ? J[i] : J[i].clone().sub(J[p])); if (p >= 0) bones[p].add(b); });
  const m = new THREE.SkinnedMesh(g, _pmat[0]), ink = new THREE.SkinnedMesh(g, _pmat[1]), sk = new THREE.Skeleton(bones), group = new THREE.Group(); m.frustumCulled = ink.frustumCulled = false;
  m.add(bones[0]); m.bind(sk); ink.bind(sk); group.add(m, ink);
  return { group, mesh: m, bones, rest: bones.map((b) => b.position.clone()), ph: 0, t: 3, s: {}, dispose() { g.dispose(); sk.dispose(); } };
}

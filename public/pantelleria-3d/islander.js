// Islanders: the storybook characters of Pantelleria 3D (2026-12-11). One function builds a merged, vertex-coloured
// geometry from a "look" (plain data, saved in localStorage and Convex) and a pose (stand / sit on a Vespa / kart …).
// Units are metres-ish: feet at y = 0, the character faces +z. Used by the map (map.src.html, dynamic import), the
// character creator and, later, by other players' avatars in multiplayer.
import * as THREE from 'three';

// ---------------------------------------------------------------- palettes (indices are what gets saved: append only)
export const PAL = {
  skin: ['#fbe3d2', '#f6d2b8', '#eebf9c', '#e0a97f', '#cf9468', '#b57a50', '#9a6340', '#7d4c2f', '#5e3723', '#45281a'],
  hair: ['#1f1a18', '#3b2a22', '#6b4128', '#9a6435', '#d6a85a', '#f0d48a', '#b5512b', '#d97b3c', '#c9c4bd', '#f4f1ea', '#e88bb0', '#3c6fb0', '#4f9a6e', '#8a5cc4'],
  eye: ['#241b18', '#4a2f1f', '#2f6aa3', '#3e7d4f', '#6b6f78'],
  cloth: ['#f4f1ea', '#f3e2c4', '#d9cbb0', '#2b2420', '#5b5550', '#1f6e8c', '#2b4a6b', '#7fb3d5', '#8fb8a5', '#5d6b4c', '#a5b54a', '#f2c879', '#e8a33c', '#c8643b', '#d9453a', '#a8324a', '#e88bb0', '#8a5cc4', '#3b5a86', '#6b4128', '#bfe3cf', '#f7e27a', '#c7b2e6', '#f08a6b', '#1c2a3a', '#7d7a3a', '#4d6f99', '#e6d3a8', '#6e1f2f', '#a9d6ef'],
};
// ---------------------------------------------------------------- the options (id, label); order = order in the creator
export const OPT = {
  height: [['s', 'Short'], ['m', 'Medium'], ['t', 'Tall']],
  build: [['slim', 'Slim'], ['reg', 'Regular'], ['round', 'Round']],
  eyes: [['dot', 'Dots'], ['big', 'Sparkly'], ['happy', 'Happy'], ['sleepy', 'Sleepy'], ['lash', 'Lashes'], ['wink', 'Wink']],
  brows: [['none', 'None'], ['thin', 'Thin'], ['thick', 'Thick'], ['up', 'Surprised'], ['cross', 'Grumpy']],
  mouth: [['smile', 'Smile'], ['grin', 'Grin'], ['o', 'Oh'], ['smirk', 'Smirk'], ['flat', 'Calm'], ['tongue', 'Cheeky']],
  nose: [['none', 'None'], ['button', 'Button'], ['long', 'Roman']],
  cheeks: [['none', 'None'], ['blush', 'Blush'], ['freckles', 'Freckles'], ['both', 'Both']],
  facial: [['none', 'None'], ['stache', 'Moustache'], ['beard', 'Beard'], ['goatee', 'Goatee'], ['full', 'Full beard']],
  glasses: [['none', 'None'], ['round', 'Round'], ['square', 'Square'], ['sun', 'Sunglasses'], ['cat', 'Cat-eye'], ['aviator', 'Aviator']],
  hair: [['bald', 'Bald'], ['buzz', 'Buzz'], ['short', 'Short'], ['side', 'Side part'], ['quiff', 'Quiff'], ['bob', 'Bob'], ['long', 'Long'], ['pony', 'Ponytail'], ['bun', 'Bun'], ['buns', 'Space buns'], ['braids', 'Braids'], ['curly', 'Curly'], ['afro', 'Afro'], ['mohawk', 'Mohawk'], ['wavy', 'Wavy']],
  hat: [['none', 'None'], ['coppola', 'Coppola'], ['straw', 'Straw boater'], ['sunhat', 'Sun hat'], ['panama', 'Panama'], ['cowboy', 'Cowboy'], ['cap', 'Cap'], ['visor', 'Visor'], ['beanie', 'Beanie'], ['bucket', 'Bucket'], ['beret', 'Beret'], ['bandana', 'Bandana'], ['headband', 'Headband'], ['flowers', 'Flower crown'], ['party', 'Party hat'], ['crown', 'Crown'], ['pirate', 'Pirate'], ['chef', 'Chef'], ['helmet', 'Scooter helmet'], ['captain', 'Sea captain']],
  top: [['tee', 'T-shirt'], ['tank', 'Tank top'], ['polo', 'Polo'], ['shirt', 'Linen shirt'], ['sweater', 'Sweater'], ['hoodie', 'Hoodie'], ['dress', 'Dress'], ['overalls', 'Dungarees'], ['blouse', 'Puff-sleeve blouse'], ['cardigan', 'Cardigan'], ['vest', 'Waistcoat'], ['apron', 'Apron'], ['puffer', 'Puffer'], ['kaftan', 'Kaftan'], ['jacket', 'Jacket']],
  pattern: [['plain', 'Plain'], ['stripes', 'Stripes'], ['band', 'Chest band'], ['block', 'Two-tone'], ['dots', 'Polka dots'], ['checks', 'Gingham'], ['flowers', 'Flowers'], ['zigzag', 'Zigzag']],
  bottom: [['trousers', 'Trousers'], ['shorts', 'Shorts'], ['skirt', 'Skirt'], ['wide', 'Linen trousers'], ['cargo', 'Cargo shorts'], ['jeans', 'Rolled jeans'], ['longskirt', 'Long skirt'], ['swim', 'Swim shorts']],
  shoes: [['sneakers', 'Sneakers'], ['sandals', 'Sandals'], ['espadrilles', 'Espadrilles'], ['boots', 'Boots'], ['bare', 'Barefoot'], ['flipflops', 'Flip-flops'], ['wellies', 'Wellies'], ['loafers', 'Loafers']],
  ears: [['none', 'None'], ['studs', 'Studs'], ['hoops', 'Hoops']],
  neck: [['none', 'None'], ['scarf', 'Scarf'], ['necklace', 'Necklace'], ['pearls', 'Pearls'], ['bowtie', 'Bow tie'], ['tie', 'Tie'], ['kerchief', 'Neckerchief']],
  extra: [['none', 'None'], ['backpack', 'Backpack'], ['bag', 'Shoulder bag'], ['camera', 'Camera'], ['basket', 'Basket of fruit'], ['guitar', 'Guitar'], ['rod', 'Fishing rod'], ['parrot', 'Parrot'], ['parasol', 'Parasol'], ['icecream', 'Ice cream'], ['bouquet', 'Flowers']],
};
export const COLORS = { skin: 'skin', hairCol: 'hair', eyeCol: 'eye', hatCol: 'cloth', topCol: 'cloth', patCol: 'cloth', botCol: 'cloth', shoeCol: 'cloth', extraCol: 'cloth', neckCol: 'cloth' };
export const DEFAULT = { v: 1, height: 'm', build: 'reg', skin: 3, eyes: 'big', eyeCol: 0, brows: 'thin', mouth: 'smile', nose: 'button', cheeks: 'blush', facial: 'none', glasses: 'none',
  hair: 'bob', hairCol: 1, hat: 'none', hatCol: 2, top: 'tee', topCol: 5, pattern: 'plain', patCol: 0, bottom: 'trousers', botCol: 2, shoes: 'sneakers', shoeCol: 13, ears: 'none', neck: 'none', neckCol: 14, extra: 'none', extraCol: 13 };

const pick = (a, r) => a[Math.floor(r() * a.length)];
// Surprise me (2026-12-12): one outfit palette per islander so colours go together, natural hair most of the time,
// beards and odd extras more rarely, hats that suit the hair
const OUTFITS = [[0, 5, 6, 14, 2], [0, 6, 13, 1, 3], [1, 9, 2, 12, 19], [7, 0, 6, 16, 2], [20, 25, 0, 26, 2], [21, 5, 0, 13, 6], [22, 16, 0, 17, 1], [23, 11, 0, 5, 6], [3, 4, 0, 13, 1], [8, 9, 1, 12, 2], [27, 30, 0, 6, 13], [11, 14, 0, 6, 3]];
export function randomLook(r = Math.random) {
  const o = (k) => pick(OPT[k], r)[0], w = (k, ids, p) => r() < p ? pick(ids, r) : o(k), Pc = pick(OUTFITS, r), c = (k) => Pc[k % Pc.length];
  const hair = o('hair'), tall = ['afro', 'buns', 'bun', 'mohawk', 'quiff', 'curly'].includes(hair);
  const top = o('top'), bottom = top === 'dress' || top === 'kaftan' ? 'trousers' : o('bottom');
  const L = { v: 1, height: w('height', ['m'], 0.5), build: w('build', ['reg'], 0.4), skin: Math.floor(r() * PAL.skin.length), eyes: w('eyes', ['big', 'dot'], 0.5), eyeCol: r() < 0.75 ? Math.floor(r() * 2) : Math.floor(r() * 5),
    brows: w('brows', ['thin', 'thick'], 0.6), mouth: w('mouth', ['smile', 'grin'], 0.55), nose: w('nose', ['button', 'none'], 0.7), cheeks: o('cheeks'), facial: r() < 0.8 ? 'none' : o('facial'), glasses: r() < 0.65 ? 'none' : o('glasses'),
    hair, hairCol: r() < 0.85 ? Math.floor(r() * 10) : Math.floor(r() * PAL.hair.length), hat: r() < 0.6 || tall ? 'none' : o('hat'), hatCol: c(3),
    top, topCol: c(0), pattern: r() < 0.55 ? 'plain' : o('pattern'), patCol: c(1), bottom, botCol: c(2), shoes: o('shoes'), shoeCol: c(4),
    ears: r() < 0.7 ? 'none' : o('ears'), neck: r() < 0.7 ? 'none' : o('neck'), neckCol: c(1), extra: r() < 0.6 ? 'none' : o('extra'), extraCol: c(3) };
  if (L.patCol === L.topCol) L.patCol = (L.patCol + 7) % PAL.cloth.length;
  if (L.botCol === L.topCol) L.botCol = c(1);
  return L;
}
// accept anything (old saves, bad data): unknown values fall back to the default
export function cleanLook(raw) {
  const L = { ...DEFAULT };
  if (raw && typeof raw === 'object' && (raw.extra === 'scarf' || raw.extra === 'necklace') && !raw.neck) raw = { ...raw, neck: raw.extra, neckCol: raw.extraCol, extra: 'none' };
  if (raw && typeof raw === 'object') for (const k in DEFAULT) {
    const v = raw[k]; if (v === undefined) continue;
    if (OPT[k] && OPT[k].some((o) => o[0] === v)) L[k] = v;
    else if (COLORS[k] && Number.isInteger(v) && v >= 0 && v < PAL[COLORS[k]].length) L[k] = v;
  }
  return L;
}

// ---------------------------------------------------------------- geometry helpers
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = new THREE.Color();
function paintG(g, col) {
  g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals();
  const p = g.attributes.position, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { C.set(typeof col === 'function' ? col(p.getX(i), p.getY(i), p.getZ(i)) : col); C.toArray(a, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
function merge(gs) {
  let n = 0; for (const g of gs) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), Cc = new Float32Array(n * 3); let o = 0;
  for (const g of gs) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); Cc.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
  out.computeBoundingSphere(); return out;
}
const UP = V(0, 1, 0), Q = new THREE.Quaternion(), M = new THREE.Matrix4();
function seg(a, b, r, col, r2 = r) {   // rounded limb from a to b (tapered when r2 differs)
  const d = b.clone().sub(a), L = d.length();
  const g = r2 === r ? new THREE.CapsuleGeometry(r, Math.max(1e-3, L), 5, 12) : merge([paintG(new THREE.CylinderGeometry(r2, r, L, 12, 1, true), '#fff'), paintG(new THREE.SphereGeometry(r, 12, 8).translate(0, -L / 2, 0), '#fff'), paintG(new THREE.SphereGeometry(r2, 12, 8).translate(0, L / 2, 0), '#fff')]);
  Q.setFromUnitVectors(UP, d.normalize()); g.applyQuaternion(Q); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return paintG(g, col);
}
const sph = (r, p, col, sx = 1, sy = 1, sz = 1, ws = 16, hs = 12) => paintG(new THREE.SphereGeometry(r, ws, hs).scale(sx, sy, sz).translate(p.x, p.y, p.z), col);
function lathe(pts, seg = 36, step = 0.015) {   // pts [[r, y]] in any order; resampled every 1.5 cm so painted bands stay crisp
  const a = pts.slice().sort((p, q) => p[1] - q[1] || (p[1] === pts[0][1] ? 0 : 0)), out = [];
  for (let i = 0; i < a.length - 1; i++) { const [r0, y0] = a[i], [r1, y1] = a[i + 1], n = Math.max(1, Math.ceil(Math.hypot(r1 - r0, y1 - y0) / step)); for (let k = 0; k < n; k++) out.push(new THREE.Vector2(r0 + (r1 - r0) * k / n, y0 + (y1 - y0) * k / n)); }
  out.push(new THREE.Vector2(...a[a.length - 1])); return new THREE.LatheGeometry(out, seg);
}
function place(g, p, rx = 0, ry = 0, rz = 0) { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(p.x, p.y, p.z); return g; }
function ik(root, target, l1, l2, hint) {   // two-bone IK: the joint between root and target, bent towards hint
  const d = target.clone().sub(root); let L = d.length(); const dir = d.clone().normalize(); L = Math.min(L, l1 + l2 - 1e-3);
  const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const perp = hint.clone().sub(dir.clone().multiplyScalar(hint.dot(dir))); if (perp.lengthSq() < 1e-6) perp.set(0, 0, 1); perp.normalize();
  return root.clone().add(dir.multiplyScalar(a)).add(perp.multiplyScalar(h));
}

// ---------------------------------------------------------------- the islander
// pose: { ankles: [L, R] Vector3, wrists: [L, R], kneeHint, elbowHint, sit } in the character frame (pelvis at 0, 0.62, 0)
export function islanderGeo(look, pose = {}, opts = {}) {
  const L = cleanLook(look), P = (k) => PAL[COLORS[k]][L[k]];
  const skin = P('skin'), hairC = P('hairCol'), top = P('topCol'), pat = P('patCol'), bot = P('botCol'), shoe = P('shoeCol'), hatC = P('hatCol'), exC = P('extraCol'), neckC = P('neckCol');
  const mixHex = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
  const bx = { slim: 0.88, reg: 1, round: 1.2 }[L.build], belly = L.build === 'round' ? 0.045 : 0, limb = { slim: 0.92, reg: 1, round: 1.12 }[L.build];
  const parts = [], upper = []; let T = parts;   // upper: torso, head, hat… turned forward by pose.lean about the pelvis
  let BONE = 0;   // which bone a part follows (rig: 0 hips, 1 spine, 2/3 thigh/shin, 4/5, 6/7 upper arm/forearm, 8/9, 10 head)
  const add = (...g) => { for (const x of g) if (x) x.userData.bone = BONE; T.push(...g); };
  const lean = pose.lean || 0, Rl = new THREE.Matrix4().makeTranslation(0, 0.62, 0).multiply(new THREE.Matrix4().makeRotationX(lean)).multiply(new THREE.Matrix4().makeTranslation(0, -0.62, 0));
  // --- skeleton (standing defaults)
  const hipY = 0.62, hipX = 0.1 * bx, shY = 1.08, shX = 0.24 * bx, l1 = 0.27, l2 = 0.27, a1 = 0.245, a2 = 0.245;
  const hips = [V(-hipX, hipY, 0), V(hipX, hipY, 0)];
  const ank = pose.ankles || [V(-hipX - 0.005, 0.08, 0.01), V(hipX + 0.005, 0.08, 0.01)];
  const shs = [V(-shX, shY, 0), V(shX, shY, 0)].map((v) => v.applyMatrix4(Rl));
  const wr = pose.wrists || [V(-shX - 0.08, shY - 0.44, 0.04), V(shX + 0.08, shY - 0.44, 0.04)];
  const knees = [0, 1].map((i) => ik(hips[i], ank[i], l1, l2, pose.kneeHint || V(0, 0, 1)));
  const elbows = [0, 1].map((i) => ik(shs[i], wr[i], a1, a2, pose.elbowHint || V(i ? 0.4 : -0.4, 0, -1)));
  const legR = 0.072 * limb, armR = 0.058 * limb;
  // --- bottoms + legs
  const dressLike = L.top === 'dress' || L.top === 'kaftan', skirt = !dressLike && (L.bottom === 'skirt' || L.bottom === 'longskirt'), shortish = ['shorts', 'cargo', 'swim'].includes(L.bottom);
  for (let i = 0; i < 2; i++) {
    const thighC = dressLike || skirt ? skin : bot, shinC = dressLike || skirt || shortish ? skin : bot;
    const wide = L.bottom === 'wide' && !dressLike;
    BONE = 2 + 2 * i;
    add(seg(hips[i], knees[i], legR * (wide ? 1.25 : L.bottom === 'cargo' ? 1.2 : 1), (pose.sit && (skirt || dressLike)) ? (dressLike ? top : bot) : thighC));
    BONE = 3 + 2 * i;
    if (L.bottom === 'jeans' && !dressLike) { const c0 = ank[i].clone().lerp(knees[i], 0.16); add(seg(c0, ank[i].clone().lerp(knees[i], 0.04), legR * 1.12, mixHex(bot, '#ffffff', 0.35))); }
    BONE = 2 + 2 * i;
    if (shortish) if (!dressLike) { const m = hips[i].clone().lerp(knees[i], L.bottom === 'swim' ? 0.5 : 0.82); add(seg(hips[i], m, legR * (L.bottom === 'cargo' ? 1.28 : 1.12), bot)); if (L.bottom === 'cargo') add(sph(0.045, hips[i].clone().lerp(knees[i], 0.55).add(V(i ? 0.07 : -0.07, 0, 0)), bot, 0.6, 1.2, 1)); }
    BONE = 3 + 2 * i;
    add(seg(knees[i], ank[i], legR * 0.92, shinC, wide ? legR * 1.3 : legR * 0.85));
    // shoes: along the facing direction (+z), the sole flat
    const a = ank[i], fz = 0.09, sole = a.y - 0.07;
    if (L.shoes === 'bare') add(sph(0.06, V(a.x, sole + 0.035, a.z + fz * 0.6), skin, 0.85, 0.55, 1.6));
    else if (L.shoes === 'flipflops') { add(paintG(new THREE.BoxGeometry(0.11, 0.02, 0.25).translate(a.x, sole + 0.01, a.z + fz * 0.6), shoe)); add(sph(0.055, V(a.x, sole + 0.04, a.z + fz * 0.65), skin, 0.85, 0.5, 1.6)); for (const sx of [-1, 1]) add(seg(V(a.x, sole + 0.03, a.z + fz * 1.15), V(a.x + sx * 0.045, sole + 0.04, a.z + fz * 0.45), 0.009, shoe)); }
    else if (L.shoes === 'wellies') { add(seg(V(a.x, sole + 0.04, a.z), V(a.x, a.y + 0.2, a.z), 0.075, shoe)); add(paintG(new THREE.TorusGeometry(0.075, 0.014, 6, 16).rotateX(Math.PI / 2).translate(a.x, a.y + 0.24, a.z), shoe)); add(sph(0.074, V(a.x, sole + 0.05, a.z + fz * 0.75), shoe, 0.92, 0.7, 1.5)); }
    else if (L.shoes === 'loafers') { add(sph(0.066, V(a.x, sole + 0.045, a.z + fz * 0.7), shoe, 0.9, 0.6, 1.6)); add(paintG(new THREE.BoxGeometry(0.115, 0.03, 0.25).translate(a.x, sole + 0.015, a.z + fz * 0.6), mixHex(shoe, '#000000', 0.45))); add(sph(0.012, V(a.x, sole + 0.09, a.z + fz * 1.1), '#f2c879')); }
    else if (L.shoes === 'sandals') { add(paintG(new THREE.BoxGeometry(0.1, 0.025, 0.24).translate(a.x, sole + 0.012, a.z + fz * 0.6), shoe)); add(sph(0.055, V(a.x, sole + 0.045, a.z + fz * 0.65), skin, 0.85, 0.5, 1.6)); add(paintG(new THREE.TorusGeometry(0.052, 0.012, 6, 14).rotateX(Math.PI / 2).scale(1, 1, 1.2).translate(a.x, sole + 0.05, a.z + fz * 0.4), shoe)); }
    else if (L.shoes === 'boots') { add(seg(V(a.x, sole + 0.04, a.z), V(a.x, a.y + 0.12, a.z), 0.068, shoe)); add(sph(0.072, V(a.x, sole + 0.05, a.z + fz * 0.75), shoe, 0.92, 0.7, 1.5)); add(paintG(new THREE.BoxGeometry(0.13, 0.03, 0.26).translate(a.x, sole + 0.015, a.z + fz * 0.55), '#2b2420')); }
    else { const esp = L.shoes === 'espadrilles'; add(sph(0.07, V(a.x, sole + 0.055, a.z + fz * 0.7), shoe, 0.9, 0.7, 1.55)); add(paintG(new THREE.BoxGeometry(0.125, 0.035, 0.25).translate(a.x, sole + 0.017, a.z + fz * 0.6), esp ? '#d9bf8a' : '#f4f1ea')); }
  }
  T = upper;
  BONE = 1;
  // --- torso (a lathe, shaped by build; the top's pattern painted by height)
  const tp = [[0.0, 0.53], [0.19, 0.53], [0.215, 0.6], [0.21 + belly, 0.74], [0.205 + belly * 0.6, 0.86], [0.215, 0.98], [0.2, 1.07], [0.13, 1.13], [0.05, 1.15], [0, 1.15]];
  const patFn = (base) => (x, y, z) => {
    if (L.pattern === 'stripes') return Math.floor((y - 0.5) / 0.055) % 2 ? pat : base;
    if (L.pattern === 'band') return y > 0.86 && y < 0.95 ? pat : base;
    if (L.pattern === 'block') return y > 0.82 ? pat : base;
    if (L.pattern === 'checks') { const u = Math.atan2(x, z) * 0.2, a = Math.floor(u / 0.05) & 1, b = Math.floor((y - 0.5) / 0.05) & 1; return a && b ? pat : a !== b ? mixHex(base, pat, 0.5) : base; }
    if (L.pattern === 'zigzag') { const u = Math.atan2(x, z) * 0.2, tri = Math.abs((((u / 0.06) % 2) + 2) % 2 - 1) * 0.035; return Math.floor((y - 0.5 + tri) / 0.06) % 2 ? pat : base; }
    if (L.pattern === 'flowers') { const u = Math.atan2(x, z) * 0.2, cu = Math.floor(u / 0.09), cw = Math.floor((y - 0.5) / 0.09), h1 = Math.abs(Math.sin(cu * 12.9898 + cw * 78.233) * 43758.5) % 1, h2 = Math.abs(Math.sin(cu * 39.3468 + cw * 11.135) * 24634.6) % 1;
      const dx = u - (cu + 0.25 + h1 * 0.5) * 0.09, dy = (y - 0.5) - (cw + 0.25 + h2 * 0.5) * 0.09, d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), pr = 0.026 + 0.01 * Math.cos(ang * 5); return d < 0.008 ? '#f2c879' : d < pr ? pat : base; }
    if (L.pattern === 'dots') { const u = Math.atan2(x, z) * 0.2 / 0.11, w = (y - 0.5) / 0.11, fu = u - Math.round(u + (Math.round(w) % 2) * 0.5) + (Math.round(w) % 2) * 0.5, fw = w - Math.round(w); return fu * fu + fw * fw < 0.07 ? pat : base; }
    return base;
  };
  const tcol = L.top === 'vest' ? (x, y, z) => (z > 0 && Math.abs(x) < 0.05 + Math.max(0, y - 0.8) * 0.35 ? pat : patFn(top)(x, y, z)) : L.top === 'puffer' ? (x, y, z) => (Math.abs(((y - 0.55) % 0.09) - 0.045) > 0.039 ? mixHex(top, '#000000', 0.25) : top) : L.top === 'overalls' ? (x, y, z) => (y < 0.9 || (z > 0 && Math.abs(x) < 0.12 && y < 1.02) ? bot : patFn(top)(x, y, z)) : L.top === 'jacket' || L.top === 'cardigan' ? (x, y, z) => (z > 0 && Math.abs(x) < 0.07 ? patFn(pat)(x, y, z) : top) : patFn(top);
  const tb = L.top === 'puffer' ? bx * 1.12 : bx, torso = lathe(tp.map(([x, y]) => [x * tb, y]), ['dots', 'checks', 'flowers', 'zigzag'].includes(L.pattern) ? 80 : 44, L.pattern === 'plain' ? 0.015 : 0.006).scale(1, 1, 0.82);
  add(paintG(torso, tcol));
  if (L.top === 'tank') { for (const s of [-1, 1]) add(sph(0.075 * bx, V(s * (shX - 0.02), 1.05, 0), skin, 1, 0.8, 0.9)); }
  T = parts;
  BONE = 0;
  if (dressLike) { const yb = pose.sit ? 0.5 : L.top === 'kaftan' ? 0.18 : 0.34, dp = [[0.0, yb - 0.001], [0.32 * bx, yb], [0.27 * bx, 0.5], [0.215 * bx, 0.64]]; add(paintG(lathe(dp, 40).scale(1, 1, 0.9), patFn(top))); }
  if (skirt && !pose.sit) { const yb = L.bottom === 'longskirt' ? 0.14 : 0.38; add(paintG(lathe([[0, yb - 0.001], [(L.bottom === 'longskirt' ? 0.27 : 0.3) * bx, yb], [0.26 * bx, 0.48], [0.205 * bx, 0.62]], 36).scale(1, 1, 0.9), bot)); }
  T = upper;
  BONE = 1;
  if (L.top === 'polo' || L.top === 'shirt' || L.top === 'jacket') { add(paintG(new THREE.TorusGeometry(0.085, 0.022, 6, 16).rotateX(Math.PI / 2 - 0.25).translate(0, 1.13, 0.0), L.top === 'jacket' ? top : patFn(top))); add(sph(0.05, V(0, 1.09, 0.1), skin, 1, 1.3, 0.5)); for (const y of [0.98, 0.9, 0.82]) if (L.top !== 'jacket') add(sph(0.012, V(0, y, 0.175 * 0.82 + 0.005), '#f4f1ea')); }
  if (L.top === 'hoodie') { add(paintG(new THREE.TorusGeometry(0.12, 0.05, 8, 18).rotateX(Math.PI / 2 + 0.5).translate(0, 1.13, -0.07), top)); add(paintG(new THREE.BoxGeometry(0.2 * bx, 0.08, 0.02).translate(0, 0.72, 0.172 * bx + belly * 0.8), C.set(top).multiplyScalar(0.8).getHex())); }
  if (L.top === 'overalls') for (const s of [-1, 1]) add(seg(V(s * 0.09, 1.0, 0.15), V(s * 0.12, 1.12, 0.0), 0.018, bot));
  if (L.top === 'blouse') { add(paintG(new THREE.TorusGeometry(0.1, 0.03, 8, 20).rotateX(Math.PI / 2 - 0.2).translate(0, 1.12, 0.01), mixHex(top, '#ffffff', 0.5))); }
  if (L.top === 'cardigan') for (const y of [0.98, 0.88, 0.78, 0.68]) add(sph(0.014, V(0.075, y, 0.175 * bx + (y < 0.85 ? belly * 0.7 : 0)), '#f4f1ea'));
  if (L.top === 'apron') { add(paintG(new THREE.BoxGeometry(0.3 * bx, 0.5, 0.02).translate(0, 0.72, 0.178 * bx + belly * 0.9), pat)); add(seg(V(-0.1, 0.97, 0.17), V(0, 1.13, 0.06), 0.012, pat)); add(seg(V(0.1, 0.97, 0.17), V(0, 1.13, 0.06), 0.012, pat)); add(sph(0.035, V(0, 0.74, -0.17 * bx), pat, 1.4, 0.8, 0.6)); }
  if (L.top === 'sweater') add(paintG(new THREE.TorusGeometry(0.2 * bx, 0.025, 6, 22).rotateX(Math.PI / 2).scale(1, 0.82, 1).translate(0, 0.56, 0), top));
  T = parts;
  // --- arms (sleeves by top)
  const sleeve = { tee: 0.45, polo: 0.45, tank: 0, shirt: 0.82, sweater: 1, hoodie: 1, dress: 0.3, overalls: 0.45, jacket: 1, blouse: 0.32, cardigan: 1, vest: 0.82, apron: 0.45, puffer: 1, kaftan: 0.62 }[L.top], sleeveR = L.top === 'puffer' ? 1.35 : L.top === 'kaftan' ? 1.3 : 1;
  for (let i = 0; i < 2; i++) {
    const s = shs[i], e = elbows[i], w = wr[i], armTop = L.top === 'overalls' ? patFn(top)(0, 1, 0) : L.top === 'vest' ? pat : top;
    BONE = 6 + 2 * i;
    add(sph(armR * (L.top === 'blouse' ? 1.75 : 1.12 * sleeveR), s.clone().add(V(0, -0.01, 0)), L.top === 'tank' ? skin : armTop));
    const f = Math.min(1, sleeve * 2), m1 = s.clone().lerp(e, f);
    if (f > 0) add(seg(s, m1, armR * 1.12 * sleeveR, armTop)); if (f < 1) add(seg(m1, e, armR, skin));
    BONE = 7 + 2 * i;
    const g2 = Math.max(0, sleeve * 2 - 1), m2 = e.clone().lerp(w, g2);
    if (g2 > 0) add(seg(e, m2, armR * 1.08 * sleeveR, armTop, L.top === 'kaftan' ? armR * 1.6 : armR * 1.08 * sleeveR)); if (g2 < 1) add(seg(m2, w, armR * 0.92, skin));
    add(sph(0.06 * limb, w.clone().add(w.clone().sub(e).normalize().multiplyScalar(0.04)), skin));
  }
  T = upper;
  // --- neck + head (face +z)
  BONE = 1;
  add(seg(V(0, 1.1, 0), V(0, 1.22, 0), 0.055, skin));
  const hr = 0.32, H = V(0, 1.22 + hr * 0.98, 0);
  BONE = 10;
  add(sph(hr, H, skin, 0.96, 1.0, 0.96, 28, 20));
  for (const s of [-1, 1]) add(sph(0.05, H.clone().add(V(s * hr * 0.93, -0.03, -0.02)), skin, 0.55, 1, 0.9));
  const fz = (x, y) => H.z + Math.sqrt(Math.max(0, (hr * 0.96) ** 2 - x * x - y * y));   // the face surface (front)
  const onFace = (x, y, d = 0) => V(H.x + x, H.y + y, fz(x, y) + d);
  const eC = P('eyeCol'), eY = 0.0, eX = 0.11;
  for (const s of [-1, 1]) {
    const x = s * eX, p = onFace(x, eY, -0.012);
    const wink = L.eyes === 'wink' && s > 0;
    if (L.eyes === 'happy' || wink) add(place(paintG(new THREE.TorusGeometry(0.032, 0.009, 6, 12, Math.PI), '#241b18'), p.clone().add(V(0, -0.01, 0.006)), 0, s * 0.3));
    else if (L.eyes === 'sleepy') add(place(paintG(new THREE.TorusGeometry(0.03, 0.009, 6, 12, Math.PI), '#241b18'), p.clone().add(V(0, 0.01, 0.006)), 0, s * 0.3, Math.PI));
    else {
      const big = L.eyes === 'big' || L.eyes === 'lash', r = big ? 0.038 : 0.026;
      add(sph(r, p, eC, 0.9, big ? 1.3 : 1.35, 0.6, 14, 10));
      add(sph(r * 0.38, p.clone().add(V(r * 0.35, r * 0.45, r * 0.5)), '#ffffff', 1, 1, 1, 8, 6));
      if (big) add(sph(r * 0.18, p.clone().add(V(-r * 0.3, -r * 0.4, r * 0.5)), '#ffffff', 1, 1, 1, 6, 5));
      if (L.eyes === 'lash') for (const k of [0, 1]) add(seg(p.clone().add(V(s * (0.02 + k * 0.012), 0.04 - k * 0.012, 0.012)), p.clone().add(V(s * (0.045 + k * 0.012), 0.055 - k * 0.012, 0.012)), 0.005, '#241b18'));
    }
    // brows
    const bY = 0.085, bp = onFace(x, bY, -0.006);
    if (L.brows === 'thin') add(place(paintG(new THREE.TorusGeometry(0.035, 0.007, 5, 10, Math.PI * 0.7), hairC), bp.clone().add(V(0, -0.025, 0)), 0, s * 0.3, Math.PI * 0.15));
    if (L.brows === 'thick' || L.brows === 'up' || L.brows === 'cross') { const tilt = L.brows === 'cross' ? s * 0.35 : L.brows === 'up' ? -s * 0.25 : 0; add(place(paintG(new THREE.CapsuleGeometry(0.013, 0.045, 3, 8).rotateZ(Math.PI / 2), hairC), bp.clone().add(V(0, L.brows === 'up' ? 0.015 : 0, 0)), 0, s * 0.3, tilt)); }
    // cheeks
    if (L.cheeks === 'blush' || L.cheeks === 'both') add(sph(0.035, onFace(s * 0.17, -0.07, -0.006), '#f0958a', 1.3, 0.75, 0.35, 12, 8));
    if (L.cheeks === 'freckles' || L.cheeks === 'both') for (const [dx, dy] of [[0.12, -0.05], [0.15, -0.035], [0.17, -0.06], [0.14, -0.075]]) add(sph(0.0065, onFace(s * dx, dy, -0.002), '#9a5a3a', 1, 1, 0.5, 6, 4));
  }
  // nose
  if (L.nose === 'button') add(sph(0.026, onFace(0, -0.045, -0.006), skin, 1.1, 0.9, 0.9));
  if (L.nose === 'long') add(seg(onFace(0, -0.01, -0.01), onFace(0, -0.07, 0.012), 0.022, skin, 0.028));
  // mouth
  const mp = onFace(0, -0.12, -0.006);
  if (L.mouth === 'smile') add(place(paintG(new THREE.TorusGeometry(0.04, 0.009, 6, 14, Math.PI), '#6a2e25'), mp.clone().add(V(0, 0.02, 0)), -0.2, 0, Math.PI));
  if (L.mouth === 'grin' || L.mouth === 'tongue') { add(place(paintG(new THREE.CircleGeometry(0.045, 16, Math.PI, Math.PI), '#5a2420'), mp.clone().add(V(0, 0.018, 0.004)), -0.25)); add(place(paintG(new THREE.PlaneGeometry(0.07, 0.014), '#ffffff'), mp.clone().add(V(0, 0.011, 0.006)), -0.25)); if (L.mouth === 'tongue') add(sph(0.02, mp.clone().add(V(0.01, -0.012, 0.01)), '#e06a6a', 1, 0.8, 0.6)); }
  if (L.mouth === 'o') add(place(paintG(new THREE.TorusGeometry(0.02, 0.009, 6, 14), '#6a2e25'), mp, -0.2));
  if (L.mouth === 'smirk') add(place(paintG(new THREE.TorusGeometry(0.035, 0.008, 6, 12, Math.PI * 0.8), '#6a2e25'), mp.clone().add(V(0.01, 0.015, 0)), -0.2, 0.15, Math.PI + 0.3));
  if (L.mouth === 'flat') add(seg(mp.clone().add(V(-0.03, 0.005, 0)), mp.clone().add(V(0.03, 0.005, 0)), 0.008, '#6a2e25'));
  // facial hair
  if (L.facial === 'stache' || L.facial === 'full') for (const s of [-1, 1]) add(sph(0.034, onFace(s * 0.03, -0.085, 0), hairC, 1.25, 0.55, 0.6));
  if (L.facial === 'beard' || L.facial === 'full') add(paintG(new THREE.SphereGeometry(hr * 1.0, 24, 12, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.6, Math.PI * 0.3).scale(1, 1.05, 1.02).translate(H.x, H.y, H.z), hairC));
  if (L.facial === 'goatee') add(sph(0.04, onFace(0, -0.2, -0.01), hairC, 1, 1.2, 0.8));
  // glasses
  if (L.glasses !== 'none') {
    const gc = L.glasses === 'cat' ? '#a8324a' : L.glasses === 'aviator' ? '#c9a54a' : '#241b18';
    for (const s of [-1, 1]) {
      const p = onFace(s * eX, eY, 0.012);
      if (L.glasses === 'sun' || L.glasses === 'aviator') add(sph(0.052, p.clone().add(V(0, L.glasses === 'aviator' ? -0.008 : 0, 0)), '#2a2c33', 1.15, L.glasses === 'aviator' ? 1.05 : 0.8, 0.3, 14, 8));
      const ring = L.glasses === 'square' ? new THREE.TorusGeometry(0.05, 0.008, 4, 4).rotateZ(Math.PI / 4).scale(1.15, 0.85, 1) : new THREE.TorusGeometry(0.05, 0.008, 6, 18);
      if (L.glasses === 'cat') ring.scale(1.15, 0.8, 1).rotateZ(-s * 0.25);
      if (L.glasses !== 'sun') add(place(paintG(ring, gc), p.clone().add(V(0, L.glasses === 'aviator' ? -0.008 : 0, 0.004)), 0, s * 0.32));
      add(seg(p.clone().add(V(s * 0.05, 0.005, -0.01)), H.clone().add(V(s * hr * 0.93, 0.0, -0.06)), 0.006, gc));
    }
    add(seg(onFace(-0.055, 0.005, 0.015), onFace(0.055, 0.005, 0.015), 0.007, gc));
  }
  // --- hair (head-relative), with how much it lifts a hat
  const hcap = (k, th, rx = -0.3, s = [1, 1, 1]) => paintG(new THREE.SphereGeometry(hr * k, 28, 14, 0, Math.PI * 2, 0, th * Math.PI).scale(...s).rotateX(rx).translate(H.x, H.y, H.z), hairC);
  let lift = 0; const covered = !['none', 'bandana', 'flowers', 'headband', 'visor', 'party', 'crown'].includes(L.hat), hs = covered && ['bun', 'buns', 'quiff', 'mohawk', 'curly', 'afro'].includes(L.hair) ? (L.hair === 'afro' || L.hair === 'curly' ? 'wavyshort' : 'short') : L.hair;
  if (hs === 'wavyshort') { add(hcap(1.1, 0.6, -0.6)); for (const s of [-1, 1]) for (let k = 0; k < 2; k++) add(sph(hr * 0.26, H.clone().add(V(s * hr * 0.92, -hr * (0.15 + k * 0.3), -hr * 0.15)), hairC)); }
  if (hs === 'buzz') add(hcap(1.03, 0.42, -0.42));
  if (hs === 'short' || hs === 'side' || hs === 'quiff' || hs === 'pony' || hs === 'bun' || hs === 'buns' || hs === 'braids' || hs === 'mohawk') { add(hcap(1.07, hs === 'mohawk' ? 0.25 : 0.5, -0.4)); if (hs !== 'mohawk') for (const s of [-1, 1]) add(sph(hr * 0.3, H.clone().add(V(s * hr * 0.86, hr * 0.12, -hr * 0.12)), hairC, 0.55, 1.1, 1.3)); }
  if (hs === 'side') add(sph(hr * 0.45, H.clone().add(V(0.09, hr * 0.72, hr * 0.45)), hairC, 1.6, 0.6, 0.9));
  if (hs === 'quiff') { add(sph(hr * 0.42, H.clone().add(V(0, hr * 0.92, hr * 0.4)), hairC, 1.3, 0.85, 1.1)); lift = 0.06; }
  if (hs === 'bob' || hs === 'long' || hs === 'wavy') { add(hcap(1.1, 0.6, -0.6)); add(paintG(new THREE.SphereGeometry(hr * 1.09, 28, 10, 0, Math.PI * 2, 0, 0.28 * Math.PI).rotateX(0.32).translate(H.x, H.y, H.z), hairC)); }
  if (hs === 'long' || hs === 'wavy') { add(sph(hr * 0.95, H.clone().add(V(0, -hr * 0.55, -hr * 0.35)), hairC, 1.08, 1.25, 0.7)); if (hs === 'wavy') for (const s of [-1, 1]) for (let k = 0; k < 3; k++) add(sph(hr * 0.22, H.clone().add(V(s * hr * 0.88, -hr * (0.45 + k * 0.3), -hr * 0.1)), hairC)); }
  if (hs === 'pony') add(seg(H.clone().add(V(0, hr * 0.5, -hr * 0.95)), H.clone().add(V(0, -hr * 0.6, -hr * 1.25)), hr * 0.19, hairC, hr * 0.1));
  if (hs === 'bun') { add(sph(hr * 0.38, H.clone().add(V(0, hr * 0.95, -hr * 0.4)), hairC)); lift = 0.08; }
  if (hs === 'buns') { for (const s of [-1, 1]) add(sph(hr * 0.3, H.clone().add(V(s * hr * 0.66, hr * 0.78, -hr * 0.1)), hairC)); lift = 0.06; }
  if (hs === 'braids') for (const s of [-1, 1]) for (let k = 0; k < 4; k++) add(sph(hr * 0.15, H.clone().add(V(s * hr * 0.88, -hr * (0.25 + k * 0.24), -hr * 0.15)), hairC, 1, 1.25, 1));
  if (hs === 'curly') { for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, rr = i % 2 ? 0.55 : 0.85; add(sph(hr * 0.3, H.clone().add(V(Math.cos(a) * hr * rr, hr * (0.72 + (i % 2) * 0.14), Math.sin(a) * hr * rr - hr * 0.12)), hairC, 1, 1, 1, 12, 8)); } add(sph(hr * 0.45, H.clone().add(V(0, hr * 0.9, -hr * 0.1)), hairC)); lift = 0.05; }
  if (hs === 'afro') { add(sph(hr * 1.32, H.clone().add(V(0, hr * 0.42, -hr * 0.42)), hairC, 1.05, 0.95, 1, 24, 16)); lift = 0.16; }
  if (hs === 'mohawk') { for (let k = 0; k < 7; k++) { const a = -1.1 + k * 0.4; add(sph(hr * 0.26, H.clone().add(V(0, Math.cos(a) * hr * 1.12, Math.sin(a) * hr * 1.12)), hairC, 0.4, 1.7, 1)); } lift = 0.1; }
  // --- hats: sized to sit over the hair (which is ~1.1 head radii); tall hair under a hat is tucked in
  const hk = L.hat, yB = H.y + hr * 0.42, R = hr * 1.13, cylY = (r0, r1, h, y, col, open = false) => add(paintG(new THREE.CylinderGeometry(r1, r0, h, 32, 1, open).translate(H.x, y + h / 2, H.z), col));
  const dome = (r, y, sy, col, th = 0.5) => add(paintG(new THREE.SphereGeometry(r, 30, 12, 0, Math.PI * 2, 0, th * Math.PI).scale(1, sy, 1).translate(H.x, y, H.z), col));
  const visor = (r, y, len, col) => add(paintG(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.02, 24, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, len).translate(H.x, y, H.z + r * 0.78), col));
  if (hk === 'coppola') { dome(R * 1.04, yB + 0.01, 0.42, hatC); cylY(R * 1.02, R * 1.02, 0.03, yB - 0.01, hatC); visor(R, yB, 0.75, C.set(hatC).multiplyScalar(0.85).getHex()); }
  if (hk === 'straw' || hk === 'sunhat') { const sun = hk === 'sunhat'; cylY(R * (sun ? 2.0 : 1.62), R * (sun ? 1.9 : 1.62), 0.02, yB - 0.01, hatC); cylY(R * 1.01, R * (sun ? 0.92 : 0.99), sun ? 0.12 : 0.15, yB, hatC); cylY(R * 1.02, R * 1.02, 0.04, yB + 0.005, sun ? '#f4f1ea' : '#2b4a6b'); if (sun) dome(R * 0.92, yB + 0.12, 0.45, hatC); else cylY(0, R * 0.99, 0.001, yB + 0.15, hatC); }
  if (hk === 'bandana') { add(paintG(new THREE.SphereGeometry(hr * 1.14, 26, 12, 0, Math.PI * 2, 0, 0.36 * Math.PI).rotateX(-0.35).translate(H.x, H.y, H.z), hatC)); add(sph(0.035, H.clone().add(V(0, hr * 0.2, -hr * 1.1)), hatC)); add(seg(H.clone().add(V(0, hr * 0.2, -hr * 1.1)), H.clone().add(V(0.05, -hr * 0.2, -hr * 1.16)), 0.02, hatC, 0.012)); }
  if (hk === 'cap') { dome(R * 1.02, yB - 0.03, 0.85, hatC); visor(R, yB - 0.02, 0.95, hatC); add(sph(0.018, V(H.x, yB - 0.03 + R * 0.87, H.z), hatC)); }
  if (hk === 'beanie') { dome(R * 1.04, yB - 0.05, 1.0, hatC); add(paintG(new THREE.TorusGeometry(R * 1.02, 0.035, 8, 30).rotateX(Math.PI / 2).translate(H.x, yB - 0.03, H.z), hatC)); add(sph(0.065, V(H.x, yB - 0.05 + R * 1.06, H.z), '#f4f1ea')); }
  if (hk === 'bucket') { cylY(R * 1.03, R * 0.9, 0.17, yB - 0.02, hatC); cylY(R * 1.45, R * 1.03, 0.07, yB - 0.07, hatC, true); cylY(0, R * 0.9, 0.001, yB + 0.15, hatC); }
  if (hk === 'beret') { add(sph(R * 1.08, V(H.x - 0.03, yB + 0.05, H.z), hatC, 1, 0.3, 1)); add(sph(0.016, V(H.x - 0.03, yB + 0.05 + R * 0.33, H.z), hatC)); }
  if (hk === 'flowers') { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, fc = ['#f4f1ea', '#e88bb0', '#f2c879', '#d9453a'][i % 4]; add(sph(0.042, V(H.x + Math.cos(a) * R * 0.95, yB + 0.02, H.z + Math.sin(a) * R * 0.95), fc, 1, 0.7, 1, 8, 6)); add(sph(0.032, V(H.x + Math.cos(a + 0.26) * R * 0.97, yB + 0.01, H.z + Math.sin(a + 0.26) * R * 0.97), '#4f9a6e', 1, 0.5, 1.4, 6, 4)); } }
  if (hk === 'helmet') { add(paintG(new THREE.SphereGeometry(R * 1.1, 30, 14, 0, Math.PI * 2, 0, 0.56 * Math.PI).translate(H.x, H.y, H.z - 0.01), hatC)); add(sph(0.03, V(H.x, H.y + R * 0.82, H.z + R * 0.62), '#f4f1ea', 2, 0.6, 1)); }
  if (hk === 'captain') { cylY(R * 1.0, R * 1.12, 0.17, yB + 0.03, '#f4f1ea'); cylY(R * 1.01, R * 1.01, 0.06, yB, hatC); cylY(0, R * 1.12, 0.001, yB + 0.2, '#f4f1ea'); visor(R, yB + 0.005, 0.8, '#2b2420'); add(sph(0.026, V(H.x, yB + 0.035, H.z + R * 1.0), '#f2c879', 1, 1, 0.4)); }
  if (hk === 'panama') { cylY(R * 1.55, R * 1.5, 0.02, yB - 0.01, hatC); cylY(R * 1.0, R * 0.88, 0.17, yB, hatC); cylY(R * 1.01, R * 1.01, 0.045, yB + 0.005, '#2b2420'); add(sph(R * 0.82, V(H.x, yB + 0.17, H.z), hatC, 1, 0.22, 0.9)); }
  if (hk === 'cowboy') { const br = paintG(new THREE.CylinderGeometry(R * 1.85, R * 1.85, 0.025, 40), hatC), p = br.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), rr = Math.hypot(x, z) / (R * 1.85); p.setY(k, p.getY(k) + Math.pow(Math.max(0, rr - 0.55) / 0.45, 2) * 0.09 * Math.abs(x) / (Math.hypot(x, z) || 1)); } br.computeVertexNormals(); add(br.translate(H.x, yB - 0.01, H.z)); cylY(R * 1.02, R * 0.86, 0.24, yB, hatC); cylY(R * 1.03, R * 1.03, 0.04, yB + 0.005, '#6b4128'); add(sph(R * 0.6, V(H.x, yB + 0.24, H.z), hatC, 1.1, 0.25, 0.8)); }
  if (hk === 'visor') { add(paintG(new THREE.TorusGeometry(R * 1.0, 0.03, 6, 30).rotateX(Math.PI / 2).translate(H.x, yB - 0.02, H.z), hatC)); visor(R, yB - 0.02, 1.05, hatC); }
  if (hk === 'headband') add(paintG(new THREE.TorusGeometry(hr * 1.02, 0.03, 8, 30).rotateX(Math.PI / 2 - 0.25).translate(H.x, H.y + hr * 0.42, H.z), hatC));
  if (hk === 'party') { const cone = paintG(new THREE.ConeGeometry(hr * 0.42, hr * 1.05, 24, 6), (x, y) => (Math.floor((y + 1) / 0.07) % 2 ? hatC : '#f4f1ea')); cone.rotateZ(-0.18); add(cone.translate(H.x + 0.04, H.y + hr * 1.32, H.z)); add(sph(0.045, V(H.x + 0.13, H.y + hr * 1.86, H.z), '#f2c879')); }
  if (hk === 'crown') { const G = '#f2c879'; cylY(R * 0.86, R * 0.86, 0.12, yB + 0.02, G, true); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, x = Math.cos(a) * R * 0.86, z = Math.sin(a) * R * 0.86; add(paintG(new THREE.ConeGeometry(0.035, 0.09, 6).translate(H.x + x, yB + 0.18, H.z + z), G)); add(sph(0.02, V(H.x + x * 1.02, yB + 0.08, H.z + z * 1.02), k % 2 ? '#d9453a' : '#1f6e8c')); } }
  if (hk === 'pirate') { add(sph(R * 1.25, V(H.x, yB + 0.07, H.z), hatC, 1.25, 0.32, 0.6)); add(paintG(new THREE.TorusGeometry(R * 0.95, 0.018, 5, 30).rotateX(Math.PI / 2).scale(1.3, 1, 0.62).translate(H.x, yB + 0.02, H.z), '#f2c879')); add(sph(0.035, V(H.x, yB + 0.1, H.z + R * 0.74), '#f4f1ea', 1, 1, 0.4)); }
  if (hk === 'chef') { cylY(R * 0.95, R * 0.98, 0.16, yB, '#f4f1ea'); add(sph(R * 1.08, V(H.x, yB + 0.27, H.z), '#f4f1ea', 1, 0.78, 1)); }
  // --- earrings
  if (L.ears !== 'none') for (const sx of [-1, 1]) { const ep = H.clone().add(V(sx * hr * 0.95, -0.075, -0.01)); if (L.ears === 'studs') add(sph(0.014, ep, '#f2c879')); else add(paintG(new THREE.TorusGeometry(0.028, 0.006, 5, 14).rotateY(Math.PI / 2).translate(ep.x, ep.y - 0.03, ep.z), '#f2c879')); }
  // --- round the neck (2026-12-12: its own slot)
  BONE = 1;
  const nk = L.neck;
  if (nk === 'scarf') { add(paintG(new THREE.TorusGeometry(0.1, 0.045, 8, 18).rotateX(Math.PI / 2).translate(0, 1.15, 0), neckC)); add(seg(V(0.06, 1.12, 0.1), V(0.09, 0.9, 0.17), 0.035, neckC, 0.03)); }
  if (nk === 'necklace') { add(paintG(new THREE.TorusGeometry(0.11, 0.007, 5, 20).rotateX(Math.PI / 2 - 0.5).translate(0, 1.08, 0.04), '#f2c879')); add(sph(0.022, V(0, 1.0, 0.17), neckC)); }
  if (nk === 'pearls') for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; add(sph(0.02, V(Math.sin(a) * 0.15, 1.09 - Math.max(0, Math.cos(a)) * 0.08, Math.cos(a) * 0.15 + 0.01), '#f7f2e6', 1, 1, 1, 8, 6)); }
  if (nk === 'bowtie') { for (const sx of [-1, 1]) add(paintG(new THREE.ConeGeometry(0.035, 0.07, 4).rotateZ(sx * Math.PI / 2).translate(sx * 0.035, 1.1, 0.13), neckC)); add(sph(0.017, V(0, 1.1, 0.14), neckC)); }
  if (nk === 'tie') { add(paintG(new THREE.BoxGeometry(0.045, 0.32, 0.015).translate(0, 0.94, 0.178 * bx + belly * 0.4), neckC)); add(sph(0.025, V(0, 1.1, 0.14), neckC, 1, 0.8, 0.6)); }
  if (nk === 'kerchief') { add(paintG(new THREE.TorusGeometry(0.1, 0.022, 6, 18).rotateX(Math.PI / 2).translate(0, 1.14, 0), neckC)); add(paintG(new THREE.ConeGeometry(0.07, 0.14, 3).rotateZ(Math.PI).scale(1, 1, 0.25).translate(0, 1.04, 0.14), neckC)); }
  // --- carried / worn (hand-held ones only when standing)
  BONE = 1;
  const ex = L.extra, stand = !pose.wrists, rw = wr[1];
  if (ex === 'backpack') { add(paintG(new THREE.BoxGeometry(0.3 * bx, 0.34, 0.14).translate(0, 0.86, -0.2 * bx - 0.04), exC)); add(sph(0.16 * bx, V(0, 1.02, -0.2 * bx - 0.04), exC, 1, 0.3, 0.45)); for (const sx of [-1, 1]) add(seg(V(sx * 0.11, 1.09, -0.06), V(sx * 0.12, 0.75, -0.1), 0.02, exC)); }
  if (ex === 'bag') { add(paintG(new THREE.BoxGeometry(0.07, 0.2, 0.26).translate(0.24 * bx + 0.04, 0.7, 0.02), exC)); add(seg(V(-0.14, 1.11, 0.1), V(0.22 * bx + 0.04, 0.8, 0.1), 0.014, exC)); add(seg(V(-0.14, 1.11, -0.09), V(0.22 * bx + 0.04, 0.8, -0.07), 0.014, exC)); }
  if (ex === 'camera') { add(paintG(new THREE.BoxGeometry(0.15, 0.09, 0.06).translate(0, 0.88, 0.2 * bx + belly), '#2b2420')); add(paintG(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12).rotateX(Math.PI / 2).translate(0, 0.88, 0.2 * bx + belly + 0.05), '#5b5550')); for (const sx of [-1, 1]) add(seg(V(sx * 0.07, 0.9, 0.2 * bx), V(sx * 0.08, 1.12, 0.03), 0.01, exC)); }
  if (ex === 'basket' && stand) { BONE = 9; add(paintG(new THREE.CylinderGeometry(0.13, 0.1, 0.14, 16, 1, false).translate(rw.x + 0.04, rw.y - 0.1, rw.z + 0.02), '#d9bf8a')); add(paintG(new THREE.TorusGeometry(0.11, 0.012, 5, 16, Math.PI).translate(rw.x + 0.04, rw.y - 0.03, rw.z + 0.02), '#b08a52')); for (const [dx, c] of [[-0.04, '#d9453a'], [0.04, '#e8a33c'], [0, '#a5b54a']]) add(sph(0.04, V(rw.x + 0.04 + dx, rw.y - 0.03, rw.z + 0.03), c)); }
  if (ex === 'guitar') { add(sph(0.13, V(0.07, 0.74, -0.27 * bx), exC, 1, 1, 0.42)); add(sph(0.1, V(0.03, 0.9, -0.27 * bx), exC, 1, 1, 0.42)); add(sph(0.035, V(0.05, 0.8, -0.27 * bx - 0.055), '#2b2420', 1, 1, 0.3)); add(seg(V(0.0, 0.98, -0.27 * bx), V(-0.16, 1.4, -0.24 * bx), 0.024, '#6b4128')); add(paintG(new THREE.BoxGeometry(0.06, 0.1, 0.03).translate(-0.17, 1.45, -0.24 * bx), '#3b2a22')); add(seg(V(0.2, 0.66, -0.2), V(-0.18, 1.12, -0.02), 0.01, '#2b2420')); }
  if (ex === 'rod' && stand) { BONE = 9; const top2 = rw.clone().add(V(0.22, 1.25, 0.35)); add(seg(rw, top2, 0.012, '#6b4128', 0.006)); add(sph(0.03, rw.clone().add(V(0.02, 0.12, 0.03)), '#5b5550')); add(seg(top2, top2.clone().add(V(0.05, -0.9, 0.12)), 0.003, '#f4f1ea')); add(sph(0.025, top2.clone().add(V(0.05, -0.92, 0.12)), '#d9453a')); }
  if (ex === 'parrot') { const sp = shs[0].clone().add(V(0, 0.1, 0)); add(sph(0.065, sp, exC, 0.8, 1.15, 0.8)); add(sph(0.05, sp.clone().add(V(0, 0.09, 0.02)), exC)); add(paintG(new THREE.ConeGeometry(0.018, 0.04, 6).rotateX(Math.PI / 2 + 0.5).translate(sp.x, sp.y + 0.08, sp.z + 0.07), '#f2c879')); for (const sx of [-1, 1]) add(sph(0.007, sp.clone().add(V(sx * 0.03, 0.1, 0.05)), '#241b18')); add(seg(sp.clone().add(V(0, -0.04, -0.04)), sp.clone().add(V(0, -0.2, -0.1)), 0.02, mixHex(exC, '#1f6e8c', 0.6), 0.008)); }
  if (ex === 'parasol' && stand) { BONE = 9; const tip = rw.clone().add(V(0, 1.0, 0)); add(seg(rw.clone().add(V(0, -0.05, 0)), tip, 0.012, '#6b4128')); const cn = paintG(new THREE.ConeGeometry(0.62, 0.24, 16, 1, false), (x, y, z) => (Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI / 8)) % 2 ? exC : '#f4f1ea')); add(cn.translate(tip.x, tip.y - 0.1, tip.z)); add(sph(0.025, tip, exC)); }
  if (ex === 'icecream' && stand) { BONE = 9; add(paintG(new THREE.ConeGeometry(0.045, 0.13, 12).rotateX(Math.PI).translate(rw.x, rw.y + 0.08, rw.z + 0.04), '#d9a35a')); add(sph(0.055, V(rw.x, rw.y + 0.17, rw.z + 0.04), exC)); add(sph(0.04, V(rw.x, rw.y + 0.23, rw.z + 0.04), '#fbe3d2')); }
  if (ex === 'bouquet' && stand) { BONE = 9; add(paintG(new THREE.ConeGeometry(0.08, 0.24, 12, 1, true).rotateX(Math.PI).translate(rw.x, rw.y + 0.06, rw.z + 0.04), exC)); for (const [dx, dz, c] of [[-0.035, 0, '#d9453a'], [0.035, 0.01, '#f2c879'], [0, 0.04, '#e88bb0'], [0, -0.03, '#f4f1ea'], [0.02, 0.0, '#8a5cc4']]) add(sph(0.035, V(rw.x + dx, rw.y + 0.2, rw.z + 0.04 + dz), c)); }
  for (const g of upper) if (g) g.applyMatrix4(Rl);
  const all = parts.concat(upper).filter(Boolean), g = merge(all);
  const sc = { s: 0.88, m: 0.95, t: 1.03 }[L.height];
  g.scale(sc, sc, sc);
  g.userData = { scale: sc };
  if (opts.rig) {   // skinning: every vertex follows its part's bone (rigid), joints in the rest pose (2026-12-22)
    const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); let o = 0;
    for (const part of all) { const c = part.attributes.position.count, b = part.userData.bone || 0; for (let k = 0; k < c; k++) { si[(o + k) * 4] = b; sw[(o + k) * 4] = 1; } o += c; }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const J = [V(0, 0.62, 0), V(0, 0.62, 0), hips[0], knees[0], hips[1], knees[1], shs[0], elbows[0], shs[1], elbows[1], V(0, 1.2, 0)];
    g.userData.joints = J.map((v) => v.clone().multiplyScalar(sc)); g.userData.parents = [-1, 0, 0, 2, 0, 4, 1, 6, 1, 8, 1];
  }
  return g;
}

// poses for vehicles, in the character frame before scaling (pelvis at y 0.62), computed by the caller from the seat
export const POSES = {
  stand: {},
  wave: { wrists: [V(-0.32, 0.64, 0.04), V(0.42, 1.45, 0.08)], elbowHint: V(1, -0.3, 0) },
  // astride a scooter (pelvis on the front of the seat): feet on the board, leaning a little to the bars
  vespa: { sit: true, lean: 0.55, ankles: [V(-0.14, 0.12, 0.2), V(0.14, 0.12, 0.2)], kneeHint: V(0, 0.4, 1), wrists: [V(-0.36, 0.8, 0.74), V(0.36, 0.8, 0.74)], elbowHint: V(0, -1, -0.2) },
  kart: { sit: true, lean: 0.3, ankles: [V(-0.13, 0.47, 0.9), V(0.13, 0.47, 0.9)], kneeHint: V(0, 1, 0), wrists: [V(-0.12, 0.81, 0.61), V(0.12, 0.81, 0.61)], elbowHint: V(0, -1, -0.3) },
};
// a toon material + ink outline for pages that don't have the map's outline pass (the creator preview)
export function previewMesh(geo) {
  const grad = new THREE.DataTexture(new Uint8Array([110, 185, 255]), 3, 1, THREE.RedFormat); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad }));
  const ink = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * 0.012, 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.17, 0.13, 0.11, 1.0); }' }));
  const g = new THREE.Group(); g.add(m, ink); return g;
}

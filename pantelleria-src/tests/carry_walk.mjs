// node ../tests/carry_walk.mjs OUT.png [items] (from web/): things carried on the back, walking and running, to see that they stay rigid and clear of the legs
import { chromium } from 'playwright';
const [, , OUT, IT = 'surf,guitar,rucksack,fins'] = process.argv;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1200, height: 400 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort()); await p.goto('http://localhost:8765/test.html'); await p.waitForFunction(() => window.__ready, null, { timeout: 170000 });
const url = await p.evaluate(async (items) => {
  const P = window.__pan, T = P.THREE, I = await import('/assets/islander.js').catch(() => import('./islander.js')), out = document.createElement('canvas'), W = 260, H = 330, cols = 8; out.width = W * cols; out.height = H * items.length; const g2 = out.getContext('2d');
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); const cam = new T.PerspectiveCamera(30, W / H, 0.1, 50);
  items.forEach((it, row) => { const look = { ...I.DEFAULT, back: 'none', extra: 'none' }; if (it === 'guitar') look.extra = it; else look.back = it;
    const g = I.islanderGeo(look, I.POSES.stand, { rig: true, q: 1.6 }), J = g.userData.joints, par = g.userData.parents, bones = J.map(() => new T.Bone()); bones.forEach((q, i) => { const a = par[i]; q.position.copy(a < 0 ? J[i] : J[i].clone().sub(J[a])); if (a >= 0) bones[a].add(q); });
    const m = new T.SkinnedMesh(g, new T.MeshLambertMaterial({ vertexColors: true })); m.frustumCulled = false; m.add(bones[0]); m.bind(new T.Skeleton(bones)); const s = new T.Scene(); s.background = new T.Color('#cfe3ea'); s.add(m, new T.HemisphereLight(0xffffff, 0x998877, 2.6)); const d = new T.DirectionalLight(0xffffff, 1.6); d.position.set(2, 4, -3); s.add(d);
    const R = { bones, rest: bones.map((q) => q.position.clone()), ph: 0, t: 0, s: {} };
    for (let c = 0; c < cols; c++) { const v = c < 4 ? 1.4 : 5; R.s = {}; R.ph = 0; for (let i = 0; i < 60; i++) P.animRig(R, 0.02, v); const L = c < 4 ? 1.4 : 3.5; const need = ((c % 2 ? Math.PI * 1.5 : Math.PI / 2) - R.ph % (2 * Math.PI) + 4 * Math.PI) % (2 * Math.PI); const n = Math.round(need / (2 * Math.PI * v / L * 0.004)); for (let i = 0; i < n + 1; i++) P.animRig(R, 0.004, v);
      const a = c % 4 < 2 ? Math.PI : Math.PI * 1.35; cam.position.set(Math.sin(a) * 4, 1.2, Math.cos(a) * 4); cam.lookAt(0, 0.95, 0); r.render(s, cam); g2.drawImage(r.domElement, c * W, row * H, W, H); } });
  return out.toDataURL('image/png');
}, IT.split(','));
(await import('fs')).writeFileSync(OUT, Buffer.from(url.split(',')[1], 'base64')); await b.close();

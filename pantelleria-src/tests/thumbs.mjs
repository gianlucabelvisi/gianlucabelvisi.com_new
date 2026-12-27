// node ../tests/thumbs.mjs (from web/): re-render the welcome card pictures (assets/thumb_{car,rally,vespa,walk,plane,heli}.webp, 560×350)
// each with its own islander aboard (LOOKS). ONLY=car,plane…
import { chromium } from 'playwright';
import { execSync } from 'child_process';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const only = (process.env.ONLY || 'car,rally,vespa,walk,plane,heli').split(',');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1120, height: 700 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
const LOOKS = {
  car: { gender: 'w', skin: 3, hair: 'long', hairCol: 2, eyes: 'lash', hat: 'straw', hatCol: 27, top: 'sundress', topCol: 14, pattern: 'dots', patCol: 0, glasses: 'cat', lips: 'red' },
  rally: { gender: 'm', skin: 4, hair: 'quiff', hairCol: 0, top: 'polo', topCol: 11, facial: 'stache', glasses: 'aviator' },
  vespa: { gender: 'w', skin: 6, hair: 'pony', hairCol: 0, hat: 'helmet', hatCol: 0, top: 'tee', topCol: 5, pattern: 'stripes', patCol: 0, bottom: 'jeans', botCol: 26, shoes: 'sneakers', shoeCol: 14 },
  walk: { gender: 'w', skin: 2, hair: 'wavy', hairCol: 6, hat: 'sunhat', hatCol: 27, top: 'dress', topCol: 31, pattern: 'flowers', patCol: 14, shoes: 'espadrilles', shoeCol: 1, extra: 'basket', extraCol: 14, build: 'reg' },
  plane: { gender: 'm', skin: 1, hair: 'side', hairCol: 4, glasses: 'mask', neck: 'scarf', neckCol: 14, top: 'jacket', topCol: 19 },
  heli: { gender: 'w', skin: 8, hair: 'afro', hairCol: 0, hat: 'headphones', hatCol: 14, top: 'camp', topCol: 7, pattern: 'lemons', patCol: 21 } };
const SHOTS = {
  car: { at: { x: -1640, y: 4830 }, set: "P.setMode('car', true); P.makeCar('panda', true); P.VEH.car.group.visible = true; V.dist.car = 5.6; V.cam = 'free'; V.freeAz = V.car.h + 0.72; V.pitch = 0.2;", date: '2026-07-10', hour: 9.2 },
  rally: { at: { x: -1640, y: 4830 }, set: "P.setMode('car', true); P.makeCar('rally', true); P.VEH.car.group.visible = true; V.dist.car = 5.9; V.cam = 'free'; V.freeAz = V.car.h - 0.6; V.pitch = 0.2;", date: '2026-07-10', hour: 14.5 },
  vespa: { at: { x: -4850, y: 3300 }, set: "P.setMode('car', true); P.makeCar('vespa', true); P.VEH.car.group.visible = true; V.dist.car = 3.4; V.cam = 'free'; V.freeAz = V.car.h + 0.75; V.pitch = 0.1;", date: '2026-07-10', hour: 10 },
  walk: { at: { x: -4176, y: 5172 }, set: "P.setMode('walk', true); P.WALK.freeze = false; setTimeout(() => { const W = P.WALK; W.yaw = W.h + 2.5; W.pitch = -0.02; for (let k = 0; k < 30; k++) { W.rig.ph = 1.3; P.animRig(W.rig, 0.05, 1.3, 0); } W.freeze = true; }, 1500);", date: '2026-07-10', hour: 10 },
  plane: { at: { x: -3900, y: 5300 }, set: "P.setMode('plane', true); V.dist.plane = 9.5; V.cam = 'free'; V.freeAz = V.plane.s.psi + 0.8; V.pitch = 0.22;", date: '2026-07-10', hour: 10 },
  heli: { at: { x: 2950, y: -5480 }, set: "P.setMode('heli', true); V.dist.heli = 8; V.cam = 'free'; V.freeAz = V.heli.s.psi + 0.9; V.pitch = 0.12;", date: '2026-07-10', hour: 10.5 },
};
for (const k of only) {
  const T = SHOTS[k]; await p.addInitScript((l) => localStorage.setItem('pan.me', l), JSON.stringify({ name: 'T', look: LOOKS[k], updated: 1 })); await p.goto('http://localhost:8765/test.html');
  await p.waitForFunction(() => window.__ready, null, { timeout: 150000 }); await p.waitForTimeout(1500);
  await p.addStyleTag({ content: '#gauge, #backMap, #hud, #hudMain, #hudKeys, #hudMore, #vehBtn, #coord, #brand, #vmsg, #hint, #attrib, #modes, #quick, #qPlaces, #nav, #scale, #places, #menu, #tags, #wRun, .lb, [class*=guide], [id*=uide] { display: none !important; }' });
  await p.evaluate((T) => { const P = window.__pan; P.STYLE.date = T.date; P.updateSun(T.hour); P.setView({ ...T.at, dist: 150, tilt: 60, heading: 0 }); }, T);
  await p.waitForTimeout(2500);
  await p.evaluate((T) => { const P = window.__pan, V = P.VEH; eval(T.set); P.updateSun(T.hour); }, T);
  await p.waitForTimeout(6000);
  await p.evaluate(() => { for (const id of ['gauge', 'backMap', 'hud', 'hudMain', 'hudKeys', 'hudMore', 'vehBtn', 'coord', 'brand', 'vmsg', 'hint', 'attrib', 'modes', 'quick', 'qPlaces', 'nav', 'scale']) { const e = document.getElementById(id); if (e) e.style.setProperty('display', 'none', 'important'); } });
  await p.waitForTimeout(300);
  const png = `${S}thumb_${k}.png`; await p.screenshot({ path: png });
  execSync(`python3 -c "from PIL import Image; im=Image.open('${png}').convert('RGB'); im=im.resize((560,350), Image.LANCZOS); im.save('assets/thumb_${k}.webp', quality=82)"`);
  console.log('thumb', k);
}
await b.close();

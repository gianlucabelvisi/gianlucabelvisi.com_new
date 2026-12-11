// node ../tests/thumbs.mjs (from web/): re-render the welcome card pictures (assets/thumb_{car,plane,heli}.webp, 560×350)
// with the storybook vehicles and the default islander aboard. ONLY=car,plane,heli
import { chromium } from 'playwright';
import { execSync } from 'child_process';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const only = (process.env.ONLY || 'car,plane,heli').split(',');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1120, height: 700 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.goto('http://localhost:8765/test.html');
await p.waitForFunction(() => window.__ready, null, { timeout: 150000 }); await p.waitForTimeout(1500);
await p.addStyleTag({ content: '#gauge, #backMap, #hud, #hudMain, #hudKeys, #hudMore, #vehBtn, #coord, #brand, #vmsg, #hint, #attrib, #modes, #quick, #qPlaces, #nav, #scale, #places, #menu, .lb { display: none !important; }' });
const SHOTS = {
  car: { at: { x: -1640, y: 4830 }, set: "P.setMode('car', true); P.makeCar('panda', true); P.VEH.car.group.visible = true; P.VEH.dist.car = 6.5; V.cam = 'free'; V.freeAz = V.car.h + 0.75; V.pitch = 0.3;", date: '2026-07-10', hour: 18.2 },
  plane: { at: { x: -3900, y: 5300 }, set: "P.setMode('plane', true); V.dist.plane = 10; V.cam = 'free'; V.freeAz = V.plane.s.psi + 2.5; V.pitch = 0.3;", date: '2026-07-10', hour: 18.4 },
  heli: { at: { x: 2950, y: -5480 }, set: "P.setMode('heli', true); V.dist.heli = 8.5; V.cam = 'free'; V.freeAz = V.heli.s.psi + 2.1; V.pitch = 0.22;", date: '2026-07-10', hour: 10.5 },
};
for (const k of only) {
  const T = SHOTS[k];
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

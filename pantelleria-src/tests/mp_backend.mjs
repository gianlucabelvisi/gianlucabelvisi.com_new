// node ../tests/mp_backend.mjs (from web/): multiplayer + reports against a stand-in Convex: two islanders see each other, pace of
// calls alone / together, bots stay local unless owner, private reports, the world pauses while reporting, no graphics memory leak
import { chromium } from 'playwright'; import http from 'http';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/';
const calls = {}, looks = new Map(), pres = new Map(), reps = [], ppl = new Map(); let n = 0, fail = 0;
const ok = (name, c, x = '') => { if (!c) fail++; console.log(c ? 'ok  ' : 'FAIL', name, x); };
const srv = http.createServer((q, r) => { let b = ''; q.on('data', (d) => b += d); q.on('end', () => {
  r.setHeader('Access-Control-Allow-Origin', '*'); r.setHeader('Access-Control-Allow-Headers', '*'); if (q.method === 'OPTIONS') return r.end();
  const { path, args: a } = JSON.parse(b || '{}'), f = path.split(':')[1], p = ppl.get(a.player); calls[f] = (calls[f] || 0) + 1; let v = null;
  if (f === 'save') { Object.assign(p, { name: a.name, look: a.look }); v = { publicId: p.publicId, updated: 1 }; }
  if (f === 'me') v = p ? { ...p, updated: 1, owner: !!p.owner } : null;
  if (f === 'move') pres.set(p.publicId, { ...a, player: undefined, id: p.publicId, name: p.name, look: p.look, bot: false, t: Date.now() });
  if (f === 'leave') pres.delete(p.publicId);
  if (f === 'moveBots') for (const { look, ...x } of a.bots) { if (look) { looks.set(x.id, look); calls.botLooks = (calls.botLooks || 0) + 1; } pres.set(x.id, { ...x, bot: true, t: Date.now() }); }
  if (f === 'around') v = [...pres.values()].filter((x) => Date.now() - x.t < 12000).map((x) => ({ ...x, look: null, age: Date.now() - x.t }));
  if (f === 'looks') v = a.ids.map((id) => ({ id, look: looks.get(id) || [...ppl.values()].find((x) => x.publicId === id)?.look || null }));
  if (f === 'report') reps.push({ ...a, id: 'r' + reps.length, name: p.name, by: a.player, at: Date.now() });
  if (f === 'closeReport') reps.splice(reps.findIndex((x) => x.id === a.id), 1);
  if (f === 'reports') v = reps.filter((x) => p.owner || x.by === a.player).map(({ by, player, ...x }) => ({ ...x, mine: by === a.player }));
  r.end(JSON.stringify({ status: 'success', value: v })); }); }).listen(8799);
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function open(name, owner, q = '') {
  const c = await br.newContext({ viewport: { width: 800, height: 500 } }), p = await c.newPage(); p.on('pageerror', (e) => ok('no page error', false, e.message.slice(0, 200)));
  p.on('console', (m) => /^(multiplayer|report|islander)/.test(m.text()) && console.log(name, m.text())); await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  const id = name.toLowerCase().padEnd(32, 'a'), publicId = 'pub' + (++n); ppl.set(id, { publicId, name, look: { v: 1, hair: 'bun', topCol: n * 4 }, owner });
  await p.addInitScript(([id, name, look, publicId]) => { localStorage.setItem('pan.player', id); localStorage.setItem('pan.me', JSON.stringify({ name, look, updated: 1, publicId })); }, [id, name, ppl.get(id).look, publicId]);
  await p.goto('http://localhost:8765/test.html?cx=http://localhost:8799' + q); await p.waitForFunction(() => window.__ready, null, { timeout: 150000 });
  await p.evaluate(() => { const P = window.__pan; P.updateSun(11); P.setView({ x: -3980, y: 5260, dist: 40, tilt: 55, heading: 20 }); }); return p; }
const pace = async (p, label) => { const k = { ...calls }; await p.waitForTimeout(12000); const d = (f) => (calls[f] || 0) - (k[f] || 0); console.log('     ' + label, 'in 12 s: move', d('move'), 'around', d('around')); return d('move') + d('around'); };
const A = await open('Alice', false); await A.evaluate(() => window.__pan.setMode('walk')); await A.waitForTimeout(6000);
ok('alone: few calls', await pace(A, 'alone') <= 7);
const B = await open('Bruno', true); await B.waitForTimeout(17000);
const others = (p) => p.evaluate(() => [...window.__pan.MP.others.values()].map((o) => o.name));
ok('the other islander appears', (await others(B)).includes('Alice')); await B.screenshot({ path: S + 'mpb_1.png' });
ok('bots row: owner only', await B.evaluate(() => !document.getElementById('botRow').hidden) && await A.evaluate(() => document.getElementById('botRow').hidden));
// the world waits while reporting
const pos = () => A.evaluate(() => { const c = window.__pan.camera.position; return [c.x, c.z]; });
await A.keyboard.press('i'); await A.waitForTimeout(500); const p0 = await pos(); await A.evaluate(() => window.__pan.VEH.keys.add('w')); await A.waitForTimeout(2000); const p1 = await pos();
ok('paused while reporting', Math.hypot(p0[0] - p1[0], p0[1] - p1[1]) < 0.01); await A.mouse.click(120, 200); await A.waitForTimeout(400); console.log('     clicked while walking:', await A.evaluate(() => window.__pan.REP.kind + ' · ' + document.getElementById('repWhat').textContent)); await A.screenshot({ path: S + 'mpb_2.png' });
await A.click('#repWhy button'); await A.fill('#repNote', 'from Alice'); await A.click('#repSend'); await A.waitForFunction(() => window.__pan.REP.list.length, null, { timeout: 8000 }).catch(() => {}); ok('author sees it', await A.evaluate(() => window.__pan.REP.list.length) === 1); await A.click('#repX'); await A.waitForTimeout(2000); const p2 = await pos(); ok('and walks on after', Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) > 0.3); await A.evaluate(() => window.__pan.VEH.keys.clear());
const C = await open('Carla', false); await C.keyboard.press('i'); await C.waitForTimeout(1500); ok('others do not', await C.evaluate(() => window.__pan.REP.list.length) === 0); await C.keyboard.press('i');
await B.keyboard.press('i'); await B.waitForFunction(() => window.__pan.REP.list.length, null, { timeout: 8000 }).catch(() => {}); ok('the owner does', await B.evaluate(() => window.__pan.REP.list.length) === 1);
await B.evaluate(() => { document.getElementById('repOld').open = true; }); await B.click('#repList .act'); await B.waitForTimeout(1200); ok('owner marks fixed', reps.length === 0); await B.keyboard.press('i');
// leak + bots
const geos = () => B.evaluate(() => window.__pan.journeyStats().geometries), g = [await geos()];
for (let i = 0; i < 4; i++) { await B.evaluate(() => document.querySelector('#botSeg [data-n="16"]').click()); await B.waitForTimeout(7000); if (!i) ok('16 bots shown to others too', (await C.waitForTimeout(9000), (await others(C)).length >= 16), String((await others(C)).length));
  await B.evaluate(() => document.querySelector('#botSeg [data-n="0"]').click()); for (const k of [...pres.keys()]) if (k.startsWith('bot')) pres.delete(k); await B.waitForTimeout(5000); g.push(await geos()); }
ok('no leak', g[4] - g[1] <= 8, g.join(' > '));
await br.close(); srv.close(); console.log(fail ? fail + ' FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);

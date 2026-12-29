// Two islanders and the live server, in real pages: from a folder with playwright, three@0.170.0 and ws, with `npm run island` running:
//   PUBLIC=<blog>/public node <blog>/pantelleria-src/tests/mp_live.mjs   (about 3 min on the software renderer)
import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path'; import WebSocket from 'ws';
const PUBLIC = process.env.PUBLIC, LIVE = process.env.LIVE || 'ws://localhost:8787', OUT = process.env.OUT || '/tmp/';
let fail = 0; const ok = (n, c, x = '') => { if (!c) fail++; console.log(c ? 'ok  ' : 'FAIL', n, x); }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
http.createServer((q, r) => {
  const u = q.url.split('?')[0], f = u.startsWith('/node_modules/') ? '.' + u : PUBLIC + u; if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('Content-Type', { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' }[path.extname(f)] || 'application/octet-stream');
  let d = fs.readFileSync(f); if (f.endsWith('index.html')) d = d.toString().replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//g, '/node_modules/three/'); r.end(d); }).listen(8765);
const br = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = [];
async function open(name, look) {
  const c = await br.newContext({ viewport: { width: 480, height: 320 } }), p = await c.newPage(); p.on('pageerror', (e) => errs.push(name + ' ' + e.message.slice(0, 200)));
  await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort()); await p.addInitScript(([name, look]) => look && localStorage.setItem('pan.me', JSON.stringify({ name, look, updated: 1 })), [name, look]);
  await p.goto('http://localhost:8765/pantelleria-3d/index.html?ws=' + encodeURIComponent(LIVE)); await p.waitForFunction(() => window.__ready, null, { timeout: 250000 });
  await p.evaluate(() => { const P = window.__pan; P.updateSun(11); P.setView({ x: -3980, y: 5260, dist: 40, tilt: 55, heading: 20 }); }); await p.waitForFunction(() => window.__pan.MP.id && window.__pan.MP.bots.length === window.__pan.MP.botN, null, { timeout: 90000 }); return p; }
// a plain connection that writes down what the server passes on
const spy = new WebSocket(LIVE, { origin: 'http://localhost' }), got = []; spy.on('message', (d) => got.push(JSON.parse(d))); await new Promise((r) => spy.on('open', r)); spy.send(JSON.stringify({ t: 'hello', name: 'spy', look: null }));
const A = await open('Alice', { v: 1, hair: 'bun', topCol: 3 }), B = await open('Watcher', null);
const bots = (p) => p.evaluate(() => { const M = window.__pan.MP; return { at: Date.now() + M.clock, l: M.bots.map((b) => [b.id, b.kind, b.vehicle, b.look.hair, b.x, b.y, b.v]) }; });
await wait(3000); const [a, b] = await Promise.all([bots(A), bots(B)]);
ok('16 bots on both', a.l.length === 16 && b.l.length === 16, a.l.map((q) => q[1] + (q[2] && q[1] === 'car' ? ':' + q[2] : '')).join(' '));
ok('the same ones, dressed the same', a.l.every((q, i) => q.slice(0, 4).join() === b.l[i].slice(0, 4).join()));
const off = Math.max(...a.l.map((q, i) => Math.hypot(q[4] - b.l[i][4], q[5] - b.l[i][5]) - q[6] * (Math.abs(a.at - b.at) / 1000 + 0.6))); ok('in the same places', off < 1, off.toFixed(2) + ' m beyond frame lag');
await wait(3000); const a2 = await bots(A); const go = a2.l.filter((q, i) => Math.hypot(q[4] - a.l[i][4], q[5] - a.l[i][5]) > 0.5).length; ok('most are on the move (the others have stopped for a while)', go >= 6, go);
ok('nobody sent anything about bots', !got.some((m) => JSON.stringify(m).includes('bot-')));
await A.evaluate(() => window.__pan.setMode('walk')); await B.waitForFunction(() => [...window.__pan.MP.others.values()].some((o) => o.name === 'Alice'), null, { timeout: 30000 }).catch(() => {});
const alice = () => B.evaluate(() => { const o = [...window.__pan.MP.others.values()].find((o) => o.name === 'Alice'); return o && { x: o.x, y: o.y, top: o.look.topCol, drawn: !!o.group, mode: o.mode }; });
const until = async (p, f, ms = 45000) => { const t = Date.now(); await p.waitForFunction(f, null, { timeout: ms }).catch(() => {}); return ((Date.now() - t) / 1000).toFixed(1) + ' s'; }, drawn = () => [...window.__pan.MP.others.values()].some((o) => o.name === 'Alice' && o.group);
const t1 = await until(B, drawn); const fps = await B.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t > 4000 ? r((n / 4).toFixed(1)) : requestAnimationFrame(f); }; f(); })); console.log('     drawn after', t1, 'at', fps, 'frames/s'); const p0 = await alice(); ok('the watcher sees Alice, in her clothes', p0?.top === 3 && p0.drawn, JSON.stringify(p0));
let k = got.length; await wait(6000); ok('standing still sends nothing', got.length - k <= 1, got.length - k);
await A.evaluate(() => window.__pan.VEH.keys.add('w')); await wait(6000); await A.evaluate(() => window.__pan.VEH.keys.clear()); await wait(4000);
const p1 = await alice(), me = await A.evaluate(() => [...[window.__pan.MP.lastSent]].map((q) => [q.x, q.y])[0]);
ok('she walks on the other screen too', Math.hypot(p1.x - p0.x, p1.y - p0.y) > 1, Math.hypot(p1.x - p0.x, p1.y - p0.y).toFixed(1) + ' m'); ok('and ends up in the same spot', Math.hypot(p1.x - me[0], p1.y - me[1]) < 0.5, Math.hypot(p1.x - me[0], p1.y - me[1]).toFixed(2) + ' m');
await B.screenshot({ path: OUT + 'live.png' });
await A.evaluate(() => window.__pan.MP.ws.close()); await A.waitForFunction(() => !window.__pan.MP.id, null, { timeout: 5000 }).catch(() => {}); ok('bots carry on without a connection', await A.evaluate(() => window.__pan.MP.bots.length) === 16);
await A.waitForFunction(() => window.__pan.MP.id, null, { timeout: 20000 }).catch(() => {}); const t2 = await until(B, drawn); ok('reconnects, and is seen again', !!(await alice()), t2);
await B.evaluate(() => document.getElementById('mpShow').click()); await wait(1000); ok('switched off: all gone, no connection', await B.evaluate(() => !window.__pan.MP.others.size && !window.__pan.MP.ws));
await B.evaluate(() => document.getElementById('mpShow').click()); await B.waitForFunction(() => window.__pan.MP.others.size >= 17, null, { timeout: 20000 }).catch(() => {}); ok('switched on: all back', await B.evaluate(() => window.__pan.MP.others.size) === 17);
await A.close(); await wait(2500); ok('Alice closes the page: gone', !(await alice()));
ok('no page errors', !errs.length, errs.slice(0, 3).join(' | ')); await br.close(); console.log(fail ? fail + ' FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);

// node ../tests/report_review.mjs (from web/): the owner's review of fixed reports, against a pretend backend: approve one, send one back. env OUT, LANG_=it, PHONE=1
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/', view = { x: -4200, y: 5000, dist: 120, heading: 20, tilt: 50 };
const rows = [0, 1, 2].map((i) => ({ id: 'r' + i, name: 'Claude', kind: 'house', target: 'house 100' + i + ' · on Via Roma (1, 2)', note: 'Three floors here, one on Street View', x: -4200 + i * 25, y: 5000, z: 12, view: { ...view, x: view.x + i * 25 }, status: 'review', fix: 'One floor now, behind a garden wall', at: Date.now() - i * 1e6, mine: false }));
rows.push({ ...rows[0], id: 'o1', status: 'open', rejected: 1, feedback: 'The wall is still missing', fix: 'x' }, { ...rows[0], id: 'f1', status: 'fixed' });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ph = !!process.env.PHONE, p = await b.newPage({ viewport: ph ? { width: 390, height: 760 } : { width: 1100, height: 760 }, isMobile: ph, hasTouch: ph }), calls = [];
p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300)));
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.route('http://pretend.test/**', async (r) => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
  const { path, args } = r.request().postDataJSON(); let value = null;
  if (path === 'pantelleria:me') value = { publicId: 'me', name: 'Gianluca', look: {}, updated: 1, owner: process.env.OWNER !== '0', canBackUp: true };
  if (path === 'pantelleria:reports') value = rows.filter((q) => q.status === (args.status || 'open'));
  if (path === 'pantelleria:reviewReport') { calls.push(args); const q = rows.find((q) => q.id === args.id); q.status = args.approve ? 'fixed' : 'open'; if (!args.approve) { q.feedback = args.feedback; q.rejected = (q.rejected || 0) + 1; } }
  r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ status: 'success', value }) }); });
await p.addInitScript((l) => { localStorage.setItem('pan.player', '00000000-0000-4000-8000-000000000000'); localStorage.setItem('pan.me', JSON.stringify({ name: 'Gianluca', look: {}, updated: 1, publicId: 'me' })); if (l) localStorage.setItem('pan.lang', l); }, process.env.LANG_);
await p.goto('http://localhost:8765/test.html?cx=http://pretend.test'); await p.waitForFunction(() => window.__ready, null, { timeout: 170000 }); await p.waitForTimeout(2500);
await p.click('#qRep'); await p.waitForTimeout(1200);
const st = () => p.evaluate(() => ['repN', 'repWaitN', 'repDoneN'].map((i) => document.getElementById(i).textContent).join('/') + ' sel ' + window.__pan.REP.sel + ' buttons ' + [...document.querySelectorAll('#repList .ri:first-child .rbs button')].map((q) => q.textContent).join(','));
console.log('start', await st()); await p.screenshot({ path: S + 'rv0.png' });
await p.click('#repWaitBox'); await p.waitForTimeout(400); console.log('review tab', await st());
if (process.env.OWNER !== '0') {
  await p.click('#repList .ri:first-child .go'); await p.waitForTimeout(2500); await p.screenshot({ path: S + 'rv1.png' });
  await p.click('#repList .ri:first-child .ok'); await p.waitForTimeout(1500); console.log('approved', await st());
  await p.click('#repList .ri.sel .no'); await p.fill('#repList .ri.sel textarea', 'Still too tall'); await p.waitForTimeout(300); await p.screenshot({ path: S + 'rv2.png' });
  await p.click('#repList .ri.sel .back'); await p.waitForTimeout(1500); console.log('sent back', await st()); await p.click('#repOld'); await p.waitForTimeout(400); await p.screenshot({ path: S + 'rv3.png' });
  console.log('calls', JSON.stringify(calls));
}
await b.close();

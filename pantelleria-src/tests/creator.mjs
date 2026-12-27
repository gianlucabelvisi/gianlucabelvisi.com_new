// node ../tests/creator.mjs (from web/): the character creator, one picture per section, on a desktop and a phone. env OUT, ONLY=desk|phone, SEC=hair,shoes…, LANG_=it
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/', only = process.env.ONLY, secs = process.env.SEC && process.env.SEC.split(',');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [W, H, tag, mobile] of [[1280, 800, 'desk', false], [390, 760, 'phone', true]]) {
  if (only && only !== tag) continue;
  const p = await b.newPage({ viewport: { width: W, height: H }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 300))); p.on('console', (m) => m.type() === 'warning' && /islander|convex|vehicles/.test(m.text()) && console.log('WARN', m.text()));
  await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  if (process.env.LANG_) await p.addInitScript((l) => localStorage.setItem('pan.lang', l), process.env.LANG_);
  await p.goto('http://localhost:8765/test.html');
  await p.waitForFunction(() => window.__ready, null, { timeout: 150000 }); await p.waitForTimeout(1500);
  await p.click('#qMe'); await p.waitForTimeout(500);
  const quiet = () => p.waitForFunction(() => [...document.querySelectorAll('#cBody img')].slice(0, 14).every((i) => i.classList.contains('on')), null, { timeout: 120000 }).then(() => p.waitForTimeout(1200));
  if (process.env.G) { await p.click('#cBody [data-id=' + process.env.G + ']'); }
  for (const t of await p.$$eval('#cTabs button', (q) => q.map((x) => x.dataset.t))) {
    await p.click(`#cTabs [data-t=${t}]`); const ss = await p.$$eval('#cSecs button', (q) => q.map((x) => x.dataset.s));
    for (const s of ss.length ? ss : [null]) { if (secs && !secs.includes(s || t)) continue; if (s) await p.click(`#cSecs [data-s=${s}]`); const t0 = Date.now(); await quiet(); console.log(tag, t, s, Date.now() - t0 - 1200 + 'ms', await p.$$eval('#cBody .ctiles button', (q) => q.length), 'tiles'); await p.screenshot({ path: `${S}cr_${tag}_${t}${s ? '_' + s : ''}.png` }); }
  }
  await p.click('#cRand'); await p.waitForTimeout(800); await p.click('#cTabs [data-t=you]'); await p.fill('#cName', 'Gianluca'); await p.click('#cSave'); await p.waitForTimeout(1200); console.log(tag, 'saved', await p.evaluate(() => [document.getElementById('creator').hidden, document.getElementById('qMeL').textContent]));
  if (process.env.LANG_) console.log('NOT TRANSLATED:', await p.evaluate(() => JSON.stringify([...I18N.miss])));
  await p.close();
}
await b.close();

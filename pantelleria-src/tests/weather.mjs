// node ../tests/weather.mjs (from web/): live weather with a stand-in Open-Meteo, presets, sliders, failure; pictures of each
import { chromium } from 'playwright';
const S = process.env.OUT || '/tmp/claude-0/s/077023472890/scratchpad/'; let fail = 0;
const ok = (n, c, x = '') => { if (!c) fail++; console.log(c ? 'ok  ' : 'FAIL', n, x); };
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let down = false; const asked = [];
const p = await br.newPage({ viewport: { width: 900, height: 560 } }); p.on('pageerror', (e) => ok('no page error', false, e.message.slice(0, 200)));
p.on('console', (m) => { if (/Shader Error|VALIDATE|GL_INVALID/.test(m.text())) ok('shaders', false, m.text().slice(0, 700)); });
await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
await p.route(/open-meteo\.com\/v1/, (r) => { asked.push(r.request().url()); if (down) return r.abort(); const marine = /marine/.test(r.request().url());
  r.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ current: marine ? { time: '2026-12-22T14:00', interval: 3600, wave_height: 1.7, wave_direction: 140, wave_period: 6, sea_surface_temperature: 17.2 }
    : { time: '2026-12-22T14:00', interval: 900, temperature_2m: 15.6, precipitation: 0.6, weather_code: 61, cloud_cover: 96, cloud_cover_low: 90, cloud_cover_mid: 60, cloud_cover_high: 10, wind_speed_10m: 9.4, wind_direction_10m: 135, wind_gusts_10m: 15, visibility: 9000 } }) }); });
await p.goto('http://localhost:8765/test.html?wx=1'); await p.waitForFunction(() => window.__ready, null, { timeout: 150000 });
const st = () => p.evaluate(() => { const W = window.__pan.WEATHER; return { mode: W.mode, ...W.now, text: document.getElementById('wxNow').innerText, attr: !document.getElementById('wxAttr').hidden, clouds: W.clouds.length }; });
await p.evaluate(() => { window.__pan.updateSun(12); document.getElementById('wLive').click(); }); await p.waitForTimeout(4000);
let q = await st(); ok('live is read', q.mode === 'live' && Math.abs(q.rain - 2.4) < 0.01 && q.wave === 1.7, JSON.stringify(q)); ok('credited', q.attr);
await p.click('#qTime'); await p.waitForTimeout(600); await p.screenshot({ path: S + 'wx_menu.png' });
await p.evaluate(() => { const i = document.querySelector('#wRows [data-k=wind]'); i.value = 80; i.dispatchEvent(new Event('input')); }); await p.waitForTimeout(3000);
q = await st(); ok('a slider makes it your own', q.mode === 'custom' && Math.abs(q.wind - 80 / 3.6) < 0.01 && Math.abs(q.rain - 2.4) < 0.01 && !q.attr, q.mode + ' ' + q.wind); ok('way back offered', await p.isVisible('#allLive'));
await p.click('#allLive'); await p.waitForTimeout(2500); q = await st(); ok('back to all live', q.mode === 'live' && q.wind === 9.4 && await p.evaluate(() => document.getElementById('tNow').getAttribute('aria-pressed')) === 'true');
down = true; await p.evaluate(() => { const W = window.__pan.WEATHER; W.live = null; window.__pan.setWeather('live'); }); await p.waitForTimeout(1500); q = await st(); ok('failure is said, not faked', /No live weather/.test(q.text) && !q.attr, q.text);
await p.evaluate(() => { document.getElementById('menu').hidden = true; window.__pan.updateSun(12); });
if (!process.env.QUICK) for (const w of ['clear', 'few', 'many', 'rain', 'storm']) {
  await p.evaluate((w) => { const P = window.__pan; P.setMode('map'); P.setWeather(w); P.updateSun(12); P.setView({ x: -900, y: 1500, dist: 17000, tilt: 55, heading: 20 }); }, w); await p.waitForTimeout(3500); await p.screenshot({ path: S + `wx_${w}_far.png` });
  await p.evaluate(() => { const P = window.__pan; P.setView({ x: -4000, y: 5750, dist: 420, tilt: 70, heading: 330 }); }); await p.waitForTimeout(5000); await p.screenshot({ path: S + `wx_${w}_sea.png` });
  await p.evaluate(() => { const P = window.__pan; P.setView({ x: -1699, y: 3690, dist: 30, tilt: 55, heading: 0 }); P.setMode('walk'); }); await p.waitForTimeout(5000); await p.screenshot({ path: S + `wx_${w}_walk.png` });
}
await p.evaluate(() => { const P = window.__pan; P.setMode('map'); P.setWeather('rain'); P.updateSun(12); P.setView({ x: -2115, y: 3436, dist: 110, heading: 80, tilt: 55 }); P.setMode('car'); }); await p.waitForTimeout(6000); await p.screenshot({ path: S + 'wx_car.png' });
await br.close(); console.log(fail ? fail + ' FAILED' : 'ALL OK', asked.length, 'requests'); process.exit(fail ? 1 : 0);

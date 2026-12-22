// ------------------------------------------------------------ PLAN panel (O): shopping list, saved/shared layouts, placement check, daylight
// One panel with four tabs. Everything reads the live furniture state, so it is always current.
const PLAN_UI = { tab: 'list', open: false };
const SEK_DKK = 0.69;       // rough rate for the two items only priced in Sweden
const fmtKr = (n) => `${Math.round(n).toLocaleString('da-DK')} kr`;
// "3.749 + 899 kr (før 4.999)" → 4648 ; "≈ 2,900 kr" → 2900 (approx) ; "price at dealers" → null
function parseKr(s) {
  if (!s) return null; s = String(s).split(/\((?:før|was|list|before)/i)[0];
  const m = s.match(/((?:\d{1,3}(?:[.,]\d{3})+|\d+)(?:\s*\+\s*(?:\d{1,3}(?:[.,]\d{3})+|\d+))*)\s*kr/i); if (!m) return null;
  const kr = m[1].split('+').reduce((a, t) => a + +t.trim().replace(/[.,]/g, ''), 0);
  return { kr, approx: /≈|from|ca\.?/i.test(s.slice(Math.max(0, m.index - 10), m.index + 1)) };
}
const plainDetail = (s) => String(s || '').replace(/\s*·\s*[\d.,]+\s*kr.*$/i, '').trim();
// ---- shopping list: one line per thing to buy (or still to decide). key = stable id for the "decided" tick.
function shopLines() {
  const L = [], add = (room, key, name, o = {}) => L.push({ room, key, name, detail: o.detail || '', kr: o.kr ?? null, approx: !!o.approx, href: o.href || null, note: o.note || '', qty: o.qty || 1, unit: o.unit ?? null });
  const safe = (f) => { try { return f(); } catch (_) { return null; } };
  const linkOf = (m) => safe(() => m.link && m.link()) || {};
  // bedroom
  add('Bedroom', 'bed', `Bed ${Math.round(bed.width * 100)} × 200 cm`, { note: 'No product picked yet' });
  safe(() => { const N = NIGHT[night.m], c = N.cols[night.col]; add('Bedroom', 'night', `${N.brand} ${N.name} nightstand`, { qty: 2, unit: N.kr, kr: N.kr * 2, detail: `${Math.round(N.W * 100)} × ${Math.round(N.D * 100)} × ${Math.round(N.H * 100)} cm · ${c.name}`, href: c.url || N.url }); });
  safe(() => { const nd = (furn.runs || []).reduce((n, r) => n + r.doors.length, 0), H = furn.height ? '50×195' : '50×229';
    add('Bedroom', 'closets', 'PAX frames (Gianluca 100 + Svetlana)', { detail: `${PAX_H[furn.height].name} · ${SV_LAYOUTS[furn.svLayout].name.split(' (')[0]}`, href: 'https://www.ikea.com/dk/da/p/pax-flisberget-garderobeskab-hvid-lys-beige-s79480308/', note: 'Frame price from the IKEA planner' });
    add('Bedroom', 'tonstad', `IKEA TONSTAD låge egetræsfiner ${H}`, { qty: nd, unit: 1000, kr: nd * 1000, detail: 'integrated solid-oak grip · + KOMPLEMENT soft-close hinges (200 kr / door)', href: 'https://www.ikea.com/dk/da/p/tonstad-lage-egetraesfiner-90510262/' });
    add('Bedroom', 'hinges', 'KOMPLEMENT soft-close hinges for TONSTAD', { qty: nd, unit: 200, kr: nd * 200, detail: '4 per door, sold in sets' }); });
  safe(() => { const F = FRAME_SIZES[tv.size], p = parseKr(F.price); add('Bedroom', 'frame', `Samsung The Frame ${F.inch}″`, { detail: `${F.note} · white bezel`, kr: p && p.kr, approx: p && p.approx, href: linkOf(tvMover).href || F.url }); });
  add('Bedroom', 'bedcurt', 'Blackout curtains', { note: 'No product picked yet' });
  // living
  safe(() => { const ro = Object.fromEntries(sofaMover.readonly); const p = parseKr(ro.Price); add('Living', 'sofa', `${ro.Model || 'Sofa'}`, { detail: [ro.Size, ro.Fabric, ro.Legs, ro.Seat].filter(Boolean).join(' · '), kr: p && p.kr, href: linkOf(sofaMover).href }); });
  safe(() => { const UM = UNIT_MODELS[unitSel.m]; if (UM.front !== 'mistralPair') return; const F = UM.finishes[unitSel.f];
    add('Living', 'tvunit', 'Hammel Mistral Classic 114, closed (upper)', { detail: `133 × 23 × 32.5 cm · drawer + flap · ${F.name}`, href: UM.url, note: 'Price from the store' });
    add('Living', 'tvshelf', 'Hammel Mistral Classic 114, shelf with drawers (lower)', { detail: `133 × 23 × 32.5 cm · ${F.name}`, href: UM.url, note: 'Price from the store' }); });
  safe(() => { const UM = UNIT_MODELS[unitSel.m], p = parseKr(UM.price); if (UM.front === 'mistralPair') return; add('Living', 'tvunit', `${UM.brand} ${UM.name}`, { detail: `TV bench · ${UM.finishes[unitSel.f].name}`, kr: p && p.kr, approx: p && p.approx, href: UM.finishes[unitSel.f].url || UM.url }); });
  add('Living', 'sonos', 'Sonos Beam Ultra (black)', { detail: '75 × 6.5 × 10.5 cm soundbar under the TV', kr: 5699, href: 'https://www.sonos.com/da-dk/shop/beam-ultra' });
  safe(() => { const Tm = TABLE_MODELS[dining.t], C = Tm.configs[dining.tc], p = parseKr(C.name), lk = linkOf(diningMover);
    add('Living', 'table', `${Tm.brand} ${Tm.name} dining table`, { detail: Tm.decided ? `Ø130, opens to 170 × 130 with the leaf · ${Tm.finishes[dining.tf].name} · ordered` : `${C.name.split('·')[0].trim()} · ${Tm.finishes[dining.tf].name}`, kr: Tm.decided ? 8999 : p && p.kr, href: lk.href, note: Tm.decided ? '' : 'Placeholder: table not decided' });
    const Ch = CHAIR_MODELS[dining.c], V = Ch.variants[dining.cv], q = parseKr(V.name);
    add('Living', 'chairs', `${Ch.brand} ${Ch.name} chair`, { qty: dining.n, unit: q && q.kr, kr: q && q.kr * dining.n, detail: plainDetail(V.name), href: lk.href2 }); });
  safe(() => { const p = parseKr(PH5.price); add('Living', 'ph5', 'Louis Poulsen PH 5, grey', { detail: 'Ø50 cm pendant over the table', kr: p && p.kr, href: PH5.url }); });
  safe(() => { if (petra.model === 2) { add('Living', 'lounge', 'ILVA Nilo loungestol', { detail: 'Glore Brown · bought', kr: NILO.kr, href: NILO.url }); add('Living', 'nilofs', 'ILVA Nilo fodskammel', { detail: 'Glore Brown · bought', kr: NILO.fsKr, href: NILO.fsUrl }); return; }
    if (petra.model) add('Living', 'lounge', 'House Nordic Gudrun lounge chair', { detail: 'teddy, black legs', kr: GUDRUN.kr, href: GUDRUN.url });
    else { const C = PETRA.covers[petra.cover]; add('Living', 'lounge', '&Tradition Little Petra VB1', { detail: `${C.name} · ${PETRA.woods[petra.wood].name}`, kr: C.kr[petra.wood], href: linkOf(petraMover).href }); } });
  safe(() => { if (!cons.on) return; const C = consoleCost(), lk = linkOf(consoleMover); add('Living', 'console', 'IKEA BESTÅ console behind the sofa', { detail: `${cons.n} frames, ${C.doorsN} doors${C.legsPacks ? `, ${C.legsPacks} × 2 legs` : ''}`, kr: C.kr, approx: true, href: lk.href, note: 'Plus the top board' }); });
  safe(() => holm.removed || add('Living', 'holm', 'IKEA HOLMERUD side table', { detail: HOLM.cols[holm.col].name, kr: HOLM.kr, href: HOLM.cols[holm.col].url }));
  safe(() => { const C = MISTRAL_COLS[skaenk.col], Lg = SKAENK.legCols[skaenk.legCol];
    add('Living', 'skaenk', 'Hammel Mistral skænk', { detail: `177 × 42 × 61 cm · ${C.name} · by the sofa`, kr: SKAENK.kr, href: SKAENK.url });
    add('Living', 'skaenklegs', 'Konisk træben 14 cm (6-pack)', { detail: Lg.name, kr: SKAENK.legKr, href: SKAENK.legUrl }); });
  add('Living', 'vp9', 'Louis Poulsen Panthella 160 Portable v3, brass', { detail: 'wireless table lamp on the skænk · H 23.8 × Ø16 cm · SEK 2,280 (før 3,145)', kr: 2280 * SEK_DKK, approx: true, href: 'https://www.svenssons.se/varumarken/louis-poulsen/panthella-160-portable-v3-bordslampa/?variantId=634007-01', note: 'converted from SEK' });
  safe(() => { const Z = CTAB.sizes[ctab.size]; add('Living', 'ctab', 'ILVA Willow sofabord', { detail: `${Z.name.split(' · ')[0]} · Natur, oiled oak veneer`, kr: Z.kr, href: CTAB.url }); });
  safe(() => { if (!rug.on) return; const R = RUGS[rug.m], Z = R.sizes[rug.size]; add('Living', 'rug', `ILVA ${R.name}`, { detail: `${Z.name.split(' · ')[0]} · ${R.cols[rug.col].name}`, kr: Z.kr, href: R.url, note: 'Placeholder' }); });
  safe(() => { if (books.hidden) return; const p = BOOKT.packs[books.pack]; add('Living', 'books', `Book tower, ${p.n}-pack (white)`, { detail: `Amazon · SEK ${Math.round(p.sek)}`, kr: p.sek * SEK_DKK, approx: true, href: BOOKT.url(p.asin), note: 'converted from SEK' }); });
  if (!plant.removed) add('Living', 'plant', `${PLANTS[plant.kind] ? PLANTS[plant.kind].name || 'Plant' : 'Plant'} + pot`, { note: 'No product picked yet' });
  add('Living', 'balcurt', 'Balcony-door curtains (light)', { note: 'No product picked yet' });
  // værelse
  safe(() => { const p = parseKr(GS.price); add('Værelse', 'guest', 'Møbelkompagniet Firenze sofa bed', { detail: '220 × 100 cm, sleeps 198 × 145 · Capri Mørk beige', kr: p && p.kr, href: GS.url }); });
  safe(() => { if (vpax.model !== 2) return; add('Værelse', 'vpax', 'Lattice closet (already ours)', { detail: '85 × 37 × 180 cm, between the desk and the door', kr: 0 }); });
  safe(() => { if (vpax.model === 2) return; const lk = linkOf(vpaxMover), p = parseKr(vpaxMover.info()); add('Værelse', 'vpax', 'IKEA PAX closet', { detail: 'by the window wall', kr: p && p.kr * SEK_DKK, approx: true, href: lk.href, note: 'IKEA SE price, converted from SEK' }); });
  safe(() => { const Dm = deskModel(); if (Dm.fit) add('Værelse', 'desk', `Brown desk ${Math.round(Dm.W * 100)} × ${Math.round(Dm.D * 100)} cm`, { detail: `max ${Math.round(deskMaxW() * 100)} cm next to the closet`, note: 'No product picked yet' });
    else add('Værelse', 'desk', `ILVA ${Dm.name} desk`, { detail: Dm.desc, kr: Dm.kr, href: `https://ilva.dk/kontoret/skriveborde/${Dm.url}/` });
    const C = DCHAIRS[dchair.m]; add('Værelse', 'dchair', C.name, { detail: C.cols[dchair.col].name, kr: C.kr, href: C.url }); });
  if (!nook.removed) add('Værelse', 'nook', 'IKEA PAX + FLISBERGET nook closet', { detail: '50 × 58 × 236 cm', kr: 1300, href: linkOf(nookMover).href });
  add('Værelse', 'alcove', alc.model ? 'Alcove shelves + ceiling-track curtain' : 'Alcove built-in closet (carpenter)', { note: 'Needs a quote' });
  // entrance, bathroom, balcony (built by add_rooms)
  safe(() => roomShopLines(add));
  // lights: Philips Hue everywhere
  add('Lights', 'hue', `Philips Hue: ${Object.keys(LIGHTS).length} lights + bridge`, { detail: Object.values(LIGHTS).map((x) => x.name).join(', '), note: 'Not priced yet' });
  return L;
}
// ticks for "we've decided on this one"; kept per browser and travel with shared layouts
let shopDecided = { sofa: true, lounge: true, nilofs: true, chairs: true, skaenk: true, skaenklegs: true, ctab: true, tvunit: true, tvshelf: true, table: true, guest: true };
try { const v = JSON.parse(localStorage.getItem('aptDecided') || 'null'); if (v) { if (!v._nov26) Object.assign(v, { chairs: true, skaenk: true, skaenklegs: true, ctab: true, tvunit: true, tvshelf: true, _nov26: true }); if (!v._nov26b) Object.assign(v, { lounge: true, nilofs: true, _nov26b: true }); if (!v._nov23t) Object.assign(v, { table: true, ctab: true, _nov23t: true }); if (!v._nov24g) Object.assign(v, { guest: true, _nov24g: true }); shopDecided = v; } } catch (_) { /* ignore */ }
function saveDecided() { try { localStorage.setItem('aptDecided', JSON.stringify(shopDecided)); } catch (_) { /* ignore */ } }
function shopTotals(lines) {
  let pick = 0, dec = 0, approx = false, missing = 0;
  for (const l of lines) { if (l.kr == null) { missing++; continue; } pick += l.kr; if (shopDecided[l.key]) dec += l.kr; if (l.approx) approx = true; }
  return { pick, dec, approx, missing };
}
function shopText() {
  const lines = shopLines(), T = shopTotals(lines); let room = '', out = 'Apartment shopping list\n';
  for (const l of lines) { if (l.room !== room) { room = l.room; out += `\n${room}\n`; }
    out += `${shopDecided[l.key] ? '[x]' : '[ ]'} ${l.qty > 1 ? l.qty + ' × ' : ''}${l.name}${l.detail ? ' (' + l.detail + ')' : ''} — ${l.kr != null ? (l.approx ? '≈ ' : '') + fmtKr(l.kr) : l.note || 'no price'}${l.href ? '\n    ' + l.href : ''}\n`; }
  return out + `\nTotal of current picks: ${T.approx ? '≈ ' : ''}${fmtKr(T.pick)} (+ ${T.missing} without a price)\nDecided so far: ${fmtKr(T.dec)}\n`;
}
function renderShop(box) {
  const lines = shopLines(), T = shopTotals(lines); let room = '', h = '';
  h += `<div class="pl-sum"><div><span class="eyebrow">Current picks</span><b>${T.approx ? '≈ ' : ''}${fmtKr(T.pick)}</b></div><div><span class="eyebrow">Decided</span><b class="dec">${fmtKr(T.dec)}</b></div></div>
    <p class="pl-note">${T.missing} items have no price yet. Tick what you've agreed on.</p><ul class="pl-list">`;
  for (const l of lines) {
    if (l.room !== room) { room = l.room; h += `<li class="pl-room">${room}</li>`; }
    const price = l.kr != null ? `${l.approx ? '≈ ' : ''}${fmtKr(l.kr)}` : `<i>${l.note || '—'}</i>`;
    h += `<li class="pl-item${shopDecided[l.key] ? ' dec' : ''}"><label><input type="checkbox" data-k="${l.key}"${shopDecided[l.key] ? ' checked' : ''}><span class="nm"><span>${l.qty > 1 ? `${l.qty} × ` : ''}${l.name}${l.href ? ` <a href="${l.href}" target="_blank" rel="noopener" aria-label="Open the product page">↗</a>` : ''}</span><small>${l.detail}${l.unit && l.qty > 1 ? ` · ${fmtKr(l.unit)} each` : ''}${l.kr != null && l.note ? ` · ${l.note}` : ''}</small></span></label><span class="pr">${price}</span></li>`;
  }
  h += `</ul><div class="pl-row"><button type="button" class="pl-btn" data-act="copylist">Copy as text</button></div>`;
  box.innerHTML = h;
  box.querySelectorAll('input[data-k]').forEach((c) => c.addEventListener('change', () => { if (c.checked) shopDecided[c.dataset.k] = true; else delete shopDecided[c.dataset.k]; saveDecided(); renderShop(box); }));
  box.querySelector('[data-act="copylist"]').addEventListener('click', () => copyText(shopText(), 'Shopping list copied'));
}
async function copyText(t, msg) {
  try { await navigator.clipboard.writeText(t); showToast(msg); return true; }
  catch (_) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (_) { /* ignore */ } ta.remove(); showToast(ok ? msg : 'Couldn’t copy'); return ok; }
}
// ---- layouts: the whole furniture state (choices, positions), the lights and the clock, in a link or saved by name
const LAYOUT_OBJS = () => ({ bed, furn, tv, liv, unitSel, lamp, dining, petra, guest, vpax, nook, books, plant, art, cons, alc, desk, holm, night, skaenk, mpair, ctab, rug, dchair, rooms: roomsState });
const LAYOUT_SKIP = new Set(['group', 'parts', 'doors', 'door', 'dims', 'wall', 'base', 'run', 'runs', 'swap', 'box', 'E', 'a', 'n', 'room', 'curtain', 'hitDoor', 'swapDoor',
  'svetlanaInfo', 'swingReport', 'gianluca', 'svetlana', 'svetlanaB', 'swingDoors', 'mesh', 'hit']);
function ser(o, depth = 0) {
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (LAYOUT_SKIP.has(k) || v === undefined || typeof v === 'function') continue;
    if (typeof v === 'number') out[k] = Math.round(v * 10000) / 10000;
    else if (typeof v === 'string' || typeof v === 'boolean' || v === null) out[k] = v;
    else if (Array.isArray(v)) { if (v.every((x) => typeof x === 'number')) out[k] = v.map((x) => Math.round(x * 10000) / 10000); }
    else if (v.isVector3) { if (k === 'O') out[k] = { v3: v.toArray().map((x) => Math.round(x * 10000) / 10000) }; }
    else if (depth < 1 && Object.getPrototypeOf(v) === Object.prototype) out[k] = ser(v, depth + 1);
  }
  return out;
}
function layoutSnapshot() {
  const S = { v: 1, f: {}, l: {}, d: shopDecided, h: +clockHour.toFixed(2) };
  for (const [k, o] of Object.entries(LAYOUT_OBJS())) if (o) S.f[k] = ser(o);
  for (const [id, L] of Object.entries(LIGHTS)) S.l[id] = [L.on ? 1 : 0, +L.bri.toFixed(2), L.mode, L.mode === 'ct' ? L.ct : L.color];
  return S;
}
function des(o, d) {
  for (const [k, v] of Object.entries(d)) {
    if (k === '__proto__' || k === 'prototype' || k === 'constructor' || LAYOUT_SKIP.has(k)) continue;
    if (v && typeof v === 'object' && v.v3) { if (o[k] && o[k].isVector3) o[k].fromArray(v.v3); else o[k] = new THREE.Vector3().fromArray(v.v3); }
    else if (v && typeof v === 'object' && !Array.isArray(v)) { if (o[k] && typeof o[k] === 'object') des(o[k], v); }
    else o[k] = v;
  }
}
function layoutApply(S) {
  if (!S || !S.f) return false;
  const objs = LAYOUT_OBJS();
  for (const [k, d] of Object.entries(S.f)) if (Object.hasOwn(objs, k) && objs[k]) des(objs[k], d);
  if (S.d) { shopDecided = S.d; saveDecided(); }
  if (S.l) for (const [id, v] of Object.entries(S.l)) { const L = LIGHTS[id]; if (!L) continue; L.on = !!v[0]; L.bri = v[1]; L.mode = v[2]; if (v[2] === 'ct') L.ct = v[3]; else L.color = v[3]; }
  if (PAX_H[furn.height]) { H_CL = PAX_H[furn.height].H; DOOR_H = PAX_H[furn.height].door; }
  if (selected) selectFurniture(null);
  const steps = [buildBed, buildClosets, buildTV, buildMedia, buildSofa, livingDims, buildDining, buildGuestSofa, buildVaerCloset, buildNookCloset,
    buildPetra, buildBooks, buildPlant, buildArt, buildConsole, buildAlcove, buildDesk, buildHolm, buildSkaenk, buildCoffeeTable, buildRug, buildRoomFurniture];
  for (const f of steps) { try { f(); } catch (e) { console.warn('layout rebuild', f.name, e); } }
  if (typeof S.h === 'number') { const r = $('sunrange'); r.value = S.h; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); }
  autoLightsCfg.last = dayLevel < 0.3 && !(clockHour >= 1 && clockHour < 6.5); applyLights(); if (lightPanelSync) lightPanelSync();
  if (furn.gianluca || furn.svetlanaInfo) try { furnitureDims(); } catch (_) { /* ok */ }
  shadowDirty = true;
  return true;
}
const b64u = { enc: (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)) };
async function layoutEncode(S) {
  const raw = new TextEncoder().encode(JSON.stringify(S));
  if (typeof CompressionStream === 'function') { const z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); return 'z' + b64u.enc(z); }
  return 'j' + b64u.enc(raw);
}
async function layoutDecode(code) {
  const kind = code[0], bytes = b64u.dec(code.slice(1));
  const raw = kind === 'z' ? new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : bytes;
  return JSON.parse(new TextDecoder().decode(raw));
}
function pageBase() {          // the blog page when we're inside its iframe, else this page
  try { if (window.parent !== window && window.parent.location.origin === location.origin) return window.parent.location.origin + window.parent.location.pathname; } catch (_) { /* cross-origin */ }
  return location.origin + location.pathname;
}
async function shareLayout() {
  const url = `${pageBase()}#s=${await layoutEncode(layoutSnapshot())}`;
  if (navigator.share && coarse) { try { await navigator.share({ title: 'Our apartment layout', url }); return; } catch (_) { /* cancelled: fall back to copy */ } }
  copyText(url, 'Link copied: it opens this exact layout');
}
let savedLayouts = [];
try { savedLayouts = JSON.parse(localStorage.getItem('aptLayouts') || '[]'); } catch (_) { savedLayouts = []; }
const saveLayouts = () => { try { localStorage.setItem('aptLayouts', JSON.stringify(savedLayouts)); } catch (_) { showToast('Couldn’t save (browser storage is off)'); } };
const abState = { a: null, b: null, cur: null };
function layoutSummary() { const lines = shopLines(); return { total: shopTotals(lines).pick, items: Object.fromEntries(lines.map((l) => [l.key, `${l.qty > 1 ? l.qty + ' × ' : ''}${l.name}${l.detail ? ' · ' + l.detail : ''}`])) }; }
function renderLayouts(box) {
  const ab = abState.a !== null && abState.b !== null ? [savedLayouts[abState.a], savedLayouts[abState.b]] : null;
  let h = `<p class="pl-note">A link holds every choice and position, the lights and the time of day. Send it to Svetlana: she can change things and send hers back.</p>
    <div class="pl-row"><button type="button" class="pl-btn pri" data-act="share">${navigator.share && coarse ? 'Share this layout' : 'Copy link to this layout'}</button><button type="button" class="pl-btn" data-act="reset" title="Reset furniture on all linked devices">Reset to defaults</button></div>
    <div class="pl-row"><input type="text" class="pl-in" maxlength="40" placeholder="Name this layout, e.g. “Gudrun + Yasumi”"><button type="button" class="pl-btn" data-act="save">Save</button></div>`;
  if (savedLayouts.length) {
    h += `<ul class="pl-list pl-saved">`;
    savedLayouts.forEach((s, i) => { const tag = abState.a === i ? 'A' : abState.b === i ? 'B' : '';
      h += `<li class="pl-item"><span class="nm"><span>${tag ? `<em class="ab">${tag}</em>` : ''}${s.name.replace(/</g, '&lt;')}</span><small>${new Date(s.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · ${fmtKr(s.sum.total)}</small></span>
        <span class="acts"><button type="button" class="pl-mini" data-load="${i}">Open</button><button type="button" class="pl-mini" data-ab="${i}" title="Pick for comparing">A/B</button><button type="button" class="pl-mini" data-del="${i}" aria-label="Delete">✕</button></span></li>`; });
    h += `</ul><p class="pl-note">Pick two with A/B to compare them; then flip between them with one button.</p>`;
  }
  if (ab) {
    const diffs = Object.keys({ ...ab[0].sum.items, ...ab[1].sum.items }).filter((k) => ab[0].sum.items[k] !== ab[1].sum.items[k]);
    h += `<div class="pl-cmp"><div class="pl-row"><button type="button" class="pl-btn pri" data-act="flip">Show ${abState.cur === 'a' ? 'B' : 'A'}: ${(abState.cur === 'a' ? ab[1] : ab[0]).name.replace(/</g, '&lt;')}</button></div>
      <div class="pl-sum"><div><span class="eyebrow">A</span><b>${fmtKr(ab[0].sum.total)}</b></div><div><span class="eyebrow">B</span><b>${fmtKr(ab[1].sum.total)}</b></div><div><span class="eyebrow">B − A</span><b>${(ab[1].sum.total - ab[0].sum.total >= 0 ? '+' : '−') + fmtKr(Math.abs(ab[1].sum.total - ab[0].sum.total))}</b></div></div>
      ${diffs.length ? `<ul class="pl-list">${diffs.map((k) => `<li class="pl-item diff"><span class="nm"><small>A</small>${(ab[0].sum.items[k] || '—').replace(/</g, '&lt;')}<small>B</small>${(ab[1].sum.items[k] || '—').replace(/</g, '&lt;')}</span></li>`).join('')}</ul>` : '<p class="pl-note">Same products; only positions differ.</p>'}</div>`;
  }
  if (sharedLayout) h += `<p class="pl-note">Shared preview · autosave paused</p>`;
  if (syncState) h += `<p class="pl-note" data-sync-status>${syncMessage}</p>
    <div data-sync-conflict ${syncConflict ? '' : 'hidden'}><div class="pl-row"><button class="pl-btn" data-act="remote">Use cloud layout</button><button class="pl-btn" data-act="local">Keep this device</button></div></div>
    <details><summary>Sync furniture across devices</summary>
      <p class="pl-note">Anyone with your private code can edit this layout. Copy it here, then enter it on your other device.</p>
      <div class="pl-row"><button class="pl-btn" data-act="code">Copy private code</button><button class="pl-btn" data-act="connect">Enter code</button></div>
    </details>`;
  box.innerHTML = h;
  cloudControls(box);
  const inp = box.querySelector('.pl-in');
  inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') box.querySelector('[data-act="save"]').click(); });
  inp.addEventListener('keyup', (e) => e.stopPropagation());
  box.querySelector('[data-act="share"]').addEventListener('click', shareLayout);
  box.querySelector('[data-act="reset"]').addEventListener('click', () => { if (sharedLayout) return location.replace(pageBase());
    lastClear(); location.reload(); });
  box.querySelector('[data-act="save"]').addEventListener('click', () => {
    const name = inp.value.trim() || `Layout ${savedLayouts.length + 1}`;
    savedLayouts.push({ name, t: Date.now(), s: layoutSnapshot(), sum: layoutSummary() }); saveLayouts(); showToast(`Saved “${name}”`); renderLayouts(box); });
  box.querySelectorAll('[data-load]').forEach((b) => b.addEventListener('click', () => { const s = savedLayouts[+b.dataset.load]; layoutApply(s.s); showToast(`Opened “${s.name}”`); renderLayouts(box); }));
  box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.del; savedLayouts.splice(i, 1); for (const k of ['a', 'b']) { if (abState[k] === i) abState[k] = null; else if (abState[k] > i) abState[k]--; } saveLayouts(); renderLayouts(box); }));
  box.querySelectorAll('[data-ab]').forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.ab;
    if (abState.a === i) abState.a = null; else if (abState.b === i) abState.b = null; else if (abState.a === null) abState.a = i; else if (abState.b === null) abState.b = i; else { abState.a = abState.b; abState.b = i; }
    abState.cur = null; renderLayouts(box); }));
  const fl = box.querySelector('[data-act="flip"]');
  if (fl) fl.addEventListener('click', () => { const nx = abState.cur === 'a' ? 'b' : 'a'; layoutApply(savedLayouts[abState[nx]].s); abState.cur = nx; showToast(`${nx.toUpperCase()}: ${savedLayouts[abState[nx]].name}`); renderLayouts(box); });
}
// your last setup is kept in this browser and comes back on the next visit (2026-11-18). LAST_VER: bump it when the defaults change
// on purpose (a saved setup from before would otherwise hide them).
const LAST_KEY = 'aptLast', LAST_VER = '2026-11-23';
const layoutBackend = window.frameElement?.dataset.layoutBackend || document.body.dataset.layoutBackend;
const syncKey = 'aptSync:' + layoutBackend;
const sharedLayout = location.hash.match(/[#&]s=([A-Za-z0-9_-]+)/);
let syncState, syncBusy = false, syncConflict = null, resetting = false, retryAt = 0;
let syncMessage = sharedLayout ? 'Shared preview · autosave paused' : 'Saved on this device';
function syncStatus(message) {
  syncMessage = message;
  const label = document.querySelector('[data-sync-status]');
  if (label) label.textContent = message;
  const actions = document.querySelector('[data-sync-conflict]');
  if (actions) actions.hidden = !syncConflict;
}
function persistSync() {
  localStorage.setItem(syncKey, JSON.stringify(syncState));
}
async function layoutRequest(key, update) {
  const write = !!update;
  const response = await fetch(layoutBackend + (write ? '/api/mutation' : '/api/query'), {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({path: 'apartment:' + (write ? 'save' : 'load'), format: 'convex_encoded_json', args: [{key, ...update}]}),
    keepalive: write, signal: AbortSignal.timeout(12000),
  });
  const result = await response.json();
  if (!response.ok || result.status !== 'success') throw new Error('Layout unavailable');
  return result.value;
}
function furnitureData() {
  return JSON.stringify({ v: 1, f: layoutSnapshot().f });
}
function lastSave() {
  if (resetting || sharedLayout) return;
  const snapshot = layoutSnapshot();
  const s = JSON.stringify(snapshot);
  if (s === lastSave.prev) return;
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify({v: LAST_VER, s}));
    lastSave.prev = s;
    if (!syncState) return;
    const data = JSON.stringify({v:1, f:snapshot.f});
    if (data === lastSave.furniture) return;
    lastSave.furniture = data;
    syncState.pending = data;
    persistSync();
    if (!syncConflict) syncStatus('Saved locally · syncing…');
  } catch { syncStatus('Device storage unavailable'); }
}
async function syncFurniture(refresh = false) {
  if (!syncState || resetting || syncBusy || syncConflict) return;
  if (!syncState.pending && (syncState.fresh || (!refresh && !retryAt))) return;
  if (!refresh && Date.now() < retryAt) return;
  syncBusy = true;
  try {
    const {key, revision, pending} = syncState;
    if (pending) {
      const next = await layoutRequest(key, {expected: revision, furniture: pending});
      if (resetting) return;
      if (next === null) {
        syncConflict = await layoutRequest(key);
        syncStatus('Another device saved changes. Choose which layout to keep.');
        return;
      }
      delete syncState.fresh;
      syncState.revision = next;
      if (syncState.pending === pending) delete syncState.pending;
    } else {
      const remote = await layoutRequest(key);
      if (resetting) return;
      lastSave(); // capture edits made while waiting for the network
      if (remote && remote.revision > revision && !syncState.pending) {
        layoutApply(JSON.parse(remote.furniture));
        syncState.revision = remote.revision;
        lastSave.furniture = furnitureData();
        lastSave();
      }
    }
    persistSync();
    retryAt = 0;
    syncStatus(syncState.pending ? 'Saved locally · syncing…' : 'Furniture saved to Convex');
  } catch {
    retryAt = Date.now() + 15000;
    syncStatus('Saved locally · waiting for connection');
  } finally { syncBusy = false; }
}
function cloudControls(box) {
  if (!syncState) return;
  box.querySelector('[data-act="code"]').onclick = async () => {
    lastSave();
    if (syncState.fresh && !syncState.pending) { syncState.pending = furnitureData(); persistSync(); }
    await copyText(syncState.key, 'Private edit code copied · keep it safe');
    syncFurniture(true);
  };
  box.querySelector('[data-act="connect"]').onclick = async () => {
    const key = prompt('Enter the private edit code from your other device')?.trim();
    if (!key || key === syncState.key) return;
    if (!/^[a-f0-9]{64}$/.test(key)) return showToast('Invalid code');
    try {
      const remote = await layoutRequest(key);
      if (!remote) return showToast('No layout found for that code');
      if (!confirm('Replace furniture on this device and sync future edits with that layout?')) return;
      resetting = true;
      localStorage.setItem(LAST_KEY, JSON.stringify({v:LAST_VER, s:remote.furniture}));
      localStorage.setItem(syncKey, JSON.stringify({key, revision:remote.revision}));
      location.reload();
    } catch { resetting = false; showToast('Could not connect to that layout'); }
  };
  box.querySelector('[data-act="remote"]').onclick = () => {
    if (!syncConflict) return;
    layoutApply(JSON.parse(syncConflict.furniture));
    syncState.revision = syncConflict.revision;
    delete syncState.pending;
    syncConflict = null;
    lastSave.furniture = furnitureData();
    lastSave();
    persistSync();
    syncStatus('Furniture saved to Convex');
  };
  box.querySelector('[data-act="local"]').onclick = () => {
    if (!syncConflict) return;
    syncState.revision = syncConflict.revision;
    syncConflict = null;
    lastSave();
    persistSync();
    syncFurniture(true);
  };
}
function lastClear() {
  resetting = true;
  try {
    if (syncState) {
      delete syncState.pending;
      syncState.reset = true;
      persistSync();
    }
    localStorage.removeItem(LAST_KEY);
  } catch { /* private browsing */ }
}
async function layoutBoot() {
  if (sharedLayout) {
    try { if (layoutApply(await layoutDecode(sharedLayout[1]))) showToast('Opened the shared layout'); }
    catch { showToast('That layout link looks broken'); }
    return;
  }
  try {
    const L = JSON.parse(localStorage.getItem(LAST_KEY) || 'null');
    if (L && L.v === LAST_VER && layoutApply({...JSON.parse(L.s), h:undefined, ...(autoLightsCfg.on ? {l:undefined} : {})})) {
      showToast('Your last setup is back · Plan → Layouts to reset');
    }
    lastSave.furniture = furnitureData();
    if (layoutBackend) {
      syncState = JSON.parse(localStorage.getItem(syncKey) || 'null');
      if (!syncState) {
        const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2,'0')).join('');
        syncState = {key, revision:0, fresh:true};
        if (L?.v === LAST_VER) syncState.pending = lastSave.furniture;
      }
      if (syncState.reset) {
        delete syncState.reset;
        syncState.pending = lastSave.furniture;
      }
      if (syncState.pending) {
        if (syncState.pending !== lastSave.furniture) layoutApply(JSON.parse(syncState.pending));
        lastSave.furniture = furnitureData();
      }
      if (!L && !syncState.pending) syncState.revision = 0;
      persistSync();
      syncFurniture(true);
    }
  } catch { syncState = null; syncStatus('Device storage unavailable'); }
  const flush = () => { lastSave(); syncFurniture(); };
  let timer;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(flush, 350); };
  for (const event of ['pointerup','keyup','change','click']) document.addEventListener(event, schedule, true);
  setInterval(() => { if (started && !document.hidden) flush(); }, 2500);
  addEventListener('pagehide', flush);
  addEventListener('online', () => syncFurniture(true));
  document.addEventListener('visibilitychange', () => document.hidden ? flush() : syncFurniture(true));
}
// ---- placement check: doors and windows that can't open fully, sockets and switches behind furniture, the balcony door path
const SWITCH_SPOTS = [];        // filled by addWallSwitch
function isFurnMesh(o) { const d = o.userData.door; return !!(o.userData.furniture || (d && FURN_LABELS.has(d.label))); }
function furnLabel(o) { const d = o.userData.door; return (d && (d.name || d.label)) || 'furniture'; }
function placementCheck() {
  const out = [], F = collidables.filter(isFurnMesh), rc = new THREE.Raycaster();
  const hitF = (from, dir, far) => { rc.set(from, dir); rc.far = far; return rc.intersectObjects(F, false)[0] || null; };
  // hinged doors and inward windows: sweep the leaf from closed to open and find the first furniture it touches
  for (const d of doors) {
    if (d.kind !== 'hinge' || !d.hinge || !/^(Front door|Værelse door|Bedroom door|Bathroom door|Balcony door|Window)$/.test(d.label)) continue;
    const a0 = Math.atan2(d.closed[1], d.closed[0]); let da = Math.atan2(d.open[1], d.open[0]) - a0; da = Math.atan2(Math.sin(da), Math.cos(da));
    const hs = [d.z0 + 0.15, d.z0 + d.h * 0.5, Math.min(d.z0 + d.h - 0.15, 1.9)];
    let stop = null, who = null;
    for (let k = 1; k <= 18 && stop === null; k++) {
      const a = a0 + da * k / 18, dir = b2t(Math.cos(a), Math.sin(a)).normalize();
      for (const z of hs) { const h = hitF(b2t(d.hinge[0], d.hinge[1], z), dir, d.len - 0.02); if (h) { stop = Math.abs(da * (k - 1) / 18); who = h.object; break; } }
    }
    if (stop !== null) { const deg = Math.round(stop * 180 / Math.PI), full = Math.round(Math.abs(da) * 180 / Math.PI), id = d.id || '';
      out.push({ sev: deg < 75 ? 2 : 1, what: `${d.label}${id.includes('vaer') ? ' (værelse)' : id.includes('win_bed') ? ' (bedroom)' : /w1|w2/.test(id) ? ' (living)' : /narrow/.test(id) ? ' (narrow leaf)' : /wide/.test(id) ? ' (wide leaf)' : ''}`, msg: `opens only ${deg}° of ${full}° · ${furnLabel(who)} is in the way`, obj: who }); }
  }
  // the way out: 80 cm free on both sides of every door opening (balcony door leaves together)
  const openings = new Map();
  for (const d of doors) { if (d.kind !== 'hinge' || !d.hinge || !/^(Front door|Værelse door|Bedroom door|Bathroom door|Balcony door)$/.test(d.label)) continue;
    const a = d.hinge, b = [a[0] + d.closed[0] * d.len, a[1] + d.closed[1] * d.len], o = openings.get(d.label) || { pts: [], d };
    o.pts.push(a, b); openings.set(d.label, o); }
  for (const [label, o] of openings) {
    let best = null; for (const p of o.pts) for (const q of o.pts) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!best || L > best.L) best = { p, q, L }; }
    const ux = (best.q[0] - best.p[0]) / best.L, uy = (best.q[1] - best.p[1]) / best.L;
    let hit = null;
    for (const sg of [1, -1]) for (let t = 0.2; t <= 0.8 && !hit; t += 0.3) for (const z of [0.3, 1.0]) {
      const bx = best.p[0] + ux * best.L * t, by = best.p[1] + uy * best.L * t, h = hitF(b2t(bx, by, z), b2t(-uy * sg, ux * sg).normalize(), 0.8);
      if (h && (!hit || h.distance < hit.distance)) hit = h;
    }
    if (hit) out.push({ sev: hit.distance < 0.55 ? 2 : 1, what: label, msg: `${furnLabel(hit.object)} is ${Math.round(hit.distance * 100)} cm from the doorway`, obj: hit.object });
  }
  // sockets and switches: is there furniture right in front of them?
  const spots = PLAN.outlets.map((o) => ({ label: o.label, p: o.p, z: o.z, n: o.n, kind: o.kind })).concat(SWITCH_SPOTS);
  for (const s of spots) {
    const P = b2t(s.p[0] + s.n[0] * 0.02, s.p[1] + s.n[1] * 0.02, s.z), h = hitF(P, b2t(s.n[0], s.n[1]).normalize(), 0.45);
    if (!h) continue;
    const cm = Math.round(h.distance * 100), sw = /switch/i.test(s.kind || s.label);
    if (cm < 12) out.push({ sev: sw ? 2 : 1, what: s.label, msg: `covered by ${furnLabel(h.object)} (${cm} cm)${sw ? '' : ' · fine for a lamp plug, awkward for chargers'}`, obj: h.object });
    else if (sw && cm < 40) out.push({ sev: 1, what: s.label, msg: `${furnLabel(h.object)} is ${cm} cm in front: reachable, but a stretch`, obj: h.object });
  }
  // closets: the doors' own swing report (bed, desk…)
  try { furnitureDims(); } catch (_) { /* ok */ }
  for (const r of furn.swingReport || []) out.push({ sev: r.deg < 75 ? 2 : 1, what: r.name || 'Closet door', msg: `opens only ${r.deg}° of 90° · ${r.by}`, obj: null });
  return out.sort((p, q) => q.sev - p.sev);
}
function renderCheck(box) {
  const R = placementCheck();
  let h = `<p class="pl-note">Doors and windows that can’t open fully, furniture closer than 80 cm to a doorway, and sockets and switches behind furniture. It runs on the current layout, so move things and check again.</p>`;
  h += R.length ? `<ul class="pl-list">${R.map((r, i) => `<li class="pl-item chk s${r.sev}" data-i="${i}"><span class="dot"></span><span class="nm">${r.what}<small>${r.msg}</small></span>${r.obj && r.obj.userData.door ? '<button type="button" class="pl-mini">Select</button>' : ''}</li>`).join('')}</ul>`
    : '<p class="pl-ok">✓ Nothing in the way: every door and window opens fully, and no socket or switch is hidden.</p>';
  h += `<div class="pl-row"><button type="button" class="pl-btn" data-act="recheck">Check again</button></div><p class="pl-note">Floor heating, so there are no radiators to keep clear.</p>`;
  box.innerHTML = h;
  box.querySelector('[data-act="recheck"]').addEventListener('click', () => renderCheck(box));
  box.querySelectorAll('li[data-i] .pl-mini').forEach((b) => b.addEventListener('click', () => { const r = R[+b.closest('li').dataset.i], d = r.obj.userData.door; if (d && d.swap) { if (selected) selectFurniture(null); d.swap(); } }));
}
// ---- the panel itself
function buildPlanPanel() {
  const P = document.createElement('div'); P.id = 'plan'; P.className = 'panel'; P.hidden = true; P.setAttribute('role', 'dialog'); P.setAttribute('aria-label', 'Plan');
  P.innerHTML = `<div class="pl-top"><div class="pl-tabs" role="tablist">
      <button type="button" role="tab" data-tab="list">Shopping list</button><button type="button" role="tab" data-tab="lay">Layouts</button>
      <button type="button" role="tab" data-tab="check">Check</button><button type="button" role="tab" data-tab="sun">Sun</button></div>
      <button type="button" class="pl-x" aria-label="Close">✕</button></div><div class="pl-body"></div>`;
  document.body.appendChild(P);
  P.querySelector('.pl-x').addEventListener('click', () => setPlan(false));
  P.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { PLAN_UI.tab = b.dataset.tab; renderPlan(); }));
  for (const t of ['keydown', 'keyup']) P.addEventListener(t, (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
  for (const t of ['pointerdown', 'wheel', 'touchstart']) P.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
}
function renderPlan() {
  const P = $('plan'); if (!P) return;
  P.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === PLAN_UI.tab)));
  const box = P.querySelector('.pl-body'); box.scrollTop = 0;
  ({ list: renderShop, lay: renderLayouts, check: renderCheck, sun: renderSun })[PLAN_UI.tab](box);
}
function setPlan(on) {
  PLAN_UI.open = on; $('plan').hidden = !on; document.body.classList.toggle('plan', on);
  $('qPlan').setAttribute('aria-pressed', String(on));
  if (on) { if (selected) selectFurniture(null); if (document.pointerLockElement) document.exitPointerLock(); renderPlan(); }
}

buildPlanPanel();
$('qPlan').addEventListener('click', () => setPlan(!PLAN_UI.open));
addEventListener('keydown', (e) => { if (e.code === 'KeyO' && !e.repeat && e.target.tagName !== 'INPUT' && !e.metaKey && !e.ctrlKey && !e.altKey) setPlan(!PLAN_UI.open); else if (e.code === 'Escape' && PLAN_UI.open) setPlan(false); });
bedMover.selects = [{ id: 'nstand', label: 'Nightstands', options: () => NIGHT.map((n) => ({ label: `${n.brand} ${n.name} · ${Math.round(n.W * 100)} × ${Math.round(n.D * 100)} × ${Math.round(n.H * 100)} cm · ${n.kr} kr` })), get: () => night.m, set: (i) => { night.m = i; night.col = 0; buildBed(); } }];
bedMover.link = () => { const N = NIGHT[night.m]; return { href: N.url, text: `IKEA · ${N.name} nightstand · ${N.kr} kr ↗` }; };
function furnish() { buildBed(); buildClosets(); buildTV(); buildMedia(); buildSofa(); livingDims(); buildCoffee(); buildDining(); buildTeknik(); buildFridgeFood(); buildGuestSofa(); buildVaerCloset(); buildNookCloset(); buildPetra(); buildBooks(); buildPlant(); buildOutside(); try { buildCanalLife(); } catch (e) { console.warn('canal', e); } buildSwitches(); buildLift(); buildCurtains(); buildArt(); buildAlcove(); buildDesk(); buildHolm(); buildSkaenk(); buildCoffeeTable(); buildRug(); buildRoomFixtures(); buildRoomSwitches(); buildRoomFurniture(); try { buildBathroomFinish(); ambPatchScene(); } catch (e) { console.warn('bathroom finish', e); } autoLightTick(clockHour, dayLevel, true); try { updateNight(); } catch (_) { /* ok */ } layoutBoot(); }
function prewarmShaders() {
  // compile every material variant now (incl. hidden things: ceiling, upper floors, closed panels), not the first time it comes into view
  const hidden = []; scene.traverse((o) => { if (!o.visible && (o.isMesh || o.isGroup)) { hidden.push(o); o.visible = true; } });
  const done = () => { for (const o of hidden) o.visible = false; };
  const comp = () => { try { if (renderer.compileAsync) renderer.compileAsync(scene, camera).catch(() => {}); else renderer.compile(scene, camera); } catch (_) { /* best effort */ } };
  comp();
  done();
}
const furnishAll = () => { try { xrayPatchModel(); } catch (e) { console.warn('xray', e); } furnish(); if (!coarse) setTimeout(prewarmShaders, 0); };   // phones: no up-front shader compile (iOS memory)
if (modelRoot) furnishAll(); else window.__afterModel = furnishAll;


// The live server's messages, against `npm run island` (needs the ws package): node pantelleria-server/test/server.mjs [ws://localhost:8787]
import WebSocket from 'ws'
const URL = process.argv[2] || 'ws://localhost:8787'
let fail = 0
const ok = (name, c, x = '') => { if (!c) fail++; console.log(c ? 'ok  ' : 'FAIL', name, x) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const look = { v: 1, hair: 'bun', topCol: 3 }
async function join(name, l = look, origin = 'http://localhost:3000') {
  const ws = new WebSocket(URL, { origin }), got = []
  ws.on('message', (d) => got.push(d.toString() === 'pong' ? { t: 'pong' } : JSON.parse(d)))
  await new Promise((r, no) => { ws.on('open', r); ws.on('error', no) })
  const send = (m) => ws.send(JSON.stringify(m)); send({ t: 'hello', name, look: l }); await wait(250)
  return { ws, got, send, of: (t) => got.filter((m) => m.t === t), at: (x, mode = 'walk', vehicle = '') => send({ t: 'p', p: [x, 2, 3, 0.5, 1], mode, vehicle }) }
}
ok('other sites are refused', await join('X', look, 'https://example.com').then(() => false, (e) => /403/.test(e.message)))
const A = await join('  Alice\u0007 of the very long name indeed  '), w = A.of('welcome')[0]
ok('welcome', w && w.id && Math.abs(w.now - Date.now()) < 2000 && w.bots === 10 && w.n === 0 && !w.players.length, JSON.stringify(w))
A.at(1); await wait(200)
const B = await join('Bruno'), b = B.of('welcome')[0]
ok('who is already out, with their look', b.n === 1 && b.players.length === 1 && b.players[0].p[0] === 1 && b.players[0].look.hair === 'bun')
ok('names are cleaned', b.players[0].name === 'Alice of the very long n', b.players[0].name)
ok('others are counted', A.of('n').at(-1).n === 1)
B.at(5, 'car', 'vespa'); await wait(200)
ok('setting out is announced', A.of('join').at(-1)?.vehicle === 'vespa' && A.of('join').at(-1).name === 'Bruno')
B.at(6, 'car', 'vespa'); await wait(250)
ok('moves arrive', A.of('p').at(-1)?.l[0][1] === 6); ok('not your own', !B.of('p').some((m) => m.l.some((r) => r[0] === b.id)))
const k = A.got.length
for (const m of [{ t: 'p', p: [1e9, 0, 0, 0, 0], mode: 'walk', vehicle: '' }, { t: 'p', p: [1, 2], mode: 'walk', vehicle: '' }, { t: 'p', p: [1, 2, 3, 4, 5], mode: 'constructor', vehicle: '' }, { t: 'p', p: [1, 2, 3, 4, 5], mode: 'car', vehicle: 'tank' }, { t: '?' }, null, 7]) B.send(m)
B.ws.send('{broken'); B.ws.send(Buffer.from([1, 2, 3])); B.ws.send('x'.repeat(5000)); await wait(300)
ok('nonsense is ignored', A.got.length === k && B.ws.readyState === 1)
B.send({ t: 'me', name: 'Bruna', look: { v: 1, hair: 'afro' } }); await wait(200)
ok('a new look is announced', A.of('join').at(-1).look.hair === 'afro' && A.of('join').at(-1).name === 'Bruna')
B.send({ t: 'bye' }); await wait(200); ok('back to the map', A.of('leave').at(-1)?.id === b.id && A.of('n').at(-1).n === 1)
const C = await join('Watcher', null); C.at(1); await wait(200); ok('no islander, no walking', A.of('join').at(-1).name === 'Bruna')
A.ws.send('ping'); await wait(150); ok('ping', A.of('pong').length === 1)
await wait(3000); const p0 = C.of('p').length; for (let i = 0; i < 40; i++) A.at(i); await wait(400)
ok('a burst arrives as a few messages', C.of('p').length - p0 <= 4, C.of('p').length - p0)
await wait(3000); const gone = A.of('leave').length; B.at(1); for (let i = 0; i < 500; i++) B.at(i); await wait(600); ok('a flood is cut off', B.ws.readyState !== 1); ok('and the others hear of it', A.of('leave').length === gone + 1)
A.ws.terminate(); C.ws.close(); await wait(500)
const D = await join('Dora'); ok('nobody left behind', D.of('welcome')[0].n === 0 && !D.of('welcome')[0].players.length); D.ws.close()
console.log(fail ? fail + ' FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0)

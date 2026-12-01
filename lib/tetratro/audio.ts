/**
 * Sound: Web Audio synth only, no files. Three arrangements of Korobeiniki (public-domain folk tune)
 * and a handful of effects. Audio starts only after the player has clicked something.
 */
export type Track = 'shop' | 'quota' | 'boss'

let AC: AudioContext | null = null
let master: GainNode | null = null
let noiseBuf: AudioBuffer | null = null
let muted = false

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!AC) {
    // iOS Safari routes Web Audio through the ringer, so the silent switch mutes the game; ask for media playback instead
    const nav = navigator as Navigator & { audioSession?: { type: string } }
    if (nav.audioSession) { try { nav.audioSession.type = 'playback' } catch { /* older Safari */ } }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    AC = new Ctor()
    master = AC.createGain()
    master.gain.value = muted ? 0 : 0.5
    master.connect(AC.destination)
  }
  if (AC.state === 'suspended') void AC.resume()
  return AC
}

export function setMuted(m: boolean) {
  muted = m
  if (master && AC) master.gain.setTargetAtTime(m ? 0 : 0.5, AC.currentTime, 0.05)
}
export const isMuted = () => muted

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

interface ToneOpts { type?: OscillatorType; vol?: number; att?: number; rel?: number; dest?: AudioNode; det?: number; slide?: number }
function tone(f: number, t: number, d: number, o: ToneOpts = {}) {
  if (!AC) return
  const { type = 'square', vol = 0.12, att = 0.005, rel = 0.06, dest = master!, det = 0, slide = 0 } = o
  const os = AC.createOscillator(), g = AC.createGain()
  os.type = type
  os.frequency.setValueAtTime(f, t)
  if (slide) os.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d)
  os.detune.value = det
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + att)
  g.gain.setValueAtTime(vol, t + Math.max(att, d - rel))
  g.gain.linearRampToValueAtTime(0, t + d)
  os.connect(g); g.connect(dest)
  os.start(t); os.stop(t + d + 0.05)
}
function noise(t: number, d: number, o: { vol?: number; hp?: number; lp?: number; dest?: AudioNode } = {}) {
  if (!AC) return
  const { vol = 0.1, hp = 6000, lp = 0, dest = master! } = o
  if (!noiseBuf) {
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate)
    const a = noiseBuf.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
  }
  const s = AC.createBufferSource()
  s.buffer = noiseBuf
  const f = AC.createBiquadFilter()
  f.type = lp ? 'lowpass' : 'highpass'
  f.frequency.value = lp || hp
  const g = AC.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + d)
  s.connect(f); f.connect(g); g.connect(dest)
  s.start(t); s.stop(t + d + 0.02)
}
function kick(t: number, dest: AudioNode, vol = 0.5) {
  if (!AC) return
  const os = AC.createOscillator(), g = AC.createGain()
  os.frequency.setValueAtTime(150, t)
  os.frequency.exponentialRampToValueAtTime(40, t + 0.15)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.25)
  os.connect(g); g.connect(dest)
  os.start(t); os.stop(t + 0.3)
}

export type Sfx = 'lock' | 'clear' | 'tetris' | 'mult' | 'coin' | 'burn' | 'top' | 'move' | 'rot' | 'pass' | 'boom' | 'tool' | 'buy' | 'amnesty' | 'tick' | 'deny' | 'step'
export function sfx(k: Sfx, n = 1) {
  if (muted || !ac() || !AC) return
  const t = AC.currentTime + 0.01
  switch (k) {
    case 'lock': tone(110, t, 0.06, { type: 'sine', vol: 0.25, slide: 0.6 }); break
    case 'clear': for (let i = 0; i < n; i++) tone(mtof(72 + [0, 4, 7, 12, 16][i % 5]), t + i * 0.06, 0.1, { vol: 0.09 }); break
    case 'tetris': [72, 76, 79, 84, 88, 91].forEach((m, i) => tone(mtof(m), t + i * 0.05, 0.14, { vol: 0.09 })); noise(t + 0.25, 0.5, { vol: 0.06, hp: 4000 }); break
    case 'mult': tone(880, t, 0.5, { type: 'sine', vol: 0.14, rel: 0.45 }); tone(1320, t, 0.5, { type: 'sine', vol: 0.08, rel: 0.45 }); break
    case 'coin': tone(988, t, 0.07, { vol: 0.08 }); tone(1319, t + 0.07, 0.25, { vol: 0.08, rel: 0.2 }); break
    case 'buy': tone(660, t, 0.06, { vol: 0.07 }); tone(990, t + 0.06, 0.12, { vol: 0.07 }); noise(t, 0.08, { vol: 0.05, lp: 2000 }); break
    case 'burn': noise(t, 0.35, { vol: 0.18, lp: 1800 }); tone(300, t, 0.3, { type: 'sawtooth', vol: 0.05, slide: 0.3 }); break
    case 'top': [0, 1, 2, 3].forEach(i => tone(mtof(60 - i * 3), t + i * 0.14, 0.16, { type: 'sawtooth', vol: 0.08 })); break
    case 'move': tone(600, t, 0.02, { vol: 0.02 }); break
    case 'rot': tone(820, t, 0.03, { vol: 0.03 }); break
    case 'pass': [72, 76, 79, 84].forEach((m, i) => tone(mtof(m), t + i * 0.1, 0.2, { vol: 0.08 })); break
    case 'amnesty': [60, 64, 67, 72, 76].forEach((m, i) => tone(mtof(m), t + i * 0.08, 0.3, { type: 'triangle', vol: 0.1 })); break
    case 'boom': noise(t, 0.6, { vol: 0.35, lp: 900 }); tone(90, t, 0.5, { type: 'sine', vol: 0.4, slide: 0.3 }); break
    case 'tool': tone(520, t, 0.05, { vol: 0.06 }); tone(780, t + 0.05, 0.08, { vol: 0.06 }); break
    case 'tick': tone(1500, t, 0.03, { vol: 0.04 }); break
    case 'deny': tone(180, t, 0.12, { type: 'square', vol: 0.06 }); break
    case 'step': tone(520 * Math.pow(1.07, Math.min(n, 20)), t, 0.06, { type: 'square', vol: 0.05 }); tone(1040 * Math.pow(1.07, Math.min(n, 20)), t, 0.04, { type: 'sine', vol: 0.03 }); break
  }
}

// ---------------------------------------------------------------- music
const MEL: [number, number][] = [
  [76, 1], [71, .5], [72, .5], [74, 1], [72, .5], [71, .5], [69, 1], [69, .5], [72, .5], [76, 1], [74, .5], [72, .5],
  [71, 1.5], [72, .5], [74, 1], [76, 1], [72, 1], [69, 1], [69, 2],
  [0, .5], [74, 1], [77, .5], [81, 1], [79, .5], [77, .5], [76, 1.5], [72, .5], [76, 1], [74, .5], [72, .5],
  [71, 1], [71, .5], [72, .5], [74, 1], [76, 1], [72, 1], [69, 1], [69, 1], [0, 1],
]
const CH: Record<string, { r: number; t: number[] }> = { E: { r: 40, t: [56, 59, 64] }, Am: { r: 45, t: [57, 60, 64] }, Dm: { r: 38, t: [57, 62, 65] } }
const PROG = ['E', 'Am', 'E', 'Am', 'Dm', 'Am', 'E', 'Am']

let music: { bus: GainNode; to: ReturnType<typeof setTimeout> | null; track: Track; bpm: number } | null = null

export function stopMusic() {
  if (!music || !AC) { music = null; return }
  if (music.to) clearTimeout(music.to)
  const g = music.bus.gain
  g.cancelScheduledValues(AC.currentTime)
  g.setValueAtTime(g.value, AC.currentTime)
  g.linearRampToValueAtTime(0, AC.currentTime + 0.3)
  const b = music.bus
  setTimeout(() => b.disconnect(), 400)
  music = null
}

export function playMusic(track: Track, bpmBoost = 0) {
  if (!ac() || !AC || !master) return
  const bpm = { shop: 78, quota: 132, boss: 112 }[track] + bpmBoost
  if (music && music.track === track && Math.abs(music.bpm - bpm) < 2) return
  stopMusic()
  const bus = AC.createGain()
  bus.gain.value = 0.75
  bus.connect(master)
  const spb = 60 / bpm, loop = 32 * spb
  const sched = (t0: number) => {
    let pos = 0
    for (const [m, d] of MEL) {
      if (m) {
        let st = pos
        if (track === 'shop' && pos % 1 === 0.5) st += 0.17
        const t = t0 + st * spb, dur = d * spb
        if (track === 'shop') {
          const n = Math.max(2, Math.round(d * 6))
          for (let i = 0; i < n; i++) tone(mtof(m - 12), t + (i * dur) / n, (dur / n) * 0.9, { type: 'triangle', vol: 0.1 * (1 - (i / n) * 0.5), att: 0.002, rel: (dur / n) * 0.6, dest: bus })
          tone(mtof(m), t, dur * 0.9, { type: 'sine', vol: 0.03, dest: bus })
        } else if (track === 'quota') {
          tone(mtof(m), t, dur * 0.85, { type: 'square', vol: 0.05, dest: bus })
          tone(mtof(m + 12), t, dur * 0.5, { type: 'square', vol: 0.012, dest: bus })
        } else {
          tone(mtof(m - 12), t, dur * 0.95, { type: 'sawtooth', vol: 0.045, det: -12, dest: bus })
          tone(mtof(m - 12), t, dur * 0.95, { type: 'sawtooth', vol: 0.045, det: 14, dest: bus })
        }
      }
      pos += d
    }
    PROG.forEach((c, bi) => {
      const tb = t0 + bi * 4 * spb, ch = CH[c]
      if (track === 'shop') {
        [0, 1, 2, 3].forEach(b => tone(mtof(ch.r + [0, 7, 12, 7][b]), tb + b * spb, spb * 0.9, { type: 'sine', vol: 0.15, dest: bus }))
        ;[1, 3].forEach(b => ch.t.forEach(n => tone(mtof(n), tb + b * spb, spb * 0.6, { type: 'sine', vol: 0.022, att: 0.02, dest: bus })))
        for (let b = 0; b < 4; b++) { noise(tb + b * spb, 0.05, { vol: 0.035, hp: 7000, dest: bus }); noise(tb + (b + 0.67) * spb, 0.04, { vol: 0.022, hp: 8000, dest: bus }) }
      } else if (track === 'quota') {
        for (let e = 0; e < 8; e++) tone(mtof(ch.r + (e % 2 ? 12 : 0)), tb + (e * spb) / 2, spb * 0.45, { type: 'square', vol: 0.045, dest: bus })
        for (let b = 0; b < 4; b++) { kick(tb + b * spb, bus, 0.4); noise(tb + (b + 0.5) * spb, 0.03, { vol: 0.03, hp: 9000, dest: bus }) }
        ;[1, 3].forEach(b => noise(tb + b * spb, 0.15, { vol: 0.09, hp: 1500, dest: bus }))
      } else {
        tone(mtof(33), tb, 4 * spb, { type: 'sawtooth', vol: 0.035, att: 0.1, rel: 0.3, dest: bus })
        tone(mtof(39), tb, 4 * spb, { type: 'sine', vol: 0.045, att: 0.2, rel: 0.3, dest: bus })
        ;[0, 1.5, 2.5].forEach(b => kick(tb + b * spb, bus, 0.55))
        noise(tb + 2 * spb, 0.3, { vol: 0.1, lp: 2500, dest: bus })
        tone(mtof(ch.r - 12), tb, 2 * spb, { type: 'square', vol: 0.035, dest: bus })
        tone(mtof(ch.r - 12), tb + 2 * spb, 2 * spb, { type: 'square', vol: 0.035, dest: bus })
      }
    })
    if (music && music.bus === bus) music.to = setTimeout(() => { if (music && music.bus === bus) sched(t0 + loop) }, (t0 + loop - AC!.currentTime - 0.4) * 1000)
  }
  music = { bus, to: null, track, bpm }
  sched(AC.currentTime + 0.08)
}

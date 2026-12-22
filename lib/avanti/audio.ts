/**
 * Avanti's sound, synthesised in the browser (nothing to download).
 *
 * Music: a slow, gentle tarantella in A minor, 6/8 at a relaxed pace. A plucked "mandolin" carries the tune
 * (long notes tremolo, as mandolins do), a soft guitar plays the um-pa-pa, a round bass and a whisper of
 * tambourine underneath, all through a generated reverb. Every other time round a flute takes the tune.
 * Effects: short plucks and bells in the same key, so they sit on top of the music without clashing.
 */

import { claimSpeaker, keepAwake, wake } from '../gameAudio'

export type Scene = 'map' | 'lesson' | 'menu'
export type Sfx = 'tap' | 'select' | 'open' | 'page' | 'ok' | 'bad' | 'star' | 'complete' | 'unlock' | 'step'

let ctx: AudioContext | null = null
let master: GainNode | null = null
let musicBus: GainNode | null = null
let sfxBus: GainNode | null = null
let reverb: ConvolverNode | null = null
let musicOn = true
let sfxOn = true
let scene: Scene = 'map'
let timer: ReturnType<typeof setInterval> | null = null
let nextTime = 0
let step = 0

// lessons and exercises: barely there, so the tune keeps you company without pulling attention from the reading
const SCENE_LEVEL: Record<Scene, number> = { map: 0.9, lesson: 0.1, menu: 0.6 }
const MUSIC_GAIN = 0.32

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    claimSpeaker(musicOn)
    ctx = new AC()
    keepAwake(ctx)
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination)
    musicBus = ctx.createGain(); musicBus.gain.value = 0
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200
    musicBus.connect(lp); lp.connect(master)
    sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? 0.8 : 0; sfxBus.connect(master)
    reverb = ctx.createConvolver(); reverb.buffer = impulse(ctx, 2.4)
    const wet = ctx.createGain(); wet.gain.value = 0.35
    reverb.connect(wet); wet.connect(master)
  }
  wake(ctx)
  return ctx
}

function impulse(c: AudioContext, seconds: number) {
  const len = Math.floor(c.sampleRate * seconds), buf = c.createBuffer(2, len, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
  }
  return buf
}

let noiseBuf: AudioBuffer | null = null
function noise(c: AudioContext) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  return noiseBuf
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

/* ------------------------------------------------------------------ instruments */

/** A plucked string: two detuned oscillators through a closing low-pass */
function pluck(c: AudioContext, out: AudioNode, midi: number, t: number, vel: number, len = 0.35, bright = 2600) {
  const g = c.createGain(), f = c.createBiquadFilter()
  f.type = 'lowpass'; f.frequency.setValueAtTime(bright, t); f.frequency.exponentialRampToValueAtTime(500, t + len)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  for (const [type, det] of [['triangle', 0], ['sawtooth', 6]] as const) {
    const o = c.createOscillator(); o.type = type; o.frequency.value = hz(midi); o.detune.value = det
    o.connect(f); o.start(t); o.stop(t + len + 0.05)
  }
  f.connect(g); g.connect(out)
  if (reverb) g.connect(reverb)
}

function flute(c: AudioContext, out: AudioNode, midi: number, t: number, dur: number, vel: number) {
  const o = c.createOscillator(), g = c.createGain(), vib = c.createOscillator(), vg = c.createGain()
  o.type = 'sine'; o.frequency.value = hz(midi)
  vib.frequency.value = 5; vg.gain.value = 4; vib.connect(vg); vg.connect(o.frequency)
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel, t + 0.06); g.gain.setValueAtTime(vel, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur)
  o.connect(g); g.connect(out); if (reverb) g.connect(reverb)
  o.start(t); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05)
}

function bass(c: AudioContext, out: AudioNode, midi: number, t: number, vel: number) {
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7)
  for (const [type, m] of [['sine', 0], ['triangle', 12]] as const) {
    const o = c.createOscillator(); o.type = type; o.frequency.value = hz(midi + m)
    const og = c.createGain(); og.gain.value = m ? 0.25 : 1
    o.connect(og); og.connect(g); o.start(t); o.stop(t + 0.75)
  }
  g.connect(out)
}

function tamb(c: AudioContext, out: AudioNode, t: number, vel: number) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain()
  s.buffer = noise(c); f.type = 'highpass'; f.frequency.value = 7000
  g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
  s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + 0.1)
}

/* ------------------------------------------------------------------ the tune */

const NOTE: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }
const midiOf = (n: string) => { const m = /^([A-G]#?)(\d)$/.exec(n)!; return 12 * (+m[2] + 1) + NOTE[m[1]] }

// 16 bars, six eighths each: a note, "-" to hold the previous one, "." for silence
const MELODY = [
  'A4 - C5 E5 - -', 'D5 C5 B4 C5 - -', 'D5 - F5 A5 - -', 'G5 F5 E5 F5 - -',
  'D5 - G5 B5 - A5', 'G5 - F5 D5 - -', 'E5 - G5 C6 - B5', 'C6 - - E5 - -',
  'A5 - G5 F5 - E5', 'F5 - - C5 - -', 'D5 E5 F5 A5 - F5', 'D5 - - . . .',
  'E5 - G#5 B5 - D6', 'C6 B5 A5 G#5 - -', 'A5 - E5 C5 - E5', 'A4 - - . . .',
].map(bar => bar.split(' '))
// chord per bar: bass note, then the chord tones
const CHORDS: Record<string, [number, number[]]> = {
  Am: [45, [57, 60, 64]], Dm: [50, [57, 62, 65]], G: [43, [55, 59, 62]], C: [48, [55, 60, 64]], F: [41, [57, 60, 65]], E7: [40, [56, 59, 62]],
}
const PROG = ['Am', 'Am', 'Dm', 'Dm', 'G', 'G', 'C', 'C', 'F', 'F', 'Dm', 'Dm', 'E7', 'E7', 'Am', 'Am']
const EIGHTH = 0.3

function schedule(c: AudioContext) {
  const out = musicBus!
  while (nextTime < c.currentTime + 0.25) {
    const t = nextTime
    const bar = Math.floor(step / 6) % 16, e = step % 6, pass = Math.floor(step / 96)
    const [root, chord] = CHORDS[PROG[bar]]
    if (e === 0) bass(c, out, root, t, 0.5)
    if (e === 3) bass(c, out, root + 7, t, 0.35)
    if (e === 1 || e === 2 || e === 4 || e === 5) chord.forEach((m, i) => pluck(c, out, m, t + i * 0.008, 0.05, 0.2, 1600))
    if (e === 0 || e === 3) tamb(c, out, t, e === 0 ? 0.05 : 0.03)
    // the tune comes in after four bars; mandolin first, then the flute, then the mandolin again
    const tok = MELODY[bar][e]
    if (tok !== '-' && tok !== '.' && step >= 24) {
      let len = 1
      while (e + len < 6 && MELODY[bar][e + len] === '-') len++
      const m = midiOf(tok)
      if (pass % 2 === 0) {
        if (len > 1) for (let k = 0; k < len * 4; k++) pluck(c, out, m, t + k * EIGHTH / 4, k ? 0.07 : 0.14, 0.12, 3000)
        else pluck(c, out, m, t, 0.14, 0.4, 3000)
      } else flute(c, out, m, t, len * EIGHTH * 0.95, 0.1)
    }
    nextTime += EIGHTH
    step++
  }
}

function startMusic() {
  const c = ac()
  if (!c || timer) return
  nextTime = c.currentTime + 0.1
  timer = setInterval(() => schedule(c), 40)
  levels()
}
function stopMusic() {
  if (timer) clearInterval(timer)
  timer = null
}

let speaking = false
export function setSpeaking(active: boolean) { speaking = active; levels() }

function levels() {
  if (!ctx || !musicBus) return
  musicBus.gain.setTargetAtTime(musicOn && !speaking ? MUSIC_GAIN * SCENE_LEVEL[scene] : 0, ctx.currentTime, speaking ? 0.035 : 0.4)
}

/** Call from a tap: browsers only allow sound after one */
export function unlockAudio() {
  if (!ac()) return
  if (musicOn) startMusic()
}
export function setMusic(on: boolean) {
  musicOn = on
  if (!ctx) return
  claimSpeaker(on)
  levels()
  if (on) startMusic()
  else setTimeout(() => { if (!musicOn) stopMusic() }, 1200)
}
export function setSfx(on: boolean) {
  sfxOn = on
  if (ctx && sfxBus) sfxBus.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.02)
}
export function setScene(s: Scene) { scene = s; levels() }
export function silence() { stopMusic() }

/* ------------------------------------------------------------------ effects */

function bell(c: AudioContext, midi: number, t: number, vel: number) {
  for (const [ratio, v, d] of [[1, 1, 0.9], [2.76, 0.35, 0.4], [5.4, 0.12, 0.2]]) {
    const o = c.createOscillator(), g = c.createGain()
    o.type = 'sine'; o.frequency.value = hz(midi) * ratio
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel * v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(g); g.connect(sfxBus!); if (reverb) g.connect(reverb)
    o.start(t); o.stop(t + d + 0.05)
  }
}

export function sfx(name: Sfx, combo = 0) {
  if (!sfxOn) return
  const c = ac()
  if (!c || !sfxBus) return
  const t = c.currentTime + 0.01, out = sfxBus
  switch (name) {
    case 'tap': {
      const o = c.createOscillator(), g = c.createGain()
      o.frequency.value = 1100; g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04)
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.05)
      break
    }
    case 'select': pluck(c, out, 76, t, 0.2, 0.25, 3200); break
    case 'open': pluck(c, out, 69, t, 0.18, 0.3); pluck(c, out, 76, t + 0.07, 0.18, 0.35); break
    case 'page': {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain()
      s.buffer = noise(c); f.type = 'bandpass'; f.Q.value = 1.2
      f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.18)
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
      s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + 0.25)
      break
    }
    case 'step': {
      // a footstep on a gravel road: a short scuff of filtered noise and a soft heel thump; `combo` alternates the feet
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain()
      s.buffer = noise(c); s.playbackRate.value = 0.8 + Math.random() * 0.3
      f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.value = combo % 2 ? 1300 : 1050
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
      s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + 0.1)
      const o = c.createOscillator(), h = c.createGain()
      o.type = 'sine'; o.frequency.setValueAtTime(combo % 2 ? 110 : 95, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.07)
      h.gain.setValueAtTime(0.0001, t); h.gain.linearRampToValueAtTime(0.14, t + 0.005); h.gain.exponentialRampToValueAtTime(0.0001, t + 0.08)
      o.connect(h); h.connect(out); o.start(t); o.stop(t + 0.1)
      break
    }
    case 'ok': {
      const base = 76 + Math.min(combo, 6) * 2
      pluck(c, out, base, t, 0.3, 0.35, 3600); pluck(c, out, base + 5, t + 0.09, 0.3, 0.5, 3600)
      break
    }
    case 'bad': {
      for (const [m, dt] of [[52, 0], [50, 0.13]] as const) {
        const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter()
        o.type = 'triangle'; o.frequency.value = hz(m); f.type = 'lowpass'; f.frequency.value = 900
        g.gain.setValueAtTime(0.0001, t + dt); g.gain.exponentialRampToValueAtTime(0.25, t + dt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.3)
        o.connect(f); f.connect(g); g.connect(out); o.start(t + dt); o.stop(t + dt + 0.35)
      }
      break
    }
    case 'star': bell(c, 88 + combo * 2, t, 0.22); break
    case 'unlock': [76, 81, 84, 88].forEach((m, i) => bell(c, m, t + i * 0.06, 0.12)); break
    case 'complete': {
      ;[69, 72, 76, 81, 84].forEach((m, i) => pluck(c, out, m, t + i * 0.09, 0.25, 0.5, 3600))
      bell(c, 88, t + 0.5, 0.2)
      break
    }
  }
}

/** A short buzz on phones that support it */
export function buzz(ms: number | number[]) {
  try { if (navigator.vibrate) navigator.vibrate(ms) } catch { /* not allowed */ }
}

/** Rank & File sounds: a few synthesized blips, no files to load */
let ctx: AudioContext | null = null
let muted = false

export const setMuted = (m: boolean) => { muted = m }

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function tone(freq: number, at: number, dur: number, type: OscillatorType = 'sine', gain = 0.18, slideTo?: number) {
  const a = ac()
  if (!a) return
  const t = a.currentTime + at
  const o = a.createOscillator(), g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}

export type Sfx = 'ok' | 'bad' | 'tick' | 'tap' | 'win' | 'lose' | 'move' | 'combo'

export function sfx(name: Sfx, combo = 0) {
  if (muted) return
  switch (name) {
    case 'ok': { const up = Math.min(combo, 8) * 0.06; tone(660 * (1 + up), 0, 0.12, 'triangle'); tone(990 * (1 + up), 0.07, 0.18, 'triangle'); break }
    case 'combo': tone(1320, 0, 0.1, 'square', 0.06); tone(1760, 0.06, 0.16, 'square', 0.06); break
    case 'bad': tone(220, 0, 0.28, 'sawtooth', 0.1, 120); break
    case 'tick': tone(1400, 0, 0.04, 'square', 0.05); break
    case 'tap': tone(520, 0, 0.05, 'triangle', 0.08); break
    case 'move': tone(180, 0, 0.09, 'triangle', 0.22, 90); break
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle', 0.16)); break
    case 'lose': [392, 330, 262].forEach((f, i) => tone(f, i * 0.16, 0.35, 'triangle', 0.14)); break
  }
}

/* ------------------------------------------------------------------ music */

/**
 * Background music, made on the fly: a slow jazzy loop (Fmaj7 · Em7 · Dm7 · Cmaj7 at 68 bpm) of soft pads,
 * a round bass and a wandering arpeggio, through a low-pass filter and a generated reverb.
 * Nothing to download, and never the same eight bars twice.
 */
const BPM = 68
const BEAT = 60 / BPM
// chord tones as MIDI notes, low to high
const CHORDS = [
  [53, 57, 60, 64], // Fmaj7
  [52, 55, 59, 62], // Em7
  [50, 53, 57, 60], // Dm7
  [48, 52, 55, 59], // Cmaj7
]
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

let music: { out: GainNode; timer: ReturnType<typeof setInterval>; next: number; step: number } | null = null
let musicLevel = 1

function reverb(a: AudioContext): ConvolverNode {
  const len = Math.floor(a.sampleRate * 3)
  const buf = a.createBuffer(2, len, a.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
  }
  const c = a.createConvolver()
  c.buffer = buf
  return c
}

function voice(a: AudioContext, dest: AudioNode, freq: number, at: number, dur: number, type: OscillatorType, gain: number, attack: number, detune = 0) {
  const o = a.createOscillator(), g = a.createGain()
  o.type = type
  o.frequency.value = freq
  o.detune.value = detune
  g.gain.setValueAtTime(0.0001, at)
  g.gain.linearRampToValueAtTime(gain, at + attack)
  g.gain.setTargetAtTime(0.0001, at + Math.max(attack, dur - 0.4), 0.35)
  o.connect(g).connect(dest)
  o.start(at)
  o.stop(at + dur + 1.5)
}

/** Schedule one eighth-note step of the loop */
function playStep(a: AudioContext, dest: AudioNode, step: number, at: number) {
  const bar = Math.floor(step / 8) % CHORDS.length
  const chord = CHORDS[bar]
  const inBar = step % 8
  if (inBar === 0) {
    // pad: the whole chord, slightly detuned pairs, swelling in
    for (const n of chord) {
      voice(a, dest, hz(n), at, BEAT * 4, 'triangle', 0.035, 1.2, -6)
      voice(a, dest, hz(n), at, BEAT * 4, 'sine', 0.03, 1.4, 7)
    }
  }
  if (inBar === 0 || inBar === 5) voice(a, dest, hz(chord[0] - 12), at, BEAT * 1.6, 'sine', 0.11, 0.03)
  // arpeggio: chord tones an octave up, with rests, now and then a ninth
  if (Math.random() < (inBar % 2 === 0 ? 0.7 : 0.4)) {
    const pool = [...chord.map(n => n + 12), chord[0] + 14, chord[1] + 24]
    voice(a, dest, hz(pick(pool)), at + (inBar % 2 ? 0.04 : 0), BEAT * 0.9, 'sine', 0.05, 0.01)
  }
}
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]

export function startMusic() {
  const a = ac()
  if (!a || music) return
  const out = a.createGain()
  out.gain.value = 0.0001
  const lp = a.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 2200
  const wet = a.createGain()
  wet.gain.value = 0.45
  const rv = reverb(a)
  lp.connect(out)
  lp.connect(rv).connect(wet).connect(out)
  out.connect(a.destination)
  out.gain.linearRampToValueAtTime(0.5 * musicLevel, a.currentTime + 3)
  const m = { out, timer: 0 as unknown as ReturnType<typeof setInterval>, next: a.currentTime + 0.2, step: 0 }
  // look ahead a second and schedule whatever falls inside it
  m.timer = setInterval(() => {
    while (m.next < a.currentTime + 1) {
      playStep(a, lp, m.step, m.next)
      m.step++
      m.next += BEAT / 2
    }
  }, 250)
  music = m
}

export function stopMusic() {
  const a = ac()
  if (!a || !music) return
  const m = music
  music = null
  m.out.gain.cancelScheduledValues(a.currentTime)
  m.out.gain.setTargetAtTime(0.0001, a.currentTime, 0.4)
  setTimeout(() => { clearInterval(m.timer); m.out.disconnect() }, 2500)
}

/** Quieter during lessons, so the ticks and blips stay in front */
export function setMusicLevel(level: number) {
  musicLevel = level
  const a = ac()
  if (!a || !music) return
  music.out.gain.setTargetAtTime(0.5 * level, a.currentTime, 0.6)
}

export const musicPlaying = () => !!music

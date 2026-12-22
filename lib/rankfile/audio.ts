/**
 * Rank & File sound, synthesised in the browser (nothing to download).
 *
 * Effects are short, clear blips straight to the speakers: a right answer is two notes that climb higher
 * with every answer in a row, a wrong one a low falling buzz. They stay in front.
 * Music is one slow, relaxing loop in the background (Fmaj7 · Em7 · Dm7 · Cmaj7 at 68 bpm): soft pads, a
 * round bass and a wandering arpeggio through a low-pass filter and a generated reverb. Each screen only
 * changes how loud it is (quieter in lessons), so it never competes with the effects.
 */

import { claimSpeaker, keepAwake, wake } from '../gameAudio'

export type Track = 'title' | 'path' | 'lesson' | 'blitz'
export type Sfx =
  | 'ok' | 'bad' | 'tick' | 'tap' | 'win' | 'lose' | 'move' | 'capture' | 'combo' | 'select' | 'vanish'
  | 'hop' | 'star' | 'achieve' | 'prestige' | 'whoosh' | 'go'

let ctx: AudioContext | null = null
let sfxOut: GainNode | null = null
let sfxMuted = false
let sfxVol = 0.85
let musicOn = true
let musicVol = 0.55
let duck = 1
let wanted: Track | null = null

/** How loud the music sits under each screen */
const TRACK_LEVEL: Record<Track, number> = { title: 1, path: 0.85, lesson: 0.5, blitz: 0.55 }

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    claimSpeaker(musicOn)
    ctx = new AC()
    keepAwake(ctx)
    sfxOut = ctx.createGain()
    sfxOut.gain.value = sfxMuted ? 0 : sfxVol / 0.85
    sfxOut.connect(ctx.destination)
  }
  wake(ctx)
  return ctx
}

/** Call from a tap or key press: browsers only let audio start after one */
export function unlockAudio() {
  ac()
  if (musicOn && wanted) startMusic()
}

export function setMuted(m: boolean) {
  sfxMuted = m
  if (ctx && sfxOut) sfxOut.gain.setTargetAtTime(m ? 0 : sfxVol / 0.85, ctx.currentTime, 0.02)
}
export function setSfxVolume(v: number) {
  sfxVol = Math.max(0, Math.min(1, v))
  if (ctx && sfxOut && !sfxMuted) sfxOut.gain.setTargetAtTime(sfxVol / 0.85, ctx.currentTime, 0.02)
}
export function setMusicVolume(v: number) {
  musicVol = Math.max(0, Math.min(1, v))
  applyMusicLevel()
}
export function setMusicEnabled(on: boolean) {
  musicOn = on
  if (ctx) claimSpeaker(on)
  if (!on) stopMusic()
  else if (ctx && wanted) startMusic()
}

/** Which screen is showing: the music follows its level (and starts, if audio is already unlocked) */
export function setTrack(track: Track) {
  wanted = track
  if (ctx && musicOn) startMusic()
  applyMusicLevel()
}

/** Quieter music for a moment (e.g. under the results fanfare) */
export function duckMusic(level: number) {
  duck = level
  applyMusicLevel()
}

/* ------------------------------------------------------------------ effects */

function tone(freq: number, at: number, dur: number, type: OscillatorType = 'sine', gain = 0.18, slideTo?: number) {
  const a = ac()
  if (!a || !sfxOut) return
  const t = a.currentTime + at
  const o = a.createOscillator(), g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(sfxOut)
  o.start(t)
  o.stop(t + dur + 0.02)
}

export function sfx(name: Sfx, combo = 0) {
  if (sfxMuted) return
  switch (name) {
    // two notes, a little higher with every right answer in a row
    case 'ok': { const up = Math.min(combo, 8) * 0.06; tone(660 * (1 + up), 0, 0.12, 'triangle'); tone(990 * (1 + up), 0.07, 0.18, 'triangle'); break }
    case 'combo': tone(1320, 0, 0.1, 'square', 0.06); tone(1760, 0.06, 0.16, 'square', 0.06); break
    case 'bad': tone(330, 0, 0.12, 'triangle', 0.18, 245); tone(196, 0.09, 0.2, 'triangle', 0.15, 147); break
    case 'tick': tone(1400, 0, 0.04, 'square', 0.05); break
    case 'tap': tone(520, 0, 0.05, 'triangle', 0.08); break
    case 'select': tone(780, 0, 0.06, 'triangle', 0.09); break
    case 'hop': {
      const pitch = combo % 2 ? 260 : 294
      tone(pitch, 0, 0.13, 'triangle', 0.2, pitch * 0.64)
      tone(pitch * 3.2, 0, 0.055, 'sine', 0.095)
      break
    }
    case 'move': tone(180, 0, 0.09, 'triangle', 0.22, 90); break
    case 'capture': tone(200, 0, 0.08, 'triangle', 0.24, 90); tone(140, 0.06, 0.1, 'triangle', 0.2, 70); break
    case 'vanish': tone(1200, 0, 0.3, 'sine', 0.08, 300); break
    case 'whoosh': tone(300, 0, 0.25, 'sine', 0.06, 900); break
    case 'go': tone(660, 0, 0.1, 'triangle', 0.12); tone(880, 0.09, 0.16, 'triangle', 0.12); break
    case 'star': { const up = combo * 0.12; tone(1047 * (1 + up), 0, 0.25, 'triangle', 0.14); tone(1568 * (1 + up), 0.05, 0.3, 'sine', 0.06); break }
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle', 0.16)); break
    case 'lose': [392, 330, 262].forEach((f, i) => tone(f, i * 0.16, 0.35, 'triangle', 0.14)); break
    case 'achieve': [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.08, 0.28, 'triangle', 0.13)); break
    case 'prestige': [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.1, 0.4, 'triangle', 0.15)); break
  }
}

/* ------------------------------------------------------------------ music */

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

const musicGain = () => 0.9 * musicVol * (wanted ? TRACK_LEVEL[wanted] : 1) * duck
function applyMusicLevel() {
  if (!ctx || !music) return
  music.out.gain.cancelScheduledValues(ctx.currentTime)
  music.out.gain.setTargetAtTime(Math.max(0.0001, musicGain()), ctx.currentTime, 0.6)
}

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

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]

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
  // A soft answering phrase on the map, a steady offbeat pulse in Blitz.
  if (wanted === 'path' && bar % 4 === 3 && [0, 3, 6].includes(inBar)) {
    voice(a, dest, hz(chord[2 - inBar / 3] + 12), at, BEAT, 'sine', 0.055, 0.025)
  }
  if (wanted === 'blitz' && inBar % 2 === 1) {
    voice(a, dest, hz(chord[1]), at, 0.16, 'triangle', 0.055, 0.008)
  }
  // arpeggio: chord tones an octave up, with rests, now and then a ninth
  if (Math.random() < (inBar % 2 === 0 ? 0.7 : 0.4)) {
    const pool = [...chord.map(n => n + 12), chord[0] + 14, chord[1] + 24]
    voice(a, dest, hz(pick(pool)), at + (inBar % 2 ? 0.04 : 0), BEAT * 0.9, 'sine', 0.05, 0.01)
  }
}

function startMusic() {
  const a = ac()
  if (!a || music || !musicOn) return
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
  out.gain.linearRampToValueAtTime(Math.max(0.0001, musicGain()), a.currentTime + 3)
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
  if (!ctx || !music) return
  const m = music
  music = null
  m.out.gain.cancelScheduledValues(ctx.currentTime)
  m.out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4)
  setTimeout(() => { clearInterval(m.timer); m.out.disconnect() }, 2500)
}

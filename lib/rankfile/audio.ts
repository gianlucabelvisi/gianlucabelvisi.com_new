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

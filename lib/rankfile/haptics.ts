/** Rank & File haptics: a short buzz for right and wrong answers on phones that support it (Android). */
let enabled = true
export const setHaptics = (on: boolean) => { enabled = on }

export function buzz(kind: 'ok' | 'bad' | 'tap' | 'win') {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
  const pattern = kind === 'ok' ? 12 : kind === 'tap' ? 6 : kind === 'bad' ? [30, 40, 30] : [20, 30, 20, 30, 60]
  try { navigator.vibrate(pattern) } catch { /* not allowed here */ }
}

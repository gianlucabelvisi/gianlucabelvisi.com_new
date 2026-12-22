/**
 * What a phone needs before it lets a game be heard. Shared by the games with synthesised sound.
 *
 * - iPhones treat Web Audio like a ringtone: with the silent switch on, nothing is heard. Asking for "playback"
 *   makes it behave like a music app. With the music off we ask for "ambient" instead, so the effects
 *   don't stop whatever the player is listening to.
 * - Touch screens only allow sound from the end of a tap (touchend, click), not from its start (pointerdown).
 * - A call or another app leaves the audio "interrupted" (Safari only), which needs waking up like "suspended" does.
 */
export function claimSpeaker(music: boolean) {
  if (typeof navigator === 'undefined') return
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
  if (!session) return
  try { session.type = music ? 'playback' : 'ambient' } catch { /* older Safari */ }
}

/** Start or restart the audio, whatever stopped it */
export function wake(ctx: AudioContext) {
  if (ctx.state === 'running' || ctx.state === 'closed' || document.hidden) return
  ctx.resume().catch(() => { /* not allowed yet: the next tap tries again */ })
}

/** For the life of the page: wake the audio on any tap, and be quiet while the page is in the background */
export function keepAwake(ctx: AudioContext) {
  const tap = () => wake(ctx)
  for (const type of ['touchend', 'pointerup', 'click', 'keydown']) window.addEventListener(type, tap, { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) wake(ctx)
    else if (ctx.state === 'running') ctx.suspend().catch(() => { /* already stopped */ })
  })
}

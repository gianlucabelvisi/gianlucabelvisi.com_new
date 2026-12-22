import { useCallback, useEffect, useRef, useState } from 'react'
import { FiSquare, FiVolume2 } from 'react-icons/fi'
import { setSpeaking } from '../../lib/avanti/audio'
import type { Lang } from '../../lib/avanti/course'
import { clipUrl, sayable, spoken } from '../../lib/avanti/voice'
import styles from './Avanti.module.css'

const listen = { en: 'Listen', ru: 'Слушать', es: 'Escuchar', fr: 'Écouter' }
const slowly = { en: 'Listen slowly', ru: 'Слушать медленно', es: 'Escuchar despacio', fr: 'Écouter lentement' }
const stop = { en: 'Stop', ru: 'Остановить', es: 'Parar', fr: 'Arrêter' }
const unavailable = { en: 'No sound', ru: 'Нет звука', es: 'Sin sonido', fr: 'Pas de son' }

const SLOW = 0.72

/** One player for the whole game: starting a line stops the one before it */
let audio: HTMLAudioElement | undefined
let cancelCurrent: (() => void) | undefined

/** Apple's novelty and "Eloquence" voices: they claim Italian but gabble, whatever rate they're given */
const NOVELTY = /\b(eddy|flo|grandma|grandpa|nonna|nonno|reed|rocko|sandy|shelley)\b/i

/** Only for a line without a clip: the device's own voice, if it has a decent Italian one. Never another language's voice. */
function deviceVoice(text: string, slow: boolean, onEnd: () => void, onFail: () => void): () => void {
  const synth = window.speechSynthesis
  if (!synth || !window.SpeechSynthesisUtterance) { onFail(); return () => {} }
  let stopped = false, started = false
  const start = () => {
    if (stopped || started) return
    const italian = synth.getVoices().filter(v => /^it([-_]|$)/i.test(v.lang) && !NOVELTY.test(v.name))
    const voice = italian.find(v => /enhanced|premium|natural|google|siri/i.test(v.name)) ?? italian[0]
    if (!voice) return
    started = true
    const u = new SpeechSynthesisUtterance(spoken(text))
    u.voice = voice; u.lang = voice.lang; u.rate = slow ? 0.65 : 0.85
    u.onend = onEnd
    u.onerror = () => { if (!stopped) onFail() }
    synth.speak(u)
  }
  // the list of voices arrives late in some browsers: wait a moment for it instead of letting a default voice speak
  start()
  synth.addEventListener?.('voiceschanged', start)
  const timer = setTimeout(() => { start(); if (!started && !stopped) onFail() }, 1500)
  return () => { stopped = true; clearTimeout(timer); synth.removeEventListener?.('voiceschanged', start); synth.cancel() }
}

/** Play an Italian line. Returns how to stop it; `onDone(false)` means there was no sound to play. */
function say(text: string, slow: boolean, onDone: (ok: boolean) => void): () => void {
  cancelCurrent?.()
  const a = (audio ??= new Audio())
  let over = false, stopDevice = () => {}
  const finish = (ok: boolean) => {
    if (over) return
    over = true
    a.onended = a.onerror = null
    if (cancelCurrent === cancel) cancelCurrent = undefined
    stopDevice()
    setSpeaking(false)
    onDone(ok)
  }
  const cancel = () => { a.pause(); finish(true) }
  const fallback = () => { if (!over) stopDevice = deviceVoice(text, slow, () => finish(true), () => finish(false)) }
  cancelCurrent = cancel
  setSpeaking(true)
  a.onended = () => finish(true)
  a.onerror = fallback
  a.src = clipUrl(text)
  a.preservesPitch = true
  a.defaultPlaybackRate = a.playbackRate = slow ? SLOW : 1
  a.play().catch((e: unknown) => {
    // no clip or a broken one is reported through onerror; a refused autoplay just stays quiet
    if (e instanceof DOMException && e.name === 'NotAllowedError') finish(true)
  })
  return cancel
}

/** Playing state for one line; every second play in a row is slow */
export function useVoice(text: string) {
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const [slowNext, setSlowNext] = useState(false)
  const stopOwn = useRef<() => void>(undefined)
  const toggle = useCallback(() => {
    if (stopOwn.current) { stopOwn.current(); return }
    setFailed(false); setPlaying(true)
    stopOwn.current = say(text, slowNext, ok => { stopOwn.current = undefined; setPlaying(false); setFailed(!ok) })
    setSlowNext(s => !s)
  }, [text, slowNext])
  useEffect(() => {
    const hide = () => { if (document.hidden) stopOwn.current?.() }
    document.addEventListener('visibilitychange', hide)
    return () => { document.removeEventListener('visibilitychange', hide); stopOwn.current?.() }
  }, [])
  return { playing, failed, slowNext, toggle }
}

/** The loudspeaker beside an Italian line: tap to hear it, tap again to hear it slowly */
export function Listen({ text, lang, big }: { text: string; lang: Lang; big?: boolean }) {
  const { playing, failed, slowNext, toggle } = useVoice(text)
  if (!sayable(text)) return null
  return (
    <button type="button" className={styles.listen} data-big={big || undefined} aria-pressed={playing} onClick={toggle}
      aria-label={`${playing ? stop[lang] : slowNext ? slowly[lang] : listen[lang]} · ${spoken(text)}`}>
      {playing ? <FiSquare /> : <FiVolume2 />}
      {!playing && slowNext && !failed && <small aria-hidden="true">🐢</small>}
      {failed && <small role="status">{unavailable[lang]}</small>}
    </button>
  )
}

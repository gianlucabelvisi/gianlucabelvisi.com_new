import { useEffect, useRef, useState } from 'react'
import { FiSquare, FiVolume2 } from 'react-icons/fi'
import { setSpeaking } from '../../lib/avanti/audio'
import type { Lang } from '../../lib/avanti/course'
import styles from './Avanti.module.css'

const listen = { en: 'Listen', ru: 'Слушать', es: 'Escuchar', fr: 'Écouter' }
const stop = { en: 'Stop', ru: 'Остановить', es: 'Parar', fr: 'Arrêter' }
const unavailable = { en: 'Italian voice unavailable', ru: 'Итальянский голос недоступен', es: 'Voz italiana no disponible', fr: 'Voix italienne indisponible' }

let cancelCurrent: (() => void) | undefined

export function Listen({ text, lang }: { text: string; lang: Lang }) {
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const own = useRef<() => void>(undefined)
  useEffect(() => {
    const hide = () => { if (document.hidden) own.current?.() }
    document.addEventListener('visibilitychange', hide)
    return () => { document.removeEventListener('visibilitychange', hide); own.current?.() }
  }, [])

  const words = text.replace(/<[^>]*>/g, '').replace(/\s*\/\s*/g, ', ').trim()
  if (!/[a-zàèéìòù0-9]/i.test(words) || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return null
  const play = () => {
    if (own.current) return own.current()
    cancelCurrent?.()
    const synth = window.speechSynthesis
    const voice = new SpeechSynthesisUtterance(words)
    voice.lang = 'it-IT'
    voice.rate = 0.85
    const italian = synth.getVoices().find(v => /^it[-_]IT$/i.test(v.lang))
    if (italian) voice.voice = italian
    const finish = () => {
      if (own.current !== cancel) return
      own.current = cancelCurrent = undefined
      setPlaying(false)
      setSpeaking(false)
    }
    const cancel = () => { finish(); synth.cancel() }
    own.current = cancelCurrent = cancel
    voice.onend = finish
    voice.onerror = () => { if (own.current === cancel) setFailed(true); finish() }
    setPlaying(true)
    setFailed(false)
    setSpeaking(true)
    synth.speak(voice)
  }
  return <button type="button" className={styles.listen} aria-label={`${playing ? stop[lang] : listen[lang]} · ${words}`} aria-pressed={playing} onClick={play}>
    {playing ? <FiSquare /> : <FiVolume2 />}
    {failed && <small role="status">{unavailable[lang]}</small>}
  </button>
}

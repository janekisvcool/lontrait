import { useCallback, useEffect, useRef, useState } from 'react'
import { PREVIEW, stopSpeaking } from '../lib/speech'
import { Button, Icon } from './kit'

/** Nagranie zostaje tylko w pamięci i znika razem z krokiem. */
export function Recorder() {
  const [mode, setMode] = useState<'idle' | 'asking' | 'recording' | 'done'>('idle')
  const [error, setError] = useState('')
  const rec = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const url = useRef('')
  const audio = useRef<HTMLAudioElement | null>(null)
  const alive = useRef(true)

  const release = useCallback(() => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null }, [])
  const forget = useCallback(() => { audio.current?.pause(); if (url.current) URL.revokeObjectURL(url.current); url.current = '' }, [])
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false; if (rec.current?.state === 'recording') rec.current.stop(); release(); forget() }
  }, [release, forget])

  if (PREVIEW) return <p className="text-soft">Nagrywanie własnego głosu zadziała po instalacji aplikacji. Na razie powiedz to na głos.</p>
  if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices) return <p className="text-soft">Ta przeglądarka nie nagrywa dźwięku. Powiedz to na głos i idź dalej.</p>

  async function start() {
    setError(''); setMode('asking'); stopSpeaking(); forget()
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!alive.current) { s.getTracks().forEach((t) => t.stop()); return }
      stream.current = s
      const r = new MediaRecorder(s), parts: Blob[] = []
      rec.current = r
      r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data) }
      r.onstop = () => {
        release()
        if (!alive.current) return
        url.current = URL.createObjectURL(new Blob(parts, { type: r.mimeType }))
        setMode('done')
      }
      r.start()
      setMode('recording')
      setTimeout(() => { if (r.state === 'recording') r.stop() }, 20_000)
    } catch {
      release()
      if (!alive.current) return
      setMode('idle')
      setError('Nie mam dostępu do mikrofonu. Możesz go włączyć w ustawieniach albo po prostu powiedzieć to na głos.')
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {mode === 'recording'
          ? <Button onClick={() => rec.current?.stop()}><Icon name="stop" />Zatrzymaj</Button>
          : <Button kind="plain" disabled={mode === 'asking'} onClick={() => void start()}><Icon name="mic" />{mode === 'done' ? 'Nagraj jeszcze raz' : 'Nagraj się'}</Button>}
        {mode === 'done' && <Button kind="plain" onClick={() => { stopSpeaking(); audio.current?.pause(); audio.current = new Audio(url.current); void audio.current.play().catch(() => setError('Nie udało się odtworzyć nagrania.')) }}><Icon name="play" />Odsłuchaj siebie</Button>}
      </div>
      <p aria-live="polite" className={error ? 'text-bad' : 'text-soft'}>{error || (mode === 'recording' ? 'Nagrywam. Mów teraz.' : '')}</p>
    </div>
  )
}

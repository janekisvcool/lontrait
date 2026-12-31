import { useCallback, useEffect, useRef, useState } from 'react'
import type { Speaker } from '../content/spoken'
import { speak, stopSpeaking } from '../lib/audio'
import { assessRecording, warmUp } from '../lib/pron'
import type { Assessment, Level } from '../lib/pron/assess'
import { actions } from '../lib/store'
import { Button, Icon } from './kit'
import { It } from './text'

type Mode = 'idle' | 'asking' | 'recording' | 'checking' | 'done'
const LOOK: Record<Level, string> = { good: '', fair: 'text-warn underline decoration-2 underline-offset-4', bad: 'text-bad underline decoration-wavy decoration-2 underline-offset-4' }

/** Zdanie z zaznaczonymi miejscami do poprawy. */
function Marked({ words }: { words: Assessment['words'] }) {
  return <p className="text-3xl leading-snug">{words.map((w, i) => {
    let at = 0
    return <span key={i}><It>{w.marks.map((m, j) => { const before = w.text.slice(at, m.from); at = m.to; return <span key={j}>{before}<span className={LOOK[m.level]}>{w.text.slice(m.from, m.to)}</span></span> })}{w.text.slice(at)}</It>{' '}</span>
  })}</p>
}

const verdict = (score: number) => (score >= 93 ? 'Świetna wymowa' : score >= 78 ? 'Dobrze, zostały szczegóły' : 'Warto powtórzyć')

/**
 * Nagranie i ocena wymowy. To pomoc, a nie bramka: niczego nie zalicza ani nie blokuje.
 * Nagranie zostaje tylko w pamięci i znika razem z krokiem.
 */
export function Pronounce({ text, also = [], speaker = 'ona', onResult }: { text: string; /** Inne uznawane wersje. */ also?: string[]; speaker?: Speaker; onResult?: () => void }) {
  const [mode, setMode] = useState<Mode>('idle')
  const [result, setResult] = useState<Assessment | 'cisza' | null>(null)
  const [error, setError] = useState('')
  const rec = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const url = useRef('')
  const mine = useRef<HTMLAudioElement | null>(null)
  const alive = useRef(true)

  const release = useCallback(() => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null }, [])
  const forget = useCallback(() => { mine.current?.pause(); if (url.current) URL.revokeObjectURL(url.current); url.current = '' }, [])
  useEffect(() => {
    alive.current = true
    warmUp()
    return () => { alive.current = false; if (rec.current?.state === 'recording') rec.current.stop(); release(); forget() }
  }, [release, forget])

  if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices) return <p className="text-soft">Ta przeglądarka nie nagrywa dźwięku. Powiedz to na głos i idź dalej.</p>

  async function check(blob: Blob) {
    const r = await assessRecording(blob, [text, ...also])
    if (!alive.current) return
    setResult(r); setMode('done')
    if (!r) setError('Nie udało się ocenić wymowy. Przy pierwszym użyciu potrzebny jest internet. Nagrania możesz posłuchać.')
    else if (r !== 'cisza' && r.heard) actions.addSounds(r.sounds)
    onResult?.()
  }
  async function start() {
    setError(''); setResult(null); setMode('asking'); stopSpeaking(); forget()
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } })
      if (!alive.current) { s.getTracks().forEach((t) => t.stop()); return }
      stream.current = s
      const r = new MediaRecorder(s), parts: Blob[] = []
      rec.current = r
      r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data) }
      r.onstop = () => {
        release()
        if (!alive.current) return
        const blob = new Blob(parts, { type: r.mimeType })
        url.current = URL.createObjectURL(blob)
        setMode('checking')
        void check(blob)
      }
      r.start()
      setMode('recording')
      setTimeout(() => { if (r.state === 'recording') r.stop() }, 15_000)
    } catch {
      release()
      if (!alive.current) return
      setMode('idle')
      setError('Nie mam dostępu do mikrofonu. Możesz go włączyć w ustawieniach albo po prostu powiedzieć to na głos.')
    }
  }
  const play = () => { stopSpeaking(); mine.current?.pause(); mine.current = new Audio(url.current); void mine.current.play().catch(() => setError('Nie udało się odtworzyć nagrania.')) }

  if (mode === 'recording') return <Button className="w-full" onClick={() => rec.current?.stop()}><span className="pulse size-3 rounded-full bg-main-ink" />Mów teraz. Stuknij, gdy skończysz</Button>
  if (mode === 'checking') return <p role="status" className="py-3 text-soft">Sprawdzam wymowę…</p>
  return (
    <div className="space-y-4">
      {mode !== 'done' && <Button kind="plain" className="w-full" disabled={mode === 'asking'} onClick={() => void start()}><Icon name="mic" />Nagraj się i sprawdź wymowę</Button>}
      {mode === 'done' && (
        <div data-wymowa className="rise space-y-4 border-y border-line py-5">
          {result === 'cisza' && <p>Prawie nic nie słychać. Spróbuj jeszcze raz, bliżej telefonu.</p>}
          {result && result !== 'cisza' && !result.heard && <p>To brzmi jak inne zdanie. Posłuchaj lektora i spróbuj jeszcze raz.</p>}
          {result && result !== 'cisza' && result.heard && <>
            <div className="flex items-baseline justify-between gap-4"><p className="font-semibold">{verdict(result.score)}</p><p className="text-4xl leading-none font-semibold tabular-nums"><span className="sr-only">Wynik: </span>{result.score}<span className="text-lg font-normal text-soft"> / 100</span></p></div>
            <Marked words={result.words} />
            {result.tips.length === 0 && result.words.some((w) => w.marks.some((m) => m.level !== 'good')) && <p>Zaznaczone miejsce brzmi trochę inaczej niż u Włochów. Porównaj z lektorem.</p>}
            {result.tips.length > 0 && <ul className="space-y-3">{result.tips.map((t) => <li key={t.word + t.sound}><It className="text-xl font-semibold">{t.word}</It><br />{t.text}</li>)}</ul>}
          </>}
          <div className="flex flex-wrap gap-3">
            <Button kind="soft" onClick={() => void start()}><Icon name="mic" />Jeszcze raz</Button>
            <Button kind="plain" onClick={play}><Icon name="play" size={20} />Ty</Button>
            <Button kind="plain" onClick={() => void speak(text, { speaker })}><Icon name="sound" size={20} />Lektor</Button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-soft">{error}</p>}
    </div>
  )
}

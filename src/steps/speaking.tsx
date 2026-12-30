import { useEffect, useRef, useState } from 'react'
import type { Lesson, Phrase } from '../content/schema'
import { checkAnswer } from '../lib/check'
import { canRecognize, recognize, speak, stopSpeaking } from '../lib/speech'
import { Button, Icon, Listen } from '../ui/kit'
import { Recorder } from '../ui/recorder'
import { It } from '../ui/text'
import type { StepProps } from './types'

export function Repeat({ phrase, onDone }: { phrase: Phrase } & StepProps) {
  useEffect(() => speak(phrase.it[0]!), [phrase])
  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold text-soft">Posłuchaj i powtórz na głos</h2>
      <div><p className="text-4xl leading-tight font-semibold"><It>{phrase.it[0]}</It></p><p className="mt-2 text-soft">{phrase.pron}</p></div>
      <p className="text-xl">{phrase.pl}</p>
      <Listen text={phrase.it[0]!} />
      <Recorder />
      <Button data-next className="w-full" onClick={() => onDone('ok')}>Powtórzone, dalej</Button>
    </div>
  )
}

/** Dodatek. Wynik niczego nie zalicza ani nie blokuje. */
function Recognize({ phrase }: { phrase: Phrase }) {
  const [state, setState] = useState<'idle' | 'on' | { heard: string | null }>('idle')
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])
  if (!canRecognize()) return null
  const heard = typeof state === 'object' ? state.heard : undefined
  return (
    <div className="space-y-2">
      <button type="button" disabled={state === 'on'} className="min-h-11 font-semibold text-main" onClick={() => { stopSpeaking(); setState('on'); stop.current = recognize((h) => setState({ heard: h })) }}>{state === 'on' ? 'Słucham…' : 'Sprawdź, co usłyszy telefon (dodatek)'}</button>
      {heard === null && <p className="text-soft">Nic nie rozpoznano. To nie szkodzi, oceń się samodzielnie.</p>}
      {heard && <p>Usłyszano: <It className="font-semibold">{heard}</It>{checkAnswer(heard, phrase.it).verdict !== 'wrong' ? '. Zgadza się.' : '. Rozpoznawanie bywa niedokładne.'}</p>}
    </div>
  )
}

export function Say({ phrase, onDone }: { phrase: Phrase } & StepProps) {
  const [shown, setShown] = useState(false)
  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold text-soft">Powiedz na głos po włosku</h2>
      <p className="text-4xl leading-tight font-semibold">{phrase.pl}</p>
      <Recorder />
      <Recognize phrase={phrase} />
      {!shown ? <Button data-next className="w-full" onClick={() => { setShown(true); speak(phrase.it[0]!) }}>Pokaż odpowiedź</Button>
        : <div className="rise space-y-4 rounded-3xl bg-tint p-5">
            <div className="flex items-center justify-between gap-3"><div><p className="text-2xl"><It>{phrase.it[0]}</It></p><p className="text-soft">{phrase.pron}</p></div><Listen compact text={phrase.it[0]!} /></div>
            {phrase.it.length > 1 && <p>Dobrze też: {phrase.it.slice(1).map((x, i) => <span key={x}>{i > 0 && ', '}<It>{x}</It></span>)}</p>}
            <p className="font-semibold">Jak poszło?</p>
            <div className="grid grid-cols-2 gap-3"><Button kind="plain" onClick={() => onDone('wrong')}>Jeszcze raz</Button><Button data-next onClick={() => onDone('ok')}>Udało się</Button></div>
          </div>}
    </div>
  )
}

export function Dialogue({ lesson, onDone }: { lesson: Lesson } & StepProps) {
  const { title, scene, lines } = lesson.dialogue
  const [at, setAt] = useState(0)
  const [shown, setShown] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const line = lines[at]
  useEffect(() => { if (line && !line.ty) speak(line.it) }, [line])
  useEffect(() => { if (at > 0) end.current?.scrollIntoView({ block: 'end' }) }, [at, shown])
  const next = () => { setShown(false); setAt(at + 1) }
  const past = lines.slice(0, at + (line && (!line.ty || shown) ? 1 : 0))
  return (
    <div className="space-y-5">
      <div><h2 className="text-lg font-semibold text-soft">Dialog</h2><p className="text-3xl leading-tight font-bold">{title}</p><p className="mt-1 text-soft">{scene}</p></div>
      <ol className="space-y-3">
        {past.map((l, i) => (
          <li key={i} className={`rise flex max-w-[92%] items-center gap-3 rounded-3xl px-5 py-3.5 ${l.ty ? 'ml-auto w-fit bg-tint' : 'w-fit bg-card'}`}>
            <div><p className="text-sm text-soft">{l.ty ? 'Ty' : <It>{l.who}</It>}</p><p className="text-xl"><It>{l.it}</It></p><p className="text-soft">{l.pl}</p></div>
            <Listen compact text={l.it} />
          </li>
        ))}
      </ol>
      {line?.ty && !shown && <div className="rise space-y-4 rounded-3xl border-2 border-dashed border-line p-5"><p className="text-soft">Twoja kolej. Powiedz na głos:</p><p className="text-2xl font-semibold">{line.pl}</p>
        <Button data-next className="w-full" onClick={() => { setShown(true); speak(line.it) }}>Pokaż po włosku</Button></div>}
      {line && (!line.ty || shown) && <Button data-next className="w-full" onClick={next}>{at === lines.length - 1 ? 'Koniec dialogu' : 'Dalej'}</Button>}
      {!line && <div className="grid gap-3"><Button kind="plain" onClick={() => { setAt(0); setShown(false) }}>Powtórz dialog</Button><Button data-next onClick={() => onDone('ok')}><Icon name="check" />Gotowe</Button></div>}
      <div ref={end} />
    </div>
  )
}

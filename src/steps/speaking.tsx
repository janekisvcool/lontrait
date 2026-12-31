import { useEffect, useRef, useState } from 'react'
import type { Lesson, Phrase } from '../content/schema'
import { speakerOf } from '../content/spoken'
import { preload, speak } from '../lib/audio'
import { Button, Icon, Listen } from '../ui/kit'
import { Pronounce } from '../ui/pronounce'
import { It } from '../ui/text'
import type { StepProps } from './types'

export function Repeat({ phrase, onDone }: { phrase: Phrase } & StepProps) {
  useEffect(() => void speak(phrase.it[0]!), [phrase])
  return (
    <div className="space-y-7">
      <h2 className="text-soft">Posłuchaj i powtórz na głos</h2>
      <div><p className="text-[clamp(2.25rem,10vw,3rem)] leading-[1.1] break-words font-medium tracking-tight"><It>{phrase.it[0]}</It></p><p className="mt-3 text-soft">{phrase.pron}</p></div>
      <p className="text-xl">{phrase.pl}</p>
      <Listen text={phrase.it[0]!} />
      <Pronounce text={phrase.it[0]!} />
      <Button data-next className="w-full" onClick={() => onDone('ok')}>Dalej</Button>
    </div>
  )
}

export function Say({ phrase, onDone }: { phrase: Phrase } & StepProps) {
  const [shown, setShown] = useState(false)
  useEffect(() => preload(phrase.it[0]!), [phrase])
  return (
    <div className="space-y-7">
      <h2 className="text-soft">Powiedz na głos po włosku</h2>
      <p className="text-4xl leading-tight font-medium tracking-tight">{phrase.pl}</p>
      <Pronounce text={phrase.it[0]!} also={phrase.it.slice(1)} onResult={() => setShown(true)} />
      {!shown ? <Button data-next className="w-full" onClick={() => { setShown(true); void speak(phrase.it[0]!) }}>Pokaż odpowiedź</Button>
        : <div className="rise space-y-5">
            <div className="flex items-center justify-between gap-3"><div><p className="text-3xl leading-snug"><It>{phrase.it[0]}</It></p><p className="text-soft">{phrase.pron}</p></div><Listen compact text={phrase.it[0]!} /></div>
            {phrase.it.length > 1 && <p>Dobrze też: {phrase.it.slice(1).map((x, i) => <span key={x}>{i > 0 && ', '}<It>{x}</It></span>)}</p>}
            <p className="text-soft">Udało się powiedzieć to z pamięci?</p>
            <div className="grid grid-cols-2 gap-3"><Button kind="plain" onClick={() => onDone('wrong')}>Jeszcze nie</Button><Button data-next onClick={() => onDone('ok')}>Tak</Button></div>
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
  useEffect(() => { lines.forEach((l) => preload(l.it, speakerOf(l))) }, [lines])
  useEffect(() => { if (line && !line.ty) void speak(line.it, { speaker: speakerOf(line) }) }, [line])
  useEffect(() => { if (at > 0) end.current?.scrollIntoView({ block: 'end' }) }, [at, shown])
  const next = () => { setShown(false); setAt(at + 1) }
  const past = lines.slice(0, at + (line && (!line.ty || shown) ? 1 : 0))
  return (
    <div className="space-y-6">
      <div><h2 className="text-soft">Dialog</h2><p className="text-3xl leading-tight font-semibold tracking-tight">{title}</p><p className="mt-1 text-soft">{scene}</p></div>
      <ol className="space-y-5">
        {past.map((l, i) => (
          <li key={i} className={`rise flex items-start justify-between gap-3 ${l.ty ? 'border-l-2 border-main pl-4' : ''}`}>
            <div><p className="text-sm text-soft">{l.ty ? 'Ty' : <It>{l.who}</It>}</p><p className="text-2xl leading-snug"><It>{l.it}</It></p><p className="text-soft">{l.pl}</p></div>
            <Listen compact text={l.it} speaker={speakerOf(l)} />
          </li>
        ))}
      </ol>
      {line?.ty && !shown && <div key={at} className="rise space-y-5 border-l-2 border-main pl-4"><div><p className="text-soft">Twoja kolej. Powiedz na głos:</p><p className="text-2xl font-medium">{line.pl}</p></div>
        <Button data-next className="w-full" onClick={() => { setShown(true); void speak(line.it, { speaker: 'ja' }) }}>Pokaż po włosku</Button></div>}
      {line?.ty && shown && <Pronounce key={`w${at}`} text={line.it} speaker="ja" />}
      {line && (!line.ty || shown) && <Button data-next className="w-full" onClick={next}>{at === lines.length - 1 ? 'Koniec dialogu' : 'Dalej'}</Button>}
      {!line && <div className="grid gap-3"><Button kind="plain" onClick={() => { setAt(0); setShown(false) }}>Powtórz dialog</Button><Button data-next onClick={() => onDone('ok')}><Icon name="check" />Gotowe</Button></div>}
      <div ref={end} />
    </div>
  )
}

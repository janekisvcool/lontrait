import { useEffect, useRef, useState } from 'react'
import type { Reading } from '../content/schema'
import { speak, stopSpeaking, useAudio } from '../lib/audio'
import { Feedback } from '../ui/answer'
import { Button, Icon, Listen } from '../ui/kit'
import { It } from '../ui/text'
import { Options } from './Options'
import type { StepProps } from './types'

/** Tekst z nagraniem. Tłumaczenie fragmentu pojawia się po stuknięciu. */
export function ReadingText({ reading }: { reading: Reading }) {
  const [open, setOpen] = useState<Set<number>>(new Set())
  const [all, setAll] = useState(false)
  const { playing } = useAudio()
  const run = useRef(0)
  useEffect(() => () => { run.current++; stopSpeaking() }, [])
  async function playAll() {
    const mine = ++run.current
    setAll(true)
    for (const p of reading.parts) { if (mine !== run.current) return; await speak(p.it) }
    if (mine === run.current) setAll(false)
  }
  const stop = () => { run.current++; setAll(false); stopSpeaking() }
  return (
    <div className="space-y-6">
      <Button kind="soft" onClick={() => (all ? stop() : void playAll())}><Icon name={all ? 'stop' : 'sound'} />{all ? 'Zatrzymaj' : 'Posłuchaj całości'}</Button>
      <div className="space-y-5">
        {reading.parts.map((p, i) => (
          <div key={i} className="flex items-start justify-between gap-2">
            <button type="button" aria-expanded={open.has(i)} onClick={() => setOpen((o) => { const n = new Set(o); if (!n.delete(i)) n.add(i); return n })} className="text-left">
              <span className={`text-[1.4rem] leading-[1.55] ${playing === p.it ? 'text-main' : ''}`}><It>{p.it}</It></span>
              {open.has(i) && <span className="mt-1 block text-soft">{p.pl}</span>}
            </button>
            <span onClickCapture={() => { run.current++; setAll(false) }}><Listen compact text={p.it} /></span>
          </div>
        ))}
      </div>
      <p className="text-soft">Stuknij fragment, żeby zobaczyć tłumaczenie.</p>
    </div>
  )
}

export function TextStep({ reading, italian, onDone }: { reading: Reading; italian: boolean } & StepProps) {
  const [at, setAt] = useState(-1)
  const [picked, setPicked] = useState<number | null>(null)
  const [wrong, setWrong] = useState(0)
  const q = reading.questions[at]
  const next = () => { if (at + 1 < reading.questions.length) { setPicked(null); setAt(at + 1) } else onDone(wrong > 1 ? 'wrong' : 'ok') }
  return (
    <div className="space-y-6">
      <div><h2 className="text-soft">Tekst</h2><p className="text-4xl leading-tight font-medium"><It>{reading.title}</It></p></div>
      {at < 0 ? <><ReadingText reading={reading} /><Button data-next className="w-full" onClick={next}>Przejdź do pytań</Button></>
        : q && <div key={q.id} className="rise space-y-6">
            <p className="text-soft">Pytanie {at + 1} z {reading.questions.length}</p>
            <p className="text-2xl leading-snug font-medium">{italian ? <It>{q.q}</It> : q.q}</p>
            <Options id={q.id} options={q.options} answer={q.answer} lang={italian ? 'it' : 'pl'} picked={picked} onPick={(i) => { setPicked(i); if (i !== q.answer) setWrong(wrong + 1) }} />
            {picked === null ? <details className="border-t border-line py-4"><summary className="cursor-pointer font-semibold text-main">Wróć do tekstu</summary><div className="pt-5"><ReadingText reading={reading} /></div></details>
              : <Feedback verdict={picked === q.answer ? 'ok' : 'wrong'} why={q.why} onNext={next} />}
          </div>}
    </div>
  )
}

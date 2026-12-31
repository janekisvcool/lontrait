import { useEffect, useMemo, useState } from 'react'
import { lessonOf } from '../content'
import type { Exercise, Lesson } from '../content/schema'
import type { CheckResult } from '../lib/check'
import { exerciseAudio, fill } from '../content/spoken'
import { preload, speak, useAudio } from '../lib/audio'
import { AnswerInput, Feedback } from '../ui/answer'
import { Button, Listen } from '../ui/kit'
import { It, Rich } from '../ui/text'
import { Options, shuffled } from './Options'
import type { StepProps } from './types'
import { check } from './words'

export function Rule({ lesson }: { lesson: Lesson }) {
  return (
    <div className="space-y-7">
      {lesson.grammar.points.map((p) => (
        <section key={p.text} className="space-y-3">
          <p className="text-lg"><Rich>{p.text}</Rich></p>
          {p.table && <dl className="divide-y divide-line border-y border-line">
            {p.table.map(([it, pl]) => <div key={it} className="grid grid-cols-2 items-baseline gap-3 py-2.5"><dt className="min-w-0 text-xl leading-snug break-words"><It>{it}</It></dt><dd className="min-w-0 text-soft break-words">{pl}</dd></div>)}
          </dl>}
          {p.examples?.map((e) => <div key={e.it} className="flex items-center justify-between gap-3 border-l-2 border-main pl-4">
            <div><p className="text-xl"><It>{e.it}</It></p><p className="text-soft">{e.pl}</p></div><Listen compact text={e.it} />
          </div>)}
        </section>
      ))}
    </div>
  )
}

export function GrammarStep({ lesson, onDone }: { lesson: Lesson } & StepProps) {
  return (
    <div className="space-y-7">
      <div><h2 className="text-soft">Gramatyka</h2><p className="text-3xl leading-tight font-semibold tracking-tight">{lesson.grammar.title}</p></div>
      <Rule lesson={lesson} />
      <Button data-next className="w-full" onClick={() => onDone('ok')}>Rozumiem, ćwiczę</Button>
    </div>
  )
}

const RuleHint = ({ id }: { id: string }) => {
  const lesson = lessonOf.get(id)!
  return <details className="border-t border-line py-4"><summary className="cursor-pointer font-semibold text-main">Zobacz zasadę: {lesson.grammar.title}</summary><div className="pt-4"><Rule lesson={lesson} /></div></details>
}

/** Zdanie z luką, po odpowiedzi uzupełnione. */
const Gap = ({ text, fill }: { text: string; fill?: string }) => {
  const [a, b] = text.split('___')
  return <p className="text-3xl leading-snug"><It>{a}<span className={`mx-1 inline-block min-w-16 border-b-2 text-center ${fill ? 'border-main font-semibold' : 'border-soft'}`}>{fill ?? '\u00a0'}</span>{b}</It></p>
}

export function ExerciseStep({ ex, onDone }: { ex: Exercise } & StepProps) {
  switch (ex.type) {
    case 'choice': return <Choice ex={ex} onDone={onDone} />
    case 'listen': return <ListenEx ex={ex} onDone={onDone} />
    case 'order': return <Order ex={ex} onDone={onDone} />
    default: return <Typed ex={ex} onDone={onDone} />
  }
}
type Of<T extends Exercise['type']> = Extract<Exercise, { type: T }>
const say = (ex: Exercise) => { const t = exerciseAudio(ex); if (t) void speak(t) }
const useReady = (ex: Exercise) => useEffect(() => { const t = exerciseAudio(ex); if (t) preload(t) }, [ex])

function Choice({ ex, onDone }: { ex: Of<'choice'> } & StepProps) {
  const [picked, setPicked] = useState<number | null>(null)
  useReady(ex)
  const good = ex.options[ex.answer]!
  const full = exerciseAudio(ex) ?? undefined
  const v = picked === ex.answer ? 'ok' : 'wrong'
  return (
    <div className="space-y-6">
      <h2 className="text-soft"><Rich>{ex.q}</Rich></h2>
      {ex.it && <Gap text={ex.it} fill={picked === null ? undefined : good} />}
      {ex.pl && <p className="text-lg text-soft">{ex.pl}</p>}
      <Options id={ex.id} options={ex.options} answer={ex.answer} lang={ex.optLang ?? 'it'} picked={picked} onPick={(i) => { setPicked(i); say(ex) }} />
      {picked === null ? <RuleHint id={ex.id} /> : <Feedback verdict={v} correct={full} pl={ex.pl} why={ex.why} onNext={() => onDone(v)} />}
    </div>
  )
}

function ListenEx({ ex, onDone }: { ex: Of<'listen'> } & StepProps) {
  const { failed } = useAudio()
  const [picked, setPicked] = useState<number | null>(null)
  useEffect(() => void speak(ex.it), [ex])
  const v = picked === ex.answer ? 'ok' : 'wrong'
  return (
    <div className="space-y-6">
      <h2 className="text-soft">Posłuchaj. Co to znaczy?</h2>
      <Listen text={ex.it} />
      {failed && <p className="text-3xl"><It>{ex.it}</It></p>}
      <Options id={ex.id} options={ex.options} answer={ex.answer} lang="pl" picked={picked} onPick={setPicked} />
      {picked !== null && <Feedback verdict={v} correct={ex.it} pl={ex.options[ex.answer]} why={ex.why} onNext={() => onDone(v)} />}
    </div>
  )
}

function Typed({ ex, onDone }: { ex: Of<'gap'> | Of<'translate'> | Of<'rewrite'> } & StepProps) {
  const [value, setValue] = useState('')
  const [result, setResult] = useState<CheckResult | null>(null)
  const gap = ex.type === 'gap'
  useReady(ex)
  const sentence = (a: string) => (gap && !ex.it.includes('→') ? fill(ex.it, a) : a)
  function submit(text: string) {
    if (result) return
    const r = check(text, ex.answers)
    setResult(text.trim() ? r : { ...r, messages: [] })
    say(ex)
  }
  return (
    <div className="space-y-6">
      <h2 className="text-soft">{gap ? 'Uzupełnij zdanie' : ex.type === 'rewrite' ? <Rich>{ex.q}</Rich> : 'Przetłumacz na włoski'}</h2>
      {gap ? <><Gap text={ex.it} fill={result?.correct} /><p className="text-lg text-soft">{ex.pl}{ex.hint && <> Podpowiedź: {ex.hint === 'rodzajnik' ? ex.hint : <It>{ex.hint}</It>}.</>}</p></>
        : ex.type === 'rewrite' ? <><p className="text-3xl leading-snug"><It>{ex.it}</It></p><p className="text-lg text-soft">Ma znaczyć: {ex.pl}</p></>
        : <p className="text-3xl leading-tight font-medium"><Rich>{ex.pl}</Rich></p>}
      <AnswerInput label="Odpowiedź po włosku" value={value} onChange={setValue} disabled={!!result} onEnter={() => value.trim() && submit(value)} />
      {result ? <Feedback verdict={result.verdict} correct={sentence(result.correct)} pl={ex.pl} messages={result.messages} why={ex.why} onNext={() => onDone(result.verdict)} />
        : <><div className="flex gap-3"><Button kind="plain" onClick={() => submit('')}>Nie wiem</Button><Button className="flex-1" disabled={!value.trim()} onClick={() => submit(value)}>Sprawdź</Button></div><RuleHint id={ex.id} /></>}
    </div>
  )
}

function Order({ ex, onDone }: { ex: Of<'order'> } & StepProps) {
  const [chosen, setChosen] = useState<number[]>([])
  const [result, setResult] = useState<CheckResult | null>(null)
  useReady(ex)
  const tiles = useMemo(() => {
    const o = shuffled(ex.words.length, ex.id)
    return o.every((x, i) => x === i) ? o.reverse() : o
  }, [ex])
  const tile = 'font-it min-h-12 rounded-xl border border-line px-4 py-2 text-2xl'
  function submit() {
    const r = check(chosen.map((i) => ex.words[i]).join(' '), ex.answers)
    setResult(r)
    say(ex)
  }
  return (
    <div className="space-y-6">
      <h2 className="text-soft">Ułóż zdanie</h2>
      <p className="text-3xl leading-tight font-medium">{ex.pl}</p>
      <div lang="it" aria-label="Twoje zdanie" role="group" className="flex min-h-17 flex-wrap items-center gap-2 border-b-2 border-line pb-2.5">
        {chosen.map((i) => <button key={i} type="button" disabled={!!result} onClick={() => setChosen(chosen.filter((x) => x !== i))} className={tile}>{ex.words[i]}</button>)}
      </div>
      <div lang="it" aria-label="Słowa do wyboru" role="group" className="flex flex-wrap gap-2">
        {tiles.map((i) => <button key={i} type="button" data-tile={i} disabled={chosen.includes(i) || !!result} onClick={() => setChosen([...chosen, i])} className={`${tile} disabled:opacity-25`}>{ex.words[i]}</button>)}
      </div>
      {result ? <Feedback verdict={result.verdict} correct={result.correct} pl={ex.pl} messages={result.messages} why={ex.why} onNext={() => onDone(result.verdict)} />
        : <><Button className="w-full" disabled={chosen.length !== ex.words.length} onClick={submit}>Sprawdź</Button><RuleHint id={ex.id} /></>}
    </div>
  )
}

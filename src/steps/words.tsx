import { useEffect, useMemo, useState } from 'react'
import { lessonOf, lessons } from '../content'
import type { Word } from '../content/schema'
import { checkAnswer, vocabulary, wordAnswers, type CheckResult } from '../lib/check'
import { preload, speak, useAudio } from '../lib/audio'
import { AnswerInput, Feedback } from '../ui/answer'
import { Button, Listen } from '../ui/kit'
import { It, Rich } from '../ui/text'
import { Options } from './Options'
import type { StepProps } from './types'

const lexicon = vocabulary(lessons.flatMap((l) => l.words.flatMap((w) => [...w.it, w.ex.it])))
export const check = (input: string, accepted: string[]) => checkAnswer(input, accepted, lexicon)

const gender = (w: Word) => (w.g ? `rodzaj ${w.g === 'm' ? 'męski' : 'żeński'}${w.plural ? ', liczba mnoga' : ''}` : '')

export function WordCard({ word }: { word: Word }) {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-[clamp(2.5rem,13vw,3.75rem)] leading-[1.05] font-medium tracking-tight break-words"><It>{word.it[0]}</It></p>
        <p className="mt-2 text-soft">{word.pron}</p>
      </div>
      <p className="text-2xl">{word.pl}{word.g && <span className="block text-base text-soft">{gender(word)}</span>}</p>
      <Listen text={word.it[0]!} />
      <div className="flex items-center justify-between gap-3 border-y border-line py-4">
        <div><p className="text-2xl leading-snug"><It>{word.ex.it}</It></p><p className="text-soft">{word.ex.pl}</p></div>
        <Listen compact text={word.ex.it} />
      </div>
      {word.note && <p className="text-soft"><Rich>{word.note}</Rich></p>}
    </div>
  )
}

export function NewWord({ word, onDone }: { word: Word } & StepProps) {
  useEffect(() => { void speak(word.it[0]!); preload(word.ex.it) }, [word])
  return (
    <div className="space-y-7">
      <h2 className="text-soft">Nowe słowo</h2>
      <WordCard word={word} />
      <Button autoFocus data-next className="w-full" onClick={() => onDone('ok')}>Zapamiętane, dalej</Button>
    </div>
  )
}

export function Recall({ word, onDone }: { word: Word } & StepProps) {
  useEffect(() => preload(word.it[0]!), [word])
  const [value, setValue] = useState('')
  const [result, setResult] = useState<CheckResult | null>(null)
  function submit(text: string) {
    if (result) return
    const r = check(text, wordAnswers(word))
    // Puste pole to po prostu „nie wiem”.
    setResult(text.trim() ? r : { ...r, messages: [] })
    void speak(word.it[0]!)
  }
  return (
    <div className="space-y-6">
      <h2 className="text-soft">Napisz po włosku</h2>
      <p className="text-4xl leading-tight font-semibold">{word.pl}{word.g && <span className="mt-1 block text-base font-normal text-soft">z rodzajnikiem{word.plural ? ', liczba mnoga' : ''}</span>}</p>
      <AnswerInput label="Odpowiedź po włosku" value={value} onChange={setValue} disabled={!!result} onEnter={() => value.trim() && submit(value)} />
      {result
        ? <Feedback verdict={result.verdict} correct={result.verdict === 'wrong' ? word.it[0]! : result.correct} pl={word.pl} messages={word.note ? [...result.messages, word.note] : result.messages} onNext={() => onDone(result.verdict)}>
            {result.verdict !== 'ok' && <p className="text-soft">Wymowa: {word.pron}{word.g ? ` · ${gender(word)}` : ''}</p>}
          </Feedback>
        : <div className="flex gap-3"><Button kind="plain" onClick={() => submit('')}>Nie wiem</Button><Button className="flex-1" disabled={!value.trim()} onClick={() => submit(value)}>Sprawdź</Button></div>}
    </div>
  )
}

/** Ze słuchu: jedno słowo i trzy znaczenia z tego samego tematu. */
export function Hear({ word, onDone }: { word: Word } & StepProps) {
  const { failed } = useAudio()
  const [picked, setPicked] = useState<number | null>(null)
  const options = useMemo(() => {
    const rest = lessonOf.get(word.id)!.words.filter((w) => w.id !== word.id && w.pl !== word.pl)
    const at = lessonOf.get(word.id)!.words.findIndex((w) => w.id === word.id)
    return [word.pl, rest[at % rest.length]!.pl, rest[(at + 4) % rest.length]!.pl]
  }, [word])
  useEffect(() => void speak(word.it[0]!), [word])
  return (
    <div className="space-y-6">
      <h2 className="text-soft">Co słyszysz?</h2>
      <Listen text={word.it[0]!} />
      {failed && <p className="text-4xl"><It>{word.it[0]}</It></p>}
      <Options id={word.id} options={options} answer={0} lang="pl" picked={picked} onPick={setPicked} />
      {picked !== null && <Feedback verdict={picked === 0 ? 'ok' : 'wrong'} correct={word.it[0]!} pl={word.pl} messages={word.note ? [word.note] : []} onNext={() => onDone(picked === 0 ? 'ok' : 'wrong')} />}
    </div>
  )
}

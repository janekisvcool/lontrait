import { exerciseById, lessonById, phraseById, wordById } from '../content'
import type { Step } from '../lib/state'
import { ExerciseStep, GrammarStep } from './grammar'
import { TextStep } from './reading'
import { Dialogue, Repeat, Say } from './speaking'
import type { StepProps } from './types'
import { Hear, NewWord, Recall } from './words'

/** Czy treść kroku nadal jest w lekcjach (mogła zniknąć po aktualizacji). */
export const stepExists = (s: Step) =>
  s.kind === 'text' ? !!lessonById.get(s.id)?.reading : (s.kind === 'newWord' || s.kind === 'recall' || s.kind === 'hear' ? wordById : s.kind === 'exercise' ? exerciseById : s.kind === 'grammar' || s.kind === 'dialogue' ? lessonById : phraseById).has(s.id)

export function StepView({ step, onDone }: { step: Step } & StepProps) {
  switch (step.kind) {
    case 'newWord': return <NewWord word={wordById.get(step.id)!} onDone={onDone} />
    case 'recall': return <Recall word={wordById.get(step.id)!} onDone={onDone} />
    case 'hear': return <Hear word={wordById.get(step.id)!} onDone={onDone} />
    case 'grammar': return <GrammarStep lesson={lessonById.get(step.id)!} onDone={onDone} />
    case 'exercise': return <ExerciseStep ex={exerciseById.get(step.id)!} onDone={onDone} />
    case 'repeat': return <Repeat phrase={phraseById.get(step.id)!} onDone={onDone} />
    case 'say': return <Say phrase={phraseById.get(step.id)!} onDone={onDone} />
    case 'text': { const l = lessonById.get(step.id)!; return <TextStep reading={l.reading!} italian={l.level === 'B2' || l.level === 'C1'} onDone={onDone} /> }
    case 'dialogue': return <Dialogue lesson={lessonById.get(step.id)!} onDone={onDone} />
  }
}

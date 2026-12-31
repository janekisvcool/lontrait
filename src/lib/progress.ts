import type { Verdict } from './check'
import { dayKey } from './dates'
import { addMistake, resolveMistake } from './mistakes'
import { pillarOf } from './session'
import { isDue, review } from './srs'
import type { AppState, Step } from './state'

const emptyDay = () => ({ sec: 0, v: 0, g: 0, s: 0, sessions: 0 })
/** Ile razy ten sam element może wrócić w jednej sesji. */
const MAX_RETRIES = 2

/** Zapisuje wynik kroku w postępach. Czysta funkcja: zwraca nowy stan. */
export function applyOutcome(st: AppState, step: Step, verdict: Verdict, now: number): AppState {
  const s: AppState = { ...st }
  const practice = 'retry' in step && step.retry || 'extra' in step && step.extra
  switch (step.kind) {
    case 'recall':
    case 'say':
      // Poza terminem nie ruszamy odstępów, żeby ćwiczenie „na zapas” ich nie zawyżało.
      if (!practice && (!s.cards[step.id] || isDue(s.cards[step.id], now))) s.cards = { ...s.cards, [step.id]: review(s.cards[step.id], verdict, now) }
      break
    case 'exercise': {
      const e = s.exercises[step.id] ?? { right: 0, wrong: 0, last: 0 }
      const bad = verdict === 'wrong'
      s.exercises = { ...s.exercises, [step.id]: { right: e.right + (bad ? 0 : 1), wrong: e.wrong + (bad ? 1 : 0), last: now } }
      s.mistakes = bad ? addMistake(s.mistakes, step.id, now) : resolveMistake(s.mistakes, step.id, now)
      break
    }
    case 'grammar': s.grammar = { ...s.grammar, [step.id]: s.grammar[step.id] ?? now }; break
    case 'repeat': s.spoken = { ...s.spoken, [step.id]: (s.spoken[step.id] ?? 0) + 1 }; break
    case 'dialogue': s.dialogues = { ...s.dialogues, [step.id]: now }; break
    case 'text': s.texts = { ...s.texts, [step.id]: now }; break
    case 'newWord': case 'hear': break
  }
  const key = dayKey(now), day = s.days[key] ?? emptyDay(), p = pillarOf(step)
  s.days = { ...s.days, [key]: { ...day, [p]: day[p] + 1 } }
  return s
}

/** Przechodzi do następnego kroku sesji. Błędna odpowiedź wraca kilka kroków później. */
export function advance(st: AppState, verdict: Verdict, now: number): AppState {
  const ses = st.session
  const step = ses?.steps[ses.index]
  if (!ses || !step) return st
  const s = applyOutcome(st, step, verdict, now)
  const steps = [...ses.steps]
  const graded = step.kind === 'recall' || step.kind === 'exercise' || step.kind === 'say'
  if (graded && verdict === 'wrong') {
    const again: Step = { kind: step.kind, id: step.id, retry: true }
    const tries = steps.slice(0, ses.index + 1).filter((x) => x.id === step.id && 'retry' in x && x.retry).length
    if (tries < MAX_RETRIES) steps.splice(Math.min(ses.index + 5, steps.length), 0, again)
  }
  const index = ses.index + 1
  s.session = { ...ses, steps, index, right: ses.right + (graded && verdict !== 'wrong' ? 1 : 0), wrong: ses.wrong + (graded && verdict === 'wrong' ? 1 : 0) }
  if (index >= steps.length) {
    const key = dayKey(now), day = s.days[key] ?? emptyDay()
    s.days = { ...s.days, [key]: { ...day, sessions: day.sessions + 1 } }
  }
  return s
}

export function addSeconds(st: AppState, sec: number, now: number): AppState {
  const key = dayKey(now), day = st.days[key] ?? emptyDay()
  return { ...st, days: { ...st.days, [key]: { ...day, sec: day.sec + sec } }, session: st.session && { ...st.session, sec: st.session.sec + sec } }
}

export function addSounds(st: AppState, sounds: { s: string; bad: boolean }[]): AppState {
  const all = { ...st.sounds }
  for (const x of sounds) {
    const o = all[x.s] ?? { n: 0, bad: 0 }
    // Starsze próby stopniowo tracą znaczenie, żeby było widać poprawę.
    const old = o.n >= 40 ? { n: Math.round(o.n / 2), bad: Math.round(o.bad / 2) } : o
    all[x.s] = { n: old.n + 1, bad: old.bad + (x.bad ? 1 : 0) }
  }
  return { ...st, sounds: all }
}

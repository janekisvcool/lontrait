import type { Lesson } from '../content/schema'
import { dayKey } from './dates'
import { dueMistakes } from './mistakes'
import { isDue } from './srs'
import type { AppState, Session, Step } from './state'

export type Pillar = 'v' | 'g' | 's'
export const pillarOf = (s: Step): Pillar =>
  s.kind === 'newWord' || s.kind === 'recall' || s.kind === 'hear' || s.kind === 'text' ? 'v' : s.kind === 'grammar' || s.kind === 'exercise' ? 'g' : 's'

/** Szacowany czas kroku w sekundach. */
export const SECONDS: Record<Step['kind'], number> = { newWord: 30, recall: 18, hear: 12, grammar: 90, exercise: 28, repeat: 35, say: 25, dialogue: 120, text: 150 }
/** Trzy równe filary po pięć minut. */
export const PILLAR_BUDGET = 300
const MAX_REVIEWS = 10
const MAX_NEW = 6

export const secondsOf = (steps: Step[]) => steps.reduce((a, s) => a + SECONDS[s.kind], 0)

export interface LessonProgress { words: number; exercises: number; speaking: number; total: number; done: boolean; started: boolean }

export function lessonProgress(st: AppState, l: Lesson): LessonProgress {
  const share = (n: number, of: number) => (of ? n / of : 1)
  const words = share(l.words.filter((w) => st.cards[w.id]).length + (l.reading && st.texts[l.id] ? 1 : 0), l.words.length + (l.reading ? 1 : 0))
  const exercises = share(l.exercises.filter((e) => (st.exercises[e.id]?.right ?? 0) > 0).length + (st.grammar[l.id] ? 1 : 0), l.exercises.length + 1)
  const speaking = share(l.phrases.filter((p) => st.cards[p.id]).length + (st.dialogues[l.id] ? 1 : 0), l.phrases.length + 1)
  const total = (words + exercises + speaking) / 3
  return { words, exercises, speaking, total, done: words === 1 && exercises === 1 && speaking === 1, started: total > 0 }
}

export const currentLesson = (st: AppState, lessons: Lesson[]) => lessons.find((l) => !lessonProgress(st, l).done)

export function buildSession(st: AppState, lessons: Lesson[], now: number): Step[] {
  const current = currentLesson(st, lessons)
  const seen = lessons.filter((l) => l === current || lessonProgress(st, l).started)
  const byDue = (a: { id: string }, b: { id: string }) => st.cards[a.id]!.due - st.cards[b.id]!.due

  // 1. Słownictwo: najpierw powtórki, potem nowe słowa z bieżącej lekcji.
  const vocab: Step[] = []
  const known = seen.flatMap((l) => l.words).filter((w) => st.cards[w.id]).sort(byDue)
  const due = known.filter((w) => isDue(st.cards[w.id], now)).slice(0, MAX_REVIEWS)
  for (const w of due) vocab.push({ kind: 'recall', id: w.id })
  const fresh = current?.words.filter((w) => !st.cards[w.id]) ?? []
  // Tekst przychodzi, gdy większość słów z lekcji już była.
  const met = current ? current.words.length - fresh.length : 0
  const reading: Step[] = current?.reading && !st.texts[current.id] && met >= current.words.length * 0.6 ? [{ kind: 'text', id: current.id }] : []
  const room = Math.floor((PILLAR_BUDGET - secondsOf([...vocab, ...reading])) / (SECONDS.newWord + SECONDS.recall))
  const today = fresh.slice(0, Math.min(MAX_NEW, Math.max(2, room)))
  for (let i = 0; i < today.length; i += 3) {
    const part = today.slice(i, i + 3)
    vocab.push(...part.map((w): Step => ({ kind: 'newWord', id: w.id })), ...part.map((w): Step => ({ kind: 'recall', id: w.id })))
  }
  vocab.push(...reading)
  for (const w of known.filter((x) => !due.includes(x))) {
    const step: Step = { kind: 'hear', id: w.id }
    if (secondsOf([...vocab, step]) > PILLAR_BUDGET) break
    vocab.push(step)
  }
  const introduced = new Set([...known, ...today].map((w) => w.id))

  // 2. Gramatyka: błędy do powrotu, zasada, nowe ćwiczenia, a na koniec najdawniej robione.
  const grammar: Step[] = []
  const taken = new Set<string>()
  const pushExercise = (id: string) => {
    if (taken.has(id) || secondsOf(grammar) + SECONDS.exercise > PILLAR_BUDGET) return
    taken.add(id)
    grammar.push({ kind: 'exercise', id })
  }
  const exists = new Set(lessons.flatMap((l) => l.exercises.map((e) => e.id)))
  dueMistakes(st.mistakes, now).filter((id) => exists.has(id)).slice(0, 4).forEach(pushExercise)
  if (current && !st.grammar[current.id]) grammar.push({ kind: 'grammar', id: current.id })
  current?.exercises.filter((e) => !(st.exercises[e.id]?.right) && (e.needs ?? []).every((n) => introduced.has(n))).forEach((e) => pushExercise(e.id))
  seen.flatMap((l) => l.exercises).filter((e) => st.exercises[e.id] && !st.mistakes[e.id])
    .sort((a, b) => st.exercises[a.id]!.last - st.exercises[b.id]!.last).forEach((e) => pushExercise(e.id))

  // 3. Mówienie: nowe zwroty (powtórz, potem powiedz z pamięci), dialog, powtórki.
  const speaking: Step[] = []
  const said = new Set<string>()
  const fits = (kind: Step['kind']) => secondsOf(speaking) + SECONDS[kind] <= PILLAR_BUDGET
  const newPhrases = current?.phrases.filter((p) => !st.cards[p.id]).slice(0, 3) ?? []
  speaking.push(...newPhrases.map((p): Step => ({ kind: 'repeat', id: p.id })), ...newPhrases.map((p): Step => ({ kind: 'say', id: p.id })))
  newPhrases.forEach((p) => said.add(p.id))
  if (current && !st.dialogues[current.id] && current.words.filter((w) => introduced.has(w.id)).length >= current.words.length / 2) {
    speaking.push({ kind: 'dialogue', id: current.id })
  }
  const knownPhrases = seen.flatMap((l) => l.phrases).filter((p) => st.cards[p.id] && !said.has(p.id)).sort(byDue)
  for (const p of knownPhrases.filter((x) => isDue(st.cards[x.id], now))) if (fits('say')) { speaking.push({ kind: 'say', id: p.id }); said.add(p.id) }
  const oldest = seen.filter((l) => st.dialogues[l.id]).sort((a, b) => st.dialogues[a.id]! - st.dialogues[b.id]!)[0]
  if (oldest && !speaking.some((s) => s.kind === 'dialogue') && fits('dialogue')) speaking.push({ kind: 'dialogue', id: oldest.id })
  for (const p of knownPhrases) if (!said.has(p.id) && fits('say')) { speaking.push({ kind: 'say', id: p.id, extra: true }); said.add(p.id) }
  for (const l of current ? [current] : []) for (const p of l.phrases) {
    if (!said.has(p.id) && fits('repeat')) { speaking.push({ kind: 'repeat', id: p.id }); said.add(p.id) }
  }

  return [...vocab, ...grammar, ...speaking]
}

export const newSession = (st: AppState, lessons: Lesson[], now: number): Session =>
  ({ day: dayKey(now), steps: buildSession(st, lessons, now), index: 0, right: 0, wrong: 0, sec: 0 })

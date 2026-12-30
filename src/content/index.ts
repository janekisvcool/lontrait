import type { Exercise, Lesson, Phrase, Word } from './schema'

// Poprawność plików sprawdza `npm run validate` (uruchamiane też przy każdym `npm run build`).
const files = import.meta.glob<Lesson>('./lessons/*.json', { eager: true, import: 'default' })

export const lessons: Lesson[] = Object.values(files).sort((a, b) => a.order - b.order)

export const wordById = new Map<string, Word>()
export const phraseById = new Map<string, Phrase>()
export const exerciseById = new Map<string, Exercise>()
export const lessonById = new Map<string, Lesson>()
/** Lekcja, do której należy słowo, zwrot lub ćwiczenie. */
export const lessonOf = new Map<string, Lesson>()

for (const l of lessons) {
  lessonById.set(l.id, l)
  for (const w of l.words) { wordById.set(w.id, w); lessonOf.set(w.id, l) }
  for (const p of l.phrases) { phraseById.set(p.id, p); lessonOf.set(p.id, l) }
  for (const e of l.exercises) { exerciseById.set(e.id, e); lessonOf.set(e.id, l) }
}

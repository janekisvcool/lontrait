import { z } from 'zod'

/** Schemat jednej lekcji. Każdy plik w `lessons/` musi go spełniać (`npm run validate`). */
const text = z.string().trim().min(1)
const id = z.string().regex(/^[a-z0-9]+(\.[a-z0-9-]+)?$/, 'id: małe litery, cyfry, myślnik i najwyżej jedna kropka')
const pair = z.strictObject({ it: text, pl: text })

export const wordSchema = z.strictObject({
  id,
  /** Pierwsza forma jest wzorcowa, kolejne to uznawane warianty. */
  it: z.array(text).min(1),
  pl: text,
  /** Przybliżona wymowa po polsku, sylaba akcentowana wielkimi literami. */
  pron: text,
  /** Rodzaj. Wymagany przy rzeczownikach, które podajemy z rodzajnikiem. */
  g: z.enum(['m', 'f']).optional(),
  plural: z.boolean().optional(),
  ex: pair,
  note: text.optional(),
})

export const phraseSchema = z.strictObject({
  id,
  it: z.array(text).min(1),
  pl: text,
  pron: text,
})

const base = { id, why: text, needs: z.array(id).optional() }

export const exerciseSchema = z.discriminatedUnion('type', [
  /** Wybór jednej z odpowiedzi. `it` to zdanie z luką `___`. */
  z.strictObject({ ...base, type: z.literal('choice'), q: text, it: text.optional(), pl: text.optional(), options: z.array(text).min(2).max(4), answer: z.number().int().min(0), optLang: z.enum(['it', 'pl']).optional() }),
  /** Wpisanie brakującego słowa w miejsce `___`. */
  z.strictObject({ ...base, type: z.literal('gap'), it: text, pl: text, hint: text.optional(), answers: z.array(text).min(1) }),
  /** Tłumaczenie całego zdania na włoski. */
  z.strictObject({ ...base, type: z.literal('translate'), pl: text, answers: z.array(text).min(1) }),
  /** Ułożenie zdania z kafelków. `answers[0]` musi zużyć wszystkie kafelki. */
  z.strictObject({ ...base, type: z.literal('order'), pl: text, words: z.array(text).min(3), answers: z.array(text).min(1) }),
  /** Przekształcenie zdania według polecenia, np. na stronę bierną. */
  z.strictObject({ ...base, type: z.literal('rewrite'), q: text, it: text, pl: text, answers: z.array(text).min(1) }),
  /** Ze słuchu: wybór znaczenia po polsku. */
  z.strictObject({ ...base, type: z.literal('listen'), it: text, options: z.array(text).min(2).max(4), answer: z.number().int().min(0) }),
])

/** Tekst do czytania i słuchania, z pytaniami o zrozumienie. */
export const readingSchema = z.strictObject({
  id,
  title: text,
  /** Kolejne fragmenty (1–3 zdania) z tłumaczeniem. */
  parts: z.array(pair).min(3),
  questions: z.array(z.strictObject({ id, q: text, options: z.array(text).length(3), answer: z.number().int().min(0).max(2), why: text })).min(3),
})

export const lessonSchema = z.strictObject({
  id,
  order: z.number().int().positive(),
  level: z.enum(['A0', 'A1', 'A2', 'B1', 'B2', 'C1']),
  title: text,
  titleIt: text,
  goal: text,
  words: z.array(wordSchema).min(8),
  /** W tekstach *gwiazdki* oznaczają włoski. */
  grammar: z.strictObject({
    title: text,
    points: z.array(z.strictObject({ text, table: z.array(z.tuple([text, text])).optional(), examples: z.array(pair).optional() })).min(2),
  }),
  exercises: z.array(exerciseSchema).min(8),
  phrases: z.array(phraseSchema).min(5),
  /** Wymagany od poziomu A2. */
  reading: readingSchema.optional(),
  dialogue: z.strictObject({
    id,
    title: text,
    scene: text,
    /** `ty` to kwestie uczącego się. */
    lines: z.array(z.strictObject({ who: text, ty: z.boolean().optional(), it: text, pl: text })).min(4),
  }),
})

export type Word = z.infer<typeof wordSchema>
export type Phrase = z.infer<typeof phraseSchema>
export type Exercise = z.infer<typeof exerciseSchema>
export type Reading = z.infer<typeof readingSchema>
export type Lesson = z.infer<typeof lessonSchema>

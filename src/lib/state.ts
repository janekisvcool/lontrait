import { z } from 'zod'

const ms = z.number().finite()
const count = z.number().int().nonnegative()

const cardSchema = z.object({
  due: ms, stability: z.number(), difficulty: z.number(), scheduled_days: z.number(), learning_steps: z.number(),
  reps: count, lapses: count, state: z.number().int().min(0).max(3), last_review: ms.optional(),
})

const flags = { retry: z.boolean().optional(), extra: z.boolean().optional() }
export const stepSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('newWord'), id: z.string() }),
  z.object({ kind: z.literal('recall'), id: z.string(), ...flags }),
  z.object({ kind: z.literal('hear'), id: z.string() }),
  z.object({ kind: z.literal('grammar'), id: z.string() }),
  z.object({ kind: z.literal('exercise'), id: z.string(), ...flags }),
  z.object({ kind: z.literal('repeat'), id: z.string() }),
  z.object({ kind: z.literal('say'), id: z.string(), ...flags }),
  z.object({ kind: z.literal('dialogue'), id: z.string() }),
  z.object({ kind: z.literal('text'), id: z.string() }),
])

export const stateSchema = z.object({
  /** Rośnie przy każdym zapisie; pozwala wykryć nowsze postępy z drugiego okna. */
  rev: count,
  /** Karty FSRS dla słów i zwrotów, według id. */
  cards: z.record(z.string(), cardSchema),
  exercises: z.record(z.string(), z.object({ right: count, wrong: count, last: ms })),
  mistakes: z.record(z.string(), z.object({ count, streak: count, due: ms })),
  /** Kiedy przeczytano zasadę, według id lekcji. */
  grammar: z.record(z.string(), ms),
  /** Ile razy powtórzono zwrot na głos. */
  spoken: z.record(z.string(), count),
  /** Kiedy ostatnio przećwiczono dialog, według id lekcji. */
  dialogues: z.record(z.string(), ms),
  /** Kiedy ostatnio czytano tekst, według id lekcji. */
  texts: z.record(z.string(), ms),
  /** Wymowa: ile razy oceniono głoskę i ile razy była niewyraźna. */
  sounds: z.record(z.string(), z.object({ n: count, bad: count })),
  days: z.record(z.string(), z.object({ sec: count, v: count, g: count, s: count, sessions: count })),
  session: z.object({ day: z.string(), steps: z.array(stepSchema), index: count, right: count, wrong: count, sec: count }).nullable(),
  lastBackup: ms.nullable(),
})

export type AppState = z.infer<typeof stateSchema>
export type CardData = z.infer<typeof cardSchema>
export type Step = z.infer<typeof stepSchema>
export type Session = NonNullable<AppState['session']>

export const emptyState = (): AppState => ({
  rev: 0, cards: {}, exercises: {}, mistakes: {}, grammar: {}, spoken: {}, dialogues: {}, texts: {}, sounds: {}, days: {}, session: null, lastBackup: null,
})

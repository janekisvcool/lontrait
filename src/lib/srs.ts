import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs'
import type { Verdict } from './check'
import { startOfDay } from './dates'
import type { CardData } from './state'

// Jedna sesja dziennie, więc odstępy liczymy w całych dniach.
const scheduler = fsrs({ enable_short_term: false, enable_fuzz: false, request_retention: 0.9, maximum_interval: 365 })

const toCard = (c: CardData): Card => ({ ...c, state: c.state as Card['state'], due: new Date(c.due), last_review: c.last_review === undefined ? undefined : new Date(c.last_review) })
function fromCard(c: Card): CardData {
  const { due, stability, difficulty, scheduled_days, learning_steps, reps, lapses, state, last_review } = c
  return { due: due.getTime(), stability, difficulty, scheduled_days, learning_steps, reps, lapses, state, ...(last_review ? { last_review: last_review.getTime() } : {}) }
}

export const gradeOf = (v: Verdict): Grade => (v === 'ok' ? Rating.Good : v === 'warn' ? Rating.Hard : Rating.Again)

export function review(card: CardData | undefined, verdict: Verdict, now: number): CardData {
  const base = card ? toCard(card) : createEmptyCard(new Date(now))
  return fromCard(scheduler.next(base, new Date(now), gradeOf(verdict)).card)
}

/** Powtórka jest na dziś, jeśli termin wypada przed końcem dnia. */
export const isDue = (card: CardData | undefined, now: number) => !!card && card.due < startOfDay(now, 1)

/** Słowo uznajemy za utrwalone, gdy wytrzymuje co najmniej trzy tygodnie. */
export const isStrong = (card: CardData | undefined) => !!card && card.stability >= 21

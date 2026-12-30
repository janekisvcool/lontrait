import { startOfDay } from './dates'
import type { AppState } from './state'

/** Błąd w ćwiczeniu wraca jutro, potem po trzech dniach. Dwa dobre powroty go zamykają. */
const GAPS = [1, 3]
type Mistakes = AppState['mistakes']

export function addMistake(all: Mistakes, id: string, now: number): Mistakes {
  return { ...all, [id]: { count: (all[id]?.count ?? 0) + 1, streak: 0, due: startOfDay(now, GAPS[0]) } }
}

export function resolveMistake(all: Mistakes, id: string, now: number): Mistakes {
  const m = all[id]
  if (!m || !isMistakeDue(m, now)) return all
  const streak = m.streak + 1
  if (streak >= GAPS.length) { const { [id]: _, ...rest } = all; return rest }
  return { ...all, [id]: { ...m, streak, due: startOfDay(now, GAPS[streak]) } }
}

export const isMistakeDue = (m: Mistakes[string], now: number) => m.due <= now

export const dueMistakes = (all: Mistakes, now: number) =>
  Object.entries(all).filter(([, m]) => isMistakeDue(m, now)).sort((a, b) => a[1].due - b[1].due).map(([id]) => id)

import { describe, expect, it } from 'vitest'
import { lessons } from '../src/content'
import { startOfDay } from '../src/lib/dates'
import { addMistake, dueMistakes, resolveMistake } from '../src/lib/mistakes'
import { advance, applyOutcome } from '../src/lib/progress'
import { buildSession, currentLesson, lessonProgress, newSession, pillarOf, secondsOf } from '../src/lib/session'
import { isDue, review } from '../src/lib/srs'
import { emptyState, type AppState } from '../src/lib/state'
import type { Verdict } from '../src/lib/check'

const T0 = new Date(2026, 2, 20, 18, 0).getTime() // obejmuje zmianę czasu 29 marca
const evening = (day: number) => startOfDay(T0, day) + 18 * 3600_000

function play(st: AppState, now: number, answer: (i: number) => Verdict) {
  let s: AppState = { ...st, session: newSession(st, lessons, now) }
  const planned = s.session!.steps
  let i = 0
  while (s.session!.index < s.session!.steps.length) { s = advance(s, answer(i), now); if (++i > 300) throw new Error('sesja bez końca') }
  return { state: s, planned, played: i }
}

describe('sesja', () => {
  it('pierwszego dnia ma trzy równe filary', () => {
    const steps = buildSession(emptyState(), lessons, T0)
    for (const p of ['v', 'g', 's'] as const) {
      const sec = secondsOf(steps.filter((s) => pillarOf(s) === p))
      expect(sec, p).toBeGreaterThanOrEqual(240)
      expect(sec, p).toBeLessThanOrEqual(330)
    }
  })

  it('cały kurs da się przejść, a sesje trwają około 15 minut', () => {
    let st = emptyState(), day = 0
    while (currentLesson(st, lessons)) {
      const r = play(st, evening(day), () => 'ok')
      const min = secondsOf(r.planned) / 60
      expect(min, `dzień ${day}`).toBeGreaterThan(11)
      expect(min, `dzień ${day}`).toBeLessThan(18)
      st = r.state
      if (++day > 400) throw new Error('kurs się nie kończy')
    }
    expect(day).toBeGreaterThan(120)
    expect(lessons.every((l) => !l.reading || st.texts[l.id])).toBe(true)
    console.log('dni nauki do końca kursu:', day)
    // Po kursie zostają powtórki.
    expect(buildSession(st, lessons, evening(day + 5)).length).toBeGreaterThan(5)
  })

  it('przy co czwartym błędzie i dniach przerwy też działa', () => {
    let st = emptyState()
    for (let n = 0, day = 0; n < 70; n++, day += n % 5 === 0 ? 4 : 1) {
      const r = play(st, evening(day), (i) => (i % 4 === 3 ? 'wrong' : 'ok'))
      expect(secondsOf(r.planned) / 60).toBeLessThan(18)
      st = r.state
    }
    expect(lessonProgress(st, lessons[4]!).done).toBe(true)
  })

  it('błędna odpowiedź wraca w tej samej sesji, ale najwyżej dwa razy', () => {
    const { planned, played } = play(emptyState(), T0, () => 'wrong')
    const graded = planned.filter((s) => ['recall', 'exercise', 'say'].includes(s.kind)).length
    expect(played).toBe(planned.length + 2 * graded)
  })

  it('nie wprowadza zdań ze słowami, których jeszcze nie było', () => {
    const steps = buildSession(emptyState(), lessons, T0)
    const fresh = new Set(steps.filter((s) => s.kind === 'newWord').map((s) => s.id))
    for (const s of steps) if (s.kind === 'exercise') {
      const e = lessons[0]!.exercises.find((x) => x.id === s.id)!
      expect((e.needs ?? []).every((n) => fresh.has(n)), e.id).toBe(true)
    }
  })
})

describe('powtórki', () => {
  it('dobra odpowiedź odsuwa słowo dalej niż zła', () => {
    const good = review(undefined, 'ok', T0), bad = review(undefined, 'wrong', T0)
    expect(good.due).toBeGreaterThan(bad.due)
    expect(isDue(bad, T0)).toBe(false)
    expect(isDue(bad, evening(1))).toBe(true)
  })
  it('ćwiczenie na zapas nie zmienia terminu', () => {
    const st = applyOutcome(emptyState(), { kind: 'recall', id: 'saluti.ciao' }, 'ok', T0)
    const again = applyOutcome(st, { kind: 'recall', id: 'saluti.ciao' }, 'ok', T0 + 60_000)
    expect(again.cards).toEqual(st.cards)
  })
})

describe('błędy', () => {
  it('wracają jutro, po trzech dniach i znikają', () => {
    let m = addMistake({}, 'x', T0)
    expect(dueMistakes(m, T0)).toEqual([])
    expect(resolveMistake(m, 'x', T0)).toBe(m)
    expect(dueMistakes(m, evening(1))).toEqual(['x'])
    m = resolveMistake(m, 'x', evening(1))
    expect(dueMistakes(m, evening(3))).toEqual([])
    expect(dueMistakes(m, evening(4))).toEqual(['x'])
    expect(resolveMistake(m, 'x', evening(4))).toEqual({})
  })
})

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { lessonSchema, type Lesson } from '../src/content/schema'
import { checkAnswer, normalize, wordAnswers } from '../src/lib/check'

const dir = join(import.meta.dirname, '../src/content/lessons')
const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
const raw = files.map((f) => ({ f, data: JSON.parse(readFileSync(join(dir, f), 'utf8')) as unknown }))

describe('lekcje', () => {
  it.each(raw)('$f ma poprawny kształt', ({ data }) => {
    const r = lessonSchema.safeParse(data)
    expect(r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)).toEqual([])
  })

  const lessons = raw.map((r) => r.data as Lesson)

  it('identyfikatory i kolejność się nie powtarzają', () => {
    const ids = lessons.flatMap((l) => [l.id, l.dialogue.id, ...l.words.map((w) => w.id), ...l.exercises.map((e) => e.id), ...l.phrases.map((p) => p.id), ...(l.reading ? [l.reading.id, ...l.reading.questions.map((q) => q.id)] : [])])
    expect(ids.filter((x, i) => ids.indexOf(x) !== i)).toEqual([])
    expect(lessons.map((l) => l.order).sort((a, b) => a - b)).toEqual(lessons.map((_, i) => i + 1))
  })

  it.each(raw)('$f: treść jest spójna', ({ data }) => {
    const l = data as Lesson
    const ownWords = new Set(l.words.map((w) => w.id))
    for (const w of l.words) {
      const startsWithArticle = /^(il |lo |la |l'|i |gli |le )/.test(w.it[0]!)
      expect(startsWithArticle, `${w.id}: rzeczownik z rodzajnikiem musi mieć g`).toBe(!!w.g)
      for (const a of wordAnswers(w)) expect(checkAnswer(a, wordAnswers(w)).verdict, `${w.id}: ${a}`).toBe('ok')
    }
    for (const e of l.exercises) {
      expect(e.id.startsWith(`${l.id}.`), e.id).toBe(true)
      for (const n of e.needs ?? []) expect(ownWords.has(n), `${e.id}: nieznane needs ${n}`).toBe(true)
      if (e.type === 'choice' || e.type === 'listen') {
        expect(e.answer, e.id).toBeLessThan(e.options.length)
        expect(new Set(e.options).size, `${e.id}: powtórzone odpowiedzi`).toBe(e.options.length)
      }
      if (e.type === 'gap') expect(e.it.split('___').length, `${e.id}: dokładnie jedna luka`).toBe(2)
      if (e.type === 'order') {
        for (const a of e.answers) expect(normalize(a).split(' ').sort(), `${e.id}: kafelki`).toEqual(normalize(e.words.join(' ')).split(' ').sort())
      }
      if ('answers' in e) for (const a of e.answers) expect(checkAnswer(a, e.answers).verdict, `${e.id}: ${a}`).toBe('ok')
    }
    expect(l.dialogue.lines.some((x) => x.ty)).toBe(true)
    if (!['A0', 'A1'].includes(l.level)) expect(l.reading, 'od A2 potrzebny jest tekst').toBeDefined()
    for (const x of [...l.words.flatMap((w) => [w.ex.it, ...w.it]), ...l.phrases.flatMap((p) => p.it), ...l.dialogue.lines.map((d) => d.it), ...(l.reading?.parts.map((p) => p.it) ?? [])]) {
      expect(x, 'włoski bez gwiazdek i bez polskich liter').not.toMatch(/[*ąćęłńśźż_]/i)
    }
  })

  it('gwiazdki wokół włoskiego są zawsze parzyste', () => {
    const walk = (v: unknown, path: string): void => {
      if (typeof v === 'string') expect((v.match(/\*/g) ?? []).length % 2, `${path}: ${v}`).toBe(0)
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`)
    }
    raw.forEach((r) => walk(r.data, r.f))
  })
})

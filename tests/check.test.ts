import { describe, expect, it } from 'vitest'
import { lessons } from '../src/content'
import { checkAnswer, distance, indefinite, normalize, vocabulary } from '../src/lib/check'

const v = (input: string, ...ok: string[]) => checkAnswer(input, ok).verdict

describe('odpowiedź dobra', () => {
  it.each([
    ['Sono polacco', 'Sono polacco.'],
    ['  sono   POLACCO!! ', 'Sono polacco.'],
    ['Io sono polacco', 'Sono polacco.'],
    ['mi chiamo Piotr', 'Io mi chiamo Piotr.'],
    ['l’acqua', "l'acqua"],
    ["l' acqua", "l'acqua"],
    ['un po’', "un po'"],
    ['Io vado in aeroporto', "Vado all'aeroporto.", 'Vado in aeroporto.'],
  ])('%s', (input, ...ok) => expect(v(input, ...(ok as string[]))).toBe('ok'))
})

describe('ostrzeżenie: literówka albo akcent bez zmiany znaczenia', () => {
  it.each([
    ['il caffe', 'il caffè'],
    ['il caffé', 'il caffè'],
    ["il caffe'", 'il caffè'],
    ["e' lontano", 'È lontano?'],
    ['la citta', 'la città'],
    ['buongorno', 'buongiorno'],
    ['grazei', 'grazie'],
    ['arivederci', 'arrivederci'],
    ['un po', "un po'"],
    ['lacqua', "l'acqua"],
    ['il bigleto', 'il biglietto'],
  ])('%s → %s', (input, ok) => {
    const r = checkAnswer(input, [ok])
    expect(r.verdict).toBe('warn')
    expect(r.messages.length).toBeGreaterThan(0)
    expect(r.correct).toBe(ok)
  })
})

describe('błąd: rodzajnik, końcówka, akcent zmieniający znaczenie', () => {
  it.each([
    ['la caffè', 'il caffè', /rodzajnik/i],
    ['caffè', 'il caffè', /Brakuje rodzajnika/],
    ['il zucchero', 'lo zucchero', /rodzajnik/i],
    ['un amica', "un'amica", /rodzajnik/i],
    ["un'amico", 'un amico', /rodzajnik/i],
    ['Sara è italiano', 'Sara è italiana', /końcówka/i],
    ['le scarpe nero', 'le scarpe nere', /końcówka/i],
    ['lavori', 'lavoro', /końcówka/i],
    ['e lontano', 'È lontano?', /jest/],
    ['Marco è Anna', 'Marco e Anna', /jest/],
    ['si', 'sì', /tak/],
    ['il te', 'il tè', /herbata/],
    ['Vado in Roma', 'Vado a Roma.', /przyimek/i],
    ['polacco sono', 'sono polacco', /kolejności/],
    ['Tu prendo il pesce', 'Prendo il pesce.', /powinno być \*io/],
    ['ano', 'anno', /Zamiast|końcówka/],
  ])('%s → %s', (input, ok, why) => {
    const r = checkAnswer(input, [ok])
    expect(r.verdict).toBe('wrong')
    expect(r.messages.join(' ')).toMatch(why)
  })

  it('pusta odpowiedź i zupełnie inne słowa', () => {
    expect(v('', 'ciao')).toBe('wrong')
    expect(v('...', 'ciao')).toBe('wrong')
    expect(v('nie wiem', 'Mi alzo alle sette.')).toBe('wrong')
  })
  it('godzina nie dostaje zaimka io', () => expect(v('Io sono le nove', 'Sono le nove.')).toBe('wrong'))
  it('inne prawdziwe słowo to nie literówka', () => {
    expect(checkAnswer('sette', ['sete']).verdict).toBe('wrong')
    expect(checkAnswer('parto', ['parlo'], ['parto']).verdict).toBe('wrong')
  })
})

describe('cały kurs', () => {
  const lexicon = vocabulary(lessons.flatMap((l) => l.words.flatMap((w) => [...w.it, w.ex.it])))
  it('żadne słowo z kursu nie uchodzi za literówkę innego', () => {
    const words = lessons.flatMap((l) => l.words)
    const bad: string[] = []
    for (const a of words) for (const b of words) {
      if (a.id === b.id || b.it.includes(a.it[0]!)) continue
      // Tylko podobne pary; reszty nie da się pomylić z literówką.
      const x = normalize(a.it[0]!), near = b.it.some((y) => Math.abs(y.length - x.length) <= 3 && distance(x, normalize(y)) <= 3)
      if (!near) continue
      if (checkAnswer(a.it[0]!, b.it, lexicon).verdict !== 'wrong') bad.push(`${a.it[0]} → ${b.it[0]}`)
    }
    expect(bad).toEqual([])
  }, 60_000)
})

it('rodzajnik nieokreślony', () => {
  expect(indefinite('il caffè', 'm')).toBe('un caffè')
  expect(indefinite('lo zucchero', 'm')).toBe('uno zucchero')
  expect(indefinite("l'acqua", 'f')).toBe("un'acqua")
  expect(indefinite("l'amico", 'm')).toBe('un amico')
})

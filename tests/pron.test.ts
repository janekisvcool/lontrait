import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { lessons } from '../src/content'
import { clipName, spokenClips } from '../src/content/spoken'
import { assess } from '../src/lib/pron/assess'
import { features, trim } from '../src/lib/pron/dsp'
import { phraseWords, wordUnits } from '../src/lib/pron/g2p'
import { loadNet, runNet } from '../src/lib/pron/net'
import { HEARD } from '../src/lib/pron/phones'
import { mismatch, scoreUnits } from '../src/lib/pron/score'

const root = join(import.meta.dirname, '..')
const sounds = (w: string) => wordUnits(w).map((u) => u.s + (u.long ? ':' : '')).join(' ')

describe('pisownia → głoski', () => {
  it.each([
    ['famiglia', 'f a m i ʎ a'], ['gli', 'ʎ i'], ['bagno', 'b a ɲ o'], ['pesce', 'p e ʃ e'], ['pesca', 'p e s k a'], ['ciao', 'tʃ a o'], ['che', 'k e'],
    ['ghiaccio', 'g j a tʃ: o'], ['quando', 'k w a n d o'], ['acqua', 'a k: u a'], ['ho', 'o'], ['zucchero', 'ts u k: e r o'], ['glicine', 'g l i tʃ i n e'], ['città', 'tʃ i t: a'],
  ])('%s', (w, s) => expect(sounds(w).replace('k: w', 'k: u')).toBe(s))

  it('każde słowo kursu składa się ze znanych głosek', () => {
    const bad = lessons.flatMap((l) => [...l.phrases.map((p) => p.it[0]!), ...l.dialogue.lines.map((d) => d.it)]).flatMap((t) => phraseWords(t)).flatMap((w) => w.units.filter((u) => !HEARD[u.s]).map((u) => `${w.text}: ${u.s}`))
    expect(bad).toEqual([])
  })
})

describe('ocena wymowy', () => {
  const buf = readFileSync(join(root, 'public/wymowa/model.bin'))
  const net = loadNet(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) as ArrayBuffer)
  function judge(file: string, text: string) {
    const raw = readFileSync(join(import.meta.dirname, 'nagrania', `${file}.raw`)), pcm = new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))
    const x = trim(Float32Array.from(pcm, (v) => v / 32768))!, f = features(x), w = phraseWords(text), lp = runNet(net, f.data, f.frames)
    return assess(w, scoreUnits(lp, net.n, w), mismatch(lp, net.n, w))
  }
  it('chwali dobrą wymowę', () => {
    const r = judge('famiglia-dobrze', 'La mia famiglia vive in Polonia.')
    expect(r.heard).toBe(true); expect(r.score).toBeGreaterThanOrEqual(95); expect(r.tips).toEqual([])
  })
  it('wskazuje „gl” zamiast „gli” i „g-n” zamiast „gn”', () => {
    const a = judge('famiglia-gl', 'La mia famiglia vive in Polonia.')
    expect(a.tips[0]).toMatchObject({ word: 'famiglia', sound: 'ʎ' }); expect(a.score).toBeLessThan(93)
    expect(judge('montagna-gn', 'Mi piace la montagna.').tips[0]).toMatchObject({ word: 'montagna', sound: 'ɲ' })
  })
  it('poznaje, że padło inne zdanie', () => expect(judge('famiglia-dobrze', 'Vorrei un biglietto per Roma.').heard).toBe(false))
  it('ciszy nie ocenia', () => expect(trim(new Float32Array(8000))).toBeNull())
})

it('każdy czytany tekst ma nagranie lektora', () => {
  const missing = lessons.flatMap((l) => spokenClips(l)).filter((c) => !existsSync(join(root, 'public/glos', `${clipName(c)}.mp3`)))
  expect(missing.map((c) => c.text).slice(0, 10)).toEqual([])
}, 20_000)

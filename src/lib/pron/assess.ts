import type { SpokenWord } from './g2p.ts'
import type { UnitScore } from './score.ts'

/** Progi z nagrań rodowitych Włochów: poniżej nich mieści się ok. 97% dobrych wymówień danej głoski. */
const LIMIT: Record<string, number> = {
  a: 2.2, e: 4, i: 2, o: 2.9, u: 5.5, j: 4.5, w: 1.6, p: 1.7, b: 2.2, t: 2.3, d: 3.2, k: 3.3, g: 5, f: 4.5, v: 2.2, s: 2.7, ts: 1.6,
  tʃ: 1, dʒ: 2.7, ʃ: 1.5, m: 3.3, n: 2, ɲ: 1.6, l: 4.2, ʎ: 4.6, r: 2.4,
}
/** Poniżej tej wartości podwójna spółgłoska brzmi jak pojedyncza (ok. 8% Włochów). */
const SHORT: Record<string, number> = { t: -3.9, s: -4.3, l: -4.4, n: -6.8, k: -5.2, f: -4, r: -3, m: -6, p: -5.8 }

export type Level = 'good' | 'fair' | 'bad'
export interface Mark { from: number; to: number; level: Level }
export interface Tip { word: string; sound: string; text: string }
export interface Assessment { heard: boolean; score: number; words: { text: string; marks: Mark[] }[]; tips: Tip[]; sounds: { s: string; bad: boolean }[] }

const POLISH: Record<string, string> = { tʃ: 'cz', dʒ: 'dż', ʃ: 'sz', ɲ: 'ń', ʎ: 'lj', ts: 'c', w: 'ł', x: 'ch', sk: 'sk', gn: 'g-n', gl: 'g-l', ds: 'dz', stʃ: 'szcz' }
const say = (s: string) => `„${POLISH[s] ?? s}”`
const HOW: Record<string, string> = {
  ʎ: 'To jeden miękki dźwięk, podobny do „lj”. Nie słychać w nim „g”.',
  ɲ: 'Wymów jak polskie „ń”, trochę dłużej. Nie słychać w nim „g”.',
  ʃ: 'Wymów jak miękkie „sz”.',
  tʃ: 'Przed „e” oraz „i” litera „c” brzmi jak „cz”.',
  dʒ: 'Przed „e” oraz „i” litera „g” brzmi jak „dż”.',
  k: 'Tu brzmi jak „k”, także w zapisie „ch”.',
  g: 'Tu brzmi jak „g”, także w zapisie „gh”.',
  r: 'Język lekko drży, tak jak w polskim „r”.',
  w: 'Wymów krótkie „ł”, jak w „kłamstwo”: „kuando”, nie „kwando”.',
}
const VOWELS = 'aeiou'

function tip(u: UnitScore, word: string): string {
  const s = u.unit.s, letters = word.slice(u.unit.from, u.unit.to).toLowerCase()
  if (u.heard === '') return `Nie słychać „${letters}”. Wymów każdą głoskę wyraźnie.`
  if (u.heard.startsWith('x') && VOWELS.includes(s)) return 'Litera „h” jest niema. Zacznij od razu od samogłoski.'
  const instead = `Zamiast ${say(s)} słychać coś bliższego ${say(u.heard)}.`
  if (HOW[s]) return `${instead} ${HOW[s]}`
  return VOWELS.includes(s) ? `${instead} Włoskie samogłoski są czyste i pełne, także na końcu słowa.` : instead
}

/** Powyżej tej wartości to raczej inne zdanie (99% Włochów mieści się poniżej 1,5). */
const OTHER = 2.1

export function assess(words: SpokenWord[], scores: UnitScore[], mismatch: number): Assessment {
  const marks: Mark[][] = words.map(() => []), sounds: Assessment['sounds'] = []
  const tips: (Tip & { weight: number })[] = []
  const quality = words.map(() => 1)
  for (const u of scores) {
    const over = u.gap - LIMIT[u.unit.s]!, text = words[u.word]!.text
    const tooShort = u.unit.long && u.length !== undefined && SHORT[u.unit.s] !== undefined ? SHORT[u.unit.s]! - u.length : -1
    const level: Level = over > 2 ? 'bad' : over > 0 || tooShort > 0 ? 'fair' : 'good'
    marks[u.word]!.push({ from: u.unit.from, to: u.unit.to, level })
    quality[u.word] = Math.max(0.2, quality[u.word]! - (level === 'bad' ? 0.6 : level === 'fair' ? 0.12 : 0))
    sounds.push({ s: u.unit.long ? 'podwójne' : u.unit.s, bad: over > 1 || tooShort > 0 })
    // Wskazówki dopiero przy wyraźnej różnicy, żeby nie czepiać się drobiazgów.
    if (over > 1) tips.push({ word: text, sound: u.unit.s, text: tip(u, text), weight: over })
    else if (tooShort > 0) tips.push({ word: text, sound: 'podwójne', text: `Przytrzymaj dłużej podwójne „${text.slice(u.unit.from, u.unit.to)}”. Krótkie brzmi jak inne słowo.`, weight: tooShort })
  }
  const seen = new Set<string>()
  const best = tips.sort((a, b) => b.weight - a.weight).filter((t) => { const k = t.word + t.sound; return !seen.has(k) && seen.add(k) }).slice(0, 3)
  // Dłuższe słowa ważą więcej.
  const size = words.map((w) => Math.sqrt(w.units.length)), total = size.reduce((x, y) => x + y, 0) || 1
  return {
    heard: mismatch < OTHER, score: Math.round((100 * quality.reduce((x, q, i) => x + q * size[i]!, 0)) / total),
    words: words.map((w, i) => ({ text: w.text, marks: marks[i]! })), tips: best.map(({ word, sound, text }) => ({ word, sound, text })), sounds,
  }
}

/** Opis głoski na ekranie postępów. */
export const SOUND_NAME: Record<string, string> = { ʎ: 'gli', ɲ: 'gn', ʃ: 'sci, sce', tʃ: 'ci, ce', dʒ: 'gi, ge', ts: 'z', w: 'u w „qu”, „gu”', podwójne: 'podwójne spółgłoski' }
export const soundHint = (s: string) => (s === 'podwójne' ? 'Przytrzymaj je wyraźnie dłużej niż pojedyncze.' : HOW[s] ?? (VOWELS.includes(s) ? 'Czysta i pełna, także na końcu słowa.' : ''))

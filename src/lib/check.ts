import type { Word } from '../content/schema'

/**
 * Sprawdzanie odpowiedzi.
 * Ostrzeżenie: literówka, brak akcentu, który nie zmienia znaczenia, odstęp lub apostrof.
 * Błąd: zły rodzajnik, zła końcówka, akcent zmieniający znaczenie, inne słowo.
 */
export type Verdict = 'ok' | 'warn' | 'wrong'
export interface CheckResult {
  verdict: Verdict
  /** Poprawna forma do pokazania. */
  correct: string
  /** Wyjaśnienia; *gwiazdki* oznaczają włoski. */
  messages: string[]
}

const ARTICLES = new Set(['il', 'lo', 'la', "l'", 'i', 'gli', 'le', 'un', 'uno', 'una', "un'"])
const PREPOSITIONS = new Set([
  'a', 'al', 'allo', 'alla', "all'", 'ai', 'agli', 'alle', 'da', 'dal', 'dallo', 'dalla', "dall'", 'dai', 'dagli', 'dalle',
  'di', 'del', 'dello', 'della', "dell'", 'dei', 'degli', 'delle', "d'", 'in', 'nel', 'nello', 'nella', "nell'", 'nei', 'negli', 'nelle',
  'su', 'sul', 'sullo', 'sulla', "sull'", 'sui', 'sugli', 'sulle', 'con', 'per',
])

/** Pary, w których akcent zmienia znaczenie. */
const ACCENT_PAIRS: Record<string, string> = {
  è: '*è* z akcentem to „jest”, a *e* bez akcentu to „i”.',
  sì: '*sì* z akcentem to „tak”, a *si* bez akcentu to „się”.',
  là: '*là* z akcentem to „tam”, a *la* to rodzajnik.',
  lì: '*lì* z akcentem to „tam”, a *li* to „ich, je”.',
  dà: '*dà* z akcentem to „daje”, a *da* to „od, z”.',
  né: '*né* z akcentem to „ani”, a *ne* to „tego, o tym”.',
  sé: '*sé* z akcentem to „siebie”, a *se* to „jeśli”.',
  tè: '*tè* z akcentem to „herbata”, a *te* to „ciebie”.',
  papà: '*papà* z akcentem to „tata”, a *papa* to „papież”.',
}

/** Prawdziwe słowa, które łatwo pomylić z innymi; to nie literówki. */
const CONFUSABLE = new Set([
  'ano', 'anno', 'nono', 'nonno', 'pena', 'penna', 'sono', 'sonno', 'casa', 'cassa', 'capello', 'cappello', 'pesce', 'pesca', 'pesche',
  'sete', 'sette', 'carne', 'cane', 'pane', 'panne', 'vino', 'vicino', 'conto', 'canto', 'notte', 'note', 'tuta', 'tutta', 'caro', 'carro',
  'poi', 'puoi', 'può', 'dieci', 'dici', 'prendo', 'perdo', 'parlo', 'parto', 'bene', 'beve', 'dove', 'dopo', 'nove', 'neve', 'nuove',
])

/** Formy „ja”, przed którymi wolno dodać lub pominąć *io*. */
const FIRST_PERSON = new Set([
  'sono', 'studio', 'parlo', 'capisco', 'vorrei', 'prendo', 'vado', 'ho', 'vivo', 'abito', 'lavoro', 'mangio', 'bevo', 'dormo', 'torno', 'chiamo', 'alzo',
])

/** Końcówki odmiany. Różnica tylko w nich to błąd, nie literówka. */
const ENDINGS = new Set(['', 'a', 'e', 'i', 'o', 'hi', 'he', 'iamo', 'ate', 'ete', 'ite', 'ano', 'ono', 'no'])

const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export function normalize(s: string): string {
  return s.normalize('NFC').toLowerCase()
    .replace(/[’‘`´ʼ′]/g, "'")
    .replace(/[.,!?;:…"„”“«»()¿¡–—-]/g, ' ')
    .replace(/\s*'\s*/g, "' ")
    .replace(/\s+/g, ' ').trim()
}
const tokens = (s: string) => { const n = normalize(s); return n ? n.split(' ') : [] }

/** Odległość z przestawieniem sąsiednich liter. */
export function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)))
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const same = a[i - 1] === b[j - 1] ? 0 : 1
    d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + same)
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1)
  }
  return d[a.length]![b.length]!
}

interface TokenDiff { verdict: Verdict; message?: string }

function compareToken(got: string, want: string, lexicon: Set<string>): TokenDiff {
  if (got === want) return { verdict: 'ok' }
  const g = strip(got), w = strip(want)

  // Akcenty
  if (want !== w && got === `${w}'`) return { verdict: 'warn', message: `Zamiast apostrofu napisz akcent: *${want}*.` }
  if (g === w) {
    const pair = got === g ? ACCENT_PAIRS[want] : want === w ? ACCENT_PAIRS[got] : undefined
    if (pair) return { verdict: 'wrong', message: pair }
    if (got === g) return { verdict: 'warn', message: `Brakuje akcentu: *${want}*.` }
    if (want === w) return { verdict: 'warn', message: `Bez akcentu: *${want}*.` }
    return { verdict: 'warn', message: `Akcent w drugą stronę: *${want}*.` }
  }

  // Rodzajniki i przyimki
  if (ARTICLES.has(want) && (ARTICLES.has(got) || got === 'l')) {
    if (want === "un'") return { verdict: 'wrong', message: "Rodzajnik: przed słowem żeńskim na samogłoskę stoi *un'* z apostrofem." }
    if (got === "un'") return { verdict: 'wrong', message: `Rodzajnik: *un'* z apostrofem jest tylko żeński. Tu pasuje *${want}*.` }
    if (got === 'l') return { verdict: 'warn', message: "Po *l* postaw apostrof: *l'*." }
    return { verdict: 'wrong', message: `Zły rodzajnik: zamiast *${got}* powinno być *${want}*.` }
  }
  if (got.replace("'", '') === want.replace("'", '')) return { verdict: 'warn', message: want.includes("'") ? `Brakuje apostrofu: *${want}*.` : `Bez apostrofu: *${want}*.` }
  if (PREPOSITIONS.has(want) && (PREPOSITIONS.has(got) || ARTICLES.has(got))) return { verdict: 'wrong', message: `Zły przyimek: zamiast *${got}* powinno być *${want}*.` }

  // Końcówki
  let p = 0
  while (p < g.length && p < w.length && g[p] === w[p]) p++
  if (p >= 2 && ENDINGS.has(g.slice(p)) && ENDINGS.has(w.slice(p)) && /[aeiou]$/.test(w)) {
    return { verdict: 'wrong', message: `Zła końcówka: zamiast *${got}* powinno być *${want}*.` }
  }

  // Inne prawdziwe słowo albo literówka
  const allowed = w.length <= 3 ? 0 : w.length <= 7 ? 1 : 2
  if (![got, g].some((x) => lexicon.has(x) || CONFUSABLE.has(x)) && distance(g, w) <= allowed) return { verdict: 'warn', message: `Literówka: *${want}*.` }
  return { verdict: 'wrong', message: `Zamiast *${got}* powinno być *${want}*.` }
}

const COST = { ok: 0, warn: 1, wrong: 10 } as const

interface Aligned { cost: number; verdict: Verdict; messages: string[] }

function align(got: string[], want: string[], lexicon: Set<string>): Aligned {
  if (got.join('').replace(/'/g, '') === want.join('').replace(/'/g, '') && got.length !== want.length) {
    return { cost: 1, verdict: 'warn', messages: ['Sprawdź odstępy i apostrof.'] }
  }
  if (got.length > 1 && got.join(' ') !== want.join(' ') && [...got].sort().join(' ') === [...want].sort().join(' ')) {
    return { cost: 15, verdict: 'wrong', messages: ['Dobre słowa, ale w innej kolejności.'] }
  }
  type Cell = { cost: number; diffs: TokenDiff[] }
  const missing = (t: string): TokenDiff => ({ verdict: 'wrong', message: ARTICLES.has(t) ? `Brakuje rodzajnika *${t}*.` : `Brakuje słowa *${t}*.` })
  const extra = (t: string): TokenDiff => ({ verdict: 'wrong', message: ARTICLES.has(t) ? `Zbędny rodzajnik *${t}*.` : `Zbędne słowo *${t}*.` })
  const add = (c: Cell, d: TokenDiff, cost: number): Cell => ({ cost: c.cost + cost, diffs: [...c.diffs, d] })
  let row: Cell[] = [{ cost: 0, diffs: [] }]
  want.forEach((w, j) => { row[j + 1] = add(row[j]!, missing(w), 11) })
  for (const g of got) {
    const next: Cell[] = [add(row[0]!, extra(g), 11)]
    want.forEach((w, j) => {
      const diff = compareToken(g, w, lexicon)
      const options = [add(row[j]!, diff, COST[diff.verdict]), add(row[j + 1]!, extra(g), 11), add(next[j]!, missing(w), 11)]
      next[j + 1] = options.reduce((a, b) => (b.cost < a.cost ? b : a))
    })
    row = next
  }
  const best = row[want.length]!
  const bad = best.diffs.filter((d) => d.verdict !== 'ok')
  return {
    cost: best.cost,
    verdict: bad.some((d) => d.verdict === 'wrong') ? 'wrong' : bad.length ? 'warn' : 'ok',
    messages: [...new Set(bad.map((d) => d.message!))],
  }
}

/** Dodaje warianty z *io* i bez niego. */
function withPronoun(answer: string): string[] {
  const t = tokens(answer)
  const verb = t.find((x) => x !== 'mi' && x !== 'non' && x !== 'io')
  if (t[0] === 'io') return [answer, answer.replace(/^io\s+/i, '')]
  const isTime = t[0] === 'sono' && (t[1] === 'le' || t[1] === "l'")
  if (verb && FIRST_PERSON.has(verb) && !isTime) return [answer, `Io ${answer.charAt(0).toLowerCase()}${answer.slice(1)}`]
  return [answer]
}

export function checkAnswer(input: string, accepted: string[], knownWords: Iterable<string> = new Set()): CheckResult {
  const got = tokens(input)
  const canonical = accepted[0]!
  if (!got.length) return { verdict: 'wrong', correct: canonical, messages: ['Nic nie wpisano.'] }
  const lexicon = knownWords instanceof Set ? knownWords as Set<string> : new Set(knownWords)
  let best: (Aligned & { answer: string }) | undefined
  for (const base of accepted) for (const answer of withPronoun(base)) {
    const r = align(got, tokens(answer), lexicon)
    if (!best || r.cost < best.cost) best = { ...r, answer }
  }
  const b = best!
  // Gdy odpowiedź jest daleka od wszystkiego, drobiazgowa lista różnic nie pomaga.
  if (b.verdict === 'wrong' && (b.messages.length > 2 || b.cost >= 10 * Math.max(2, tokens(b.answer).length))) {
    return { verdict: 'wrong', correct: canonical, messages: [] }
  }
  return { verdict: b.verdict, correct: b.answer, messages: b.messages }
}

/** „il caffè” → „un caffè”. Uznajemy oba rodzajniki, bo oba pokazują dobry rodzaj. */
export function indefinite(it: string, g: 'm' | 'f'): string | null {
  if (it.startsWith('il ')) return `un ${it.slice(3)}`
  if (it.startsWith('lo ')) return `uno ${it.slice(3)}`
  if (it.startsWith('la ')) return `una ${it.slice(3)}`
  if (it.startsWith("l'")) return g === 'm' ? `un ${it.slice(2)}` : `un'${it.slice(2)}`
  return null
}

export function wordAnswers(w: Word): string[] {
  if (!w.g || w.plural) return w.it
  return [...w.it, ...w.it.map((x) => indefinite(x, w.g!)).filter((x): x is string => x !== null)]
}

/** Wszystkie pojedyncze słowa z podanych tekstów, do odróżniania literówek od innych słów. */
export function vocabulary(texts: Iterable<string>): Set<string> {
  const s = new Set<string>()
  for (const t of texts) for (const x of tokens(t)) s.add(x)
  return s
}

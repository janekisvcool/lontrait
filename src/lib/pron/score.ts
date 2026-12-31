import type { SpokenWord, Unit } from './g2p.ts'
import { CONFUSED, HEARD, LONG } from './phones.ts'

export interface UnitScore { unit: Unit; word: number; /** O ile lepiej (log) pasuje najlepsza pomyłka; ujemne = dobrze. */ gap: number; /** Ta pomyłka: głoski, '' = pominięta. */ heard: string; /** Przewaga długiej nad krótką dla podwójnych spółgłosek. */ length?: number; /** Klatki modelu, w których głoska wypadła. */ at: number }

const LOG0 = -1e9
const add = (a: number, b: number) => (a < b ? b + Math.log1p(Math.exp(a - b)) : a === LOG0 ? LOG0 : a + Math.log1p(Math.exp(b - a)))

/** Log-prawdopodobieństwo ciągu głosek (CTC). `e[i]` to log-prawdopodobieństwa jednej głoski w kolejnych klatkach. */
export function ctc(blank: Float32Array, e: Float32Array[], soft: boolean[] = []): number {
  const T = blank.length, N = e.length
  let b = new Float64Array(N + 1).fill(LOG0), p = new Float64Array(N + 1).fill(LOG0)
  b[0] = 0
  for (let t = 0; t < T; t++) {
    const nb = new Float64Array(N + 1), np = new Float64Array(N + 1).fill(LOG0)
    for (let i = 0; i <= N; i++) nb[i] = add(b[i]!, p[i]!) + blank[t]!
    for (let i = 1; i <= N; i++) {
      let from = add(p[i]!, b[i - 1]!)
      // Różne sąsiednie głoski mogą przejść w siebie bez przerwy.
      if (i > 1 && e[i - 1] !== e[i - 2]) from = add(from, p[i - 1]!)
      if (i > 1 && soft[i - 2]) from = add(from, i > 2 ? add(b[i - 2]!, p[i - 2]!) : b[i - 2]!)
      np[i] = from + e[i - 1]![t]!
    }
    b = nb; p = np
  }
  const end = add(b[N]!, p[N]!)
  return N > 1 && soft[N - 1] ? add(end, add(b[N - 1]!, p[N - 1]!)) : end
}

/** Jak daleko nagraniu do zdania: 0 = idealnie, im więcej, tym mniej to ten tekst. */
export function mismatch(lp: Float32Array, n: number, words: SpokenWord[]): number {
  const T = lp.length / n, cols = new Map<string, Float32Array>()
  const col = (ids: number[]) => { const o = new Float32Array(T); for (let t = 0; t < T; t++) { let s = LOG0; for (const i of ids) s = add(s, lp[t * n + i]!); o[t] = Math.max(s, -14) } return o }
  for (const [k, ids] of Object.entries(HEARD)) cols.set(k, col(ids))
  const blank = col([0]), units = words.flatMap((w) => w.units).filter((u) => HEARD[u.s])
  let free = 0
  for (let t = 0; t < T; t++) { let m = blank[t]!; for (const c of cols.values()) if (c[t]! > m) m = c[t]!; free += m }
  return (free - ctc(blank, units.map((u) => cols.get(u.s)!), units.map((u) => !!u.soft))) / Math.max(1, units.length)
}

/** Ocenia każdą głoskę. `lp`: log-prawdopodobieństwa modelu [klatki × n], głoska 0 to przerwa. */
export function scoreUnits(lp: Float32Array, n: number, words: SpokenWord[]): UnitScore[] {
  const T = lp.length / n
  const col = (ids: number[], minus = 0) => {
    const o = new Float32Array(T)
    for (let t = 0; t < T; t++) { let s = LOG0; for (const i of ids) s = add(s, lp[t * n + i]!); o[t] = Math.max(s, -14) - minus }
    return o
  }
  const cache = new Map<string, Float32Array>()
  const sound = (s: string) => { let c = cache.get(s); if (!c) { c = col(HEARD[s]!); cache.set(s, c) } return c }
  const blank = col([0])
  const flat = words.flatMap((w, word) => w.units.map((unit) => ({ unit, word }))).filter((x) => HEARD[x.unit.s])
  const e = flat.map((x) => sound(x.unit.s)), soft = flat.map((x) => !!x.unit.soft)

  // Dopasowanie w czasie (Viterbi), żeby porównywać tylko okolicę danej głoski.
  const N = e.length, S = 2 * N + 1
  let d = new Float64Array(S).fill(LOG0)
  d[0] = blank[0]!; if (N) d[1] = e[0]![0]!
  const back = new Uint8Array(T * S)
  for (let t = 1; t < T; t++) {
    const q = new Float64Array(S)
    for (let s = 0; s < S; s++) {
      let m = d[s]!, k = 0
      if (s > 0 && d[s - 1]! > m) { m = d[s - 1]!; k = 1 }
      if (s > 1 && s % 2 && d[s - 2]! > m) { m = d[s - 2]!; k = 2 }
      if (s > 3 && s % 2 && soft[(s - 3) / 2] && d[s - 4]! > m) { m = d[s - 4]!; k = 4 }
      back[t * S + s] = k
      q[s] = m + (s % 2 ? e[(s - 1) / 2]![t]! : blank[t]!)
    }
    d = q
  }
  let s = d[S - 1]! >= d[S - 2]! ? S - 1 : S - 2
  const first = new Int32Array(N).fill(-1), last = new Int32Array(N).fill(-1)
  for (let t = T - 1; t >= 0; t--) {
    if (s % 2) { const i = (s - 1) / 2; first[i] = t; if (last[i]! < 0) last[i] = t }
    if (t) s -= back[t * S + s]!
  }
  for (let i = 0; i < N; i++) if (first[i]! < 0) first[i] = last[i] = i ? last[i - 1]! : 0

  const CTX = 3
  return flat.map(({ unit, word }, i) => {
    const a = Math.max(0, i - CTX), z = Math.min(N - 1, i + CTX)
    const t0 = a === 0 ? 0 : Math.min(first[a]!, last[a]!), t1 = z === N - 1 ? T : last[z]! + 1
    const cut = (x: Float32Array) => x.subarray(t0, t1), bl = cut(blank)
    const run = (mid: Float32Array[]) => ctc(bl, [...e.slice(a, i), ...mid, ...e.slice(i + 1, z + 1)].map(cut), [...soft.slice(a, i), ...mid.map(() => false), ...soft.slice(i + 1, z + 1)])
    const good = run([e[i]!])
    let gap = LOG0, heard = ''
    const tries: (string | string[])[] = [...CONFUSED[unit.s]!, []]
    // Nieme „h”: Polacy często je wymawiają.
    if (unit.from === 1 && /^h/i.test(words[word]!.text)) tries.push(['x', unit.s])
    for (const alt of tries) {
      const seq = Array.isArray(alt) ? alt : [alt]
      const v = run(seq.map(sound)) - good
      if (v > gap) { gap = v; heard = seq.join('') }
    }
    const out: UnitScore = { unit, word, gap, heard, at: Math.round((first[i]! + last[i]!) / 2) }
    const long = LONG[unit.s]
    if (long && i > 0) {
      const short = HEARD[unit.s]!.filter((x) => !long.includes(x))
      out.length = Math.max(run([col(long)]), LOG0) - run([col(short)])
    }
    return out
  })
}

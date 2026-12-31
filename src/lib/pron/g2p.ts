/** Głoska włoska i litery, które ją zapisują. */
export interface Unit { s: string; long: boolean; from: number; to: number; /** Może nie wystąpić, np. „i” w „ciao”. */ soft?: boolean }
export interface SpokenWord { text: string; units: Unit[] }

const V = 'aeiouàèéìíòóùú'
const plain: Record<string, string> = { à: 'a', è: 'e', é: 'e', ì: 'i', í: 'i', ò: 'o', ó: 'o', ù: 'u', ú: 'u', y: 'i', w: 'v' }

/** Zapis włoski jest prawie fonetyczny, więc wystarczą reguły. Pomija różnice, których Włosi sami nie trzymają się jednolicie (e/ɛ, o/ɔ, s/z, ts/dz). */
export function wordUnits(word: string): Unit[] {
  const w = word.toLowerCase(), out: Unit[] = []
  const at = (i: number) => w[i] ?? ''
  const front = (c: string) => 'eièéìí'.includes(c) && c !== ''
  const vowel = (c: string) => V.includes(c) && c !== ''
  for (let i = 0; i < w.length;) {
    const c = at(i), start = i
    if (!/\p{L}/u.test(c) || c === 'h') { i++; continue }
    const push = (s: string, long: boolean, len: number, soft = false) => { out.push({ s, long, from: start, to: start + len, ...(soft ? { soft } : {}) }); i = start + len }
    // „i” po ć/dź/sz/ʎ przed samogłoską tylko zmiękcza.
    const silentI = (k: number) => at(k) === 'i' && vowel(at(k + 1))
    if (vowel(c)) {
      const p = plain[c] ?? c
      if (c === 'i' && vowel(at(i + 1))) push('j', false, 1, true)
      else if (c === 'u' && vowel(at(i + 1)) && !out.length) push('w', false, 1)
      else push(p, false, 1)
      continue
    }
    const twin = at(i + 1) === c, n = twin ? 2 : 1, next = at(i + n)
    if (c === 'g' && !twin && at(i + 1) === 'l' && at(i + 2) === 'i' && !/^(gli[ck]|negli[gc]|angli)/.test(w.slice(Math.max(0, i - 2)))) {
      const drop = vowel(at(i + 3)); push('ʎ', false, drop ? 3 : 2); continue
    }
    if (c === 'g' && at(i + 1) === 'n') { push('ɲ', false, silentI(i + 2) ? 3 : 2); continue }
    if (c === 's' && !twin && at(i + 1) === 'c' && front(at(i + 2))) { push('ʃ', false, silentI(i + 2) ? 3 : 2); continue }
    if (c === 'c' && at(i + 1) === 'q') { push('k', true, 2); continue }
    if (c === 'q') { push('k', false, 1); if (at(i) === 'u') { out.push({ s: 'w', long: false, from: i, to: i + 1 }); i++ } continue }
    if (c === 'c' || c === 'g') {
      if (next === 'h') { push(c === 'c' ? 'k' : 'g', twin, n + 1); continue }
      if (front(next)) { push(c === 'c' ? 'tʃ' : 'dʒ', twin, silentI(i + n) ? n + 1 : n); continue }
      push(c === 'c' ? 'k' : 'g', twin, n)
      if (at(i) === 'u' && vowel(at(i + 1))) { out.push({ s: 'w', long: false, from: i, to: i + 1 }); i++ }
      continue
    }
    if (c === 'z') { push('ts', twin, n); continue }
    if (c === 'x') { push('k', false, 1); out.push({ s: 's', long: false, from: start, to: start + 1 }); continue }
    push(plain[c] ?? c, twin, n)
  }
  return out
}

export function phraseWords(text: string): SpokenWord[] {
  return text.replace(/[’`´]/g, "'").split(/[^\p{L}']+/u).filter((t) => /\p{L}/u.test(t)).map((t) => ({ text: t, units: wordUnits(t) })).filter((w) => w.units.length)
}

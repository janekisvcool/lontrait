/** Przygotowanie dźwięku dla modelu głosek: 8 kHz, MFCC 40, normalizacja, okno 3 ramek. */
export const RATE = 8000
const WIN = 200, HOP = 80, NFFT = 256, BANKS = 40, CEPS = 40

/** Zmiana próbkowania z filtrem dolnoprzepustowym (okienkowany sinc). */
export function resample(x: Float32Array, from: number, to = RATE): Float32Array {
  if (from === to) return x
  const ratio = from / to, cut = Math.min(1, to / from) * 0.94, half = Math.ceil(16 / cut)
  const out = new Float32Array(Math.floor(x.length / ratio))
  for (let i = 0; i < out.length; i++) {
    const c = i * ratio, lo = Math.max(0, Math.ceil(c - half)), hi = Math.min(x.length - 1, Math.floor(c + half))
    let s = 0, w = 0
    for (let j = lo; j <= hi; j++) {
      const t = c - j, a = Math.PI * t * cut, k = (t === 0 ? 1 : Math.sin(a) / a) * (0.5 + 0.5 * Math.cos((Math.PI * t) / half))
      s += x[j]! * k; w += k
    }
    out[i] = s / w
  }
  return out
}

/** Ucina ciszę na końcach; `null`, gdy nic nie słychać. */
export function trim(x: Float32Array, rate = RATE): Float32Array | null {
  const n = Math.round(rate * 0.02), e: number[] = []
  for (let i = 0; i + n <= x.length; i += n) { let s = 0; for (let j = i; j < i + n; j++) s += x[j]! ** 2; e.push(Math.sqrt(s / n)) }
  if (!e.length) return null
  const max = Math.max(...e), noise = [...e].sort((a, b) => a - b)[Math.floor(e.length * 0.1)]!
  if (max < 0.006 || max < noise * 2) return null
  const limit = Math.max(max * 0.04, Math.min(noise * 2.5, max * 0.2))
  let a = e.findIndex((v) => v > limit), b = e.length - 1
  while (b > a && e[b]! <= limit) b--
  a = Math.max(0, a - 6); b = Math.min(e.length - 1, b + 8)
  return x.slice(a * n, (b + 1) * n)
}

const mel = (hz: number) => 1127 * Math.log(1 + hz / 700)
const filters = (() => {
  const lo = mel(40), step = (mel(3800) - lo) / (BANKS + 1)
  return Array.from({ length: BANKS }, (_, j) => {
    const l = lo + j * step, c = l + step, r = c + step, f: [number, number][] = []
    for (let i = 0; i < NFFT / 2; i++) { const m = mel((i * RATE) / NFFT); if (m > l && m < r) f.push([i, m < c ? (m - l) / (c - l) : (r - m) / (r - c)]) }
    return f
  })
})()
const win = Float64Array.from({ length: WIN }, (_, i) => (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (WIN - 1))) ** 0.85)
const dct = Array.from({ length: CEPS }, (_, k) => Float64Array.from({ length: BANKS }, (_, n) =>
  Math.sqrt((k ? 2 : 1) / BANKS) * Math.cos((Math.PI * k * (2 * n + 1)) / (2 * BANKS)) * (1 + 11 * Math.sin((Math.PI * k) / 22))))

/** Widmo mocy; prosta FFT w miejscu. */
function power(re: Float64Array, im: Float64Array) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = re[i]!; re[i] = re[j]!; re[j] = t } }
  im.fill(0)
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len, h = len >> 1
    for (let k = 0; k < h; k++) {
      const wr = Math.cos(a * k), wi = Math.sin(a * k)
      for (let i = k; i < n; i += len) {
        const q = i + h, xr = re[q]! * wr - im[q]! * wi, xi = re[q]! * wi + im[q]! * wr
        re[q] = re[i]! - xr; im[q] = im[i]! - xi; re[i] = re[i]! + xr; im[i] = im[i]! + xi
      }
    }
  }
}

/** Zwraca cechy [ramki × 120], co 30 ms. `x` w zakresie -1…1, 8 kHz. */
export function features(x: Float32Array): { data: Float32Array; frames: number } {
  const n = Math.max(0, Math.floor((x.length - WIN) / HOP) + 1)
  const c = new Float64Array(n * CEPS), re = new Float64Array(NFFT), im = new Float64Array(NFFT), fb = new Float64Array(BANKS), y = new Float64Array(WIN)
  for (let t = 0; t < n; t++) {
    let mean = 0
    for (let i = 0; i < WIN; i++) { const s = t * HOP + i; y[i] = x[s]! * 32768; mean += y[i]! }
    mean /= WIN
    re.fill(0)
    for (let i = 0; i < WIN; i++) re[i] = (y[i]! - mean - 0.97 * (y[i ? i - 1 : 0]! - mean)) * win[i]!
    power(re, im)
    for (let j = 0; j < BANKS; j++) { let s = 0; for (const [i, w] of filters[j]!) s += w * (re[i]! ** 2 + im[i]! ** 2); fb[j] = Math.log(Math.max(s, 1e-10)) }
    for (let k = 0; k < CEPS; k++) { let s = 0; for (let j = 0; j < BANKS; j++) s += dct[k]![j]! * fb[j]!; c[t * CEPS + k] = s }
  }
  for (let k = 0; k < CEPS; k++) {
    let m = 0, v = 0
    for (let t = 0; t < n; t++) { const a = c[t * CEPS + k]!; m += a; v += a * a }
    m /= n; const sd = Math.sqrt(Math.max(v / n - m * m, 1e-9))
    for (let t = 0; t < n; t++) c[t * CEPS + k] = (c[t * CEPS + k]! - m) / sd
  }
  const frames = Math.ceil(n / 3), data = new Float32Array(frames * CEPS * 3)
  for (let f = 0; f < frames; f++) [-1, 0, 1].forEach((d, i) => { const t = (f * 3 + d + n) % n; for (let k = 0; k < CEPS; k++) data[(f * 3 + i) * CEPS + k] = c[t * CEPS + k]! })
  return { data, frames }
}

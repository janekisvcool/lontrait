/** Odczyt modelu głosek (dwukierunkowa sieć LSTM, wagi 8-bitowe) bez zewnętrznych bibliotek. */
interface Head { layers: { w: number; in: number; b: number }[]; hidden: number; out: { w: number; b: number; n: number } }
export interface Net { layers: { w: Float32Array; b: Float32Array; in: number }[]; hidden: number; w: Float32Array; b: Float32Array; n: number }

export function loadNet(buf: ArrayBuffer): Net {
  const size = new DataView(buf).getUint32(0, true)
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size))) as Head
  const at = 4 + size
  const matrix = (off: number, rows: number, cols: number) => {
    const scale = new Float32Array(buf, at + off, rows), q = new Int8Array(buf, at + off + rows * 4, rows * cols), w = new Float32Array(rows * cols)
    for (let r = 0; r < rows; r++) { const s = scale[r]!; for (let c = 0; c < cols; c++) w[r * cols + c] = q[r * cols + c]! * s }
    return w
  }
  const H = head.hidden
  return {
    hidden: H, n: head.out.n,
    layers: head.layers.map((l) => ({ w: matrix(l.w, 4 * H, l.in + H), b: new Float32Array(buf, at + l.b, 4 * H), in: l.in })),
    w: matrix(head.out.w, head.out.n, 2 * H), b: new Float32Array(buf, at + head.out.b, head.out.n),
  }
}

/** y = W·x + b, z rozwiniętą pętlą. */
function affine(w: Float32Array, b: Float32Array, x: Float32Array, y: Float32Array) {
  const cols = x.length, fast = cols - (cols % 8)
  for (let r = 0, o = 0; r < y.length; r++) {
    let a0 = 0, a1 = 0, a2 = 0, a3 = 0, c = 0
    for (; c < fast; c += 8, o += 8) {
      a0 += w[o]! * x[c]! + w[o + 1]! * x[c + 1]!
      a1 += w[o + 2]! * x[c + 2]! + w[o + 3]! * x[c + 3]!
      a2 += w[o + 4]! * x[c + 4]! + w[o + 5]! * x[c + 5]!
      a3 += w[o + 6]! * x[c + 6]! + w[o + 7]! * x[c + 7]!
    }
    for (; c < cols; c++, o++) a0 += w[o]! * x[c]!
    y[r] = a0 + a1 + a2 + a3 + b[r]!
  }
}
const sig = (v: number) => 1 / (1 + Math.exp(-v))

/** Zwraca log-prawdopodobieństwa [ramki × n]. */
export function runNet(net: Net, input: Float32Array, frames: number): Float32Array {
  const H = net.hidden
  let cur = input, dim = input.length / frames
  for (let l = 0; l < net.layers.length; l += 2) {
    const out = new Float32Array(frames * 2 * H)
    for (let d = 0; d < 2; d++) {
      const { w, b } = net.layers[l + d]!, x = new Float32Array(dim + H), g = new Float32Array(4 * H), c = new Float32Array(H)
      for (let s = 0; s < frames; s++) {
        const t = d ? frames - 1 - s : s
        x.set(cur.subarray(t * dim, (t + 1) * dim))
        affine(w, b, x, g)
        for (let i = 0; i < H; i++) {
          c[i] = sig(g[H + i]!) * c[i]! + sig(g[i]!) * Math.tanh(g[2 * H + i]!)
          x[dim + i] = sig(g[3 * H + i]!) * Math.tanh(c[i]!)
        }
        out.set(x.subarray(dim), t * 2 * H + d * H)
      }
    }
    cur = out; dim = 2 * H
  }
  const res = new Float32Array(frames * net.n), y = new Float32Array(net.n)
  for (let t = 0; t < frames; t++) {
    affine(net.w, net.b, cur.subarray(t * dim, (t + 1) * dim), y)
    let m = -Infinity, z = 0
    for (const v of y) if (v > m) m = v
    for (const v of y) z += Math.exp(v - m)
    const lz = m + Math.log(z)
    for (let i = 0; i < net.n; i++) res[t * net.n + i] = y[i]! - lz
  }
  return res
}

import { assess, type Assessment } from './assess.ts'
import { features, resample, trim } from './dsp.ts'
import { phraseWords } from './g2p.ts'
import { loadNet, runNet, type Net } from './net.ts'
import { mismatch, scoreUnits } from './score.ts'

export interface Job { id: number; model: string; audio?: Float32Array; rate?: number; /** Uznawane wersje zdania; oceniamy tę, która padła. */ texts?: string[] }
export type Reply = { id: number; result?: Assessment | 'cisza'; error?: string }

let net: Promise<Net> | null = null
const load = (url: string) => {
  net ??= fetch(url).then((r) => { if (!r.ok) throw new Error(`model ${r.status}`); return r.arrayBuffer() }).then(loadNet)
  net.catch(() => { net = null })
  return net
}

self.onmessage = async (e: MessageEvent<Job>) => {
  const { id, model, audio, rate, texts } = e.data
  const reply = (r: Omit<Reply, 'id'>) => self.postMessage({ id, ...r })
  try {
    const n = await load(model)
    if (!audio || !rate || !texts?.length) { reply({}); return }
    const x = trim(resample(audio, rate))
    if (!x || x.length < 1600) { reply({ result: 'cisza' }); return }
    let max = 0
    for (const v of x) max = Math.max(max, Math.abs(v))
    for (let i = 0; i < x.length; i++) x[i] = (x[i]! / max) * 0.5
    const f = features(x)
    const lp = runNet(n, f.data, f.frames)
    const best = texts.map((t) => { const words = phraseWords(t); return { words, off: mismatch(lp, n.n, words) } }).reduce((a, b) => (b.off < a.off ? b : a))
    reply({ result: assess(best.words, scoreUnits(lp, n.n, best.words), best.off) })
  } catch (err) { reply({ error: String(err) }) }
}

import type { Assessment } from './assess.ts'
import type { Job, Reply } from './worker.ts'

/** Ocena wymowy na urządzeniu: nagranie nie jest nigdzie wysyłane ani zapisywane. */
let worker: Worker | null = null
let next = 0
const waiting = new Map<number, (r: Reply) => void>()
const model = () => new URL(`${import.meta.env.BASE_URL}wymowa/model.bin`, location.href).href

function ask(job: Omit<Job, 'id' | 'model'>): Promise<Reply> {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<Reply>) => { waiting.get(e.data.id)?.(e.data); waiting.delete(e.data.id) }
    worker.onerror = () => { waiting.forEach((f, id) => f({ id, error: 'worker' })); waiting.clear(); worker = null }
  }
  const id = ++next
  return new Promise((done) => { waiting.set(id, done); worker!.postMessage({ id, model: model(), ...job }, job.audio ? [job.audio.buffer] : []) })
}

/** Pobiera model (ok. 11 MB, tylko raz), zanim będzie potrzebny. */
export const warmUp = () => void ask({})

export async function assessRecording(blob: Blob, texts: string[]): Promise<Assessment | 'cisza' | null> {
  try {
    const ctx = new OfflineAudioContext(1, 1, 44100)
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer())
    const audio = new Float32Array(buf.length)
    for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) audio[i]! += d[i]! / buf.numberOfChannels }
    const r = await ask({ audio, rate: buf.sampleRate, texts })
    return r.result ?? null
  } catch { return null }
}

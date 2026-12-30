import { useSyncExternalStore } from 'react'

const synth: SpeechSynthesis | undefined = typeof window === 'undefined' ? undefined : window.speechSynthesis
let voice: SpeechSynthesisVoice | null = null
let checked = false
const listeners = new Set<() => void>()

/** Preferuje głosy ulepszone, potem lokalne (działają bez internetu). */
export function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const score = (v: SpeechSynthesisVoice) =>
    (/premium|enhanced|ulepszon|najwyższ|siri/i.test(v.name + v.voiceURI) ? 4 : 0) + (v.localService ? 2 : 0) + (/^it[-_]IT/i.test(v.lang) ? 1 : 0)
    - (/eloquence|compact/i.test(v.voiceURI) ? 1 : 0)
  return voices.filter((v) => /^it([-_]|$)/i.test(v.lang)).sort((a, b) => score(b) - score(a))[0] ?? null
}

function refresh() {
  voice = pickVoice(synth?.getVoices() ?? [])
  listeners.forEach((l) => l())
}
if (synth) {
  refresh()
  synth.addEventListener?.('voiceschanged', refresh)
  // iOS potrafi podać listę głosów dopiero po chwili i bez zdarzenia.
  ;[250, 1000, 2500].forEach((t) => setTimeout(refresh, t))
}
setTimeout(() => { checked = true; listeners.forEach((l) => l()) }, synth ? 2600 : 0)

type VoiceStatus = 'yes' | 'no' | 'checking'
const status = (): VoiceStatus => (voice ? 'yes' : checked ? 'no' : 'checking')
export const hasVoice = () => voice !== null
export const useVoice = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, status)

export function stopSpeaking() { synth?.cancel() }

export function speak(text: string, slow = false) {
  if (!synth || !voice) return
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice
  u.lang = voice.lang
  u.rate = slow ? 0.6 : 0.95
  synth.speak(u)
}

// ——— Rozpoznawanie mowy: wyłącznie dodatek, nic od niego nie zależy ———
interface Recognition { lang: string; maxAlternatives: number; onresult: ((e: { results: { 0: { 0: { transcript: string } } } }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start(): void; abort(): void }
type RecognitionCtor = new () => Recognition
const ctor = (): RecognitionCtor | undefined => {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}
export const canRecognize = () => !PREVIEW && navigator.onLine && !!ctor()

/** Zwraca funkcję przerywającą. `null` oznacza, że nic nie rozpoznano. */
export function recognize(done: (heard: string | null) => void): () => void {
  const C = ctor()
  if (!C) { done(null); return () => undefined }
  let finished = false
  const finish = (v: string | null) => { if (!finished) { finished = true; done(v) } }
  const r = new C()
  r.lang = 'it-IT'
  r.maxAlternatives = 1
  r.onresult = (e) => finish(e.results[0][0].transcript)
  r.onerror = () => finish(null)
  r.onend = () => finish(null)
  try { r.start() } catch { finish(null) }
  return () => { finished = true; r.abort() }
}

/** Wersja otwierana w Claude: bez trybu offline, pliki zapisuje strona nadrzędna, mikrofon działa tylko w przeglądarce. */
export const PREVIEW = import.meta.env.MODE === 'podglad'

/** Włoski głos urządzenia. Używany tylko wtedy, gdy brakuje nagrania lektora. */
const synth: SpeechSynthesis | undefined = typeof window === 'undefined' ? undefined : window.speechSynthesis

export function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const score = (v: SpeechSynthesisVoice) => (/premium|enhanced|ulepszon|siri/i.test(v.name + v.voiceURI) ? 4 : 0) + (v.localService ? 2 : 0) - (/eloquence|compact/i.test(v.voiceURI) ? 1 : 0)
  return voices.filter((v) => /^it([-_]|$)/i.test(v.lang)).sort((a, b) => score(b) - score(a))[0] ?? null
}
export const deviceVoice = () => pickVoice(synth?.getVoices() ?? [])
export const stopDevice = () => synth?.cancel()

export function speakWithDevice(text: string, slow: boolean) {
  const voice = deviceVoice()
  if (!synth || !voice) return
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice; u.lang = voice.lang; u.rate = slow ? 0.6 : 0.95
  synth.speak(u)
}

import { useSyncExternalStore } from 'react'
import { clipName, spokenClips, type Speaker } from '../content/spoken'
import type { Lesson } from '../content/schema'
import { deviceVoice, speakWithDevice, stopDevice } from './speech'

const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='
const url = (text: string, speaker: Speaker) => `${import.meta.env.BASE_URL}glos/${clipName({ text, speaker })}.mp3`

// Jeden odtwarzacz na całą aplikację: iOS pozwala mu grać samodzielnie po pierwszym dotknięciu.
const player = typeof Audio === 'undefined' ? null : new Audio()
const blobs = new Map<string, Promise<string>>()
let turn = 0
let state: { playing: string | null; failed: boolean } = { playing: null, failed: false }
const listeners = new Set<() => void>()
const set = (s: Partial<typeof state>) => { state = { ...state, ...s }; listeners.forEach((l) => l()) }
export const useAudio = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)

if (player) {
  player.addEventListener('ended', () => set({ playing: null }))
  const unlock = () => { if (player.paused && !player.src) { player.src = SILENCE; void player.play().catch(() => undefined) } }
  window.addEventListener('pointerdown', unlock, { once: true, capture: true })
}

// Pobieramy cały plik (a nie strumień), żeby zapisał się na później do nauki bez internetu.
function load(src: string): Promise<string> {
  let b = blobs.get(src)
  if (!b) {
    b = fetch(src).then(async (r) => {
      if (!r.ok || !/audio|octet/.test(r.headers.get('content-type') ?? '')) throw new Error(`brak nagrania ${r.status}`)
      return URL.createObjectURL(await r.blob())
    })
    b.catch(() => blobs.delete(src))
    blobs.set(src, b)
    if (blobs.size > 60) { const [old, p] = blobs.entries().next().value!; blobs.delete(old); void p.then((u) => { if (player?.src !== u) URL.revokeObjectURL(u) }, () => undefined) }
  }
  return b
}
export const preload = (text: string, speaker: Speaker = 'ona') => void load(url(text, speaker)).catch(() => undefined)

export function stopSpeaking() { turn++; player?.pause(); stopDevice(); if (state.playing) set({ playing: null }) }

/** Czyta włoski tekst nagraniem lektora. Bez nagrania próbuje głosu urządzenia. Obietnica kończy się razem z dźwiękiem. */
export async function speak(text: string, { slow = false, speaker = 'ona' as Speaker } = {}): Promise<void> {
  stopSpeaking()
  const mine = turn
  try {
    const src = await load(url(text, speaker))
    if (mine !== turn || !player) return
    player.src = src
    player.preservesPitch = true
    player.playbackRate = slow ? 0.7 : 1
    set({ playing: text, failed: false })
    await player.play()
    await new Promise<void>((done) => { const end = () => { player.removeEventListener('ended', end); player.removeEventListener('pause', end); done() }; player.addEventListener('ended', end); player.addEventListener('pause', end) })
  } catch (e) {
    if (mine !== turn) return
    // Przeglądarka czeka na dotknięcie ekranu: to nie awaria, przycisk zadziała.
    if ((e as Error).name === 'NotAllowedError' || (e as Error).name === 'AbortError') { set({ playing: null }); return }
    if (deviceVoice()) { set({ playing: null, failed: false }); speakWithDevice(text, slow) } else set({ playing: null, failed: true })
  }
}

/** Zapisuje w tle nagrania lekcji, żeby działały bez internetu. */
const fetched = new Set<string>()
export async function keepOffline(lessons: Lesson[]) {
  if (!('caches' in window) || !navigator.serviceWorker?.controller) return
  try {
    const cache = await caches.open('glos')
    for (const l of lessons) {
      if (fetched.has(l.id)) continue
      const missing: string[] = []
      for (const c of spokenClips(l)) { const u = new URL(url(c.text, c.speaker), location.href).href; if (!(await cache.match(u))) missing.push(u) }
      for (let i = 0; i < missing.length; i += 4) await Promise.all(missing.slice(i, i + 4).map((u) => fetch(u).then((r) => (r.ok ? cache.put(u, r) : undefined))))
      fetched.add(l.id)
    }
  } catch { /* brak sieci albo miejsca: spróbujemy przy następnym uruchomieniu */ }
}

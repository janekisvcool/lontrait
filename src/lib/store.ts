import { openDB, type IDBPDatabase } from 'idb'
import { useSyncExternalStore } from 'react'
import { lessons } from '../content'
import type { Verdict } from './check'
import { migrate, VERSION } from './backup'
import { dayKey } from './dates'
import { addSeconds, addSounds, advance, applyOutcome } from './progress'
import { newSession } from './session'
import { emptyState, type AppState, type Step } from './state'

interface Snapshot { ready: boolean; state: AppState; /** Czy zapis na urządzeniu działa. */ saves: boolean }

let snap: Snapshot = { ready: false, state: emptyState(), saves: true }
const listeners = new Set<() => void>()
let db: IDBPDatabase | null = null
let queue: Promise<unknown> = Promise.resolve()

function set(next: Partial<Snapshot>) { snap = { ...snap, ...next }; listeners.forEach((l) => l()) }

function save(state: AppState) {
  if (!db) return
  const d = db
  queue = queue.then(() => d.put('kv', { version: VERSION, data: state }, 'state')).catch(() => set({ saves: false }))
}

function update(fn: (s: AppState) => AppState) {
  const next = fn(snap.state)
  if (next === snap.state) return
  const state = { ...next, rev: snap.state.rev + 1 }
  set({ state })
  save(state)
}

async function read(): Promise<AppState | null> {
  const row = (await db?.get('kv', 'state')) as { version: number; data: unknown } | undefined
  if (!row) return null
  const state = migrate(row.version, row.data)
  // Nie nadpisuj danych, których nie rozumiemy: odłóż je na bok.
  if (!state) await db?.put('kv', row, `odlozone-${Date.now()}`)
  return state
}

export async function init() {
  try {
    db = await openDB('lontra-postepy', 1, { upgrade: (d) => { d.createObjectStore('kv') } })
    const state = await read()
    set({ ready: true, state: state ?? emptyState() })
    void navigator.storage?.persist?.().catch(() => false)
  } catch {
    db = null
    set({ ready: true, saves: false })
  }
  // Drugie okno mogło zapisać nowsze postępy.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    void queue.then(read).then((s) => { if (s && s.rev > snap.state.rev) set({ state: s }) }).catch(() => undefined)
  })
}

export const useStore = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => snap)
export const getState = () => snap.state

export const actions = {
  /** Wraca do dzisiejszej, niedokończonej sesji albo układa nową. */
  startSession() {
    update((s) => {
      const open = s.session && s.session.day === dayKey(Date.now()) && s.session.index < s.session.steps.length
      return open ? s : { ...s, session: newSession(s, lessons, Date.now()) }
    })
  },
  completeStep(verdict: Verdict) { update((s) => advance(s, verdict, Date.now())) },
  /** Pomija krok, którego treści nie ma już w lekcjach. */
  skipStep() { update((s) => (s.session ? { ...s, session: { ...s.session, index: s.session.index + 1 } } : s)) },
  /** Ćwiczenie poza sesją. */
  practice(step: Step, verdict: Verdict) { update((s) => applyOutcome(s, step, verdict, Date.now())) },
  closeSession() { update((s) => (s.session ? { ...s, session: null } : s)) },
  addSounds(sounds: { s: string; bad: boolean }[]) { update((s) => addSounds(s, sounds)) },
  addSeconds(sec: number) { update((s) => addSeconds(s, sec, Date.now())) },
  markBackup() { update((s) => ({ ...s, lastBackup: Date.now() })) },
  replaceAll(state: AppState) { update((s) => ({ ...state, rev: s.rev })) },
}

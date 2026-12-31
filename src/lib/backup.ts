import { emptyState, stateSchema, type AppState } from './state'

/** Zwiększ przy każdej zmianie kształtu danych i dopisz krok w `migrations`. */
export const VERSION = 2

/** `migrations[n]` zamienia dane z wersji n na wersję n + 1. */
const migrations: Record<number, (data: Record<string, unknown>) => Record<string, unknown>> = {
  // 2: teksty do czytania i wyniki wymowy
  1: (d) => ({ ...d, texts: {}, sounds: {} }),
}

export function migrate(version: number, data: unknown): AppState | null {
  if (typeof data !== 'object' || data === null) return null
  let d = data as Record<string, unknown>
  for (let v = version; v < VERSION; v++) {
    const step = migrations[v]
    if (!step) return null
    d = step(d)
  }
  const r = stateSchema.safeParse({ ...emptyState(), ...d })
  return r.success ? r.data : null
}

export function exportBackup(st: AppState, now: number): string {
  // Rozpoczęta sesja zostaje na tym urządzeniu.
  return JSON.stringify({ app: 'lontra', version: VERSION, savedAt: now, data: { ...st, session: null } })
}

export type ImportResult = { ok: true; state: AppState; savedAt: number | null } | { ok: false; error: string }

export function parseBackup(text: string): ImportResult {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { return { ok: false, error: 'Tego pliku nie da się odczytać. Wybierz plik zapisany przez Lontrę.' } }
  if (typeof raw !== 'object' || raw === null || (raw as { app?: unknown }).app !== 'lontra') return { ok: false, error: 'To nie jest kopia z Lontry.' }
  const { version, data, savedAt } = raw as { version?: unknown; data?: unknown; savedAt?: unknown }
  if (typeof version !== 'number') return { ok: false, error: 'W kopii brakuje numeru wersji, więc nie da się jej wczytać.' }
  if (version > VERSION) return { ok: false, error: 'Kopia pochodzi z nowszej wersji Lontry. Zaktualizuj aplikację i spróbuj ponownie.' }
  if (typeof data !== 'object' || data === null || !('cards' in data)) return { ok: false, error: 'Kopia jest niepełna albo pochodzi z innej wersji Lontry. Twoje obecne postępy zostały bez zmian.' }
  const state = migrate(version, data)
  if (!state) return { ok: false, error: 'Kopia jest uszkodzona albo pochodzi z innej wersji Lontry. Twoje obecne postępy zostały bez zmian.' }
  return { ok: true, state: { ...state, session: null }, savedAt: typeof savedAt === 'number' ? savedAt : null }
}

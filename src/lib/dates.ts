/** Dzień w czasie lokalnym, np. „2026-05-04”. */
export function dayKey(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
/** Początek dnia lokalnego przesuniętego o `days`; odporne na zmianę czasu. */
export function startOfDay(ms: number, days = 0): number {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime()
}

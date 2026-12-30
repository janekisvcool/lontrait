import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { speak, useVoice } from '../lib/speech'

const kinds = {
  main: 'bg-main text-main-ink',
  plain: 'bg-card text-ink border border-line',
  soft: 'bg-tint text-ink',
} as const

export function Button({ kind = 'main', className = '', ...p }: { kind?: keyof typeof kinds } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} className={`inline-flex min-h-13 items-center justify-center gap-2 rounded-2xl px-5 py-3 text-center font-semibold active:opacity-80 disabled:opacity-45 ${kinds[kind]} ${className}`} />
}

const paths = {
  sound: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',
  slow: 'M12 7.500V12l3 2M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17z',
  mic: 'M12 3.500a3 3 0 0 0-3 3V11a3 3 0 0 0 6 0V6.500a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v3.500',
  stop: 'M7 7h10v10H7z',
  play: 'M8 5.500v13l10.500-6.500z',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  right: 'M9.500 5.500L16 12l-6.500 6.500',
  left: 'M14.500 5.500L8 12l6.500 6.500',
  today: 'M4 11.500L12 4.500l8 7M6.500 10v9.500h11V10',
  book: 'M12 6.500C10 5 7 4.500 4 4.500v14c3 0 6 .5 8 2 2-1.500 5-2 8-2v-14c-3 0-6 .5-8 2zM12 6.500v14',
  chart: 'M5 19.500v-6M12 19.500v-14M19 19.500v-9',
} as const
export type IconName = keyof typeof paths

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.900} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d={paths[name]} /></svg>
}

/** Odsłuch w tempie normalnym i wolnym. Znika, gdy brakuje włoskiego głosu. */
export function Listen({ text, compact = false }: { text: string; compact?: boolean }) {
  if (useVoice() !== 'yes') return null
  if (compact) return <button type="button" aria-label={`Posłuchaj: ${text}`} onClick={() => speak(text)} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-tint text-main"><Icon name="sound" size={21} /></button>
  return (
    <div className="flex gap-3">
      <Button kind="soft" onClick={() => speak(text)}><Icon name="sound" />Posłuchaj</Button>
      <Button kind="soft" onClick={() => speak(text, true)}><Icon name="slow" />Wolno</Button>
    </div>
  )
}

export function Bar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(value * 100)
  return <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-tint"><div className="h-full rounded-full bg-main transition-[width]" style={{ width: `${pct}%` }} /></div>
}

export function NoVoice() {
  if (useVoice() !== 'no') return null
  return (
    <details className="rounded-2xl bg-warn-bg px-5 py-4 text-warn">
      <summary className="cursor-pointer font-semibold">Brak włoskiego głosu</summary>
      <p className="mt-2 text-ink">Aplikacja działa, ale bez dźwięku. Na iPhonie i iPadzie wejdź w Ustawienia → Dostępność → Treść mówiona (lub „Czytaj i mów”) → Głosy → Włoski. Pobierz głos, najlepiej ulepszony, i otwórz Lontrę ponownie.</p>
    </details>
  )
}

export const Page = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="mx-auto w-full max-w-3xl space-y-6 px-5 pt-[max(1.75rem,env(safe-area-inset-top))] pb-10">
    <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
    {children}
  </div>
)

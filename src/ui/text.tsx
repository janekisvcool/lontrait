import { Fragment, type ReactNode } from 'react'

/** Każdy włoski tekst w aplikacji przechodzi przez ten komponent. */
export function It({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span lang="it" translate="no" className={`font-it ${className}`}>{children}</span>
}

/** Polski tekst z włoskimi wstawkami w *gwiazdkach*. */
export function Rich({ children }: { children: string }) {
  return <>{children.split('*').map((part, i) => (i % 2 ? <It key={i} className="font-semibold">{part}</It> : <Fragment key={i}>{part}</Fragment>))}</>
}

/** 1 słowo, 2 słowa, 5 słów */
export function plural(n: number, one: string, few: string, many: string): string {
  const d = n % 10, h = n % 100
  return `${n} ${n === 1 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many}`
}

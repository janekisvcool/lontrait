import { useMemo } from 'react'
import { Icon } from '../ui/kit'
import { It } from '../ui/text'

/** Stała, ale niezależna od pliku kolejność odpowiedzi. */
export function shuffled(n: number, seed: string): number[] {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 13), 1540483477); const j = (h >>> 0) % (i + 1); [a[i], a[j]] = [a[j]!, a[i]!] }
  return a
}

export function Options({ id, options, answer, lang, picked, onPick }: { id: string; options: string[]; answer: number; lang: 'it' | 'pl'; picked: number | null; onPick: (i: number) => void }) {
  // Nowa kolejność przy każdym wyświetleniu, żeby nie uczyć się położenia.
  const order = useMemo(() => shuffled(options.length, id + Math.floor(Math.random() * 1e6)), [id, options.length])
  return (
    <div className="grid gap-3">
      {order.map((i) => {
        const look = picked === null ? 'border-line' : i === answer ? 'border-ok bg-ok-bg' : i === picked ? 'border-bad bg-bad-bg' : 'border-line opacity-45'
        return <button key={i} type="button" data-option={i} disabled={picked !== null} onClick={() => onPick(i)} className={`flex min-h-15 items-center justify-between gap-3 rounded-2xl border px-5 py-3 text-left text-xl ${look}`}>
          {lang === 'it' ? <It className="text-2xl">{options[i]}</It> : <span>{options[i]}</span>}
          {picked !== null && i === answer && <Icon name="check" />}{picked === i && i !== answer && <Icon name="close" />}
        </button>
      })}
    </div>
  )
}

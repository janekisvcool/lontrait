import { useEffect, useRef, type ReactNode } from 'react'
import type { Verdict } from '../lib/check'
import { Icon, Listen } from './kit'
import { It, Rich } from './text'

const LETTERS = ['à', 'è', 'é', 'ì', 'ò', 'ù', "'"]

export function AnswerInput({ value, onChange, onEnter, disabled, label }: { value: string; onChange: (v: string) => void; onEnter: () => void; disabled: boolean; label: string }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => { ref.current?.focus({ preventScroll: true }) }, [])
  function insert(letter: string) {
    const el = ref.current
    if (!el) return
    const from = el.selectionStart ?? value.length, to = el.selectionEnd ?? from
    onChange(value.slice(0, from) + letter + value.slice(to))
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(from + 1, from + 1) })
  }
  return (
    <div className="space-y-3">
      <input ref={ref} lang="it" aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.stopPropagation(); onEnter() } }}
        autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="done"
        className="font-it w-full rounded-none border-0 border-b-2 border-line bg-transparent px-0 py-2 text-3xl focus:border-main focus:outline-none disabled:opacity-80" />
      {!disabled && <div className="flex gap-1.5" aria-label="Litery z akcentem" role="group">
        {LETTERS.map((l) => <button key={l} type="button" aria-label={l === "'" ? 'apostrof' : l} onPointerDown={(e) => e.preventDefault()} onClick={() => insert(l)} className="font-it h-12 min-w-0 flex-1 rounded-xl bg-card text-2xl">{l}</button>)}
      </div>}
    </div>
  )
}

const looks = {
  ok: { box: 'bg-ok-bg', text: 'text-ok', title: 'Dobrze' },
  warn: { box: 'bg-warn-bg', text: 'text-warn', title: 'Prawie. Zaliczone' },
  wrong: { box: 'bg-bad-bg', text: 'text-bad', title: 'Jeszcze nie' },
} as const

/** Wynik: zawsze poprawna forma i „dlaczego”. */
export function Feedback({ verdict, correct, pl, messages = [], why, onNext, children }: { verdict: Verdict; correct?: string; pl?: string; messages?: string[]; why?: string; onNext: () => void; children?: ReactNode }) {
  const look = looks[verdict]
  const next = useRef<HTMLButtonElement>(null)
  useEffect(() => { next.current?.focus({ preventScroll: true }); next.current?.scrollIntoView({ block: 'nearest' }) }, [])
  return (
    <div role="status" data-verdict={verdict} className={`rise space-y-3 rounded-2xl p-5 ${look.box}`}>
      <p className={`flex items-center gap-2 font-semibold ${look.text}`}>{verdict !== 'wrong' && <Icon name="check" />}{look.title}</p>
      {correct && <div className="flex items-center justify-between gap-3">
        <div><p className="text-3xl leading-snug"><It>{correct}</It></p>{pl && <p className="text-soft">{pl}</p>}</div>
        <Listen compact text={correct} />
      </div>}
      {messages.map((m) => <p key={m}><Rich>{m}</Rich></p>)}
      {why && <p><b>Dlaczego?</b> <Rich>{why}</Rich></p>}
      {children}
      <button ref={next} type="button" data-next onClick={onNext} className="min-h-13 w-full rounded-full bg-main px-5 py-3 font-semibold text-main-ink">Dalej</button>
    </div>
  )
}

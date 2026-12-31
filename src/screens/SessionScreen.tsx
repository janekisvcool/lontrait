import { useEffect, useRef } from 'react'
import { stopSpeaking } from '../lib/audio'
import { pillarOf, type Pillar } from '../lib/session'
import type { Step } from '../lib/state'
import { actions, useStore } from '../lib/store'
import { StepView, stepExists } from '../steps/StepView'
import { Button, Icon } from '../ui/kit'
import { It, plural } from '../ui/text'

export const PILLARS: Record<Pillar, string> = { v: 'Słownictwo', g: 'Gramatyka', s: 'Mówienie' }

/** Liczy tylko czas, gdy ekran jest widoczny i coś się na nim dzieje. */
export function useStudyTime(active: boolean) {
  useEffect(() => {
    if (!active) return
    let last = Date.now()
    const touch = () => { last = Date.now() }
    const events = ['pointerdown', 'keydown'] as const
    events.forEach((e) => window.addEventListener(e, touch))
    const t = setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - last < 90_000) actions.addSeconds(5) }, 5000)
    return () => { clearInterval(t); events.forEach((e) => window.removeEventListener(e, touch)) }
  }, [active])
}

function Progress({ steps, index }: { steps: Step[]; index: number }) {
  const now = steps[index] ? pillarOf(steps[index]) : null
  return (
    <div className="flex flex-1 gap-2" role="group" aria-label={`Krok ${Math.min(index + 1, steps.length)} z ${steps.length}`}>
      {(Object.keys(PILLARS) as Pillar[]).map((p) => {
        const all = steps.filter((s) => pillarOf(s) === p).length
        const done = steps.slice(0, index).filter((s) => pillarOf(s) === p).length
        return <div key={p} className="flex-1"><div className="h-1 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-main transition-[width]" style={{ width: `${all ? (done / all) * 100 : 100}%` }} /></div>
          <p className={`mt-1.5 text-sm ${p === now ? 'font-semibold text-ink' : 'text-soft'}`}>{PILLARS[p]}</p></div>
      })}
    </div>
  )
}

export function SessionScreen({ onExit }: { onExit: () => void }) {
  const session = useStore().state.session
  const box = useRef<HTMLElement>(null)
  const step = session?.steps[session.index]
  const finished = !!session && !step
  useStudyTime(!!step)
  useEffect(() => { box.current?.scrollTo(0, 0); return stopSpeaking }, [session?.index])
  useEffect(() => { if (!session) onExit(); else if (step && !stepExists(step)) actions.skipStep() }, [session, step, onExit])
  // Enter działa też tam, gdzie nie ma pola tekstowego.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || (e.target as HTMLElement).closest('button, input, summary, a')) return
      document.querySelector<HTMLButtonElement>('[data-next]')?.click()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  if (!session) return null

  if (finished) {
    const min = Math.max(1, Math.round(session.sec / 60)), all = session.right + session.wrong
    return (
      <main className="mx-auto flex h-full w-full max-w-xl flex-col justify-center gap-10 px-6 py-10">
        <div className="space-y-4">
          <p className="text-7xl leading-none font-medium tracking-tight"><It>Bravo!</It></p>
          <h1 className="text-2xl font-semibold">Na dziś gotowe</h1>
          <p className="text-lg text-soft">{plural(min, 'minuta', 'minuty', 'minut')} nauki{all > 0 && <>, dobre odpowiedzi: {session.right} z {all}</>}. {session.wrong > 0 ? 'To, co sprawiło kłopot, wróci w następnych dniach.' : 'Powtórki wrócą, gdy przyjdzie ich czas.'}</p>
        </div>
        <div className="grid gap-3">
          <Button onClick={() => { actions.closeSession(); onExit() }}>Zakończ</Button>
          <Button kind="plain" onClick={() => { actions.closeSession(); actions.startSession() }}>Jeszcze jedna sesja</Button>
        </div>
      </main>
    )
  }
  return (
    <div className="flex h-full flex-col">
      <header className="mx-auto flex w-full max-w-2xl items-start gap-3 px-6 pt-[max(.9rem,env(safe-area-inset-top))] pb-3">
        <Progress steps={session.steps} index={session.index} />
        <button type="button" aria-label="Przerwij i wróć później" onClick={onExit} className="-mt-2 inline-flex size-11 items-center justify-center rounded-full text-soft"><Icon name="close" /></button>
      </header>
      <main ref={box} className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-2xl px-6 pt-8 pb-[max(2.500rem,env(safe-area-inset-bottom))]">
          {step && stepExists(step) && <div key={`${session.index}-${step.id}`} data-step={`${step.kind}:${step.id}`} className="rise"><StepView step={step} onDone={(v) => actions.completeStep(v)} /></div>}
        </div>
      </main>
    </div>
  )
}

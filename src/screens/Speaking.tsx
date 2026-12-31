import { useEffect, useRef, useState } from 'react'
import { lessons } from '../content'
import type { Lesson } from '../content/schema'
import { currentLesson, lessonProgress } from '../lib/session'
import { stopSpeaking } from '../lib/audio'
import type { Step } from '../lib/state'
import { actions, useStore } from '../lib/store'
import { StepView } from '../steps/StepView'
import { Icon, Page } from '../ui/kit'
import { useStudyTime } from './SessionScreen'

const MODES = {
  repeat: { title: 'Powtórz', text: 'Słuchasz lektora, nagrywasz się i widzisz, co poprawić.' },
  say: { title: 'Powiedz', text: 'Widzisz zdanie po polsku i mówisz je z pamięci.' },
  dialogue: { title: 'Dialog', text: 'Rozmawiasz w konkretnej sytuacji.' },
} as const
type Mode = keyof typeof MODES

export function Speaking({ onFocus }: { onFocus: (busy: boolean) => void }) {
  const st = useStore().state
  const open = lessons.filter((l) => l === currentLesson(st, lessons) || lessonProgress(st, l).started)
  const [lessonId, setLessonId] = useState((open.at(-1) ?? lessons[0]!).id)
  const [run, setRun] = useState<{ steps: Step[]; at: number } | null>(null)
  const lesson = lessons.find((l) => l.id === lessonId)!
  const top = useRef<HTMLDivElement>(null)
  useStudyTime(!!run)
  useEffect(() => { top.current?.scrollIntoView({ block: 'start' }) }, [run?.at])

  const leave = () => { stopSpeaking(); setRun(null); onFocus(false) }
  function start(mode: Mode, l: Lesson) {
    setRun({ at: 0, steps: mode === 'dialogue' ? [{ kind: 'dialogue', id: l.id }] : l.phrases.map((p): Step => ({ kind: mode, id: p.id })) })
    onFocus(true)
  }
  if (run) {
    const step = run.steps[run.at]!
    return (
      <div ref={top} className="mx-auto w-full max-w-2xl px-6 pt-[max(.9rem,env(safe-area-inset-top))] pb-10">
        <div className="mb-5 flex items-center justify-between"><p className="text-soft">{run.steps.length > 1 ? `${run.at + 1} z ${run.steps.length}` : lesson.title}</p>
          <button type="button" aria-label="Zakończ ćwiczenie" onClick={leave} className="inline-flex size-11 items-center justify-center rounded-full text-soft"><Icon name="close" /></button></div>
        <div key={run.at} data-step={`${step.kind}:${step.id}`} className="rise"><StepView step={step} onDone={(v) => {
          actions.practice(step, v)
          if (run.at + 1 < run.steps.length) setRun({ ...run, at: run.at + 1 })
          else leave()
        }} /></div>
      </div>
    )
  }
  return (
    <Page title="Mówienie">
      <label className="block space-y-2"><span className="font-semibold">Temat</span>
        <select value={lessonId} onChange={(e) => setLessonId(e.target.value)} className="block min-h-13 w-full rounded-2xl border border-line bg-bg px-4 text-lg text-ink">{open.map((l) => <option key={l.id} value={l.id}>{l.order}. {l.title}</option>)}</select></label>
      <div className="divide-y divide-line border-y border-line">{(Object.keys(MODES) as Mode[]).map((m) => <button key={m} type="button" onClick={() => start(m, lesson)} className="flex w-full items-center justify-between gap-4 py-5 text-left"><span><span className="block text-2xl font-semibold">{MODES[m].title}</span><span className="text-soft">{MODES[m].text}</span></span><Icon name="right" /></button>)}</div>
      <p className="text-soft">Wymowę ocenia sam telefon. Nagrania nigdzie nie są wysyłane i znikają, gdy przejdziesz dalej.</p>
    </Page>
  )
}

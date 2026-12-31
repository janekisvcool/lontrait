import { useState } from 'react'
import { lessonById, lessons } from '../content'
import type { Lesson } from '../content/schema'
import { currentLesson, lessonProgress } from '../lib/session'
import { useStore } from '../lib/store'
import { Rule } from '../steps/grammar'
import { ReadingText } from '../steps/reading'
import { Bar, Icon, Listen, Page } from '../ui/kit'
import { It, Rich } from '../ui/text'

const LEVELS: [Lesson['level'], string][] = [['A0', 'Pierwsze kroki'], ['A1', 'Codzienne sytuacje'], ['A2', 'Opowiadanie o sobie'], ['B1', 'Opinie i plany'], ['B2', 'Swobodna rozmowa'], ['C1', 'Styl i odcienie znaczeń']]

export function Lessons({ onLesson }: { onLesson: (id: string) => void }) {
  const st = useStore().state
  const current = currentLesson(st, lessons)
  const [level, setLevel] = useState<Lesson['level']>(current?.level ?? 'C1')
  return (
    <Page title="Lekcje">
      <div className="space-y-4">
        <div role="group" aria-label="Poziom" className="grid grid-cols-6 border-b border-line">
          {LEVELS.map(([l]) => <button key={l} type="button" aria-pressed={l === level} onClick={() => setLevel(l)} className={`-mb-px min-h-12 border-b-2 text-lg ${l === level ? 'border-main font-semibold text-main' : 'border-transparent text-soft'}`}>{l}</button>)}
        </div>
        <p className="text-soft">{LEVELS.find(([l]) => l === level)![1]}. Codzienna sesja sama prowadzi przez lekcje po kolei.</p>
      </div>
      <ul className="divide-y divide-line border-y border-line">
        {lessons.filter((l) => l.level === level).map((l) => {
          const p = lessonProgress(st, l)
          return <li key={l.id}><button type="button" onClick={() => onLesson(l.id)} className="flex w-full items-start gap-4 py-4 text-left">
            <span className={`w-8 shrink-0 pt-0.5 tabular-nums ${l === current ? 'font-semibold text-main' : 'text-soft'}`}>{p.done ? <Icon name="check" /> : l.order}</span>
            <span className="min-w-0 flex-1 space-y-1"><span className="block text-xl leading-tight font-semibold">{l.title}</span><span className="block text-soft">{l.goal}</span>{p.started && !p.done && <span className="block pt-2"><Bar value={p.total} label={`Postęp: ${l.title}`} /></span>}</span>
          </button></li>
        })}
      </ul>
    </Page>
  )
}

export function LessonScreen({ id, onBack }: { id: string; onBack: () => void }) {
  const st = useStore().state
  const l = lessonById.get(id)!
  const p = lessonProgress(st, l)
  const list = 'divide-y divide-line border-y border-line'
  return (
    <div className="mx-auto w-full max-w-2xl space-y-12 px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-14">
      <div className="space-y-5">
        <button type="button" onClick={onBack} className="-ml-2 inline-flex min-h-11 items-center gap-1 text-main"><Icon name="left" />Wróć</button>
        <div><p className="text-soft">Lekcja {l.order} · {l.level}</p><h1 className="text-[clamp(2.25rem,10vw,3rem)] leading-[1.05] break-words font-medium tracking-tight"><It>{l.titleIt}</It></h1><p className="mt-2 text-xl font-semibold">{l.title}</p><p className="text-soft">{l.goal}</p></div>
        <div className="grid grid-cols-3 gap-5">{([['Słowa', p.words], ['Gramatyka', p.exercises], ['Mówienie', p.speaking]] as const).map(([n, v]) => <div key={n} className="space-y-2"><p className="text-sm text-soft">{n}</p><Bar value={v} label={n} /></div>)}</div>
      </div>
      <section className="space-y-4"><h2 className="text-2xl font-semibold">Słowa</h2>
        <ul className={list}>{l.words.map((w) => <li key={w.id} className="flex items-center justify-between gap-3 py-3"><div><p><It className="text-2xl">{w.it[0]}</It> <span className="text-soft">{w.pron}</span></p><p>{w.pl}</p>{w.note && <p className="text-base text-soft"><Rich>{w.note}</Rich></p>}</div><Listen compact text={w.it[0]!} /></li>)}</ul></section>
      <section className="space-y-5"><h2 className="text-2xl font-semibold">{l.grammar.title}</h2><Rule lesson={l} /></section>
      {l.reading && <section className="space-y-5"><h2 className="text-2xl font-semibold">Tekst: <It>{l.reading.title}</It></h2><ReadingText reading={l.reading} /></section>}
      <section className="space-y-4"><h2 className="text-2xl font-semibold">Zwroty</h2>
        <ul className={list}>{l.phrases.map((x) => <li key={x.id} className="flex items-center justify-between gap-3 py-3"><div><p className="text-2xl leading-snug"><It>{x.it[0]}</It></p><p className="text-soft">{x.pl}</p></div><Listen compact text={x.it[0]!} /></li>)}</ul></section>
    </div>
  )
}

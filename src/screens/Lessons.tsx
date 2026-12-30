import { lessonById, lessons } from '../content'
import { currentLesson, lessonProgress } from '../lib/session'
import { useStore } from '../lib/store'
import { Rule } from '../steps/grammar'
import { Bar, Icon, Listen, Page } from '../ui/kit'
import { It, Rich } from '../ui/text'

export function Lessons({ onLesson }: { onLesson: (id: string) => void }) {
  const st = useStore().state
  const current = currentLesson(st, lessons)
  return (
    <Page title="Lekcje">
      <p className="text-soft">Codzienna sesja sama prowadzi Cię przez lekcje po kolei. Tu możesz zajrzeć do każdej.</p>
      <ul className="space-y-3">
        {lessons.map((l) => {
          const p = lessonProgress(st, l)
          return <li key={l.id}><button type="button" onClick={() => onLesson(l.id)} className={`flex w-full items-center gap-4 rounded-3xl bg-card p-4 text-left ${l === current ? 'ring-2 ring-main' : ''}`}>
            <span className={`flex size-12 shrink-0 items-center justify-center rounded-full text-lg font-bold ${p.done ? 'bg-main text-main-ink' : 'bg-tint'}`}>{p.done ? <Icon name="check" /> : l.order}</span>
            <span className="min-w-0 flex-1 space-y-1.5"><span className="block text-xl leading-tight font-bold">{l.title}</span><span className="block text-soft">{l.goal}</span>{p.started && !p.done && <Bar value={p.total} label={`Postęp: ${l.title}`} />}</span>
            <Icon name="right" /></button></li>
        })}
      </ul>
    </Page>
  )
}

export function LessonScreen({ id, onBack }: { id: string; onBack: () => void }) {
  const st = useStore().state
  const l = lessonById.get(id)!
  const p = lessonProgress(st, l)
  return (
    <div className="mx-auto w-full max-w-3xl space-y-9 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-10">
      <div className="space-y-3">
        <button type="button" onClick={onBack} className="-ml-2 inline-flex min-h-11 items-center gap-1 font-semibold text-main"><Icon name="left" />Wróć</button>
        <h1 className="text-4xl leading-tight font-bold">{l.title}</h1>
        <p className="text-lg"><It className="text-soft">{l.titleIt}</It><span className="text-soft"> · {l.level}</span><br />{l.goal}</p>
        <div className="grid grid-cols-3 gap-4">{([['Słowa', p.words], ['Gramatyka', p.exercises], ['Mówienie', p.speaking]] as const).map(([n, v]) => <div key={n} className="space-y-1.5"><p className="text-soft">{n}</p><Bar value={v} label={n} /></div>)}</div>
      </div>
      <section className="space-y-3"><h2 className="text-2xl font-bold">Słowa</h2>
        <ul className="divide-y divide-line rounded-3xl bg-card px-5">{l.words.map((w) => <li key={w.id} className="flex items-center justify-between gap-3 py-3"><div><p className="text-xl"><It className="font-semibold">{w.it[0]}</It> <span className="text-base text-soft">{w.pron}</span></p><p>{w.pl}</p>{w.note && <p className="text-base text-soft"><Rich>{w.note}</Rich></p>}</div><Listen compact text={w.it[0]!} /></li>)}</ul></section>
      <section className="space-y-4"><h2 className="text-2xl font-bold">{l.grammar.title}</h2><Rule lesson={l} /></section>
      <section className="space-y-3"><h2 className="text-2xl font-bold">Zwroty</h2>
        <ul className="divide-y divide-line rounded-3xl bg-card px-5">{l.phrases.map((x) => <li key={x.id} className="flex items-center justify-between gap-3 py-3"><div><p className="text-xl"><It className="font-semibold">{x.it[0]}</It></p><p>{x.pl}</p></div><Listen compact text={x.it[0]!} /></li>)}</ul></section>
    </div>
  )
}

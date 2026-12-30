import { lessons } from '../content'
import { dayKey, startOfDay } from '../lib/dates'
import { buildSession, currentLesson, lessonProgress, secondsOf, type Pillar } from '../lib/session'
import { hasVoice, useVoice } from '../lib/speech'
import type { AppState, Step } from '../lib/state'
import { actions, useStore } from '../lib/store'
import { Bar, Button, Icon, NoVoice } from '../ui/kit'
import { River } from '../ui/River'
import { It, plural } from '../ui/text'
import { PILLARS } from './SessionScreen'

export function describe(steps: Step[]): Record<Pillar, string> {
  const n = (f: (s: Step) => boolean) => steps.filter(f).length
  const join = (...x: (string | false)[]) => x.filter(Boolean).join(', ')
  const fresh = n((s) => s.kind === 'newWord')
  const reviews = n((s) => s.kind === 'recall' || s.kind === 'hear') - fresh
  const ex = n((s) => s.kind === 'exercise')
  const phrases = new Set(steps.filter((s) => s.kind === 'say' || s.kind === 'repeat').map((s) => s.id)).size
  return {
    v: join(fresh > 0 && plural(fresh, 'nowe słowo', 'nowe słowa', 'nowych słów'), reviews > 0 && plural(reviews, 'powtórka', 'powtórki', 'powtórek')),
    g: join(n((s) => s.kind === 'grammar') > 0 && 'nowa zasada', ex > 0 && plural(ex, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')),
    s: join(phrases > 0 && plural(phrases, 'zwrot', 'zwroty', 'zwrotów'), n((s) => s.kind === 'dialogue') > 0 && 'dialog'),
  }
}

function Week({ st, now }: { st: AppState; now: number }) {
  const monday = -((new Date(now).getDay() + 6) % 7)
  return (
    <ul className="grid grid-cols-7 gap-1" aria-label="Ten tydzień">
      {['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'].map((name, i) => {
        const key = dayKey(startOfDay(now, monday + i)), day = st.days[key], done = !!day?.sessions, today = key === dayKey(now)
        return <li key={name} className="flex flex-col items-center gap-1.5">
          <span aria-label={done ? 'sesja ukończona' : day ? 'sesja zaczęta' : 'bez nauki'} role="img" className={`flex size-10 items-center justify-center rounded-full ${done ? 'bg-main text-main-ink' : day ? 'bg-tint text-main' : 'border-2 border-line'} ${today ? 'ring-2 ring-main ring-offset-2 ring-offset-bg' : ''}`}>{done && <Icon name="check" size={20} />}</span>
          <span className={`text-sm ${today ? 'font-semibold' : 'text-soft'}`}>{name}</span></li>
      })}
    </ul>
  )
}

export function Today({ onStart, onLesson }: { onStart: () => void; onLesson: (id: string) => void }) {
  const { state: st, saves } = useStore()
  const voice = useVoice() === 'yes'
  const now = Date.now(), today = dayKey(now)
  const open = st.session?.day === today && st.session.index < st.session.steps.length ? st.session : null
  const steps = open ? open.steps.slice(open.index) : buildSession(st, lessons, now, voice)
  const plan = describe(steps), doneToday = !!st.days[today]?.sessions
  const lesson = currentLesson(st, lessons)
  const minutes = Math.max(1, Math.round(secondsOf(steps) / 60))
  return (
    <div>
      <div className="relative">
        <River className="h-[34vh] max-h-80 min-h-52 w-full" />
        <h1 className="absolute inset-x-0 top-0 mx-auto max-w-3xl px-5 pt-[max(1.500rem,env(safe-area-inset-top))] text-3xl font-bold tracking-tight">{doneToday && !open ? 'Na dziś gotowe' : st.rev === 0 ? <>Ciao! Zaczynamy</> : 'Dzisiejsza nauka'}</h1>
      </div>
      <div className="mx-auto max-w-3xl space-y-8 px-5 pt-6 pb-10">
        {!saves && <p className="rounded-2xl bg-bad-bg px-5 py-4 text-bad">Ta przeglądarka nie pozwala zapisać postępów. Wyłącz tryb prywatny albo otwórz Lontrę z ikony.</p>}
        <NoVoice />
        <section className="space-y-5">
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
            {(['v', 'g', 's'] as const).map((p) => plan[p] && <div key={p} className="flex items-baseline justify-between gap-3 sm:block"><dt className="font-semibold">{PILLARS[p]}</dt><dd className="text-right text-soft sm:text-left">{plan[p]}</dd></div>)}
          </dl>
          <Button kind={doneToday && !open ? 'plain' : 'main'} className="min-h-16 w-full text-xl" onClick={() => { actions.startSession(hasVoice()); onStart() }}>{open ? `Dokończ, około ${minutes} min` : doneToday ? 'Jeszcze jedna sesja' : `Zacznij, około ${minutes} min`}</Button>
        </section>
        {lesson ? <button type="button" onClick={() => onLesson(lesson.id)} className="block w-full space-y-3 rounded-3xl bg-card p-5 text-left">
            <span className="flex items-center justify-between gap-3"><span><span className="block text-soft">Lekcja {lesson.order} z {lessons.length}</span><span className="block text-2xl font-bold">{lesson.title}</span><It className="text-lg text-soft">{lesson.titleIt}</It></span><Icon name="right" /></span>
            <Bar value={lessonProgress(st, lesson).total} label="Postęp lekcji" />
          </button>
          : <p className="rounded-3xl bg-card p-5 text-lg">Wszystkie {plural(lessons.length, 'lekcja', 'lekcje', 'lekcji')} za Tobą. Codzienne sesje to teraz powtórki.</p>}
        <section className="space-y-3"><h2 className="text-xl font-bold">Ten tydzień</h2><Week st={st} now={now} /></section>
      </div>
    </div>
  )
}

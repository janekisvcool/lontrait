import { useEffect } from 'react'
import { lessons } from '../content'
import { keepOffline } from '../lib/audio'
import { dayKey, startOfDay } from '../lib/dates'
import { buildSession, currentLesson, lessonProgress, secondsOf, type Pillar } from '../lib/session'
import type { AppState, Step } from '../lib/state'
import { actions, useStore } from '../lib/store'
import { Bar, Button, Icon, Listen } from '../ui/kit'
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
    v: join(fresh > 0 && plural(fresh, 'nowe słowo', 'nowe słowa', 'nowych słów'), n((s) => s.kind === 'text') > 0 && 'tekst', reviews > 0 && plural(reviews, 'powtórka', 'powtórki', 'powtórek')),
    g: join(n((s) => s.kind === 'grammar') > 0 && 'nowa zasada', ex > 0 && plural(ex, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')),
    s: join(phrases > 0 && plural(phrases, 'zwrot', 'zwroty', 'zwrotów'), n((s) => s.kind === 'dialogue') > 0 && 'dialog'),
  }
}

function Week({ st, now }: { st: AppState; now: number }) {
  const monday = -((new Date(now).getDay() + 6) % 7)
  return (
    <ul className="flex justify-between" aria-label="Ten tydzień">
      {['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'].map((name, i) => {
        const key = dayKey(startOfDay(now, monday + i)), day = st.days[key], done = !!day?.sessions, today = key === dayKey(now)
        return <li key={name} className="flex w-8 flex-col items-center gap-2">
          <span aria-label={done ? 'sesja ukończona' : day ? 'sesja zaczęta' : 'bez nauki'} role="img" className={`size-2.5 rounded-full ${done ? 'bg-main' : day ? 'bg-tint ring-1 ring-main' : 'bg-line'}`} />
          <span className={`text-sm ${today ? 'font-semibold' : 'text-soft'}`}>{name}</span></li>
      })}
    </ul>
  )
}

export function Today({ onStart, onLesson }: { onStart: () => void; onLesson: (id: string) => void }) {
  const { state: st, saves } = useStore()
  const now = Date.now(), today = dayKey(now)
  const open = st.session?.day === today && st.session.index < st.session.steps.length ? st.session : null
  const steps = open ? open.steps.slice(open.index) : buildSession(st, lessons, now)
  const plan = describe(steps), doneToday = !!st.days[today]?.sessions
  const lesson = currentLesson(st, lessons)
  const shown = lesson ?? lessons.at(-1)!
  // Zdanie na dziś: codziennie inne, z bieżącej lekcji.
  const phrase = shown.phrases[Math.floor(startOfDay(now) / 86_400_000) % shown.phrases.length]!
  const minutes = Math.max(1, Math.round(secondsOf(steps) / 60))
  useEffect(() => {
    // Bieżąca i następna lekcja mają działać bez internetu.
    const at = lessons.indexOf(shown)
    const t = setTimeout(() => void keepOffline(lessons.slice(at, at + 2)), 2500)
    return () => clearTimeout(t)
  }, [shown])
  return (
    <div className="mx-auto flex min-h-full max-w-2xl flex-col gap-10 px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-10">
      <h1 className="text-soft">{new Date(now).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })}{doneToday && !open && <span className="text-ok"> · na dziś gotowe</span>}</h1>
      <section aria-label="Zdanie na dziś" className="flex flex-1 flex-col justify-center gap-4 py-4">
        <p className="text-[clamp(2.75rem,11vw,4.5rem)] leading-[1.04] font-medium tracking-[-0.025em]"><It>{phrase.it[0]}</It></p>
        <div className="flex items-center justify-between gap-4"><p className="text-lg text-soft">{phrase.pl}</p><Listen compact text={phrase.it[0]!} /></div>
      </section>
      {!saves && <p className="rounded-2xl bg-bad-bg px-5 py-4 text-bad">Ta przeglądarka nie pozwala zapisać postępów. Wyłącz tryb prywatny albo otwórz Lontrę z ikony.</p>}
      <section className="space-y-6">
        <dl className="divide-y divide-line border-y border-line">
          {(['v', 'g', 's'] as const).map((p) => plan[p] && <div key={p} className="flex items-baseline justify-between gap-4 py-2.5"><dt>{PILLARS[p]}</dt><dd className="text-right text-soft">{plan[p]}</dd></div>)}
        </dl>
        <Button kind={doneToday && !open ? 'plain' : 'main'} className="min-h-15 w-full text-lg" onClick={() => { actions.startSession(); onStart() }}>{open ? `Dokończ, około ${minutes} min` : doneToday ? 'Jeszcze jedna sesja' : `Zacznij, około ${minutes} min`}</Button>
      </section>
      {lesson ? <button type="button" onClick={() => onLesson(lesson.id)} className="w-full space-y-3 text-left">
          <span className="flex items-center justify-between gap-3"><span><span className="block text-soft">Lekcja {lesson.order} z {lessons.length} · {lesson.level}</span><span className="block text-xl font-semibold">{lesson.title}</span></span><Icon name="right" /></span>
          <Bar value={lessonProgress(st, lesson).total} label="Postęp lekcji" />
        </button>
        : <p className="text-lg">Wszystkie {plural(lessons.length, 'lekcja', 'lekcje', 'lekcji')} za tobą. Codzienne sesje to teraz powtórki.</p>}
      <Week st={st} now={now} />
    </div>
  )
}

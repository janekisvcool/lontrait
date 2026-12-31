import { useCallback, useEffect, useRef, useState } from 'react'
import { useStore } from './lib/store'
import { LessonScreen, Lessons } from './screens/Lessons'
import { Progress } from './screens/Progress'
import { SessionScreen } from './screens/SessionScreen'
import { Speaking } from './screens/Speaking'
import { Today } from './screens/Today'
import { Icon, type IconName } from './ui/kit'

const TABS = [['today', 'Dziś', 'today'], ['lessons', 'Lekcje', 'book'], ['speaking', 'Mówienie', 'mic'], ['progress', 'Postępy', 'chart']] as const satisfies readonly (readonly [string, string, IconName])[]
type Tab = (typeof TABS)[number][0]

export function App() {
  const { ready } = useStore()
  const [tab, setTab] = useState<Tab>('today')
  const [lesson, setLesson] = useState<string | null>(null)
  const [studying, setStudying] = useState(false)
  const [busy, setBusy] = useState(false)
  const main = useRef<HTMLElement>(null)
  const exit = useCallback(() => setStudying(false), [])
  useEffect(() => { main.current?.scrollTo(0, 0) }, [tab, lesson, busy])
  if (!ready) return null
  if (studying) return <SessionScreen onExit={exit} />
  return (
    <div className="flex h-full flex-col md:flex-row-reverse">
      <main ref={main} className="flex-1 overflow-y-auto">
        {lesson ? <LessonScreen id={lesson} onBack={() => setLesson(null)} />
          : tab === 'today' ? <Today onStart={() => setStudying(true)} onLesson={setLesson} />
          : tab === 'lessons' ? <Lessons onLesson={setLesson} />
          : tab === 'speaking' ? <Speaking onFocus={setBusy} /> : <Progress />}
      </main>
      {!busy && <nav aria-label="Główne menu" className="flex shrink-0 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] md:w-24 md:flex-col md:justify-center md:gap-2 md:border-t-0 md:border-r md:pl-[env(safe-area-inset-left)]">
        {TABS.map(([id, name, icon]) => { const on = tab === id; return <button key={id} type="button" aria-current={on ? 'page' : undefined} onClick={() => { setTab(id); setLesson(null) }} className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-sm md:min-h-20 md:flex-none ${on ? 'font-semibold text-main' : 'text-soft'}`}><Icon name={icon} size={26} />{name}</button> })}
      </nav>}
    </div>
  )
}

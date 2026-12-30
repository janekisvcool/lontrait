import { useRef, useState } from 'react'
import { exerciseById, lessonOf, lessons, wordById } from '../content'
import { exportBackup, parseBackup } from '../lib/backup'
import { dayKey, startOfDay } from '../lib/dates'
import { lessonProgress } from '../lib/session'
import { PREVIEW } from '../lib/speech'
import { isStrong } from '../lib/srs'
import type { AppState } from '../lib/state'
import { actions, getState, useStore } from '../lib/store'
import { Button, Page } from '../ui/kit'
import { It, plural } from '../ui/text'

const wordsIn = (st: AppState) => Object.keys(st.cards).filter((id) => wordById.has(id))
const date = (ms: number) => new Date(ms).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' })

/** Minuty z ostatnich 14 dni. */
function Chart({ st, now }: { st: AppState; now: number }) {
  const days = Array.from({ length: 14 }, (_, i) => { const t = startOfDay(now, i - 13); return { t, min: Math.round((st.days[dayKey(t)]?.sec ?? 0) / 60) } })
  const max = Math.max(20, ...days.map((d) => d.min))
  return (
    <figure className="space-y-2">
      <div className="relative flex h-36 items-end gap-1.5" role="img" aria-label={`Minuty nauki, ostatnie 14 dni: ${days.map((d) => d.min).join(', ')}`}>
        <div className="absolute inset-x-0 border-t border-dashed border-soft" style={{ bottom: `${(15 / max) * 100}%` }}><span className="absolute -top-6 right-0 text-sm text-soft">15 min</span></div>
        {days.map((d) => <div key={d.t} title={`${date(d.t)}: ${d.min} min`} className={`flex-1 rounded-t-md ${d.min ? 'bg-main' : 'bg-line'}`} style={{ height: d.min ? `${(d.min / max) * 100}%` : '3px' }} />)}
      </div>
      <figcaption className="flex justify-between text-sm text-soft"><span>dwa tygodnie temu</span><span>dziś</span></figcaption>
    </figure>
  )
}

interface ClaudePage { use(name: 'downloads'): Promise<{ save(f: { filename: string; data: string }): Promise<unknown> } | null> }

/** Zwraca `false`, gdy zapis anulowano. Rzuca błąd, gdy się nie udał. */
async function saveFile(name: string, text: string): Promise<boolean> {
  if (PREVIEW) {
    // W Claude plik zapisuje strona nadrzędna.
    const downloads = await (window as unknown as { claude?: ClaudePage }).claude?.use('downloads')
    if (!downloads) throw new Error('brak zapisu plików')
    try { await downloads.save({ filename: name, data: text }); return true } catch (e) { if ((e as { code?: string }).code === 'declined') return false; throw e }
  }
  const file = new File([text], name, { type: 'application/json' })
  // Na iPhonie i iPadzie okno udostępniania pozwala wybrać „Zachowaj w Plikach”.
  if (/iPad|iPhone|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true } catch (e) { if ((e as Error).name === 'AbortError') return false }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
  return true
}

function Backup({ st, now }: { st: AppState; now: number }) {
  const input = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null)
  const [pending, setPending] = useState<{ state: AppState; savedAt: number | null } | null>(null)
  const late = st.lastBackup === null ? wordsIn(st).length > 0 : now - st.lastBackup > 7 * 86_400_000
  async function pick(file: File | undefined) {
    if (input.current) input.current.value = ''
    if (!file) return
    const r = parseBackup(await file.text().catch(() => ''))
    setMessage(r.ok ? null : { bad: true, text: r.error })
    setPending(r.ok ? r : null)
  }
  async function save() {
    try {
      if (await saveFile(`lontra-kopia-${dayKey(Date.now())}.json`, exportBackup(getState(), Date.now()))) { actions.markBackup(); setMessage({ bad: false, text: 'Kopia gotowa.' }) }
    } catch { setMessage({ bad: true, text: 'Nie udało się zapisać kopii. Spróbuj jeszcze raz albo otwórz Lontrę w Safari.' }) }
  }
  return (
    <div className="space-y-4 rounded-3xl bg-card p-5">
      <p>{st.lastBackup ? `Ostatnia kopia: ${date(st.lastBackup)}.` : 'Nie masz jeszcze kopii.'} {late && <b>Warto teraz ją zapisać.</b>} <span className="text-soft">Postępy są tylko na tym urządzeniu.{PREVIEW && ' Przeglądarka może je usunąć, zwłaszcza po dłuższej przerwie, więc zapisuj kopię co tydzień.'}</span></p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Button onClick={() => void save()}>Zapisz kopię</Button>
        <Button kind="plain" onClick={() => input.current?.click()}>Wczytaj kopię</Button>
      </div>
      <input ref={input} type="file" accept=".json,application/json" aria-label="Plik z kopią" className="sr-only" tabIndex={-1} onChange={(e) => void pick(e.target.files?.[0])} />
      {pending && <div role="alert" className="space-y-3 rounded-2xl bg-warn-bg p-4">
        <p>Kopia{pending.savedAt ? ` z dnia ${date(pending.savedAt)}` : ''}: {plural(wordsIn(pending.state).length, 'słowo', 'słowa', 'słów')}. Na tym urządzeniu masz teraz: {plural(wordsIn(st).length, 'słowo', 'słowa', 'słów')}. Wczytanie <b>zastąpi</b> obecne postępy.</p>
        <div className="grid grid-cols-2 gap-3"><Button kind="plain" onClick={() => setPending(null)}>Anuluj</Button><Button onClick={() => { actions.replaceAll(pending.state); setPending(null); setMessage({ bad: false, text: 'Kopia wczytana.' }) }}>Zastąp</Button></div></div>}
      <p role="status" className={message?.bad ? 'text-bad' : 'text-ok'}>{message?.text}</p>
    </div>
  )
}

export function Progress() {
  const st = useStore().state
  const now = Date.now(), words = wordsIn(st)
  const facts = [
    [words.length, `poznane słowa (w kursie: ${wordById.size})`],
    [words.filter((id) => isStrong(st.cards[id])).length, 'słowa utrwalone na ponad 3 tygodnie'],
    [lessons.filter((l) => lessonProgress(st, l).done).length, `ukończone lekcje (w kursie: ${lessons.length})`],
    [Object.values(st.days).filter((d) => d.sessions > 0).length, 'dni z pełną sesją'],
  ] as const
  const hard = Object.entries(st.mistakes).filter(([id]) => exerciseById.has(id)).sort((a, b) => b[1].count - a[1].count).slice(0, 5)
  return (
    <Page title="Postępy">
      <dl className="grid grid-cols-2 gap-x-5 gap-y-6">{facts.map(([n, t]) => <div key={t} className="flex flex-col-reverse justify-end"><dt className="text-soft">{t}</dt><dd className="text-5xl leading-none font-bold tabular-nums">{n}</dd></div>)}</dl>
      <section className="space-y-6 rounded-3xl bg-card p-5"><h2 className="text-xl font-bold">Minuty nauki</h2><Chart st={st} now={now} /></section>
      {hard.length > 0 && <section className="space-y-3"><h2 className="text-xl font-bold">Wróci do poprawki</h2>
        <ul className="divide-y divide-line rounded-3xl bg-card px-5">{hard.map(([id]) => { const e = exerciseById.get(id)!; return <li key={id} className="py-3"><p>{'answers' in e ? (e.type === 'gap' && !e.it.includes('→') ? <It className="text-lg">{e.it.replace('___', e.answers[0]!).replace("' ", "'")}</It> : <It className="text-lg">{e.answers[0]}</It>) : e.type === 'listen' ? <It className="text-lg">{e.it}</It> : e.optLang === 'pl' ? e.q : <It className="text-lg">{e.it?.replace('___', e.options[e.answer]!) ?? e.options[e.answer]}</It>}</p><p className="text-soft">{lessonOf.get(id)!.grammar.title}</p></li> })}</ul></section>}
      <section className="space-y-3"><h2 className="text-xl font-bold">Kopia zapasowa</h2><Backup st={st} now={now} /></section>
    </Page>
  )
}

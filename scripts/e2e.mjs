// Przejście aplikacji w przeglądarce. Najpierw `npm run build`.
// W częściach: E2E_PART=1/2 i E2E_PART=2/2. Zrzuty ekranu: E2E_SHOTS=folder.
import assert from 'node:assert/strict'
import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { preview } from 'vite'
import { launch } from './browser.mjs'

const part = process.env.E2E_PART?.split('/')[0]
const shots = process.env.E2E_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const dir = 'src/content/lessons/'
const lessons = readdirSync(dir).sort().map((f) => JSON.parse(readFileSync(dir + f, 'utf8')))
const find = (kind, id) => lessons.flatMap((l) => l[kind]).find((x) => x.id === id)

const server = await preview({ preview: { port: part === '2' ? 4182 : 4181, strictPort: true }, logLevel: 'error' })
const URL_ = server.resolvedUrls.local[0]
const browser = await launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', ...(process.env.E2E_VOICE ? [`--use-file-for-fake-audio-capture=${process.env.E2E_VOICE}`] : [])] })
const errors = []

/** Zapisuje, które nagrania aplikacja odtworzyła. */
const watchAudio = () => {
  window.played = []
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () { if (this.src.startsWith('blob:')) window.played.push(this.playbackRate); return play.call(this) }
}

async function open(options = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'pl-PL', timezoneId: 'Europe/Warsaw', permissions: ['microphone'], ...options })
  await ctx.addInitScript(watchAudio)
  const page = await ctx.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(URL_)
  await page.getByRole('button', { name: 'Dziś' }).waitFor()
  return { ctx, page }
}
const shot = async (page, name) => { if (shots) { await page.waitForTimeout(350); await page.screenshot({ path: `${shots}/${name}.png` }) } }
const noOverflow = async (page, where) => assert.equal(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('main')].some((e) => e.scrollWidth > e.clientWidth + 1)), false, `przewijanie w bok: ${where}`)

const stepOf = async (page) => { const s = await page.locator('[data-step]').getAttribute('data-step'); const i = s.indexOf(':'); return [s.slice(0, i), s.slice(i + 1)] }
const verdict = (page) => page.locator('[data-verdict]').getAttribute('data-verdict')

/** Rozwiązuje bieżący krok; `answer` nadpisuje wpisywaną odpowiedź. */
async function solve(page, { answer, bad = false } = {}) {
  const [kind, id] = await stepOf(page)
  const next = () => page.locator('[data-next]').last().click()
  let v
  if (kind === 'recall') { const w = find('words', id); await page.getByLabel('Odpowiedź po włosku').fill(bad ? 'xyz' : answer ?? w.it[0]); await page.keyboard.press('Enter') }
  else if (kind === 'hear') await page.locator('[data-option="0"]').click()
  else if (kind === 'exercise') {
    const e = find('exercises', id)
    if (e.type === 'choice' || e.type === 'listen') await page.locator(`[data-option="${bad ? (e.answer + 1) % e.options.length : e.answer}"]`).click()
    else if (e.type === 'order') {
      const left = [...e.words.keys()]
      for (const t of e.answers[0].split(' ')) { const at = left.findIndex((i) => e.words[i] === t); await page.locator(`[data-tile="${left.splice(at, 1)[0]}"]`).click() }
      await page.getByRole('button', { name: 'Sprawdź' }).click()
    } else { await page.getByLabel('Odpowiedź po włosku').fill(bad ? 'xyz' : e.answers[0]); await page.getByRole('button', { name: 'Sprawdź', exact: true }).click() }
  } else if (kind === 'say') { await next(); await page.getByRole('button', { name: bad ? 'Jeszcze nie' : 'Tak', exact: true }).click(); return { kind, id } }
  else if (kind === 'text') {
    const r = lessons.find((l) => l.id === id).reading
    await next()
    for (const q of r.questions) { await page.locator(`[data-option="${q.answer}"]`).click(); await next() }
    return { kind, id }
  }
  else if (kind === 'dialogue') { while (!(await page.getByRole('button', { name: 'Gotowe' }).count())) await next(); await next(); return { kind, id } }
  if (['recall', 'hear', 'exercise'].includes(kind)) v = await verdict(page)
  await next()
  return { kind, id, v }
}

async function session(page, onStep = async () => ({})) {
  await page.getByRole('button', { name: /^(Zacznij|Dokończ|Jeszcze jedna)/ }).click()
  const log = []
  for (let i = 0; i < 150; i++) {
    if (await page.getByRole('heading', { name: 'Na dziś gotowe' }).count()) return log
    const [kind, id] = await stepOf(page)
    log.push(await solve(page, await onStep(kind, id, i)))
    await page.waitForTimeout(20)
  }
  throw new Error('sesja się nie kończy')
}

async function partOne() {
  const { ctx, page } = await open()
  await shot(page, 'start'); await noOverflow(page, 'start')

  // Pełna pierwsza sesja z jednym błędem i jedną literówką.
  const seen = new Set()
  const log = await session(page, async (kind, id, i) => {
    if (!seen.has(kind)) { seen.add(kind); await shot(page, `krok-${kind}`); await noOverflow(page, kind) }
    if (i === 3) return { bad: true }
    if (kind === 'recall' && id === 'saluti.buongiorno') return { answer: 'buongorno' }
    return {}
  })
  assert.equal(log[3].v, 'wrong', 'zła odpowiedź jest błędem')
  assert.equal(log.find((x) => x.id === 'saluti.buongiorno' && x.kind === 'recall').v, 'warn', 'literówka to ostrzeżenie')
  assert.equal(log.filter((x) => x.kind === 'recall' && x.id === log[3].id).length, 2, 'błąd wraca w tej samej sesji')
  assert.ok(['newWord', 'recall', 'grammar', 'exercise', 'repeat', 'say'].every((k) => seen.has(k)), 'sesja ma wszystkie filary')
  assert.ok((await page.evaluate(() => window.played.length)) > 20, 'aplikacja odtwarza nagrania')
  await shot(page, 'koniec')
  await page.getByRole('button', { name: 'Zakończ' }).click()
  await page.reload()
  await page.getByText('na dziś gotowe').waitFor()
  await shot(page, 'po-sesji')

  // Przerwana sesja wraca w tym samym miejscu, także po zamknięciu aplikacji.
  await page.getByRole('button', { name: 'Jeszcze jedna sesja' }).click()
  await solve(page); await solve(page)
  const at = await stepOf(page)
  await page.waitForTimeout(200)
  await page.reload()
  await page.getByRole('button', { name: /^Dokończ/ }).click()
  assert.deepEqual(await stepOf(page), at, 'sesja wznawia się w tym samym miejscu')
  await ctx.close()

  // Kilka kolejnych dni.
  const b = await open()
  const start = Date.now()
  for (let day = 0; day < 4; day++) {
    await b.page.clock.setFixedTime(new Date(start + day * 86_400_000))
    await b.page.reload()
    const l = await session(b.page)
    if (day === 1) assert.ok(l.some((x) => x.kind === 'dialogue'), 'drugiego dnia jest dialog')
    await b.page.getByRole('button', { name: 'Zakończ' }).click()
  }
  await b.page.getByRole('button', { name: 'Lekcje' }).click()
  assert.ok(await b.page.getByRole('button', { name: /Kim jestem/ }).locator('[role=progressbar]').count(), 'po kilku dniach zaczęła się druga lekcja')
  await b.ctx.close()
}

async function partTwo() {
  const { ctx, page } = await open({ acceptDownloads: true })
  await page.getByRole('button', { name: /^Zacznij/ }).click()
  for (let i = 0; i < 8; i++) await solve(page)
  await page.getByRole('button', { name: 'Przerwij i wróć później' }).click()

  // Nagranie głosu.
  await page.getByRole('button', { name: 'Mówienie' }).click()
  await shot(page, 'mowienie')
  await page.getByRole('button', { name: /^Powtórz/ }).click()
  await page.getByRole('button', { name: /^Nagraj się/ }).click()
  await page.waitForTimeout(Number(process.env.E2E_VOICE_MS ?? 700))
  await page.getByRole('button', { name: /Stuknij, gdy skończysz/ }).click()
  await page.locator('[data-wymowa]').waitFor({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Ty', exact: true }).click()
  await page.waitForTimeout(200)
  assert.equal(await page.getByText('Nie udało się odtworzyć').count(), 0, 'nagranie się odtwarza')
  await shot(page, 'nagranie')
  await page.getByRole('button', { name: 'Zakończ ćwiczenie' }).click()

  // Kopia: zapis, wczytanie na czystym urządzeniu, zły plik.
  await page.getByRole('button', { name: 'Postępy' }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Zapisz kopię' }).click()])
  const file = await download.path()
  const words = Object.keys(JSON.parse(readFileSync(file, 'utf8')).data.cards).length
  assert.ok(words >= 3)
  await shot(page, 'postepy')
  const fresh = await open()
  await fresh.page.getByRole('button', { name: 'Postępy' }).click()
  const input = fresh.page.getByLabel('Plik z kopią')
  await input.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') })
  await fresh.page.getByText('To nie jest kopia z Lontry.').waitFor()
  await input.setInputFiles({ name: 'kopia.json', mimeType: 'application/json', buffer: readFileSync(file) })
  await fresh.page.getByRole('button', { name: 'Zastąp' }).click()
  await fresh.page.getByText('Kopia wczytana.').waitFor()
  assert.equal(Number(await fresh.page.locator('dd').first().textContent()), words, 'kopia przenosi słowa')
  await fresh.ctx.close()

  // Bez internetu: aplikacja i nagrania bieżącej lekcji.
  await page.getByRole('button', { name: 'Dziś' }).click()
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await page.waitForFunction(async () => (await (await caches.open('glos')).keys()).length > 100, null, { timeout: 40_000, polling: 500 })
  await ctx.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: /^Dokończ/ }).click()
  await solve(page); await solve(page)
  assert.ok((await page.evaluate(() => window.played.length)) > 0, 'lektor mówi bez internetu')
  await ctx.close()

  // Wszystkie lekcje i ekrany w różnych rozmiarach i obu trybach.
  for (const [name, viewport, colorScheme] of [['maly', { width: 320, height: 568 }, 'light'], ['iphone-ciemny', { width: 390, height: 844 }, 'dark'], ['ipad', { width: 820, height: 1180 }, 'light'], ['ipad-poziomo', { width: 1180, height: 820 }, 'dark']]) {
    const s = await open({ viewport, colorScheme })
    await noOverflow(s.page, name); await shot(s.page, `${name}-dzis`)
    await s.page.getByRole('button', { name: 'Lekcje' }).click()
    await noOverflow(s.page, `${name} lekcje`); await shot(s.page, `${name}-lekcje`)
    for (const l of lessons) {
      if (name !== 'maly' && !['ristorante', 'cultura'].includes(l.id)) continue
      await s.page.getByRole('button', { name: l.level, exact: true }).click()
      await s.page.getByRole('button', { name: l.goal, exact: false }).click()
      await noOverflow(s.page, `${name} ${l.id}`)
      if (l.id === 'ristorante' || l.id === 'cultura') await shot(s.page, `${name}-lekcja-${l.id}`)
      await s.page.getByRole('button', { name: 'Wróć' }).click()
    }
    await s.page.getByRole('button', { name: 'Dziś' }).click()
    await s.page.getByRole('button', { name: /^Zacznij/ }).click()
    for (let i = 0; i < 3; i++) await solve(s.page)
    await s.page.getByLabel('Odpowiedź po włosku').fill('czao')
    await s.page.keyboard.press('Enter')
    await noOverflow(s.page, `${name} odpowiedź`); await shot(s.page, `${name}-odpowiedz`)
    await s.ctx.close()
  }
}

let failed = false
try {
  if (part !== '2') { await partOne(); console.log('Część 1: dobrze') }
  if (part !== '1') { await partTwo(); console.log('Część 2: dobrze') }
  assert.deepEqual(errors, [], 'błędy w przeglądarce')
} catch (e) { failed = true; console.error(e); if (errors.length) console.error('Błędy strony:', errors.slice(0, 5)) }
await browser.close()
await server.close()
process.exit(failed ? 1 : 0)

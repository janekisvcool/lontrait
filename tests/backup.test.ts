import { expect, it, describe } from 'vitest'
import { lessons } from '../src/content'
import { exportBackup, parseBackup, VERSION } from '../src/lib/backup'
import { advance } from '../src/lib/progress'
import { newSession } from '../src/lib/session'
import { emptyState } from '../src/lib/state'

const now = Date.now()
let st = { ...emptyState(), session: newSession(emptyState(), lessons, now, true) }
for (let i = 0; i < 25; i++) st = advance(st, i % 5 ? 'ok' : 'wrong', now) as typeof st

describe('kopia', () => {
  it('po wczytaniu oddaje te same postępy', () => {
    const r = parseBackup(exportBackup(st, now))
    expect(r).toEqual({ ok: true, savedAt: now, state: { ...st, session: null } })
  })
  it.each([
    ['nie-json', 'nie da się odczytać'],
    ['[]', 'nie jest kopia'],
    ['{"app":"inna"}', 'nie jest kopia'],
    [JSON.stringify({ app: 'lontra', version: VERSION + 1, data: { cards: {} } }), 'nowszej wersji'],
    [JSON.stringify({ app: 'lontra', version: VERSION, data: { inne: 1 } }), 'niepełna'],
    [JSON.stringify({ app: 'lontra', version: VERSION, data: { cards: { x: { due: 'źle' } } } }), 'uszkodzona'],
  ])('odrzuca zły plik: %s', (text, why) => {
    const r = parseBackup(text)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain(why)
  })
})

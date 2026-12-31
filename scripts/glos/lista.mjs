// Wypisuje JSON: nagrania, których brakuje w public/glos (albo wszystkie: --wszystkie).
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { spokenClips, clipName } from '../../src/content/spoken.ts'

const dir = 'src/content/lessons/'
const all = process.argv.includes('--wszystkie')
const out = new Map()
for (const f of readdirSync(dir).sort()) {
  const l = JSON.parse(readFileSync(dir + f, 'utf8'))
  for (const c of spokenClips(l)) { const name = clipName(c); if (all || !existsSync(`public/glos/${name}.mp3`)) out.set(name, { name, ...c, lesson: l.id }) }
}
console.log(JSON.stringify([...out.values()]))

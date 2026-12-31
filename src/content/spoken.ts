import type { Exercise, Lesson } from './schema'

/** Głosy nagrań. `ja` to kwestie uczącego się. */
export type Speaker = 'ona' | 'on' | 'ja'
export interface Clip { text: string; speaker: Speaker }

/** Stabilna nazwa pliku nagrania. Ta sama funkcja nazywa pliki przy generowaniu i w aplikacji. */
export function clipName({ text, speaker }: Clip): string {
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (const ch of `${speaker}|${text}`) {
    const c = ch.codePointAt(0)!
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0')
}

const MEN = /^(luca|andrea|nicola|mattia|barista|autista|dentista|giornalista|collega|farmacista|padre|direttore|professore|dottore|signore|cameriere|padrone|cliente|venditore|poliziotto|agente|presentatore|moderatore|intervistatore|conduttore|avvocato|nonno|marito)\b/i
export const speakerOf = (line: { who: string; ty?: boolean | undefined }): Speaker =>
  line.ty ? 'ja' : MEN.test(line.who) || /o$/i.test(line.who.split(' ')[0]!) ? 'on' : 'ona'

export const fill = (sentence: string, answer: string) => sentence.replace('___', answer).replace(/' /g, "'")

/** Zdanie czytane po odpowiedzi; `null`, gdy nie ma czego czytać. */
export function exerciseAudio(e: Exercise): string | null {
  switch (e.type) {
    case 'listen': return e.it
    case 'choice': {
      const good = e.options[e.answer]!
      if (e.optLang === 'pl') return e.it && !/___|→/.test(e.it) ? e.it : null
      return e.it && !e.it.includes('→') ? fill(e.it, good) : good
    }
    case 'gap': return e.it.includes('→') ? e.answers[0]! : fill(e.it, e.answers[0]!)
    default: return e.answers[0]!
  }
}

/** Wszystko, co aplikacja czyta na głos w danej lekcji. */
export function spokenClips(l: Lesson): Clip[] {
  const ona = [
    ...l.words.flatMap((w) => [w.it[0]!, w.ex.it]),
    ...l.grammar.points.flatMap((p) => p.examples?.map((e) => e.it) ?? []),
    ...l.exercises.map(exerciseAudio).filter((x) => x !== null),
    ...l.phrases.map((p) => p.it[0]!),
    ...(l.reading?.parts.map((p) => p.it) ?? []),
  ].map((text): Clip => ({ text, speaker: 'ona' }))
  const all = [...ona, ...l.dialogue.lines.map((d): Clip => ({ text: d.it, speaker: speakerOf(d) }))]
  return [...new Map(all.map((c) => [clipName(c), c])).values()]
}

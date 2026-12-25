// No Latin inside an Arabic line (CLAUDE.md §8; item rules8-1224, the audit's «latin» lines on «المصادر» and «المكتبة»):
// a registry or library text in an Arabic script that names something in Latin letters (a photo's author, a licence
// «CC BY-SA 4.0», «Sahih International», «IslamHouse.com») shows each Latin name in an element of its own, a left-to-right
// isolate, as the page already shows a proper name (Sources.tsx `<bdi dir="ltr">`). The words are the registry's, letter
// for letter: only the elements round them change (worker/test/rules8-1224.test.ts).
import type { ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { digitsIn } from '../../i18n/digits'

const ARABIC_SCRIPT = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/
/** A Latin name: from a Latin letter through letters, digits and the marks names and licences carry («CC BY-SA 2.0»,
 *  «Tarteel / Quran Foundation», «quranic.ru», «Deep Star Maps 2020»), never an Arabic comma or letter. */
const LATIN_RUN = /[A-Za-zÀ-ɏḀ-ỿ][A-Za-zÀ-ɏḀ-ỿ0-9 .\-/'’&+_]*/g

export type Part = { text: string; latin: boolean }

/** The text cut into its Arabic-script parts and its Latin names (their trailing spaces and full stops back in the
 *  Arabic part, so a name is its letters alone). A text without Arabic script is one part, as it is. */
export function latinParts(s: string): Part[] {
  if (!ARABIC_SCRIPT.test(s)) return [{ text: s, latin: false }]
  const out: Part[] = []
  const push = (text: string, latin: boolean) => {
    if (!text) return
    const last = out[out.length - 1]
    if (last && last.latin === latin) last.text += text
    else out.push({ text, latin })
  }
  let i = 0
  for (const m of s.matchAll(LATIN_RUN)) {
    const run = m[0].replace(/[\s.]+$/, '')
    push(s.slice(i, m.index), false)
    push(run, true)
    i = m.index! + run.length
  }
  push(s.slice(i), false)
  return out
}

/** The text with each Latin name in its own left-to-right isolate; in the Arabic interface a number of the text's own is in Arabic digits
 *  («المغربي (١٥٠٤)»: the council of 24 December 2026, item 12), and one inside a Latin name stays as the name has it. */
export function LatinRuns({ text: words }: { text: string }): ReactNode {
  const { lang } = useI18n()
  const parts = latinParts(words).map((p) => (lang === 'ar' && !p.latin ? { ...p, text: digitsIn(p.text, lang) } : p))
  if (parts.length === 1 && !parts[0].latin) return parts[0].text
  return parts.map((p, i) =>
    p.latin ? (
      <bdi key={i} dir="ltr">
        {p.text}
      </bdi>
    ) : (
      p.text
    ),
  )
}

// The visible errors of the screen atlas (relay/w1/topics/final-review-1224.md أ4), what the unit suite can hold; the
// screens themselves are in web/e2e/raw-controls-1224.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

/** A sheet's rules as «media | selector» → its declarations, the comments and the keyframes left out. */
function rules(css: string, media = ''): Map<string, string> {
  const out = new Map<string, string>()
  const s = css.replace(/\/\*[\s\S]*?\*\//g, '')
  let i = 0
  for (;;) {
    const j = s.indexOf('{', i)
    if (j < 0) return out
    const sel = s.slice(i, j).trim()
    let d = 1
    let k = j + 1
    while (d) {
      if (s[k] === '{') d++
      if (s[k] === '}') d--
      k++
    }
    const inner = s.slice(j + 1, k - 1)
    i = k
    if (sel.startsWith('@keyframes')) continue
    if (sel.startsWith('@media')) for (const [a, b] of rules(inner, sel)) out.set(a, b)
    else
      for (const x of sel.split(/,(?![^()]*\))/)) {
        const key = `${media}|${x.trim()}`
        out.set(key, (out.get(key) ?? '') + inner.replace(/\s+/g, ' ').trim())
      }
  }
}

describe('the lessons’ own buttons (أ4.2: the Hajj lesson’s «استمع» was the browser’s)', () => {
  const SCOPE = ':is(#lsn-prayer, #lsn-wudu, #lsn-hajj) '
  const copy = rules(read('web/src/lessons/lesson-buttons.css'))
  it('every rule of the listen button is in the lessons’ copy, word for word', () => {
    const listen = [...rules(read('web/src/listen/listen.css'))].filter(([k]) => /\|\.hear-/.test(k))
    expect(listen.length).toBeGreaterThan(15)
    for (const [k, decl] of listen) expect(copy.get(k.replace('|', `|${SCOPE}`)), k).toBe(decl)
  })
  it('«شارك العلم» in the Hajj lesson is cards.css’s own', () => {
    const cards = rules(read('web/src/v2/cards/cards.css'))
    for (const x of ['.cd-make', '.cd-make-row']) expect(copy.get(`|#lsn-hajj ${x}`), x).toBe(cards.get(`|${x}`))
  })
  it('every lesson whose sheet reverts the app’s styles is in the lists and loads them', () => {
    const dir = path.join(ROOT, 'web/src/lessons')
    const reverting = fs.readdirSync(dir).filter((l) => fs.existsSync(path.join(dir, l, 'lesson.css')) && /all: revert/.test(read(`web/src/lessons/${l}/lesson.css`)))
    expect(reverting.sort()).toEqual(['hajj', 'prayer', 'wudu'])
    for (const l of reverting) {
      expect(SCOPE).toContain(`#lsn-${l}`)
      expect(read(`web/src/lessons/${l}/lesson-${l}.tsx`)).toContain("import '../lesson-buttons.css'")
    }
  })
})

describe('the ayah’s frame, the internal note and the pages with nothing on them (أ4.3–أ4.5)', () => {
  it('the text font’s ayah under a sura’s head has room for its waqf marks, in the panel, the day’s card and the answers', () => {
    const m = read('web/src/quran/mushaf-ayah/MushafAyah.tsx')
    expect(m).toContain("export const UNDER_HEAD: CSSProperties = { paddingTop: 'calc(0.57em + 2px)' }")
    expect(m).toContain("style={Tag === 'p' ? UNDER_HEAD : undefined}")
    expect(read('web/src/quran/AyahSheet.tsx').match(/className="sacred sacred-reader" lang="ar" dir="rtl" data-ayah=\{p\.id\} style=\{UNDER_HEAD\}/g)).toHaveLength(2)
  })
  it('«تقسيم الأسطر ينتظر مصدره» is drawn nowhere', () => {
    const uses: string[] = []
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const f = path.join(d, e.name)
        if (e.isDirectory()) walk(f)
        else if (/\.tsx$/.test(e.name) && fs.readFileSync(f, 'utf8').includes('linesPending')) uses.push(f)
      }
    }
    walk(path.join(ROOT, 'web/src'))
    expect(uses).toEqual([])
  })
  it('a saying whose number is not in the list shows the day’s; the words’ address goes home while its source is off', () => {
    expect(read('web/src/v2/daily/salaf/SalafPage.tsx')).toContain('useState(() => named ?? salafOfDay())')
    expect(read('web/src/v2/daily/words/WordByWord.tsx')).toContain('if (!wordsAvailable() || !sample) return <HomeInstead />')
  })
})

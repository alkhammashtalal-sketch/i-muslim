// The words of the Arabic that a line's end does not part (v2/hadith/adab.tsx; the council's sharia and type critics, 25 December 2026):
// «لا إله إلا الله», «رسول الله», «صلى الله عليه وسلم» and their like are one piece on their line, and not a letter of any text is
// changed, added or moved: over the repository's own hadiths, the new Muslim's, the Forty, the sayings of the salaf and the adhkar.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { createElement as h } from '../../web/node_modules/react'
import { renderToStaticMarkup } from '../../web/node_modules/react-dom/server'
import { adab } from '../../web/src/v2/hadith/adab'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const html = (text: string) => renderToStaticMarkup(h('p', null, adab(text)))
const letters = (s: string) =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
/** The pieces held together, in their order. */
const held = (text: string) => [...html(text).matchAll(/<span style="display:inline-block;max-width:100%">([^<]*)<\/span>/g)].map((m) => letters(m[1]))

describe('adab: what a line’s end does not part', () => {
  it('each of them with whatever vowels the source gives it, with the marks that touch it', () => {
    const says: [string, string[]][] = [
      ['أفضل الذكر لا إله إلا الله، وأفضل الدعاء', ['لا إله إلا الله،']],
      ['شَهِدَ اللَّهُ أَنَّهُ لَا إِلَٰهَ إِلَّا هُوَ', ['لَا إِلَٰهَ إِلَّا هُوَ']],
      ['من قال: «لا إلَهَ إلَّا اللهُ» وحده', ['«لا إلَهَ إلَّا اللهُ»']],
      ['وتشهد أن لا اله الا الله', ['لا اله الا الله']],
      ['قال رسولُ اللهِ صلَّى اللهُ عليه وسلَّم: «الدين النصيحة»', ['رسولُ اللهِ', 'صلَّى اللهُ عليه وسلَّم:']],
      ['قال رسول الله ﷺ: «الدين»', ['رسول الله ﷺ:']],
      ['عن النبي ﷺ قال', ['النبي ﷺ']],
      ['صلى الله عليه وعلى آله وسلم', ['صلى الله عليه وعلى آله وسلم']],
      ['عن أبي هريرة -رضي الله عنه- قال', ['-رضي الله عنه-']],
      ['عائشة رضي الله تعالى عنها', ['رضي الله تعالى عنها']],
      ['عن عبد الله بن عمر رضي الله عنهما', ['عبد الله', 'رضي الله عنهما']],
      ['عبدُ الرحمنِ بن عوف', ['عبدُ الرحمنِ']],
      ['قال الله عز وجل: يا عبادي', ['عز وجل:']],
      ['فيما يرويه عن ربه تبارك وتعالى', ['تبارك وتعالى']],
      ['موسى عليه السلام', ['عليه السلام']],
      ['والحمد لله رب العالمين', []],
      ['لا إله', []],
      ['الرسول في الله', []],
    ]
    for (const [text, pieces] of says) {
      expect(held(text), text).toEqual(pieces)
      expect(letters(html(text)), text).toBe(text)
    }
    // a text with none of them is the text itself; one with them is one box, so a frame that sets its text in the middle has one thing in it
    expect(adab('إنما الأعمال بالنيات')).toBe('إنما الأعمال بالنيات')
    expect(html('عن رسول الله قال')).toBe('<p><span role="text">عن <span style="display:inline-block;max-width:100%">رسول الله</span> قال</span></p>')
  })
  it('a text in pieces is read at one stop by VoiceOver: a hadith by its own box, an ayah by the element it stands in', () => {
    const files = execFileSync('git', ['grep', '-lE', '\\{(waqfTied|ayahTied)\\(', '--', 'web/src/*.tsx'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n')
    // AyahEnd's words are the mushaf's: its ayah is a button with a name of its own, or its marker's label
    const seen = files.filter((f) => !/\/(waqf|AyahEnd)\.tsx$/.test(f)).flatMap((f) => {
      const s = read(f)
      return [...s.matchAll(/\{(?:waqfTied|ayahTied)\(/g)].map((m) => {
        const tag = s.slice(0, m.index).match(/<(?:span|p|blockquote)\b[^<]*$/)?.[0] ?? ''
        return [f, /role="text"|aria-hidden="true"/.test(tag)] as const
      })
    })
    expect(seen.length).toBeGreaterThanOrEqual(10)
    expect(seen.filter(([, ok]) => !ok)).toEqual([])
  })
  it('a stretch drawn in the page’s own way keeps every letter in its place', () => {
    const own = (s: string) => s.split(/(ﷺ)/).map((x, i) => (x === 'ﷺ' ? h('b', { key: i }, x) : x))
    const text = 'تشهد أن لا إله إلا الله، وأن محمدًا رسول الله ﷺ، وهذا أول ما يدخل به المرء.'
    const out = renderToStaticMarkup(h('p', null, adab(text, own)))
    expect(letters(out)).toBe(text)
    expect(out).toContain('<span style="display:inline-block;max-width:100%">رسول الله <b>ﷺ</b>،</span>')
  })
  it('over our own texts: the letters, the spaces and the lines as they are, and none of the phrases left to be parted', () => {
    const texts: string[] = []
    const walk = (v: unknown) => {
      if (typeof v === 'string') {
        if (/[\u0600-\u06ff]/.test(v)) texts.push(v)
      } else if (Array.isArray(v)) v.forEach(walk)
      else if (v && typeof v === 'object') Object.values(v).forEach(walk)
    }
    for (const f of ['data/samples/hadith.sample.jsonl', 'data/samples/aqeedah.sample.jsonl']) for (const l of read(f).split('\n').filter(Boolean)) walk(JSON.parse(l))
    for (const f of ['web/src/starter/new-muslim/texts/base.json', 'data/salaf-daily.json', 'data/adhkar-highlights.json', 'data/tasbih-after-prayer.json', 'data/samples/qudsi-1.3.sample.json']) walk(JSON.parse(read(f)))
    expect(texts.length).toBeGreaterThan(400)
    let pieces = 0
    for (const t of texts) {
      const out = html(t)
      expect(letters(out)).toBe(t)
      pieces += held(t).length
      // what is outside the pieces holds none of them
      const bare = out.replace(/<span style="display:inline-block;max-width:100%">[^<]*<\/span>/g, ' \u0001 ').replace(/[\u064B-\u0655\u0670\u0640]/g, '')
      expect(bare).not.toMatch(/(^|\s)لا إله إلا (الله|هو|أنت|أنا)|(^|\s)رسول الله|صلى الله عليه وسلم|رضي الله عن|\sﷺ/)
    }
    expect(pieces).toBeGreaterThan(150)
  })
  it('each page that shows a hadith or a dhikr gives its words so', () => {
    const uses: [file: string, ...calls: string[]][] = [
      ['web/src/v2/hadith/HadithPage.tsx', 'adab(split.intro)', 'adab(split.body)', 'adab(x.text)'],
      ['web/src/v2/home/qudsi/QudsiOfDay.tsx', 'adab(item.text)', 'adab(x.text)', 'adab(m.text)'],
      ['web/src/v2/answer/HadithBox.tsx', 'adab(text)'],
      ['web/src/v2/daily/ToolParts.tsx', '<mark key={i}>{adab(p.text)}</mark> : <span key={i}>{adab(p.text)}</span>'],
      ['web/src/v2/wird/Forty.tsx', 'adab(h.text)'],
      ['web/src/v2/wird/HadithQuote.tsx', 'adab(shown !== q.text ? `${shown}\\u00a0…` : shown)'],
      ['web/src/v2/wird/KhatmaHadiths.tsx', 'adab(h.text)'],
      ['web/src/starter/new-muslim/NewMuslim.tsx', 'adab(h.text)'],
      ['web/src/starter/new-muslim/premium/NewMuslimPremium.tsx', 'adab(h.text)'],
      ['web/src/theme/newmuslim/NewMuslimInk.tsx', 'adab(h.text)', 'adab(step.body[lang] ?? step.body.en, withPbuh)'],
      ['web/src/theme/hadith/RiyadHadithInk.tsx', 'adab(parts.matn)', 'adab(parts.isnad)'],
      ['web/src/theme/mosques/MosquesInk.tsx', 'adab(`«${MOSQUE_HADITH.quote.text}»`)'],
      ['web/src/v2/polish/mosques/MosquesPremium.tsx', 'adab(`«${MOSQUE_HADITH.quote.text}»`)'],
      ['web/src/theme/salaf/SalafInk.tsx', 'adab(p.text)', 'adab(c.text)'],
      ['web/src/theme/journey/JourneyInk.tsx', 'adab(v.upgrade ? t.upgradeTitle : t.title)', 'adab(r.text)'],
      ['web/src/theme/tasbih/TasbihInk.tsx', 'adab(v.current)'],
      ['web/src/v2/polish/tasbih/TasbihPremium.tsx', 'adab(current)', 'adab(p.word)'],
      ['web/src/theme/adhkar/FocusInk.tsx', 'adab(`(${boxText(h.box)})`)'],
      ['web/src/v2/daily/adhkar/Adhkar.tsx', 'adab(`(${boxText(h.box)})`)'],
      ['web/src/v2/daily/mawaqif/Words.tsx', 'adab(boxText(item.segments))', 'adab(`«${boxText(item.segments)}»`)', 'adab(seg)'],
      ['web/src/v2/daily/mawaqif/Mawaqif.tsx', 'adab(h.text)'],
      ['web/src/v2/daily/Calendar.tsx', 'adab(h.text)'],
    ]
    for (const [f, ...calls] of uses) for (const c of calls) expect(read(f), f).toContain(c)
  })
})

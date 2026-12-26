// The council's fourth round over «حبر» (the coordinator's order of 25 December 2026, INK-FIXES-4.md), what a sheet or a source can say of
// it; the look itself is web/e2e/ink-screens-1224.spec.ts (39: what the day's portion opens).
//   أ is in waqf-marks-1225.test.ts (the bold's pause marks) and daily-prayer.test.ts (the four forbidden times);
//   ب what the third round had spoilt: the first dhikr's frame, the tasbih's note;
//   ج one line under a link, the grade before its takhrij, one line between two parts and none for an empty room, the mark in the middle of
//     its circle, the plan's links in words alone, the rosette with no heads, the room under a name.
//   د the rakahs counted once; the downloads' words; an arrow on every fold; «تراجع» after a bookmark taken off and a count begun again; an
//     ayah's reference in one form; the words the council wrote; «لا شريك له» and an ayah's «لا إله إلا هو» whole on their line.
//   هـ five places of the ornate look: the way back from a reply, the plan's filled button, «تابع» in its word, «متى تقال» by night, a story's
//     line in one run.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

const store = new Map<string, string>()
const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: () => null, length: 0 }
vi.stubGlobal('localStorage', storage)
vi.stubGlobal('sessionStorage', storage)
const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
/** The rules of a sheet, each selector with its declarations in one line, as the third round's test reads them. */
const rulesOf = (f: string) =>
  [...read(f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, sel, decl]) =>
    sel
      .replace(/\s+/g, ' ')
      .split(/,(?![^(]*\))/)
      .map((x) => ({ sel: x.trim(), decl: decl.replace(/\s+/g, ' ').trim() })),
  )
/** What a selector's rules say of a property, the last said last. */
const has = (f: string, sel: string, prop: string) =>
  rulesOf(`web/src/theme/${f}`)
    .filter((r) => r.sel === sel)
    .flatMap((r) => r.decl.split(';').map((d) => d.trim()))
    .filter((d) => d.startsWith(`${prop}:`))
    .map((d) => d.slice(prop.length + 1).trim())
    .at(-1)

const DATA = (d: string) => new RegExp(`data:image/svg\\+xml[^"]*viewBox='0 0 18 18'[^"]*d='${d}'`)

describe('ب. what the round before had spoilt', () => {
  it('the dhikr’s frame is 18 at its sides, so the first of the morning is in seven lines; the tasbih’s note has 20 under it', () => {
    expect(has('adhkar/adhkar-ink.css', '.af .ik-frame-in', 'padding-inline')).toBe('18px')
    expect(has('tasbih/tasbih-ink.css', '.sb-note', 'margin')).toBe('12px 0 20px')
  })
})

describe('ج. the luxury and the type', () => {
  it('a source’s link has one line under it, the gold one of its words', () => {
    for (const [f, link, words] of [
      ['hadith/forty-ink.css', '.fti .wd-forty-body .dt-source', '.fti .wd-forty-body .dt-source-text'],
      ['plan/quote-ink.css', '.wqi .wd-hadith > .dt-source', '.wqi .wd-hadith .dt-source-text'],
    ] as const) {
      expect(has(f, link, 'text-decoration'), f).toBe('none')
      expect([has(f, words, 'text-decoration'), has(f, words, 'text-decoration-color'), has(f, words, 'text-decoration-thickness')], f).toEqual(['underline', 'var(--edge)', '1px'])
    }
  })
  it('a grade is before its takhrij, and on the line of its first words however long it is: a situation’s and the iftar’s, the qudsi’s, the lessons’', () => {
    expect([has('adhkar/adhkar-ink.css', '.ai .mq-src .tool-badge', 'order'), has('hadith/qudsi-ink.css', '.qdi .grade-badge', 'order')]).toEqual(['-1', '-1'])
    expect([has('adhkar/adhkar-ink.css', '.ai .mq-src', 'flex-wrap'), has('hadith/qudsi-ink.css', '.qdi .qd-grade', 'flex-wrap')]).toEqual(['nowrap', 'nowrap'])
    // (the line of a lesson has the source and its link too: it wraps, with the takhrij never as wide as the line less the grade)
    const L = 'lessons/lessons-ink.css'
    expect([has(L, '.li #main .lsn .src > .grade', 'order'), has(L, ".li #main .lsn .src > [data-field='attribution']", 'order'), has(L, ".li #main .lsn .src > [data-field='attribution']", 'max-width')]).toEqual(['-2', '-1', 'calc(100% - 4rem)'])
    // the page is the adhkar’s own: the iftar’s dhikr on Ramadan’s
    expect(read('web/src/theme/ramadan/RamadanInk.tsx')).toMatch(/className="ri ai as"/)
  })
  it('between «تعلّم بالصورة» and the question one line, and none for an empty room in the plan; the plan’s two links are words alone', () => {
    expect([has('newmuslim/newmuslim-ink.css', '.ni-ask', 'margin-top'), has('newmuslim/newmuslim-ink.css', '.ni-ask', 'border-top'), has('newmuslim/newmuslim-ink.css', '.ni-ask', 'border-bottom')]).toEqual(['0', undefined, '1px solid var(--hair)'])
    expect(has('plan/plan-ink.css', '.pli-more', 'margin-top')).toBe('0')
    const links = /<div className="pli-links">[\s\S]*?<\/div>/.exec(read('web/src/theme/plan/PlanInk.tsx'))![0]
    expect(links.match(/<InkLink /g)).toHaveLength(2)
    expect(links).not.toMatch(/icon=|<svg|InkPause/)
  })
  it('«+» stands in the middle of its circle: drawn on a box of the circle’s own size, its two strokes through the middle; «–» once open', () => {
    const f = 'lessons/lessons-ink.css'
    const mark = '.li #main .lsn details.full summary::after'
    expect(has(f, '.li #main .lsn details.full summary::before', 'content')).toBe("''")
    expect([has(f, mark, 'width'), has(f, mark, 'height'), has(f, mark, 'margin-inline-end'), has(f, mark, 'order'), has(f, mark, 'background')]).toEqual(['18px', '18px', '-18px', '-1', 'currentColor'])
    for (const p of ['-webkit-mask', 'mask']) expect(has(f, mark, p), p).toMatch(DATA('M5\\.6 9h6\\.8M9 5\\.6v6\\.8'))
    for (const p of ['-webkit-mask-image', 'mask-image']) expect(has(f, '.li #main .lsn details.full[open] summary::after', p), p).toMatch(DATA('M5\\.6 9h6\\.8'))
  })
  it('the reader’s rosette has no head on its petals (its file is the script’s: ink-council3-1225.test.ts), 34 points on the frame’s line', () => {
    const b = ":root[data-style='ink']:not([data-ink-home]) .rdf > b"
    expect([has('reader/read-ink.css', b, 'width'), has('reader/read-ink.css', b, 'height'), has('reader/read-ink.css', b, 'margin-left'), has('reader/read-ink.css', b, 'top')]).toEqual(['34px', '34px', '-17px', '-17px'])
    // each of its eight petals ends in the point that its own two edges meet at, 62.5 from the middle; a head reached 73.5
    const py = read('scripts/art/divider-cuts.py')
    expect(py).toMatch(/^TIP = 62\.5 /m)
    expect(py).toContain('for k in range(8):')
    expect(py).toContain('tip = np.clip(TIP + 0.5 - out - side, 0, 1)')
  })
  it('Friday’s button is as far from the line over it as from the line under it; Sha’ban’s table is in the page’s column', () => {
    expect([has('occasions/occasions-ink.css', '.oi .reminder-whole + .cd-make-row', 'margin-top'), has('occasions/occasions-ink.css', '.oi .reminder-go.is-kahf', 'margin-top')]).toEqual(['16px', '16px'])
    expect(has('ramadan/ramadan-ink.css', '.ri .ri-scroll', 'margin')).toBe('16px 0 0')
  })
  it('what is said under a name is 4 under it in every row, and in the sources’ own', () => {
    expect([has('kit/kit.css', '.ik-row-t + .ik-row-s', 'margin-top'), has('about/sources-ink.css', '.sri .sr-row-sub', 'margin-top')]).toEqual(['4px', '4px'])
  })
})

describe('د. the use and the Arabic', () => {
  it('the rakahs are counted beside the five prayers alone: every other prayer’s own line says its own', () => {
    const src = read('web/src/lessons/prayer/lesson.js')
    expect(src).toContain("p.rakat >= 2 && (p.batch ?? 1) < 2 ? h('span', { class: 'pm-meta', text: t.rakat(p.rakat) }) : null,")
    const others = (JSON.parse(read('web/src/lessons/prayer/prayers-batch-2.json')) as { prayers: { rakat: number; recite: { ar: string } }[] }).prayers
    expect(others).toHaveLength(13)
    for (const p of others.filter((x) => x.rakat >= 2)) expect(p.recite.ar).toMatch(/ركعتان/)
  })
  it('the downloads’ words: what stops the download, a reciter’s suras counted, «على جهازك» and never «منزّل»', async () => {
    const [{ RECITERS_PREMIUM_TEXT }, { DOWNLOADS }, { surasHere }] = await Promise.all([import('../../web/src/v2/polish/reciters/strings-reciters-premium'), import('../../web/src/quran/download-strings'), import('../../web/src/quran/suras-here')])
    const P = RECITERS_PREMIUM_TEXT.ar
    expect([P.wifiSub, P.downloadedN, P.emptyTitle]).toEqual(['يقف إذا كنت على بيانات الجوال، ويُكمل حين تتصل بالواي فاي', 'على جهازك {n}', 'لا تلاوة على جهازك بعد'])
    expect([DOWNLOADS.ar.mushafDone, DOWNLOADS.ar.empty.split('.')[0]]).toEqual(['المصحف كاملًا على جهازك بصوته ✓', 'لا تلاوة على جهازك بعد'])
    expect([1, 2, 7, 36, 100].map((n) => surasHere(DOWNLOADS.ar, n, '٣٢٤ م.ب', 'ar'))).toEqual(['سورة واحدة، ٣٢٤ م.ب', 'سورتان، ٣٢٤ م.ب', '٧ سور، ٣٢٤ م.ب', '٣٦ سورة، ٣٢٤ م.ب', '١٠٠ سورة، ٣٢٤ م.ب'])
    expect(surasHere(DOWNLOADS.en, 36, '324 MB', 'en')).toBe(DOWNLOADS.en.suras.replace('{n}', '36').replace('{size}', '324 MB'))
    for (const f of ['web/src/theme/reciters/DownloadsInk.tsx', 'web/src/v2/polish/reciters/DownloadsPremium.tsx', 'web/src/v2/reading/Downloads.tsx']) expect(read(f), f).toMatch(/\{surasHere\(t, /)
    for (const f of ['web/src/v2/polish/reciters/strings-reciters-premium.ts', 'web/src/quran/download-strings.ts']) expect(read(f).split('const en')[0], f).not.toMatch(/منز[ّ]?ل/)
  })
  it('«متى تقال», «الحديث كاملًا» and the widget’s order have one arrow, that turns once they are open', () => {
    const folds = '.ai :is(.mq-full, .adhkar-times, .mq-order)'
    const f = 'adhkar/adhkar-ink.css'
    expect([has(f, `${folds} > summary`, 'justify-content'), has(f, `${folds} > summary::after`, 'transform'), has(f, `${folds}[open] > summary::after`, 'transform')]).toEqual(['space-between', 'rotate(45deg)', 'rotate(-135deg)'])
  })
  it('a bookmark taken off, and a count begun again, are put back by «تراجع» for five seconds: at once, in their place, with no question', async () => {
    const S = await import('../../web/src/v2/reading/store')
    const first = { cut: 'أول', more: false }
    for (const [s, a] of [[1, 1], [2, 255], [112, 1]] as const) S.toggleBookmark(s, a, first)
    const list = () => (JSON.parse(store.get('muslim.reading.v1')!) as { bookmarks: { sura: number; aya: number; at: string }[] }).bookmarks
    const was = list()
    expect(was.map((b) => b.sura)).toEqual([112, 2, 1])
    S.removeBookmark(2, 255)
    expect(list().map((b) => b.sura)).toEqual([112, 1])
    S.putBookmark(was[1] as never, 1)
    expect(list()).toEqual(was)
    // marked again in the meantime: it is not there twice
    S.putBookmark(was[1] as never, 1)
    expect(list()).toEqual(was)
    const { READING } = await import('../../web/src/v2/reading/strings')
    const { INK_TEXT } = await import('../../web/src/theme/strings-ink')
    expect([READING.ar.bookmarkRemoved, INK_TEXT.ar.countReset]).toEqual(['حُذفت العلامة', 'صُفّر العدّ'])
    expect(read('web/src/theme/kit/undo.ts')).toContain('const UNDO_MS = 5000')
    expect(read('web/src/theme/reader/SavedInk.tsx')).toMatch(/removeBookmark\(b\.sura, b\.aya\)\n\s+inkUndo\(r\.bookmarkRemoved, \(\) => putBookmark\(b, at\), lang\)/)
    const sb = read('web/src/theme/tasbih/TasbihInk.tsx')
    expect(sb).toMatch(/if \(n \|\| step\) inkUndo\(INK_TEXT\[lang\]\.countReset, \(\) => v\.change\(\(x\) => \(\{ \.\.\.x, after, word, limit, n, step \}\)\), lang, over\)/)
    expect(sb).not.toMatch(/onClick=\{v\.reset\}/)
  })
  it('an ayah’s reference is «البقرة: ٢٥٥» in Arabic, in its panel, the names, the saved and the memorising; elsewhere as it was', async () => {
    const { suraAya } = await import('../../web/src/quran/format')
    expect([suraAya('البقرة', '٢٥٥', 'ar'), suraAya('البقرة', '۲۵۵', 'ur'), suraAya('Sura 2', '255', 'en')]).toEqual(['البقرة: ٢٥٥', 'البقرة، ۲۵۵', 'Sura 2 · 255'])
    for (const [f, n] of [['quran/AyahSheet.tsx', 1], ['v2/daily/names/Names.tsx', 1], ['v2/daily/names/NameCard.tsx', 1], ['v2/wird/SelfTest.tsx', 1], ['theme/reader/SavedInk.tsx', 2]] as const) expect(read(`web/src/${f}`).match(/\bsuraAya\(/g), f).toHaveLength(n)
    // the ornate card of a name keeps its own star between its three parts (add-on 0072-add23)
    expect(read('web/src/v2/daily/names/NameCard.tsx')).toMatch(/const star = <Parts parts=\{parts\} \/>/)
  })
  it('the words as the council wrote them, in Arabic alone', async () => {
    const [{ DISPLAY }, { MORE }, { HADITH }, { RECITERS, reciterLabel }, G] = await Promise.all([import('../../web/src/v2/reading/display-strings'), import('../../web/src/quran/mushaf/strings'), import('../../web/src/v2/hadith/strings'), import('../../web/src/quran/recitation'), import('../../web/src/v2/polish/goals/strings-goals-premium')])
    expect(DISPLAY.ar.fontHint).toBe('يغيّر خط «آية آية» وورقة الآية. أما «صفحة» فبخط مصحفها.')
    expect(MORE.ar.planEmpty).toBe('لا شيء في خطتك بعد. افتح صفحة واضغط عليها، ثم اختر «الحفظ».')
    expect(HADITH.ar.narrated).toBe('التخريج')
    for (const f of ['hajj', 'wudu', 'prayer']) {
      const src = read(`web/src/lessons/${f}/lesson.js`)
      expect(src, f).toContain("rulingH: 'الحكم'")
      expect(src, f).toContain("rulingNone: 'لم نجد في مصادرنا بعد نصًّا صريحًا في الحكم.'")
      expect(src, f).not.toContain('«حكمه»')
    }
    // one reciter alone has a title before his name in the source; every other name is the source's own
    const said = RECITERS.filter((r) => reciterLabel(r, 'ar') !== r.name.ar)
    expect(said.map((r) => [r.name.ar, reciterLabel(r, 'ar')])).toEqual([['شيخ أبو بكر الشاطري', 'أبو بكر الشاطري']])
    expect(read('web/src/v2/reading/ReciterAvatar.tsx')).toContain("reciterLabel(reciter, 'ar').trim().charAt(0)")
    expect(read('web/src/quran/read/useReader.ts')).toContain("ed === 'text' ? (lang === 'ar' ? 'نص المجمع' : m.textMode)")
    expect(G.GOALS_PREMIUM_TEXT.ar.fullDays).toEqual({ other: 'الأيام التي أتممتَ فيها الخمس' })
    expect(read('web/src/verify/strings.ts')).toContain('وإجابة التطبيق عن كل منها')
    expect(read('data/sources.json')).toContain('ترجمات معاني القرآن إلى {n} لغة، ولكل ترجمة إصدارها')
  })
  it('«لا شريك له» is whole on its line, and in an ayah of a frame «لا إله إلا هو» with its mark; not a letter changes, and the reading of the Mushaf is as it was', async () => {
    const [{ adab }, { ayahTied, waqfTied }] = await Promise.all([import('../../web/src/v2/hadith/adab'), import('../../web/src/quran/waqf')])
    const html = (n: unknown) => renderToStaticMarkup(h('p', null, n as never))
    const bare = (s: string) => s.replace(/<[^>]+>/g, '')
    const piece = (s: string) => `<span style="display:inline-block;max-width:100%">${s}</span>`
    expect(html(adab('وحده لا شريك له، له الملك'))).toContain(piece('لا شريك له،'))
    for (const [text, held] of [
      ['ثُمَّ لَا إِلَٰهَ إِلَّا هُوَ ۖ يُحْيِي', 'لَا إِلَٰهَ إِلَّا <span style="white-space:nowrap">هُوَ ۖ</span>'],
      ['فَاعْلَمْ أَنَّهُ لَا إِلَٰهَ إِلَّا اللَّهُ وَاسْتَغْفِرْ', 'لَا إِلَٰهَ إِلَّا اللَّهُ'],
      ['ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَۚ ٱلۡحَيُّ', 'لَآ إِلَٰهَ إِلَّا هُوَۚ'],
    ]) {
      expect(html(ayahTied(text)), text).toContain(piece(held))
      expect(bare(html(ayahTied(text))), text).toBe(text)
    }
    expect(html(ayahTied('لَا إِلَٰهَ لَكُمْ'))).toBe('<p>لَا إِلَٰهَ لَكُمْ</p>')
    // the reading's own lines are `waqfTied`'s, and it knows nothing of this
    expect(html(waqfTied('أَنَّهُ لَا إِلَٰهَ إِلَّا اللَّهُ وَاسْتَغْفِرْ'))).not.toContain('inline-block')
    for (const f of ['web/src/quran/AyahEnd.tsx', 'web/src/quran/SuraView.tsx', 'web/src/quran/AyahWords.tsx']) expect(read(f), f).not.toContain('ayahTied')
    for (const f of ['web/src/starter/new-muslim/NewMuslim.tsx', 'web/src/starter/new-muslim/premium/NewMuslimPremium.tsx']) {
      expect(read(f), f).toContain('{adab(step.body[lang] ?? step.body.en)}')
      expect(read(f), f).toContain('{ayahTied(a.text)}')
    }
  })
})

describe('هـ. the ornate look, in five places', () => {
  const css = (f: string) => rulesOf(`web/src/${f}`)
  const says = (f: string, sel: string) => css(f).filter((r) => r.sel === sel).map((r) => r.decl).join(' ')
  it('from a reply the way back stands first in the head, before the language, and goes where the pen does; at the start there is none', () => {
    const src = read('web/src/v2/polish/ask/AskPremium.tsx')
    expect(src).toMatch(/lead=\{\s+<span className="ak-hacts">[\s\S]{0,260}\{!start && \(\s+<button\s+type="button"\s+className="ak-hbtn"\s+onClick=\{\(\) => \{\s+markBack\(\)\s+onNewChat\(\)\s+\}\}\s+aria-label=\{TODAY\[lang\]\.back\}\s+data-testid="ak-back"/)
    expect(src.indexOf('data-testid="ak-back"')).toBeLessThan(src.indexOf('data-testid="ak-lang"'))
  })
  it('the plan’s filled button opens the day’s portion; a download held goes on by «تابع» in its word', () => {
    const plan = read('web/src/v2/polish/goals/WirdPlanPremium.tsx')
    expect(plan).toMatch(/<button type="button" className="pe-btn gp-open" onClick=\{\(\) => openPlace\(lang, \.\.\.portion\.from\)\}>/)
    expect(plan).toMatch(/className="pe-btn" aria-pressed=\{portion\.marked\}[\s\S]{0,60}data-testid="memorised"/)
    expect(read('web/src/v2/polish/goals/goals-premium.css')).not.toContain('gp-mark')
    const dl = read('web/src/v2/polish/reciters/DownloadsPremium.tsx')
    expect(dl).toMatch(/className="rcp-pz rcp-on" onClick=\{resumeAll\} disabled=\{!online\} data-testid="rcp-resume">\s+\{t\.resume\}/)
    expect(dl).not.toContain('IcPlay')
  })
  it('by night «متى تقال» is read on the sky it stands on: 4.5 and over for its heading, its words and its links', () => {
    const f = 'v2/polish/mawaqif/mawaqif-premium.css'
    expect(css(f).filter((r) => /:is\(\.mq-card/.test(r.sel) && r.sel.includes('.adhkar-times'))).toEqual([])
    const own = says(f, ".pe[data-light='night'] .adhkar-times")
    expect(own).toMatch(/--gold-dark: #d9b866; --azure: var\(--pe-lapis\);/)
    const night = says('v2/polish/empty/premium-empty.css', ".pe[data-light='night'] .pe-main")
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    // (the night's sky under the list, its lightest: #14295c)
    for (const ink of ['#d9b866', /--pe-ink: (#\w{6})/.exec(night)![1], /--pe-lapis: (#\w{6})/.exec(night)![1]]) expect((lum(ink) + 0.05) / (lum('#14295c') + 0.05), ink).toBeGreaterThanOrEqual(4.5)
  })
  it('a story’s grade, its dot and who relates it are one run of text, so no «صحيح ·» is left alone at the end of a line', () => {
    expect(says('starter/starter.css', '.ss-meta')).toMatch(/^display: block;/)
    expect(says('starter/starter.css', '.ss-meta > [aria-hidden]')).toMatch(/margin: 0 6px/)
    // «حبر» draws the dot at the start of what follows, in its own boxes (the third round's item 23)
    expect([has('starter/step-ink.css', '.ssi .ss-meta', 'display'), has('starter/step-ink.css', '.ssi .ss-meta > [aria-hidden]', 'display')]).toEqual(['flex', 'none'])
  })
})

describe('what the check of every screen and the council’s last look found (26 December 2026)', () => {
  const css = (f: string, sel: string, prop: string) =>
    rulesOf(f)
      .filter((r) => r.sel === sel)
      .flatMap((r) => r.decl.split(';').map((d) => d.trim()))
      .filter((d) => d.startsWith(`${prop}:`))
      .map((d) => d.slice(prop.length + 1).trim())
  it('a bookmark’s row keeps its ayah in its address, and opens it as a place, with no panel over it', () => {
    const saved = read('web/src/theme/reader/SavedInk.tsx')
    expect(saved).toContain('href={quranPath(b.sura, b.aya)} onClick={to(() => openAyahPlace(lang, b.sura, b.aya))}')
    expect(read('web/src/quran/Quran.tsx')).toContain('setOpenAya(aya === undefined || (sura && openedAsPlace(sura, aya)) ? null : aya)')
    // «استمع إليها مرتين» of the five minutes opens at its place too
    expect(read('web/src/v2/wird/FiveMinutes.tsx')).toMatch(/P\.stepListen, go: \(\) => openPlace\(lang, \.\.\.held\.from\)/)
  })
  it('no box in a box: the download in the reciter’s card, the count in Ramadan’s, the sample of the text’s size', () => {
    for (const [f, sel] of [
      ['web/src/v2/polish/reciters/reciters-premium.css', '.rcp .rcp-cur-dl .dl-card'],
      ['web/src/v2/polish/times/times-premium.css', '.tp-rtx .rm-count'],
    ] as const)
      expect(css(f, sel, 'background'), sel).toEqual(['none'])
    expect(css('web/src/v2/polish/reciters/reciters-premium.css', '.rcp .rcp-cur-dl .dl-card', 'box-shadow')).toEqual(['none'])
    const prev = '.sp-ornate .sp-font-prev'
    for (const p of ['background', 'box-shadow', 'border-radius']) expect(css('web/src/v2/polish/settings/settings-premium.css', prev, p), p).toEqual([])
  })
  it('beside a number the comma, in the mosques, the adhan’s credits and the sources; a fatwa’s digits Arabic in the Arabic interface', () => {
    for (const f of ['web/src/theme/mosques/MosquesInk.tsx', 'web/src/v2/polish/mosques/MosquesPremium.tsx']) expect(read(f), f).not.toContain('` · ${P.nearest}`')
    expect(read('web/src/components/About.tsx')).toContain('{n > 0 && countSepOf(lang)}')
    expect(read('web/src/v2/sources/Sources.tsx')).toContain('{countSepOf(lang)}')
    const page = read('web/src/v2/daily/ramadan/RamadanPage.tsx')
    expect(page).toContain("(lang === 'ar' ? digitsIn(t, lang) : t)")
    expect(page).not.toMatch(/<StoredText text=\{(f\.\w+|n)\} \/>/)
  })
})

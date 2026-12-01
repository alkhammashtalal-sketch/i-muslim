// Add-ons 0072-add264 and 0072-add266 (every language, every place; the rule on for all; meanings only human), Talal's vote of 30 Nov («لازم في أي لغة ثانية غير العربية ينكتب تحته طريقة نطق هذه الكلمة أو هذه
// الجملة معايا بالإضافة معناها»): under each Arabic dhikr of the adhkar widget and of the mawaqif pages, outside Arabic,
// how to say it in the reader's letters and what it means (web/src/v2/daily/mawaqif/say-model.ts). Here:
//   - the widget's data (web/src/native/widget-adhkar.ts): every dhikr outside Arabic carries both lines or the reason
//     each is missing; Arabic carries neither; the Arabic and its count and source are as before;
//   - the lines are the approved files' rows, verbatim (data/hisn-pron, data/hisn-meanings: Hisn al-Muslim on
//     IslamHouse; data/hadeethenc-dhikr: HadeethEnc's titles), the reading only where the same block's meaning matched;
//   - every reading line says where it is from (printed or by rule), every meaning has a human source, never the rule;
//   - the rule (scripts/mawaqif/say-auto.mjs): its files are what the rules give, its vowels from approved copies;
//   - the widget's Swift draws the two lines under the Arabic and its tail, in the reader's direction.
// WIDGET_SAY_SAMPLES=<dir> writes the files the renders read (web/scripts/widget-render-say.sh); SAY_SAMPLES=<file>
// writes the rule's samples for Talal.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const json = (f: string) => JSON.parse(read(f))
const W = 'web/ios/App/MuslimWidgets'

const { adhkarBlock } = await import('../../web/src/native/widget-adhkar')
const { AUTO_SAY, SCRIPT_OF, dhikrGloss, sayLine, meaningLine } = await import('../../web/src/v2/daily/mawaqif/say-model')
const { TOOLS } = await import('../../web/src/v2/daily/strings-tools')
const { loadSayFiles } = await import('../../web/src/v2/daily/mawaqif/say-load')
const { situations, boxText } = await import('../../web/src/v2/daily/mawaqif/mawaqif-model')
const { ALL_LANGS } = await import('../../shared/langs')

const PRON_LANGS = ['en', 'es', 'id', 'tl', 'sw', 'pt', 'it', 'az']
/** Every «say» dhikr's key, as Mawaqif.tsx writes it. */
const sayKeys = () =>
  situations().flatMap((s) => s.stages.flatMap((st) => st.items).map((it, i) => ({ key: `mq:${s.id}-${i}`, it })).filter(({ it }) => it.kind === 'say' && boxText(it.segments).trim()))

describe('the widget’s data: two lines under each dhikr outside Arabic (add264)', () => {
  it('every dhikr outside Arabic carries how to say it and its meaning, or the reason each is missing; Arabic neither', async () => {
    for (const lang of ['ar', 'en', 'fr', 'id', 'hi', 'ur', 'tr', 'ru'] as const) {
      const files = await loadSayFiles(lang)
      const b = adhkarBlock(lang, [], files)!
      const items = b.cats.flatMap((c) => c.items)
      expect(items.length).toBeGreaterThan(60)
      for (const it of items) {
        if (lang === 'ar') {
          for (const k of ['say', 'meaning', 'credit', 'why', 'meaningNote']) expect(it, k).not.toHaveProperty(k)
          continue
        }
        expect(it.say === null ? it.why?.say : it.say, `${lang} say`).toBeTruthy()
        expect(it.meaning === null ? it.why?.meaning : it.meaning, `${lang} meaning`).toBeTruthy()
        if (it.meaning) expect(it.credit).toMatch(/IslamHouse|HadeethEnc/)
        // the reader's language has none approved: the line says so (with the English edition's after it where any)
        if (it.meaningNote) expect(it.meaningNote).toBe(TOOLS[lang].noApprovedTr)
      }
      // Arabic-script readers read the Arabic letters themselves: no reading line, and that is the reason given
      if (lang === 'ur') expect(items.every((x) => x.say === null && ['arabic-script', 'not-said'].includes(x.why?.say ?? ''))).toBe(true)
    }
  })

  it('the Arabic, its count and its source are as before, the key the dhikr’s place among the situation’s items', async () => {
    const files = await loadSayFiles('en')
    const plain = adhkarBlock('en', [])!
    const said = adhkarBlock('en', [], files)!
    expect(said.cats.map((c) => c.items.map((x) => [x.text, x.count, x.intro, x.attribution]))).toEqual(plain.cats.map((c) => c.items.map((x) => [x.text, x.count, x.intro, x.attribution])))
    // travel's «أستودع الله دينك…» is the situation's ninth item (mq:travel-8): the book's reading and meaning of it
    const travel = said.cats.find((c) => c.id === 'travel')!
    const it = travel.items.find((x) => x.text.startsWith('أَسْتَوْدِعُ'))!
    expect(it.say).toBe(json('data/hisn-pron/en.json').rows['mq:travel-8'].text)
    expect(it.meaning).toBe(json('data/hisn-meanings/en.json').rows['mq:travel-8'].text)
    expect(it.credit).toBe('Hisn al-Muslim · Message of The Two Holy Mosques · IslamHouse')
  })

  it('the lines are the approved rows verbatim, in add266’s order: the reader’s book, HadeethEnc, the English, the rule', async () => {
    const enPron = json('data/hisn-pron/en.json').rows
    const enMean = json('data/hisn-meanings/en.json').rows
    const opt = (f: string) => (fs.existsSync(path.join(ROOT, f)) ? json(f).rows : {})
    const enHde = opt('data/hadeethenc-dhikr/en.json')
    for (const lang of ['fr', 'id', 'hi', 'tr', 'ur', 'ru', 'bn', 'de']) {
      const f = await loadSayFiles(lang)
      const pron = opt(`data/hisn-pron/${lang}.json`)
      const hde = opt(`data/hadeethenc-dhikr/${lang}.json`)
      const mean = opt(`data/hisn-meanings/${lang}.json`)
      // add-on 0072-add269: a second edition after the first, another IslamHouse book after HadeethEnc
      const mean2 = opt(`data/hisn-meanings-2/${lang}.json`)
      // Talal, 1 Dec 2026 10:33: binwahaf.com's edition after the two
      const meanBw = opt(`data/hisn-meanings-bw/${lang}.json`)
      const books = opt(`data/dhikr-books/${lang}.json`)
      const auto = SCRIPT_OF[lang] === 'Arab' ? {} : json(`data/dhikr-say-auto/${SCRIPT_OF[lang]}.json`).rows
      for (const { key } of sayKeys()) {
        const g = dhikrGloss(key, f)!
        const latin = SCRIPT_OF[lang] === 'Latn'
        const want = SCRIPT_OF[lang] === 'Arab' ? null : (pron[key]?.text ?? hde[key]?.say ?? (latin ? (enPron[key]?.text ?? enHde[key]?.say) : undefined) ?? auto[key] ?? null)
        expect(g.say?.text ?? null, `${lang} ${key}`).toBe(want)
        const mine = mean[key]?.text ?? mean2[key]?.text ?? meanBw[key]?.text ?? hde[key]?.meaning ?? books[key]?.text
        expect(g.meaning?.text ?? null).toBe(mine ?? enMean[key]?.text ?? enHde[key]?.meaning ?? null)
        expect(g.meaningNone).toBe(!mine)
      }
    }
  })

  it('a reading is taken only where the same edition matched that dhikr’s meaning, with no Arabic letter in it', () => {
    for (const lang of PRON_LANGS) {
      const p = json(`data/hisn-pron/${lang}.json`)
      const m = json(`data/hisn-meanings/${lang}.json`)
      expect(p.source).toEqual(m.source)
      expect(Object.keys(p.rows).length).toBeGreaterThan(15)
      for (const [k, v] of Object.entries(p.rows as Record<string, { text: string }>)) {
        expect(m.rows[k], `${lang} ${k}`).toBeTruthy()
        expect(v.text).not.toMatch(/[؀-ۿ]/)
      }
    }
  })
})

describe('the reading by rule (scripts/mawaqif/say-auto.mjs), on for every language (add266)', () => {
  it('is on', () => {
    expect(AUTO_SAY).toBe(true)
  })

  it('its files are what the rules give now; each read row says which approved copies gave its vowels', async () => {
    // @ts-expect-error plain JavaScript module
    const { build, word, AUTO_DIR } = await import('../../scripts/mawaqif/say-auto.mjs')
    const prev = JSON.parse(fs.readFileSync(path.join(AUTO_DIR, '_rows.json'), 'utf8'))
    const b = build(prev)
    // with data/processed and data/raw here the forms are made again; without, today's schemes spell the stored forms
    expect(b.rows).toEqual(prev.rows)
    for (const [sc, rows] of Object.entries(b.spelt as Record<string, Record<string, string>>)) expect(rows, sc).toEqual(json(`data/dhikr-say-auto/${sc}.json`).rows)
    const rows = Object.values(prev.rows as Record<string, { ph?: string[]; none?: string; vowels?: Record<string, number> }>)
    expect(rows.filter((r) => r.ph).length).toBeGreaterThan(150)
    for (const r of rows) {
      if (r.ph) expect(Object.keys(r.vowels ?? {}).every((k) => ['own', 'hisn', 'mushaf', 'hadeethenc', 'word'].includes(k))).toBe(true)
      else expect(r.none).toBe('not vowelled')
    }
    const scripts = new Set(ALL_LANGS.map((l) => SCRIPT_OF[l]).filter((s) => s && s !== 'Arab'))
    for (const sc of scripts) expect(json(`data/dhikr-say-auto/${sc}.json`)).toMatchObject({ script: sc, from: 'auto' })
    // a word with no marks where one is needed is refused, never guessed; the Name's fixed form is read
    expect(word('الحمد', false, true).fault).toBe('not vowelled')
    expect(word('اللَّهُمَّ', false, false).ph).toBe('allāhumma')
    expect(word('غُفْرَانَكَ', false, true).ph).toBe('ġufrānak')
    // the spelling's own unwritten alif («إِلَهَ» ilāha), the keyboard's «لاَ», a prefix before the article
    expect(word('إِلَهَ', false, false).ph).toBe('ʾilāha')
    expect(word('لاَ', false, false).ph).toBe('lā')
    expect(word('وَالسَّلاَمَةِ', false, true).ph).toBe('was-salāmah')
  })

  it('Devanagari and Bengali write the virama on a consonant with no vowel inside a word (the Hindi viramas)', () => {
    const deva = json('data/dhikr-say-auto/Deva.json').rows
    const beng = json('data/dhikr-say-auto/Beng.json').rows
    expect(deva['tasbih:w4']).toBe('अस्तग़्फ़िरुल्लाह')
    expect(beng['tasbih:w0']).toContain('ব্হ')
  })

  it('a reader with no printed reading gets the rule’s line, unmarked, the data saying it is by rule', async () => {
    const f = await loadSayFiles('hi')
    const rows = json('data/dhikr-say-auto/Deva.json').rows
    const k = Object.keys(rows).find((x) => x.startsWith('mq:'))!
    expect(dhikrGloss(k, f)!.say).toMatchObject({ from: 'auto', text: rows[k], source: null })
    expect(dhikrGloss(k, f, false)!.say).toBeNull()
  })
})

describe('every line has its source (add266 §5)', () => {
  const keys = () => {
    const rows = json('data/dhikr-say-auto/_rows.json').rows as Record<string, unknown>
    return Object.keys(rows)
  }
  it('every reading line is printed (Hisn al-Muslim, HadeethEnc) with its page, or by rule and says so', async () => {
    for (const lang of ALL_LANGS.filter((l) => l !== 'ar')) {
      const f = await loadSayFiles(lang)
      for (const k of keys()) {
        const s = sayLine(k, f).say
        if (!s) continue
        if (s.from === 'auto') expect(s.source).toBeNull()
        else expect(s.source?.url, `${lang} ${k}`).toMatch(/^https:\/\/(islamhouse\.com|hadeethenc\.com)\//)
      }
    }
    for (const fl of fs.readdirSync(path.join(ROOT, 'data/hisn-pron'))) expect(json(`data/hisn-pron/${fl}`)).toMatchObject({ from: 'printed' })
    for (const fl of fs.readdirSync(path.join(ROOT, 'data/hadeethenc-dhikr'))) {
      const d = json(`data/hadeethenc-dhikr/${fl}`)
      expect(d.source.from).toBe('printed')
      for (const r of Object.values(d.rows as Record<string, { hadith: string }>)) expect(r.hadith).toMatch(/^\d+$/)
    }
  })

  it('no meaning is without a human source: Hisn al-Muslim or HadeethEnc, never the rule, never a machine', async () => {
    for (const lang of ALL_LANGS.filter((l) => l !== 'ar')) {
      const f = await loadSayFiles(lang)
      for (const k of keys()) {
        const m = meaningLine(k, f).meaning
        if (m) expect(['book', 'hadeethenc'], `${lang} ${k}`).toContain(m.from)
        // (Talal, 1 Dec 2026 10:33: and Hisn al-Muslim's author's own site, binwahaf.com)
        if (m) expect(m.source?.url).toMatch(/^https:\/\/(islamhouse\.com|hadeethenc\.com|binwahaf\.com)\//)
      }
    }
  })
})

describe('the widget’s Swift: the two lines under the Arabic (add264)', () => {
  it('decodes the fields and draws them after the Arabic block and its tail, smaller, in their own direction', () => {
    const d = read(`${W}/WidgetData.swift`)
    for (const f of ['say', 'sayDir', 'meaningNote', 'meaning', 'meaningDir', 'credit']) expect(d).toContain(`var ${f}: String?`)
    const v = read(`${W}/PagedViews.swift`)
    const arabic = v.indexOf('blocks.append(MWBlock(part: part, runs: [MWRun(text: item.text)]')
    const say = v.indexOf('if let say = item.say')
    const meaning = v.indexOf('if let meaning = item.meaning')
    expect(arabic).toBeGreaterThan(0)
    expect(say).toBeGreaterThan(arabic)
    expect(meaning).toBeGreaterThan(say)
    expect(v).toContain('rtl: item.sayDir == "rtl"')
    expect(v).toContain('rtl: item.meaningDir == "rtl"')
  })
})

// WIDGET_SAY_SAMPLES=<dir>: sample-<lang>.json for the renders, from the build-32 «fit» samples (WIDGET_BASE, default
// out/v2-shots/0053) with the adhkar block written as the app writes it now, in ar en fr id hi ur.
describe.runIf(!!process.env.WIDGET_SAY_SAMPLES)('widget say samples', () => {
  it('writes the samples', async () => {
    const out = process.env.WIDGET_SAY_SAMPLES!
    fs.mkdirSync(out, { recursive: true })
    const { WIDGET_STRINGS } = await import('../../web/src/native/widget-strings')
    const more = await import('../../web/src/native/widget-more')
    vi.stubGlobal('fetch', async (u: string) => {
      throw new Error(`offline: ${u}`)
    })
    const base0 = process.env.WIDGET_BASE ?? path.join(ROOT, 'out/v2-shots/0053')
    for (const lang of ['ar', 'en', 'fr', 'id', 'hi', 'ur'] as const) {
      const base = JSON.parse(fs.readFileSync(path.join(base0, `sample-${lang === 'ar' ? 'ar' : lang === 'ur' ? 'ur-fit' : 'en'}.json`), 'utf8'))
      base.lang = lang
      base.rtl = lang === 'ar' || lang === 'ur'
      const S = WIDGET_STRINGS[lang] as Record<string, unknown>
      for (const k of ['nextPage', 'prevPage', 'navPage', 'continueInApp']) if (S[k] !== undefined) base.labels[k] = S[k]
      // the rest of the 1.3.1 block as the app builds it offline (none of it is drawn here), the adhkar as it writes them
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang }))
      base.more = await more.buildMore(new Date('2026-10-14T11:03:00Z'), lang, lang, { lat: 21.2703, lng: 40.4158 }, base.days, 0)
      base.more.adhkar = adhkarBlock(lang, [], await loadSayFiles(lang))
      fs.writeFileSync(path.join(out, `sample-${lang}.json`), JSON.stringify(base))
    }
  })
})

// SAY_SAMPLES=<file>: ten adhkar the rule reads, in en fr id tr hi, beside the book's reading where one exists.
describe.runIf(!!process.env.SAY_SAMPLES)('the rule’s samples for Talal', () => {
  it('writes them', () => {
    const lat = json('data/dhikr-say-auto/Latn.json').rows
    const dev = json('data/dhikr-say-auto/Deva.json').rows
    const en = json('data/hisn-pron/en.json').rows
    const ar = new Map(sayKeys().map(({ key, it }) => [key, boxText(it.segments)]))
    const keys = Object.keys(lat).filter((k) => ar.has(k) && lat[k].length < 110).slice(0, 10)
    const out = keys.map((k) => ({ key: k, ar: ar.get(k), book: en[k]?.text ?? null, en: lat[k], fr: lat[k], id: lat[k], tr: lat[k], hi: dev[k] }))
    fs.writeFileSync(process.env.SAY_SAMPLES!, JSON.stringify(out, null, 1))
    expect(out.length).toBe(10)
  })
})

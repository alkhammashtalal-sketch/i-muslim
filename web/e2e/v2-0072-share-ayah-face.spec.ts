import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// Add-on 0072-add117: the share images (web/src/v2/reading/share-image.ts) draw the ayah in the Complex's «KFGQPC HAFS
// Uthmanic Script» (Ver13, registered by the cards as «Cards Hafs», web/src/v2/cards/draw.ts), source (أ)'s text as it
// is, as the cards since 1cbc9484 (add-on 0072-add114). Amiri, which drew it before, attached each waqf mark to the
// space before it (floating between words, or alone at the head of a line), displaced the harakat and dotted the final yeh.
// The marks check of v2-0072-cards-ayah-face.spec.ts, on every line the image itself writes (read from the canvas's own
// fillText, wrapped in the page; no hook in the app), for Ayat al-Kursi (2:255) and al-Baqarah 282, in the reader's
// image (four forms) and in the name of Allah's image with an ayah as its evidence (four forms):
//   - its face: «Cards Hafs» at weight 400, nothing else;
//   - its words: the lines joined, word for word and code point for code point, are the ayah's text and its number
//     (the face's end-of-ayah ornament);
//   - its glyphs: each line measured in «Cards Hafs» with serif, then monospace, after it gives the same advance and ink
//     box, so every letter and mark is Ver13's own;
//   - a waqf mark, the sajda mark or the number never starts a line;
//   - no two lines nearer than 10 px of ink (the title over the ayah, its lines, the line under it), and its ink inside
//     the inner frame.
// Then the 6,236 ayat (data/processed/quran.jsonl, source (أ)) laid out as the reader's image lays them out (fitAyah, story
// and square): each fits, word for word with its number, every line Ver13's own, no mark at a line's head.
// A hadith as the name's evidence stays in Amiri (not Qur'an). Then the reader's image of Ayat al-Kursi and the name's
// image against their reference (v2-0072-share-ayah-face.spec.ts-snapshots/), taken on the Mac and compared there.
//   BASE_URL=http://localhost:5241 npx playwright test v2-0072-share-ayah-face --project=mobile
// SHARE_IMAGES=<dir> SHARE_TAG=before|after saves the images (share-<tag>-<ayah>[-<form>].png).
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'drawn once, on the phone project')
test.describe.configure({ timeout: 900_000 })

const IMAGES = process.env.SHARE_IMAGES ?? ''
const TAG = process.env.SHARE_TAG ?? 'after'

// Source (أ)'s text of al-Baqara 255 and 282, as D1 has them (data/processed/quran.jsonl).
const KURSI =
  'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ'
const DEBT =
  'يَا أَيُّهَا الَّذِينَ آمَنُوا إِذَا تَدَايَنتُم بِدَيْنٍ إِلَىٰ أَجَلٍ مُّسَمًّى فَاكْتُبُوهُ ۚ وَلْيَكْتُب بَّيْنَكُمْ كَاتِبٌ بِالْعَدْلِ ۚ وَلَا يَأْبَ كَاتِبٌ أَن يَكْتُبَ كَمَا عَلَّمَهُ اللَّهُ ۚ فَلْيَكْتُبْ وَلْيُمْلِلِ الَّذِي عَلَيْهِ الْحَقُّ وَلْيَتَّقِ اللَّهَ رَبَّهُ وَلَا يَبْخَسْ مِنْهُ شَيْئًا ۚ فَإِن كَانَ الَّذِي عَلَيْهِ الْحَقُّ سَفِيهًا أَوْ ضَعِيفًا أَوْ لَا يَسْتَطِيعُ أَن يُمِلَّ هُوَ فَلْيُمْلِلْ وَلِيُّهُ بِالْعَدْلِ ۚ وَاسْتَشْهِدُوا شَهِيدَيْنِ مِن رِّجَالِكُمْ ۖ فَإِن لَّمْ يَكُونَا رَجُلَيْنِ فَرَجُلٌ وَامْرَأَتَانِ مِمَّن تَرْضَوْنَ مِنَ الشُّهَدَاءِ أَن تَضِلَّ إِحْدَاهُمَا فَتُذَكِّرَ إِحْدَاهُمَا الْأُخْرَىٰ ۚ وَلَا يَأْبَ الشُّهَدَاءُ إِذَا مَا دُعُوا ۚ وَلَا تَسْأَمُوا أَن تَكْتُبُوهُ صَغِيرًا أَوْ كَبِيرًا إِلَىٰ أَجَلِهِ ۚ ذَٰلِكُمْ أَقْسَطُ عِندَ اللَّهِ وَأَقْوَمُ لِلشَّهَادَةِ وَأَدْنَىٰ أَلَّا تَرْتَابُوا ۖ إِلَّا أَن تَكُونَ تِجَارَةً حَاضِرَةً تُدِيرُونَهَا بَيْنَكُمْ فَلَيْسَ عَلَيْكُمْ جُنَاحٌ أَلَّا تَكْتُبُوهَا ۗ وَأَشْهِدُوا إِذَا تَبَايَعْتُمْ ۚ وَلَا يُضَارَّ كَاتِبٌ وَلَا شَهِيدٌ ۚ وَإِن تَفْعَلُوا فَإِنَّهُ فُسُوقٌ بِكُمْ ۗ وَاتَّقُوا اللَّهَ ۖ وَيُعَلِّمُكُمُ اللَّهُ ۗ وَاللَّهُ بِكُلِّ شَيْءٍ عَلِيمٌ'
// A hadith (HadeethEnc's text of «إنما الأعمال بالنيات», its opening), the name's evidence where an entry has no ayah.
const HADITH = 'إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى'

type Ayah = { key: string; text: string; num: string; sura: string }
const AYAT: Ayah[] = [
  { key: '2-255', text: KURSI, num: '٢٥٥', sura: 'البقرة' },
  { key: '2-282', text: DEBT, num: '٢٨٢', sura: 'البقرة' },
]
type Kind = 'reader' | 'name' | 'name-hadith'
type Form = { shape: 'story' | 'square'; look: 'day' | 'night' }
const FORMS: Form[] = [
  { shape: 'story', look: 'day' },
  { shape: 'story', look: 'night' },
  { shape: 'square', look: 'day' },
  { shape: 'square', look: 'night' },
]

type Report = { form: string; png: string; texts: string[]; face: string[]; words: string; own: string[]; heads: string[]; gaps: { between: string; min: number }[]; frame: string; lines: number; hadithFaces: string[] }

/** In the page: the image drawn, every line it writes read from fillText, and the checks of the header. */
async function check(page: Page, kind: Kind, a: Ayah, f: Form): Promise<Report> {
  return page.evaluate(
    async ({ kind, a, f, hadith }) => {
      const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
      const share = await load('/src/v2/reading/share-image.ts')
      const marks = await load('/src/v2/reading/store-mark.ts')
      type Log = { text: string; font: string; px: number; x: number; y: number; align: CanvasTextAlign; dir: 'rtl' | 'ltr'; baseline: CanvasTextBaseline }
      const logs = new WeakMap<HTMLCanvasElement, Log[]>()
      const raw = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = function (this: CanvasRenderingContext2D, t: string, x: number, y: number, mw?: number) {
        if (this.canvas.width === 1080 && this.canvas.height >= 1080) {
          let log = logs.get(this.canvas)
          if (!log) logs.set(this.canvas, (log = []))
          const px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? '30')
          log.push({ text: t, font: this.font, px, x, y, align: this.textAlign, dir: this.direction === 'ltr' ? 'ltr' : 'rtl', baseline: this.textBaseline })
        }
        return mw === undefined ? raw.call(this, t, x, y) : raw.call(this, t, x, y, mw)
      }
      const store = marks.storeMark('ar', false)
      let canvas: HTMLCanvasElement
      try {
        canvas =
          kind === 'reader'
            ? await share.drawAyahImage({ text: a.text, suraName: `سورة ${a.sura}`, ayaLabel: a.num, refLine: `${a.sura} · ${a.num}`, sourceLine: 'نص المصحف · المصحف الإلكتروني', store, shape: f.shape, look: f.look })
            : await share.drawNameImage({
                name: 'الحي القيوم',
                title: 'هو الله',
                evidence: kind === 'name' ? { kind: 'ayah', text: a.text, ayaLabel: a.num, refLine: `سورة ${a.sura} ✦ ${a.num}` } : { kind: 'hadith', text: hadith, grade: 'صحيح', attribution: 'متفق عليه' },
                quoteNote: null,
                hijri: '١٢ جمادى الأولى ١٤٤٨ هـ',
                sourceLine: kind === 'name' ? 'نص المصحف ✦ المصحف الإلكتروني' : 'موسوعة الأحاديث النبوية',
                store,
                shape: f.shape,
                look: f.look,
              })
      } finally {
        CanvasRenderingContext2D.prototype.fillText = raw
      }
      const log = logs.get(canvas) ?? []
      const H = canvas.height
      const words = (t: string) => t.split(/\s+/).filter(Boolean)
      // The ayah's lines: from the line that opens with its first word, the lines after it in the same font.
      const first = words(a.text)[0]
      const i0 = kind === 'name-hadith' ? -1 : log.findIndex((e) => words(e.text)[0] === first)
      const ayah: Log[] = []
      if (i0 >= 0) for (let i = i0; i < log.length && log[i].font === log[i0].font; i++) ayah.push(log[i])
      const c = document.createElement('canvas').getContext('2d')!
      c.direction = 'rtl'
      const box = (font: string, t: string) => {
        c.font = font
        const m = c.measureText(t)
        return [m.width, m.actualBoundingBoxLeft, m.actualBoundingBoxRight, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent].map((v) => v.toFixed(2)).join(',')
      }
      const own = (t: string) => box('40px "Cards Hafs", serif', t) === box('40px "Cards Hafs", monospace', t)
      // A line's ink, column by column, as drawn on the image.
      const ink = (e: Log) => {
        const k = document.createElement('canvas')
        k.width = 1080
        k.height = H
        const x = k.getContext('2d', { willReadFrequently: true })!
        x.font = e.font
        x.textAlign = e.align
        x.direction = e.dir
        x.textBaseline = e.baseline
        x.fillText(e.text, e.x, e.y)
        const y0 = Math.max(0, Math.floor(e.y - e.px * 2.5))
        const h = Math.min(H - y0, Math.ceil(e.px * 5))
        const d = x.getImageData(0, y0, 1080, h).data
        const top = new Map<number, number>()
        const bot = new Map<number, number>()
        for (let yy = 0; yy < h; yy++)
          for (let xx = 0; xx < 1080; xx++)
            if (d[(yy * 1080 + xx) * 4 + 3] > 24) {
              if (!top.has(xx)) top.set(xx, yy + y0)
              bot.set(xx, yy + y0)
            }
        return { top, bot }
      }
      const gap = (up: Log, down: Log) => {
        const a1 = ink(up)
        const b1 = ink(down)
        let min = 1e9
        for (const [x, v] of a1.bot)
          for (let k = -3; k <= 3; k++) {
            const t = b1.top.get(x + k)
            if (t !== undefined && t - v < min) min = t - v
          }
        return min
      }
      const gaps: { between: string; min: number }[] = []
      let frame = 'inside'
      if (ayah.length) {
        // the line over the ayah, its lines, and the line under it, by height on the image
        const byY = [...log].sort((p, q) => p.y - q.y)
        const at = byY.indexOf(ayah[0])
        const atEnd = byY.indexOf(ayah[ayah.length - 1])
        const run = byY.slice(Math.max(0, at - 1), atEnd + 3)
        for (let i = 0; i + 1 < run.length; i++) gaps.push({ between: `«${run[i].text.slice(0, 16)}» / «${run[i + 1].text.slice(0, 16)}»`, min: gap(run[i], run[i + 1]) })
        for (const e of ayah) {
          const { top, bot } = ink(e)
          const xs = [...top.keys()]
          const ys = [...top.values(), ...bot.values()]
          if (Math.min(...xs) < 58 || Math.max(...xs) > 1080 - 58 || Math.min(...ys) < 58 || Math.max(...ys) > H - 58) frame = `«${e.text.slice(0, 16)}» outside`
        }
      }
      const half = document.createElement('canvas')
      half.width = 540
      half.height = H / 2
      const hx = half.getContext('2d')!
      hx.imageSmoothingQuality = 'high'
      hx.drawImage(canvas, 0, 0, 540, H / 2)
      return {
        form: `${kind} ${a.key} ${f.shape} ${f.look}`,
        png: canvas.toDataURL('image/png').split(',')[1],
        texts: log.map((e) => e.text),
        half: half.toDataURL('image/png').split(',')[1],
        face: [...new Set(ayah.map((e) => e.font))],
        words: ayah.flatMap((e) => words(e.text)).join(' '),
        own: ayah.filter((e) => !own(e.text)).map((e) => e.text.slice(0, 30)),
        heads: ayah.filter((e) => /^[ۖ-۝۩٠-٩]/.test(words(e.text)[0] ?? '')).map((e) => e.text.slice(0, 30)),
        gaps,
        frame,
        lines: ayah.length,
        hadithFaces: kind === 'name-hadith' ? [...new Set(log.filter((e) => e.text.includes('الأعمال')).map((e) => e.font))] : [],
      }
    },
    { kind, a, f, hadith: HADITH },
  )
}

function save(name: string, b64: string) {
  if (!IMAGES) return
  fs.mkdirSync(IMAGES, { recursive: true })
  fs.writeFileSync(path.join(IMAGES, name), Buffer.from(b64, 'base64'))
}

for (const kind of ['reader', 'name'] as const)
  test(`the ${kind === 'reader' ? 'reader’s' : 'name of Allah’s'} image: 2:255 and 2:282 in the four forms, every ayah line in Ver13, word for word, no mark at a line’s head, 10 px of ink between lines (add-on 0072-add117)`, async ({ page }) => {
    await page.goto('/?lang=ar&theme=light')
    const fails: string[] = []
    for (const a of AYAT)
      for (const f of FORMS) {
        const r = (await check(page, kind, a, f)) as Report & { half: string }
        const base = `share-${TAG}-${kind === 'name' ? 'name-' : ''}${a.key}${f.shape === 'story' && f.look === 'day' ? '' : `-${f.shape}-${f.look}`}.png`
        save(base, r.png)
        // An ayah longer than the name's image holds carries its place alone (share-image.ts drawNameImage), as before:
        // al-Baqarah 282 there; never Ayat al-Kursi.
        if (kind === 'name' && a.key === '2-282' && r.lines === 0) {
          console.log(`${r.form}: its place alone`)
          if (!r.texts.includes(`سورة ${a.sura} ✦ ${a.num}`)) fails.push(`${r.form}: neither the ayah nor its place`)
          continue
        }
        const gaps = r.gaps.filter((g) => g.min < 10)
        console.log(`${r.form}: ${r.lines} lines, face ${r.face.join(' | ')}, own-fail ${r.own.length}, heads ${r.heads.length}, least gap ${Math.min(...r.gaps.map((g) => g.min))}, ${r.frame}`)
        if (r.face.length !== 1 || !/^(400 )?[\d.]+px "Cards Hafs"/.test(r.face[0])) fails.push(`${r.form}: in ${r.face.join(' | ')}`)
        if (r.words !== `${a.text} ${a.num}`.split(/\s+/).join(' ')) fails.push(`${r.form}: not its text and number word for word`)
        if (r.own.length) fails.push(`${r.form}: a glyph not Ver13's in ${r.own.map((x) => `«${x}»`).join(', ')}`)
        if (r.heads.length) fails.push(`${r.form}: a waqf mark or the number heads ${r.heads.map((x) => `«${x}»`).join(', ')}`)
        for (const g of gaps) fails.push(`${r.form}: ${g.min} px of ink between ${g.between}`)
        if (r.frame !== 'inside') fails.push(`${r.form}: ${r.frame}`)
      }
    test.info().annotations.push({ type: 'fails', description: String(fails.length) })
    expect(fails).toEqual([])
  })

const QURAN = path.resolve(import.meta.dirname, '../../data/processed/quran.jsonl')

test('the marks over the Mushaf: the 6,236 ayat as the reader’s image lays them out, story and square (add-on 0072-add117)', async ({ page }) => {
  test.skip(!fs.existsSync(QURAN), 'data/processed/quran.jsonl (source (أ)) is not in this tree')
  const ayat = fs
    .readFileSync(QURAN, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { sura: number; aya: number; text: string })
    .map((j) => ({ s: j.sura, a: j.aya, text: j.text }))
  expect(ayat).toHaveLength(6236)
  await page.goto('/?lang=ar&theme=light')
  const bad: string[] = []
  let lines = 0
  for (let i = 0; i < ayat.length; i += 640) {
    const r = await page.evaluate(async (chunk) => {
      const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
      const share = await load('/src/v2/reading/share-image.ts')
      const draw = await load('/src/v2/cards/draw.ts')
      await draw.loadHafs()
      const dig = (n: number) => String(n).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)])
      const c = document.createElement('canvas').getContext('2d')!
      c.direction = 'rtl'
      c.textBaseline = 'middle'
      const k = document.createElement('canvas').getContext('2d')!
      k.direction = 'rtl'
      const box = (font: string, t: string) => {
        k.font = font
        const m = k.measureText(t)
        return [m.width, m.actualBoundingBoxLeft, m.actualBoundingBoxRight, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent].map((v) => v.toFixed(2)).join(',')
      }
      const seen = new Map<string, boolean>()
      const out: string[] = []
      let n = 0
      // drawAyahImage's sizes and room: from 96 (story) or 80 (square) down to 28, 860 px wide, footer − 120 − top high
      for (const [shape, from, room] of [['story', 96, 1920 - 150 - 120 - 260], ['square', 80, 1080 - 150 - 120 - 170]] as const)
        for (const x of chunk) {
          const where = `${shape} ${x.s}:${x.a}`
          const fit = share.fitAyah(c, x.text, dig(x.a), from, 28, 860, room, 1.9)
          if (!fit.fits) out.push(`${where}: does not fit at 28 px`)
          if (fit.lines.join(' ').split(/\s+/).join(' ') !== `${x.text.trim()} ${dig(x.a)}`.split(/\s+/).join(' ')) out.push(`${where}: not its text and number word for word`)
          fit.lines.forEach((l: string, j: number) => {
            n++
            if (j > 0 && /^[\u06D6-\u06DD\u06E9\u0660-\u0669]/.test(l)) out.push(`${where}: «${l.slice(0, 12)}» heads a line`)
            let ok = seen.get(l)
            if (ok === undefined) seen.set(l, (ok = box('40px "Cards Hafs", serif', l) === box('40px "Cards Hafs", monospace', l)))
            if (!ok) out.push(`${where}: a glyph not Ver13's in «${l.slice(0, 30)}»`)
          })
        }
      return { out, n }
    }, ayat.slice(i, i + 640))
    bad.push(...r.out)
    lines += r.n
  }
  console.log(`share marks: ${lines} lines checked, ${bad.length} failures`)
  expect(bad.slice(0, 40)).toEqual([])
})

test('a hadith as the name’s evidence stays in Amiri (not Qur’an text; add-on 0072-add117)', async ({ page }) => {
  await page.goto('/?lang=ar&theme=light')
  const r = await check(page, 'name-hadith', AYAT[0], FORMS[0])
  expect(r.hadithFaces.length).toBeGreaterThan(0)
  for (const f of r.hadithFaces) expect(f).toMatch(/"Amiri Arabic"/)
})

test('against a return: the reader’s and the name’s image of Ayat al-Kursi, story by day, as the reference (add-on 0072-add117)', async ({ page }) => {
  test.skip(process.platform === 'linux', 'the reference pictures are the Mac\'s, drawn by its font engine: compared on the Mac')
  await page.goto('/?lang=ar&theme=light')
  for (const kind of ['reader', 'name'] as const) {
    const r = (await check(page, kind, AYAT[0], FORMS[0])) as Report & { half: string }
    expect(Buffer.from(r.half, 'base64')).toMatchSnapshot(`share-${kind}-2-255.png`, { maxDiffPixelRatio: 0.002 })
  }
})

// «الحج والعمرة خطوة خطوة» (add-on 0072-add160 §ب5): the Hajj lesson's data (web/src/lessons/hajj-data.json,
// scripts/lessons/hajj.mjs). Held here:
//   - the file is the script's own output, its steps in order (umrah, then the days of Hajj, then the rulings);
//   - every HadeethEnc excerpt cut from its row in data/processed hashes to its hash, every row sahih or hasan with its
//     link, version and the hashes of its text, explanation, grade and attribution; the same through the Worker's own
//     answers and the page's cutter (texts.js);
//   - every ayah's hashes are its row's in quran.jsonl, and the Worker's passage answers to them;
//   - every Ibn Baz slice is the fatwa's answer as our index holds it, cut where it says, with its link and title;
//   - the talbiya is 4535's own words, from «لبيك اللهم» to «لا شريك لك», letter for letter;
//   - the speaker rule (tools/check_qala.py): no excerpt after a «قال» away from the Prophet's name ﷺ left unlabelled
//     (or unreviewed: scripts/lessons/qala-reviewed-hajj.json);
//   - every «فيها أكثر من قول» box: at least two texts, each with its link, and a text that names the difference;
//     never a choice in our own words: a step with a box says «أكثر من قول» or says nothing of the matter;
//   - our own words: no speech verb, no ayah or hadith wording (no «﴿», no «لبيك», no Quranic phrase of the ayat shown);
//   - the lesson's words in every built language (web/src/lessons/tr/<code>.json), and its title in every pack.
// data/processed is outside git: in a clean tree the checks on it are skipped, the rest still runs.
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { createTexts, cut, fieldText } from '../../web/src/lessons/texts.js'
import { LANG_REGISTRY as LANGS } from '../../shared/langs'
import { handleHadith } from '../src/hadith'
import type { Env } from '../src/index'
import { getPassage } from '../src/passage'
import { buildDb } from './d1-sqlite'
import { hadithLinesOf } from './hadith-data'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PROCESSED = path.join(ROOT, 'data/processed')
const HAVE_HADITH = fs.existsSync(path.join(PROCESSED, 'hadith.jsonl'))
const HAVE_FATWAS = fs.existsSync(path.join(PROCESSED, 'fatwas.jsonl'))
const HAVE_QURAN = fs.existsSync(path.join(PROCESSED, 'quran.jsonl'))
const HAVE_ALL = HAVE_HADITH && HAVE_FATWAS && HAVE_QURAN
const HAVE_D1 = HAVE_HADITH && HAVE_QURAN && fs.existsSync(path.join(PROCESSED, 'hadith.sql'))
const REVIEWED = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/lessons/qala-reviewed-hajj.json'), 'utf8')).items as Record<string, { who: string; why: string }>

type Obj = Record<string, unknown>
type Pos = { start: number; end: number; field: string; idx?: number; sha: string }
type Ex = Obj & { id: string; field: string; idx: number | null; ar: Pos; en: Pos | null; speaker: { ar: string; en: string } | null }
type Slice = Obj & { src: 'binbaz'; id: string; url: string; title: string; start: number; end: number; text: string }
type Ref = Obj & { src: 'quran'; id: string }
type Item = Ex | Slice | Ref
type Step = { n: number; key: string; pose: string; kicker: number; title: { ar: string; en: string }; do: { ar: string; en: string }; how: Item[]; say: (Ex & { kind: string }) | null; rulings: Slice[]; links: { href: string }[]; khilafs: { topic: { ar: string; en: string }; texts: Item[] }[] }
type Data = { steps: Step[]; hadith: Record<string, Obj & { class: string; ar: { url: string; version: string; sha: Record<string, string> }; en?: { url: string; version: string; sha: Record<string, string> } }>; quran: Record<string, Obj & { sura: number; aya: number; url: string; url_en: string; url_muyassar: string; sha: Record<string, string> }> }

const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/lessons/hajj-data.json'), 'utf8')) as Data
const sha16 = (t: string) => crypto.createHash('sha256').update(t, 'utf8').digest('hex').slice(0, 16)
const isPos = (o: unknown): o is Pos => !!o && typeof o === 'object' && typeof (o as Pos).sha === 'string' && typeof (o as Pos).start === 'number'
const isEx = (o: Item): o is Ex => !('src' in o)
const isSlice = (o: Item): o is Slice => (o as Slice).src === 'binbaz'

/** Every excerpt of the lesson (the evidence, what is said, the boxes' texts), with the step it is in. */
function excerpts() {
  const out: { ex: Ex; step: Step }[] = []
  for (const s of data.steps) for (const x of [...s.how, ...(s.say ? [s.say] : []), ...s.khilafs.flatMap((k) => k.texts)]) if (isEx(x)) out.push({ ex: x, step: s })
  return out
}
/** Every hadith position in the data (ar and en), with its row id. */
function positions() {
  const out: { node: Pos; id: string; lang: 'ar' | 'en' }[] = []
  for (const { ex } of excerpts()) for (const l of ['ar', 'en'] as const) if (isPos(ex[l])) out.push({ node: ex[l]!, id: ex.id, lang: l })
  return out
}
function hadithRows(ids: Set<string>) {
  const rows = new Map<string, Obj>()
  for (const line of hadithLinesOf(ids)) {
    const m = line.slice(0, 120).match(/"lang": ?"(ar|en)".*?"id": ?"(\d+)"/)
    if (m && ids.has(m[2])) rows.set(`${m[2]}:${m[1]}`, JSON.parse(line))
  }
  return rows
}

// the speaker rule (tools/check_qala.py), as worker/test/prayers-2-0072.test.ts holds it
const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ‌]/g
const VERB_SRC = '(?:^|[\\s«"(])(?:ف|و)?(?:قال|قالت|يقول|تقول)(?=[\\s:،.»"]|$)'
const PROPHET = ['رسول الله', 'النبي', 'صلى الله عليه وسلم', 'عليه الصلاة والسلام']
const strip = (s: string) => s.replace(MARKS, '')

describe('the Hajj lesson: its data (add-on 0072-add160 §ب5)', () => {
  it.skipIf(!HAVE_ALL)('the file is what scripts/lessons/hajj.mjs writes from data/processed', () => {
    expect(() => execFileSync('node', ['scripts/lessons/hajj.mjs', '--check'], { cwd: ROOT, stdio: 'pipe' })).not.toThrow()
  })

  it('the steps in order: umrah, then the days of Hajj in their order, then the rulings that concern the pilgrim', () => {
    expect(data.steps.map((s) => s.key)).toEqual([
      'intro', 'u_what', 'u_miqat', 'u_ready', 'u_ihram', 'u_haram', 'u_tawaf', 'u_tawaf2', 'u_rakatain', 'u_say', 'u_halq',
      'h_types', 'h_tarwiya', 'h_arafa', 'h_muzdalifa', 'h_aqaba', 'h_nahr', 'h_halq', 'h_ifada', 'h_order', 'h_tashriq', 'h_wada',
      'a_women', 'a_others', 'a_allowed', 'a_ihsar',
    ])
    expect(data.steps.map((s) => s.n)).toEqual(data.steps.map((_, i) => i))
    const kickers = data.steps.map((s) => s.kicker)
    expect(kickers).toEqual([...kickers].sort((a, b) => a - b))
    expect(new Set(kickers)).toEqual(new Set([0, 1, 2, 3]))
    // the companion's own postures (../prayer/companion.js POSES)
    for (const s of data.steps) expect(['ready', 'stand'], s.key).toContain(s.pose)
    // every step rests on texts: its evidence, and a text for anything it says is to be said
    for (const s of data.steps) expect(s.how.length, s.key).toBeGreaterThanOrEqual(1)
  })

  it('every hadith row is sahih or hasan, with its HadeethEnc link and version; every excerpt names a row of the file', () => {
    for (const [id, H] of Object.entries(data.hadith)) {
      expect(['sahih', 'hasan'], id).toContain(H.class)
      for (const l of ['ar', 'en'] as const) {
        const r = H[l]
        if (!r) continue
        expect(r.url).toBe(`https://hadeethenc.com/${l}/browse/hadith/${id}`)
        expect(r.version).toMatch(/^v\d+\.\d+\.\d+$/)
        expect(Object.keys(r.sha).sort()).toEqual(['attribution', 'explanation', 'grade', 'hadeeth'].filter((f) => f in r.sha))
      }
    }
    for (const { ex } of excerpts()) expect(data.hadith[ex.id], ex.id).toBeTruthy()
    expect(new Set(excerpts().map((x) => x.ex.id))).toEqual(new Set(Object.keys(data.hadith)))
    // no hadith or ayah text in the app (CLAUDE.md §7, §3 rule 4): positions and hashes only
    for (const { ex } of excerpts()) for (const l of ['ar', 'en'] as const) if (ex[l]) expect(Object.keys(ex[l]!).sort(), ex.id).toEqual(['end', 'field', 'sha', 'start', ...(l === 'ar' && ex.idx != null ? ['idx'] : [])].sort())
    for (const A of Object.values(data.quran)) for (const k of ['text', 'text_en', 'muyassar']) expect(A).not.toHaveProperty(k)
  })

  it.skipIf(!HAVE_HADITH)('every excerpt cut from data/processed hashes to its hash; every row’s whole fields too; the class is the row’s', () => {
    const rows = hadithRows(new Set(Object.keys(data.hadith)))
    let n = 0
    for (const { node, id, lang } of positions()) {
      const row = rows.get(`${id}:${lang}`)
      expect(row, `${id}:${lang}`).toBeTruthy()
      const t = cut(fieldText(row!, node.field, node.idx)!, node.start, node.end)
      expect(sha16(t), `${id}:${lang} ${node.field} ${node.start}`).toBe(node.sha)
      expect(t.trim().length, `${id}:${lang}`).toBeGreaterThan(5)
      n++
    }
    for (const [id, H] of Object.entries(data.hadith)) {
      for (const l of ['ar', 'en'] as const) for (const [f, s] of Object.entries(H[l]?.sha ?? {})) expect(sha16(fieldText(rows.get(`${id}:${l}`)!, f)!), `${id}:${l}.${f}`).toBe(s)
      expect(rows.get(`${id}:ar`)!.class, id).toBe(H.class)
      // an English row is named exactly when our data has one
      expect(!!H.en, id).toBe(rows.has(`${id}:en`))
    }
    expect(n).toBeGreaterThan(200)
  })

  it.skipIf(!HAVE_HADITH)('the talbiya is 4535’s own words, «لبيك اللهم» to «لا شريك لك», letter for letter', () => {
    const rows = hadithRows(new Set(['4535']))
    const say = data.steps.find((s) => s.key === 'u_ihram')!.say!
    expect([say.kind, say.id, say.field]).toEqual(['hadith', '4535', 'hadeeth'])
    const t = strip(cut(rows.get('4535:ar')!.hadeeth as string, say.ar.start, say.ar.end))
    expect(t).toBe('لبيك اللهم، لبيك، لبيك لا شريك لك لبيك، إن الحمد والنعمة لك والملك لا شريك لك')
    expect(rows.get('4535:ar')!.class).toBe('sahih')
  })

  it.skipIf(!HAVE_FATWAS)('every Ibn Baz slice is the fatwa’s answer as our index holds it, with its link and title; no private-use glyph', () => {
    const F = new Map<string, Obj & { answer: string; url: string; title: string }>()
    for (const line of fs.readFileSync(path.join(PROCESSED, 'fatwas.jsonl'), 'utf8').split('\n')) {
      if (!line.trim()) continue
      const r = JSON.parse(line)
      if (r.site === 'binbaz.org.sa') F.set(String(r.number), r)
    }
    const slices = data.steps.flatMap((s) => [...s.how, ...s.rulings, ...s.khilafs.flatMap((k) => k.texts)]).filter(isSlice)
    expect(slices.map((s) => s.id).sort()).toEqual(['16698', '16698', '22522', '7378'])
    for (const s of slices) {
      const r = F.get(s.id)!
      expect(Buffer.from(s.text), s.id).toEqual(Buffer.from(cut(r.answer, s.start, s.end)))
      expect([s.url, s.title]).toEqual([r.url, r.title])
      expect(s.url).toMatch(new RegExp(`^https://binbaz\\.org\\.sa/fatwas/${s.id}/`))
      expect(s.text).not.toMatch(/[-]/)
    }
  })

  it.skipIf(!HAVE_QURAN)('every ayah: its hashes are its row’s (text, Sahih International, al-Muyassar), its links quran.ksu.edu.sa’s', () => {
    const rows = new Map<string, Obj>()
    for (const line of fs.readFileSync(path.join(PROCESSED, 'quran.jsonl'), 'utf8').split('\n')) {
      const m = line.match(/^\{"id": ?"(quran:\d+:\d+)"/)
      if (m && m[1] in data.quran) rows.set(m[1], JSON.parse(line))
    }
    expect(Object.keys(data.quran).sort()).toEqual(['quran:2:196', 'quran:2:197', 'quran:2:203', 'quran:3:97', 'quran:5:95'])
    for (const [q, A] of Object.entries(data.quran)) {
      const r = rows.get(q)!
      for (const f of ['text', 'text_en', 'muyassar']) expect(sha16(r[f] as string), `${q}.${f}`).toBe(A.sha[f])
      expect([A.url, A.url_en]).toEqual([r.url, r.url_en])
      expect(A.url_muyassar).toBe(`https://quran.ksu.edu.sa/tafseer/muyassar/sura${A.sura}-aya${A.aya}.html`)
    }
    // every ayah named is shown by a step
    const shown = new Set(data.steps.flatMap((s) => s.how).filter((x): x is Ref => (x as Ref).src === 'quran').map((x) => x.id))
    expect([...shown].sort()).toEqual(Object.keys(data.quran).sort())
  })

  it.skipIf(!HAVE_HADITH)('the speaker rule: an excerpt after a «قال» away from the Prophet’s name ﷺ carries whose words they are, or is reviewed', () => {
    const rows = hadithRows(new Set(Object.keys(data.hadith)))
    const flags = new Set<string>()
    let checked = 0
    for (const { ex, step } of excerpts()) {
      if (ex.field !== 'hadeeth') continue
      const full = rows.get(`${ex.id}:ar`)!.hadeeth as string
      const before = strip(cut(full, 0, ex.ar.start))
      const own = strip(cut(full, ex.ar.start, ex.ar.end))
      const m0 = new RegExp(VERB_SRC, 'y').exec(own)
      let flag = !!m0 && ex.ar.start > 0 && !PROPHET.some((x) => own.slice(0, m0.index + m0[0].length + 40).includes(x))
      if (!flag) {
        const verbs = [...before.matchAll(new RegExp(VERB_SRC, 'g'))]
        if (verbs.length >= 2) {
          const v = verbs[verbs.length - 1]
          flag = !PROPHET.some((x) => before.slice(Math.max(0, v.index - 60), v.index + v[0].length + 40).includes(x))
        }
      }
      if (flag && !ex.speaker && !REVIEWED[`${ex.id}:${ex.ar.start}`]) flags.add(`${ex.id}:${ex.ar.start} ${step.key}`)
      checked++
    }
    expect([...flags]).toEqual([])
    expect(checked).toBeGreaterThan(80)
    // every reviewed entry is an excerpt of the lesson
    const here = new Set(excerpts().map(({ ex }) => `${ex.id}:${ex.ar.start}`))
    for (const k of Object.keys(REVIEWED)) expect(here.has(k), k).toBe(true)
  })
})

describe('the Hajj lesson: the boxes of more than one view (CLAUDE.md §3 rule 11)', () => {
  const linkOf = (t: Item) => (isSlice(t) ? t.url : isEx(t) ? data.hadith[t.id]?.ar.url : data.quran[t.id]?.url)
  const boxed = data.steps.filter((s) => s.khilafs.length)

  it('five boxes, each with at least two texts, each with its link; never a box of ours alone', () => {
    expect(boxed.flatMap((s) => s.khilafs.map((k) => `${s.key}: ${k.topic.ar}`))).toEqual([
      'u_ready: الطيب في البدن عند الإحرام',
      'u_ihram: صلاة خاصة للإحرام',
      'u_haram: قطع الخفين لمن لم يجد نعلين',
      'a_women: سفر المرأة للحج بغير محرم',
      'a_ihsar: قضاء الحج على من أُحصر',
    ])
    for (const s of boxed)
      for (const k of s.khilafs) {
        expect(k.texts.length, k.topic.ar).toBeGreaterThanOrEqual(2)
        for (const t of k.texts) expect(linkOf(t), k.topic.ar).toMatch(/^https:\/\/(hadeethenc\.com|binbaz\.org\.sa|quran\.ksu\.edu\.sa)\//)
      }
  })

  it.skipIf(!HAVE_HADITH)('each box shows a text that names the difference (more than one view, a majority, a scholar’s choice), or two texts that differ', () => {
    const rows = hadithRows(new Set(Object.keys(data.hadith)))
    const textOf = (x: Ex) => strip(cut(fieldText(rows.get(`${x.id}:ar`)!, x.field, x.idx)!, x.ar.start, x.ar.end))
    const NAMES = /خلاف|الجمهور|اختيار|ومنهم من|إجماع في غير/
    for (const s of boxed)
      for (const k of s.khilafs) {
        const texts = k.texts.filter(isEx).map(textOf)
        const named = texts.some((t) => NAMES.test(t))
        // the leather socks: 4544's benefit says «إذا قطعهما», 4532's «ولو سترا الكعبين»: two texts that differ
        const differ = texts.some((t) => t.includes('إذا قطعهما')) && texts.some((t) => t.includes('ولو سترا الكعبين'))
        expect(named || differ, k.topic.ar).toBe(true)
      }
  })

  it('our words never settle a boxed matter: a step with a box says «أكثر من قول» or does not speak of the matter', () => {
    const says = (s: Step) => `${s.do.ar} ${s.do.en}`
    for (const s of boxed) {
      const topics = s.khilafs.map((k) => k.topic.ar)
      if (topics.includes('الطيب في البدن عند الإحرام')) expect(s.do.ar).toContain('أكثر من قول')
      if (topics.includes('سفر المرأة للحج بغير محرم')) expect(s.do.ar).toContain('أكثر من قول')
      if (topics.includes('قضاء الحج على من أُحصر')) expect(s.do.ar).toContain('أكثر من قول')
      // the ihram prayer and the leather socks: nothing said of them in our words
      if (topics.includes('صلاة خاصة للإحرام')) expect(says(s)).not.toMatch(/صلاة|ركعت|prayer|rakah/i)
      if (topics.includes('قطع الخفين لمن لم يجد نعلين')) expect(says(s)).not.toMatch(/قطع|يقطع|cut/i)
    }
    // the perfume on the body is not told as a thing to do
    expect(data.steps.find((s) => s.key === 'u_ready')!.do.ar).not.toMatch(/تتطيّب|تتطيب/)
  })
})

describe('the Hajj lesson: our own words', () => {
  const ours = data.steps.flatMap((s) => [s.title, s.do, ...s.khilafs.map((k) => k.topic)])

  it('no speech verb, no ayah or hadith wording: no «﴿», no talbiya, no phrase of the ayat the lesson shows', () => {
    for (const w of ours) {
      const both = `${w.ar} ${w.en}`
      expect(both, w.ar).not.toMatch(/(^|\s)(قال|said)(\s|$)/)
      expect(both, w.ar).not.toMatch(/[﴿﴾{}]|لبيك|labbayk/i)
      // Quranic phrases of 3:97, 2:196, 2:197, 2:203 and 2:201, and 2758's own words
      expect(strip(w.ar), w.ar).not.toMatch(/من استطاع إليه سبيلا|فلا رفث ولا فسوق|فمن تعجل في يومين|ربنا آتنا|كيوم ولدته أمه|فما استيسر من الهدي/)
    }
  })

  it('the lesson’s Arabic and English are both there, and the ihram companion is asked for', () => {
    for (const w of ours) {
      expect(w.ar.trim().length, w.en).toBeGreaterThan(1)
      expect(w.en.trim().length, w.ar).toBeGreaterThan(1)
      expect(w.en, w.ar).not.toMatch(/[؀-ۿ]/)
    }
    const page = fs.readFileSync(path.join(ROOT, 'web/src/lessons/hajj/lesson.js'), 'utf8')
    expect(page).toMatch(/createCompanion\(canvas, \{[^}]*rug: false, ihram: true/)
    const comp = fs.readFileSync(path.join(ROOT, 'web/src/lessons/prayer/companion.js'), 'utf8')
    expect(comp).toContain('cap.visible = !opts.ihram')
    expect(comp).toContain('if (opts.rug === false) rug.visible = false')
  })

  it('the lesson’s words in every built language (machine-marked), and its title in every pack', () => {
    const rows = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/lessons/tr/source.json'), 'utf8')).rows as { k: string; en: string; ids: string[] }[]
    const mine = rows.filter((r) => r.ids.some((i) => i.startsWith('web/src/lessons/hajj')))
    expect(mine.length).toBeGreaterThan(60)
    const built = LANGS.filter((l) => l.status === 'built' && l.code !== 'ar' && l.code !== 'en').map((l) => l.code)
    expect(built.length).toBe(30)
    for (const code of built) {
      const file = JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/lessons/tr/${code}.json`), 'utf8')) as Record<string, unknown>
      expect((file._meta as { status: string }).status, code).toMatch(/machine translation/)
      for (const r of mine) {
        const v = file[r.k]
        expect(typeof v === 'string' && v.trim().length > 0, `${code} ${r.k} «${r.en.slice(0, 40)}»`).toBe(true)
        // the placeholders, as the English has them
        expect([...String(v).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort(), `${code} ${r.k}`).toEqual([...r.en.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort())
      }
    }
    for (const f of fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).filter((x) => x.endsWith('.json'))) {
      const pack = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/i18n/packs', f), 'utf8'))
      expect(pack['web/src/lessons/hajj/meta.ts#META.title']?.[''], f).toMatch(/\S/)
    }
  })

  it('in the app: on the starter path’s «الحج» step, beside the prayer and ablution lessons on theirs', () => {
    const meta = fs.readFileSync(path.join(ROOT, 'web/src/lessons/hajj/meta.ts'), 'utf8')
    expect(meta).toMatch(/id: 'hajj'/)
    expect(meta).toMatch(/starter: 'hajj'/)
    const starter = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/config/starter-path.json'), 'utf8')) as { steps: { id: string }[] }
    expect(starter.steps.map((s) => s.id)).toContain('hajj')
    for (const [id, step] of [['prayer', 'salah'], ['wudu', 'taharah']]) expect(fs.readFileSync(path.join(ROOT, `web/src/lessons/${id}/meta.ts`), 'utf8')).toContain(`starter: '${step}'`)
  })
})

describe('the Hajj lesson through the Worker’s own answers', () => {
  it.skipIf(!HAVE_D1)(
    'every hadith excerpt and ayah the page shows comes through GET /api/hadith/:id and /api/passage and the page’s cutter',
    async () => {
      const d1 = buildDb()
      d1.db.exec(fs.readFileSync(path.join(PROCESSED, 'hadith.sql'), 'utf8'))
      const env = { DB: d1 } as unknown as Env
      const fetchHadith = async (hid: string, lang: string) => {
        const url = new URL(`https://x/api/hadith/${hid}?lang=${lang}`)
        const r = await handleHadith(new Request(url), env, url)
        return r && r.ok ? r.json() : null
      }
      for (const lang of ['ar', 'en'] as const) {
        const tx = createTexts({ data, lang, fetchHadith, fetchAyah: (q: string) => getPassage(env, q) })
        await tx.need(data.steps)
        let n = 0
        for (const { node, lang: l } of positions()) {
          if (l !== lang && !(lang === 'en' && l === 'ar')) continue
          const got = tx.slice(node)
          expect(got.s, `${l} ${node.start}`).toBe('ok')
          expect(sha16((got as { text: string }).text)).toBe(node.sha)
          n++
        }
        expect(n).toBeGreaterThan(lang === 'ar' ? 180 : 200)
        for (const q of Object.keys(data.quran)) for (const f of ['text', 'muyassar', ...(lang === 'en' ? ['text_en'] : [])]) expect(tx.ayah(q, f).s, `${q} ${f}`).toBe('ok')
        for (const id of Object.keys(data.hadith)) for (const f of ['grade', 'attribution']) expect(tx.hadith(id, 'ar', f).s, `${id} ${f}`).toBe('ok')
      }
    },
    180_000,
  )
})

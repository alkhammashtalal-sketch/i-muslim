// «علّمني الصلاة», batch 2 (add-on 0072-add160 §ب6): the rawatib, the witr, the night prayer and tarawih, duha,
// tahiyyat al-masjid, istikhara, Jumu'a, the two Eids, the funeral prayer, the eclipse prayer, istisqa', the
// traveller's prayer and the missed prayer. Held here:
//   - the bundled file is its template's own output (template-2.js over prayers-2-texts.json), and it holds together
//     merged with batch 1 (prayers.js validate, mergeSets);
//   - every HadeethEnc excerpt cut from its row in data/processed hashes to its hash, every row sahih or hasan with
//     its link, version and the hashes of its text, grade and attribution; the same through the Worker's own answers
//     and the page's cutter (texts.js);
//   - every scholar's slice (Ibn Baz, Ibn Uthaymeen) is the fatwa's answer as our index holds it, cut where it says;
//   - nothing new of religious text: every text a step shows is a node of the approved lesson or of the sets;
//   - the speaker rule (tools/check_qala.py): no excerpt after a «قال» away from the Prophet's name ﷺ left unlabelled;
//   - every «فيها أكثر من قول» box: its views (data/disputed-views.json) each in its scholar's words with its link, or
//     where our index has one scholar's words only, at least two texts each with its link; never a choice of ours;
//   - each prayer's steps in order, written out (no «كالأولى»), its recitation said only as its texts say it.
// data/processed is outside git: in a clean tree the checks on it are skipped, the rest still runs.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { createTexts, cut, fieldText } from '../../web/src/lessons/texts.js'
import { buildSteps, isFatwa, mergeSets, practiceBeats, validate } from '../../web/src/lessons/prayer/prayers.js'
import { definitions2, STEPS2, TEXTS2_KEY, WORDS2 } from '../../web/src/lessons/prayer/template-2.js'
import disputed from '../../data/disputed-views.json'
import { handleHadith } from '../src/hadith'
import type { Env } from '../src/index'
import { getPassage } from '../src/passage'
import { buildDb } from './d1-sqlite'
import { hadithLinesOf } from './hadith-data'

const ROOT = path.resolve(import.meta.dirname, '../..')
const L = path.join(ROOT, 'web/src/lessons')
const PROCESSED = path.join(ROOT, 'data/processed')
const HAVE_HADITH = fs.existsSync(path.join(PROCESSED, 'hadith.jsonl'))
const HAVE_FATWAS = fs.existsSync(path.join(PROCESSED, 'fatwas.jsonl'))
// batch 1's reviewed speaker list (the approved steps batch 2 shares)
// and batch 2's own (scripts/lessons/qala-reviewed-prayer-2.json): the Prophet's ﷺ words named a little before their verb
const REVIEWED = { ...JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/lessons/qala-reviewed-prayer.json'), 'utf8')).items, ...JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/lessons/qala-reviewed-prayer-2.json'), 'utf8')).items } as Record<string, unknown>
const HAVE_D1 = HAVE_HADITH && fs.existsSync(path.join(PROCESSED, 'hadith.sql')) && fs.existsSync(path.join(PROCESSED, 'quran.jsonl'))

type Obj = Record<string, unknown>
type Pos = { start: number; end: number; field: string; idx?: number; sha: string }
type Slice = Obj & { src: string; id: string; url: string; title: string; start: number; end: number; text: string }
type Built = Obj & { key: string; at: Obj; title: { ar: string; en: string }; do: { ar: string; en: string }; cue: { text: { ar: string; en: string }; ev: Obj[] } | null; say: Obj | null;
  khilafs: { khilaf: { topic: { ar: string }; texts: Obj[] } }[]; how: Obj[]; bbhow: Obj[]; notes: { texts: Obj[] }[]; tag?: { ar: string } }

const read = (f: string) => {
  const { _generated: _g, ...j } = JSON.parse(fs.readFileSync(path.join(L, f), 'utf8'))
  return j
}
const data = JSON.parse(fs.readFileSync(path.join(L, 'prayer-data.json'), 'utf8')) as { steps: (Obj & { key: string })[]; hadith: Record<string, Obj> }
const batch1 = read('prayer/prayers-batch-1.json')
const set = read('prayer/prayers-batch-2.json')
const texts = read('prayer/prayers-2-texts.json') as { hadith: Record<string, Obj & { id: string; ar: Pos; en: Pos | null }>; rows: Record<string, Obj & { class: string; ar: Obj; en?: Obj }>; bb: Record<string, Slice> }
const merged = mergeSets(batch1, set, data) as typeof set
const ALL = [...data.steps, ...merged.steps] as Obj[]
type Def = Parameters<typeof buildSteps>[0]
const P2 = set.prayers as Def[]
const built = (id: string, mode: 'solo' | 'follower' = 'solo') => buildSteps(P2.find((p) => p.id === id)!, merged, ALL, mode) as unknown as Built[]

const sha16 = (t: string) => crypto.createHash('sha256').update(t, 'utf8').digest('hex').slice(0, 16)
const isPos = (o: unknown): o is Pos => !!o && typeof o === 'object' && typeof (o as Pos).sha === 'string' && typeof (o as Pos).start === 'number'
const isSlice = (o: unknown): o is Slice => !!o && typeof o === 'object' && typeof (o as Slice).text === 'string' && typeof (o as Slice).start === 'number'

/** Every hadith excerpt in a part of the set: its node, hadith id and language. */
function positions(o: unknown) {
  const out: { node: Pos; id: string; lang: 'ar' | 'en'; holder: Obj }[] = []
  const walk = (x: unknown) => {
    if (Array.isArray(x)) return x.forEach(walk)
    if (!x || typeof x !== 'object') return
    for (const [k, v] of Object.entries(x as Obj)) {
      if ((k === 'ar' || k === 'en') && isPos(v) && typeof (x as Obj).id === 'string') out.push({ node: v, id: (x as Obj).id as string, lang: k, holder: x as Obj })
      else walk(v)
    }
  }
  walk(o)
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
function fatwaRows() {
  const out = new Map<string, Obj & { answer: string; url: string; title: string; series?: string }>()
  for (const line of fs.readFileSync(path.join(PROCESSED, 'fatwas.jsonl'), 'utf8').split('\n')) {
    if (!line.trim()) continue
    const r = JSON.parse(line)
    out.set(r.site === 'binbaz.org.sa' ? `binbaz:${r.number}` : `binothaimeen:${String(r.id).split(':').pop()}`, r)
  }
  return out
}

// the speaker rule (tools/check_qala.py), as worker/test/lessons-0072.test.ts holds it on batch 1
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g
const VERB_SRC = '(?:^|[\\s«"(])(?:ف|و)?(?:قال|قالت|يقول|تقول)(?=[\\s:،.»"]|$)'
const PROPHET = ['رسول الله', 'النبي', 'صلى الله عليه وسلم', 'عليه الصلاة والسلام']
const strip = (s: string) => s.replace(MARKS, '')

describe('batch 2: the definitions (add-on 0072-add160 §ب6)', () => {
  it('the bundled file is the template’s own output, and it holds together merged with batch 1', () => {
    expect(set).toEqual(JSON.parse(JSON.stringify(definitions2(texts))))
    expect(merged).not.toBe(batch1)
    expect(validate(merged, data)).toEqual([])
    expect(P2.map((p) => p.id)).toEqual(['rawatib', 'witr', 'qiyam', 'duha', 'tahiyya', 'istikhara', 'jumua', 'eid', 'janazah', 'kusuf', 'istisqa', 'safar', 'qada'])
    expect(merged.prayers.map((p: Def) => p.id).slice(0, 5)).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'])
    // our words are the list the review page lists; none is a text (no speech verb)
    expect(Object.keys(set.words).sort()).toEqual(Object.keys(WORDS2).sort())
    for (const [k, w] of Object.entries({ ...WORDS2, ...Object.fromEntries(Object.entries(STEPS2).flatMap(([k2, s]) => [[`${k2}.title`, s.title], [`${k2}.do`, s.do]])) }))
      expect(`${(w as { ar: string }).ar} ${(w as { en: string }).en}`, k).not.toMatch(/(^|\s)(قال|said)(\s|$)/)
  })

  it('every hadith row is sahih or hasan, with its HadeethEnc link and version', () => {
    for (const [id, H] of Object.entries(set.hadith as Record<string, Obj & { class: string; ar: { url: string; version: string }; en?: { url: string; version: string } }>)) {
      expect(['sahih', 'hasan'], id).toContain(H.class)
      for (const l of ['ar', 'en'] as const) {
        if (!H[l]) continue
        expect(H[l]!.url).toBe(`https://hadeethenc.com/${l}/browse/hadith/${id}`)
        expect(H[l]!.version).toMatch(/^v\d+\.\d+\.\d+$/)
      }
    }
    // every excerpt names a row of the set
    for (const p of positions(set.steps)) expect(set.hadith[p.id], p.id).toBeTruthy()
  })

  it.skipIf(!HAVE_HADITH)('every excerpt cut from data/processed hashes to its hash; every row’s whole fields too; the class is the row’s', () => {
    const rows = hadithRows(new Set(Object.keys(set.hadith)))
    let n = 0
    for (const { node, id, lang } of positions([set.steps, texts.hadith])) {
      const row = rows.get(`${id}:${lang}`)
      expect(row, `${id}:${lang}`).toBeTruthy()
      const t = cut(fieldText(row!, node.field, node.idx)!, node.start, node.end)
      expect(sha16(t), `${id}:${lang} ${node.start}`).toBe(node.sha)
      n++
    }
    for (const [id, H] of Object.entries(set.hadith as Record<string, Obj & { class: string }>)) {
      for (const l of ['ar', 'en'] as const) for (const [f, s] of Object.entries(((H[l] as Obj)?.sha ?? {}) as Record<string, string>)) expect(sha16(fieldText(rows.get(`${id}:${l}`)!, f)!), `${id}:${l}.${f}`).toBe(s)
      expect(rows.get(`${id}:ar`)!.class, id).toBe(H.class)
    }
    expect(n).toBeGreaterThan(150)
  })

  it.skipIf(!HAVE_FATWAS)('every scholar’s slice is the fatwa’s answer as our index holds it, with its link and title; no private-use glyph', () => {
    const F = fatwaRows()
    let n = 0
    const slices: Slice[] = []
    const walk = (o: unknown) => {
      if (Array.isArray(o)) return o.forEach(walk)
      if (!o || typeof o !== 'object') return
      if (isSlice(o) && (o as Slice).src) slices.push(o as Slice)
      Object.values(o).forEach(walk)
    }
    walk(set.steps)
    for (const s of slices) {
      const r = F.get(`${s.src}:${s.id}`)
      expect(r, `${s.src} ${s.id}`).toBeTruthy()
      expect(Buffer.from(s.text), `${s.src} ${s.id}`).toEqual(Buffer.from(cut(r!.answer, s.start, s.end)))
      expect(s.url).toBe(r!.url)
      expect(s.title).toBe(r!.title)
      expect(s.text).not.toMatch(/[-]/)
      expect(s.url).toMatch(s.src === 'binbaz' ? new RegExp(`^https://binbaz\\.org\\.sa/fatwas/${s.id}/`) : new RegExp(`^https://binothaimeen\\.net/ar/voice_library/lessonDetails/.+/${s.id}`))
      expect(isFatwa(s), s.id).toBe(true)
      n++
    }
    expect(n).toBeGreaterThan(40)
  })

  it('nothing new of religious text: every text a step shows is a node of the approved lesson or of the sets', () => {
    const own = new Set<unknown>()
    const walk = (o: unknown) => {
      if (Array.isArray(o)) return o.forEach(walk)
      if (!o || typeof o !== 'object') return
      own.add(o)
      Object.values(o).forEach(walk)
    }
    walk(data.steps)
    walk(merged.steps)
    let n = 0
    for (const p of P2) {
      for (const s of built(p.id)) {
        const found: unknown[] = []
        const find = (o: unknown) => {
          if (Array.isArray(o)) return o.forEach(find)
          if (!o || typeof o !== 'object') return
          if (isPos(o) || isSlice(o)) found.push(o)
          Object.values(o).forEach(find)
        }
        find(s)
        for (const t of found) {
          expect(own.has(t), `${p.id} ${s.key}`).toBe(true)
          n++
        }
      }
    }
    expect(n).toBeGreaterThan(500)
    // the texts step is hidden, never a step of a prayer
    expect((merged.steps as Obj[]).find((s) => s.key === TEXTS2_KEY)!.hidden).toBe(true)
    for (const p of P2) for (const it of p.seq) expect(it.k).not.toBe(TEXTS2_KEY)
  })

  it.skipIf(!HAVE_HADITH)('the speaker rule: an excerpt after a «قال» away from the Prophet’s name ﷺ carries whose words they are', () => {
    const rows = hadithRows(new Set([...Object.keys(set.hadith), ...Object.keys(data.hadith)]))
    let checked = 0
    const flags = new Set<string>()
    for (const p of P2) {
      for (const s of built(p.id)) {
        for (const { node, id, lang, holder } of positions(s)) {
          if (lang !== 'ar' || node.field !== 'hadeeth') continue
          const full = rows.get(`${id}:ar`)!.hadeeth as string
          const before = strip(cut(full, 0, node.start))
          const own = strip(cut(full, node.start, node.end))
          const m0 = new RegExp(VERB_SRC, 'y').exec(own)
          let flag = !!m0 && node.start > 0 && !PROPHET.some((x) => own.slice(0, m0.index + m0[0].length + 40).includes(x))
          if (!flag) {
            const verbs = [...before.matchAll(new RegExp(VERB_SRC, 'g'))]
            if (verbs.length >= 2) {
              const v = verbs[verbs.length - 1]
              flag = !PROPHET.some((x) => before.slice(Math.max(0, v.index - 60), v.index + v[0].length + 40).includes(x))
            }
          }
          if (flag && !holder.speaker && !REVIEWED[`${id}:${node.start}`]) flags.add(`${id}:${node.start} ${p.id} ${s.key}`)
          checked++
        }
      }
    }
    expect([...flags]).toEqual([])
    expect(checked).toBeGreaterThan(100)
  })
})

describe('batch 2: the boxes of more than one view (CLAUDE.md §3 rule 11)', () => {
  const places = new Map((disputed as { places: { key: string; where: string[]; views: Obj[] }[] }).places.map((p) => [p.key, p]))
  const linkOf = (t: Obj) => (isFatwa(t) ? String(t.url) : (set.hadith[String(t.id)] as { ar?: { url: string } } | undefined)?.ar?.url ?? (data.hadith[String(t.id)] as { ar?: { url: string } } | undefined)?.ar?.url)

  it('every box on a batch-2 step: its views with their links, or its texts (two at least) each with its link; and the referral is the page’s', () => {
    const seen = new Set<string>()
    for (const p of P2) {
      for (const s of [...built(p.id), ...built(p.id, 'follower')]) {
        for (const { khilaf } of s.khilafs) {
          const key = khilaf.topic.ar
          const place = places.get(key)
          if (place) {
            expect(place.views.length, key).toBeGreaterThanOrEqual(2)
            for (const v of place.views) expect(String(v.url), key).toMatch(/^https:\/\/(binbaz\.org\.sa|binothaimeen\.net)\//)
          } else {
            expect(khilaf.texts.length, key).toBeGreaterThanOrEqual(2)
            for (const t of khilaf.texts) expect(linkOf(t), key).toMatch(/^https:\/\//)
          }
          seen.add(key)
        }
      }
    }
    // the eleven of batch 2, besides batch 1's own on the steps it shares
    for (const w of Object.keys(WORDS2).filter((k) => k.startsWith('box.'))) expect([...seen], w).toContain(WORDS2[w as keyof typeof WORDS2].ar)
  })

  it.skipIf(!HAVE_FATWAS)('each view of batch 2 is its scholar’s own words in our index, its ruling a stretch of them; the fixed order; who reports it', () => {
    const F = fatwaRows()
    const mine = [...places.values()].filter((p) => p.where.some((w) => /^prayers:(rawatib|witr|qiyam|duha|tahiyya|istikhara|jumua|eid|janazah|kusuf|istisqa|safar|qada)$/.test(w)))
    expect(mine.length).toBe(10)
    for (const p of mine) {
      const rank = (v: Obj) => (v.by === 'ابن باز' ? 0 : v.by === 'ابن عثيمين' ? 1 : 2)
      expect(p.views.map(rank), p.key).toEqual([...p.views.map(rank)].sort())
      for (const v of p.views) {
        const r = F.get(v.site === 'binbaz.org.sa' ? `binbaz:${v.number}` : `binothaimeen:${v.id}`)
        expect(r, `${p.key} ${v.by}`).toBeTruthy()
        expect(r!.answer, `${p.key} ${v.by}`).toContain(String(v.quote))
        expect(String(v.quote)).toContain(String(v.ruling))
        expect(v.url).toBe(r!.url)
        if (rank(v) === 2) expect(v.via, `${p.key} ${v.by}`).toMatch(/^كما حكاه (ابن باز|ابن عثيمين)$/)
      }
    }
  })
})

describe('batch 2: each prayer’s steps', () => {
  const keys = (id: string) => built(id).map((s) => s.key)
  const RAKAH = ['fatiha', 'surah', 'ruku', 'itidal', 'sujud1', 'jalsa', 'sujud2']
  const ALOUD_F = ['fatiha', 'ruku', 'itidal', 'sujud1', 'jalsa', 'sujud2'] // behind the imam in a rakah recited aloud
  const END = ['tashahhud', 'ibrahimiyya', 'qabla_salam', 'taslim']
  const two = (r: string[]) => ['takbir', 'istiftah', ...r, 'istiraha', 'rakah2', ...r, ...END]

  it('every prayer in order, every rakah written out', () => {
    expect(keys('rawatib')).toEqual(['intro', 'b2_rw_what', 'b2_rw_fajr', 'b2_rw_home', ...two(RAKAH)])
    expect(keys('witr')).toEqual(['intro', 'b2_wt_what', 'b2_wt_count', 'takbir', 'istiftah', 'fatiha', 'surah', 'ruku', 'itidal', 'b2_wt_qunut', 'sujud1', 'jalsa', 'sujud2', ...END, 'b2_wt_missed'])
    expect(keys('qiyam')).toEqual(['intro', 'b2_qy_what', 'b2_qy_tarawih', ...two(RAKAH)])
    expect(keys('duha')).toEqual(['intro', 'b2_dh_what', ...two(RAKAH)])
    expect(keys('tahiyya')).toEqual(['intro', 'b2_th_what', ...two(RAKAH)])
    expect(keys('istikhara')).toEqual(['intro', 'b2_is_what', ...two(RAKAH), 'b2_is_dua'])
    expect(keys('jumua')).toEqual(['intro', 'b2_jm_what', 'b2_jm_ready', 'b2_jm_khutba', ...two(ALOUD_F), 'b2_jm_after'])
    expect(keys('eid')).toEqual(['intro', 'b2_ed_what', 'b2_ed_before', 'b2_ed_takbir', ...two(ALOUD_F), 'b2_ed_khutba'])
    expect(keys('janazah')).toEqual(['intro', 'b2_jz_what', 'b2_jz_t1', 'ibrahimiyya', 'b2_jz_t3', 'b2_jz_t4'])
    const k = ['fatiha', 'surah', 'ruku', 'itidal', 'b2_ks_read2', 'ruku', 'itidal', 'sujud1', 'jalsa', 'sujud2']
    expect(keys('kusuf')).toEqual(['intro', 'b2_ks_what', ...two(k), 'b2_ks_after'])
    expect(keys('istisqa')).toEqual(['intro', 'b2_sq_what', 'b2_sq_dua', ...two(ALOUD_F)])
    expect(keys('safar')).toEqual(['intro', 'b2_sf_qasr', 'b2_sf_when', 'b2_sf_jam', ...two(RAKAH)])
    expect(keys('qada')).toEqual(['intro', 'b2_qd_when', 'b2_qd_how', 'b2_qd_order', 'b2_qd_amd'])
    for (const p of P2) {
      for (const s of built(p.id)) for (const l of ['ar', 'en'] as const) expect([s.title[l], s.do[l], s.cue?.text[l] ?? ''].join(' '), `${p.id} ${s.key}`).not.toMatch(/كالأولى|كالركعة|مثل الأولى|like the first/i)
      // the rakahs: the map's marks as the prayer has them; no rakah (the funeral and the missed prayer): none
      const st = built(p.id)
      expect(Math.max(0, ...st.map((s) => Number(s.at.r ?? 0))), p.id).toBe(p.rakat)
    }
  })

  it('the recitation is said only as the texts say it: aloud in Jumu‘a, the Eids and istisqa’ with their texts; quietly in the traveller’s Dhuhr; neither elsewhere', () => {
    const fatihas = (id: string) => built(id).filter((s) => s.key === 'fatiha')
    for (const [id, ev] of [['jumua', '65763'], ['eid', '65480'], ['istisqa', '5274']] as const) {
      for (const s of fatihas(id)) {
        expect(s.cue!.text.ar, id).toBe('تقرأ الفاتحة ثم تنصت لإمامك')
        expect(s.cue!.ev.map((x) => String(x.id))[0], id).toBe(ev)
        // nothing said of the five prayers' aloud recitation (12226, 4053, 17622)
        expect(s.cue!.ev.map((x) => String(x.id)), id).not.toContain('12226')
      }
    }
    for (const s of fatihas('safar')) expect([s.cue!.text.ar, s.cue!.ev.map((x) => String(x.id))]).toEqual(['الفاتحة ثم ما تيسر من القرآن، سرًّا', ['3100']])
    for (const id of ['rawatib', 'witr', 'qiyam', 'duha', 'tahiyya', 'istikhara', 'kusuf']) {
      for (const s of fatihas(id)) {
        expect(s.cue!.text.ar, id).not.toMatch(/جهرًا|سرًّا،?$|، سرًّا/)
        expect(s.cue!.text.ar, id).toMatch(/^(تتعوّذ و)?تبسمل سرًّا، ثم تقرأ الفاتحة وما تيسر من القرآن$/)
        expect(s.how.map((x) => String(x.id)), id).not.toContain('65446') // «ورفع بها صوته»
      }
      for (const s of built(id).filter((x) => x.key === 'surah')) expect(s.tag ?? null, id).toBeNull()
    }
  })

  it('the witr’s one rakah ends with the last tashahhud; the funeral prayer has no rakah and nothing to practise; istikhara’s supplication is 3293’s own', () => {
    const w = built('witr')
    expect(w.find((s) => s.key === 'tashahhud')!.cue!.text.ar).toBe('بعد السجدة الثانية من الركعة الأولى لا تقم، بل ارفع رأسك مكبّرًا واجلس للتشهد الأخير')
    expect(practiceBeats(built('janazah') as never)).toEqual([])
    expect(practiceBeats(built('qada') as never)).toEqual([])
    const j = built('janazah')
    expect(j.map((s) => s.at.cap ?? null).slice(2)).toEqual(['jan.t1', 'jan.t2', 'jan.t3', 'jan.t4'])
    // the second takbir: the approved blessing's step, standing, without the tashahhud's ruling and box
    const t2 = j[3]
    expect([t2.key, t2.pose, (t2.rulings as unknown[]).length, t2.khilafs.length]).toEqual(['ibrahimiyya', 'stand', 0, 0])
    expect(t2.how.map((x) => String(x.id))).toContain('8872')
    const dua = built('istikhara').at(-1)!
    expect([dua.key, (dua.say as Obj).kind, (dua.say as Obj).id]).toEqual(['b2_is_dua', 'hadith', '3293'])
  })

  it.skipIf(!HAVE_HADITH)('istikhara’s supplication is 3293’s text from «اللهم إني أستخيرك» to «ثم أرضني», letter for letter', () => {
    const rows = hadithRows(new Set(['3293']))
    const say = built('istikhara').at(-1)!.say as Obj & { ar: Pos }
    const t = cut(rows.get('3293:ar')!.hadeeth as string, say.ar.start, say.ar.end)
    expect(strip(t).startsWith('اللهم إني أستخيرك بعلمك')).toBe(true)
    expect(strip(t).endsWith('ثم أرضني')).toBe(true)
  })

  it.skipIf(!HAVE_D1)(
    'through the Worker’s own answers and the page’s cutter (texts.js), every batch-2 text is shown',
    async () => {
      const d1 = buildDb()
      d1.db.exec(fs.readFileSync(path.join(PROCESSED, 'hadith.sql'), 'utf8'))
      const env = { DB: d1 } as unknown as Env
      const fetchHadith = async (hid: string, lang: string) => {
        const url = new URL(`https://x/api/hadith/${hid}?lang=${lang}`)
        const r = await handleHadith(new Request(url), env, url)
        return r && r.ok ? r.json() : null
      }
      const DATA = { ...data, steps: ALL, hadith: { ...data.hadith, ...set.hadith } }
      for (const lang of ['ar', 'en'] as const) {
        const tx = createTexts({ data: DATA, lang, fetchHadith, fetchAyah: (q: string) => getPassage(env, q) })
        await tx.need(set.steps)
        let n = 0
        for (const { node, lang: l } of positions(set.steps)) {
          if (l !== lang && !(lang === 'en' && l === 'ar')) continue
          const got = tx.slice(node)
          expect(got.s).toBe('ok')
          expect(sha16((got as { text: string }).text)).toBe(node.sha)
          n++
        }
        expect(n).toBeGreaterThan(80)
      }
    },
    180_000,
  )
})

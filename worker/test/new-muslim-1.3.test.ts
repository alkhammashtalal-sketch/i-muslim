// «المسلم الجديد» and «أول 30 يومًا» (add-on 0072-add160 §ج2; research idea #5, add-on 0072-add163 §٥;
// web/src/starter/new-muslim):
// - the order (the two testimonies, purity, wudu, prayer, the five prayers, the pillars), each step with at least one
//   ayah and one hadith of our data, and links only into what the app has;
// - every text verbatim from our data by id (data/processed, when present): the ayah, its reference, Sahih
//   International and al-Muyassar; the hadith's Arabic row with its grade and attribution, sahih or hasan only; each
//   language's human meaning (the Mushaf reader's rule) and HadeethEnc row (its own where it has one, else English);
//   and no text of theirs written in path.json;
// - every question has a grounding id among its step's texts, waits for the coordinator, and the flag is off;
// - the plan: thirty days of the steps and the lessons, no counter or streak; the storage round trip;
// - the way in: the starting path's sheet and the settings (only with «شرح مبسّط» on), never a home page.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { HAS_HADITH, hadithLinesOf } from './hadith-data'

class MemStorage {
  m = new Map<string, string>()
  get length() {
    return this.m.size
  }
  key = (i: number) => [...this.m.keys()][i] ?? null
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, String(v))
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
const mem = new MemStorage()
vi.stubGlobal('localStorage', mem)

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const json = (f: string) => JSON.parse(read(f))
const DIR = 'web/src/starter/new-muslim'
const PATH = json(`${DIR}/path.json`)
const BASE = json(`${DIR}/texts/base.json`)
const QURAN = path.join(ROOT, 'data/processed/quran.jsonl')
const HAS_QURAN = fs.existsSync(QURAN)
const MEANINGS = ['meanings.jsonl', 'meanings-add60.jsonl', 'meanings-add158.jsonl'].map((f) => path.join(ROOT, 'data/processed', f))
const HAS_MEANINGS = MEANINGS.every((f) => fs.existsSync(f))

const D = await import('../../web/src/starter/new-muslim/data')
const F = await import('../../web/src/starter/new-muslim/flag')
const S = await import('../../web/src/starter/new-muslim/store')
const { NM } = await import('../../web/src/starter/new-muslim/strings')
const { NM_ENTRY } = await import('../../web/src/starter/new-muslim/entry')
const { LANG_REGISTRY } = await import('../../shared/langs')
const { BASE_LANGS } = await import('../../shared/langs')

const BUILT = LANG_REGISTRY.filter((l) => l.status === 'built').map((l) => l.code)
// rule 10: sahih and hasan, as HadeethEnc writes them
const SHOWN_GRADES = new Set(['صحيح', 'حسن', 'إسناده صحيح', 'إسناده حسن', 'سنده صحيح', 'حسن صحيح', 'صحيح لغيره', 'حسن لغيره'])
const textIds = () => D.NM_STEPS.flatMap((s) => s.texts)
const hadithIds = () => [...new Set(textIds().filter((t) => t.startsWith('hadith:')).map((t) => t.slice(7)))]
const ayahIds = () => [...new Set(textIds().filter((t) => t.startsWith('quran:')))]

describe('the steps: the order of add160 §ج2, our words, the texts by id, the links into the app', () => {
  it('the two testimonies, then purity (and wudu), then prayer (and the five prayers), then the pillars', () => {
    expect(D.NM_STEPS.map((s) => s.id)).toEqual(['shahada', 'taharah', 'wudu', 'salah', 'times', 'pillars'])
  })
  it('each step: a title and short words in the ten, at least one ayah and one hadith, ids only', () => {
    for (const s of D.NM_STEPS) {
      for (const l of BASE_LANGS) {
        expect(s.title[l]?.trim(), `${s.id} title ${l}`).toBeTruthy()
        expect(s.body[l]?.trim(), `${s.id} body ${l}`).toBeTruthy()
      }
      expect(s.body.ar.length).toBeLessThan(260) // short
      expect(s.texts.some((t) => /^quran:\d{1,3}:\d{1,3}$/.test(t)), s.id).toBe(true)
      expect(s.texts.some((t) => /^hadith:\d{1,7}$/.test(t)), s.id).toBe(true)
      for (const t of s.texts) expect(/^(quran:\d{1,3}:\d{1,3}|hadith:\d{1,7})$/.test(t), t).toBe(true)
    }
  })
  it('our words: no exclamation mark, no fear or blame words, in Arabic and English (CLAUDE.md §11)', () => {
    const ours = [...D.NM_STEPS.flatMap((s) => [s.title.ar, s.body.ar, s.title.en, s.body.en]), ...Object.values(NM.ar), ...Object.values(NM.en), NM_ENTRY.ar.entry, NM_ENTRY.en.entry]
    for (const w of ours) {
      expect(w).not.toMatch(/[!！]/)
      expect(w).not.toMatch(/عذاب|النار|جهنم|punish|\bhell\b|must not|\bsin\b/i)
    }
  })
  it('no ayah or hadith text written in path.json: the texts are copied by the build script alone', () => {
    const src = read(`${DIR}/path.json`)
    for (const a of Object.values(BASE.ayat) as { text: string }[]) expect(src.includes(a.text.slice(0, 24))).toBe(false)
    for (const h of Object.values(BASE.hadith) as { text: string }[]) expect(src.includes(h.text.slice(20, 50))).toBe(false)
  })
  it('every link opens what the app has: a lesson of web/src/lessons, a step of the starting path, a screen', () => {
    const starter = new Set((json('web/src/config/starter-path.json').steps as { id: string }[]).map((s) => s.id))
    for (const s of D.NM_STEPS)
      for (const l of s.links) {
        if (l.lesson) expect(fs.existsSync(path.join(ROOT, `web/src/lessons/${l.lesson}/meta.ts`)), l.lesson).toBe(true)
        else if (l.starter) expect(starter.has(l.starter), l.starter).toBe(true)
        else expect(D.SCREENS[l.screen!], l.screen).toBeTruthy()
      }
    // the steps' links: wudu and prayer lessons where the step is theirs
    expect(D.stepById('wudu')!.links).toContainEqual({ lesson: 'wudu' })
    expect(D.stepById('salah')!.links).toContainEqual({ lesson: 'prayer' })
    expect(D.stepById('pillars')!.links).toContainEqual({ lesson: 'hajj' })
  })
})

describe('the texts: our data by id, letter for letter', () => {
  it('base.json holds exactly the ids the steps name', () => {
    expect(Object.keys(BASE.ayat).sort()).toEqual(ayahIds().sort())
    expect(Object.keys(BASE.hadith).sort()).toEqual(hadithIds().sort())
  })
  it.skipIf(!HAS_QURAN)('each ayah: quran.jsonl’s text, reference, link, Sahih International and al-Muyassar, byte for byte', () => {
    const rows = new Map<string, Record<string, unknown>>()
    for (const line of fs.readFileSync(QURAN, 'utf8').split('\n')) {
      if (!line) continue
      const r = JSON.parse(line)
      if (r.id in BASE.ayat) rows.set(r.id, r)
    }
    for (const [id, a] of Object.entries(BASE.ayat) as [string, Record<string, unknown>][]) {
      const r = rows.get(id)!
      expect(r, id).toBeTruthy()
      for (const k of ['sura', 'aya', 'sura_name', 'ref', 'url', 'text', 'text_en', 'muyassar']) expect(a[k], `${id} ${k}`).toBe(r[k])
    }
  })
  it.skipIf(!HAS_HADITH)('each hadith: HadeethEnc’s Arabic row (text, grade, attribution, version), sahih or hasan; each language’s row', () => {
    const rows = new Map<string, Record<string, string>>()
    for (const line of hadithLinesOf(hadithIds())) {
      const r = JSON.parse(line)
      rows.set(`${r.lang}|${r.id}`, r)
    }
    for (const [id, h] of Object.entries(BASE.hadith) as [string, Record<string, string>][]) {
      const r = rows.get(`ar|${id}`)!
      expect(r, id).toBeTruthy()
      expect(h.text).toBe(r.hadeeth)
      expect(h.grade).toBe(r.grade)
      expect(h.attribution).toBe(r.attribution)
      expect(h.version).toBe(r.version)
      expect(h.url).toBe(`https://hadeethenc.com/ar/browse/hadith/${id}`)
      expect(SHOWN_GRADES.has(r.grade.trim()), `${id} ${r.grade}`).toBe(true)
    }
    for (const L of BUILT.filter((l) => l !== 'ar')) {
      const f = json(`${DIR}/texts/${L}.json`)
      expect(f.lang).toBe(L)
      for (const id of hadithIds()) {
        const own = rows.get(`${L}|${id}`)
        const r = own ?? rows.get(`en|${id}`)!
        const e = f.hadith[id]
        expect(e, `${L} ${id}`).toBeTruthy()
        expect(e.lang, `${L} ${id}: its own row where HadeethEnc has one`).toBe(own ? L : 'en')
        expect(e.text).toBe(r.hadeeth)
        expect(e.grade).toBe(r.grade)
        expect(e.attribution).toBe(r.attribution)
        expect(e.version).toBe(r.version)
      }
    }
  })
  it.skipIf(!HAS_MEANINGS)('each ayah’s meaning in a language: the Mushaf reader’s human translation, byte for byte (none in English: Sahih International)', () => {
    const want = new Set(ayahIds())
    const rows = new Map<string, Record<string, string>>()
    for (const f of MEANINGS)
      for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
        const m = line.match(/"sura": ?(\d+), ?"aya": ?(\d+)/)
        if (!m || !want.has(`quran:${m[1]}:${m[2]}`)) continue
        const r = JSON.parse(line)
        rows.set(`${r.lang}|quran:${r.sura}:${r.aya}`, r)
      }
    let human = 0
    for (const L of LANG_REGISTRY.filter((l) => l.status === 'built' && l.code !== 'ar')) {
      const f = json(`${DIR}/texts/${L.code}.json`)
      for (const id of want) {
        const e = f.ayat[id]
        if (L.code === 'en') {
          expect(e).toBeUndefined()
          continue
        }
        const r = rows.get(`${L.code}|${id}`)
        const ok = !!r && (L.meanings === 'ksu' ? !r.source_key : L.meanings === 'quranenc' && r.source_key === L.quranenc)
        if (!ok) {
          expect(e, `${L.code} ${id}`).toBeUndefined()
          continue
        }
        human++
        expect(e.text).toBe(r!.text)
        expect(e.translator).toBe(r!.translator)
        expect(e.source_key ?? null).toBe(r!.source_key ?? null)
        expect(e.footnotes ?? null).toBe(r!.footnotes || null)
      }
    }
    expect(human).toBe(8 * 30) // every ayah has its human meaning in the thirty languages beside Arabic and English
  })
})

describe('the questions: our words, the answer a text of our data, the coordinator’s review, the flag off', () => {
  it('13 questions, each with its grounding id among its own step’s texts, «بانتظار مراجعة المنسّق», in the ten', () => {
    expect(D.NM_QUESTIONS).toHaveLength(13)
    for (const q of D.NM_QUESTIONS) {
      const s = D.stepById(q.step)!
      expect(s, q.id).toBeTruthy()
      expect(s.texts).toContain(q.answer)
      expect(q.review).toBe('بانتظار مراجعة المنسّق')
      for (const l of BASE_LANGS) expect(q.q[l]?.trim(), `${q.id} ${l}`).toBeTruthy()
      expect(q.q.ar.endsWith('؟')).toBe(true)
    }
    for (const s of D.NM_STEPS) expect(D.questionsOf(s.id).length).toBeGreaterThan(0)
  })
  it('the list for the coordinator names every question with its grounding id', () => {
    // the relay is outside git, in the main checkout (a worktree is three folders under it): none, nothing to compare
    const rel = 'relay/w1/0072-review-queue/new-muslim-1.3/questions.md'
    const file = [path.join(ROOT, rel), path.join(ROOT, '../../..', rel)].find((f) => fs.existsSync(f))
    if (!file) return
    const md = fs.readFileSync(file, 'utf8')
    for (const q of D.NM_QUESTIONS) {
      expect(md).toContain(q.id)
      expect(md).toContain(q.answer)
    }
  })
  it('the flag is off by default and on only with VITE_NEW_MUSLIM_QUESTIONS=1; the page asks it before showing any question', () => {
    expect(F.NEW_MUSLIM_QUESTIONS).toBe(false)
    expect(F.newMuslimQuestionsOn(undefined)).toBe(false)
    expect(F.newMuslimQuestionsOn('0')).toBe(false)
    expect(F.newMuslimQuestionsOn('true')).toBe(false)
    expect(F.newMuslimQuestionsOn('1')).toBe(true)
    expect(read('web/vite.config.ts')).toMatch(/__NEW_MUSLIM_QUESTIONS__: JSON\.stringify\(\(env\.VITE_NEW_MUSLIM_QUESTIONS \?\? process\.env\.VITE_NEW_MUSLIM_QUESTIONS\) === '1'\)/)
    const page = read(`${DIR}/NewMuslim.tsx`)
    expect(page).toMatch(/const qs = NEW_MUSLIM_QUESTIONS \? questionsOf\(step\.id\) : \[\]/)
    // the answer shown is the grounding text's card, nothing generated
    expect(page).toMatch(/<TextCard id=\{q\.answer\}/)
    expect(page).not.toMatch(/\/api\/ask|explain/)
  })
})

describe('«أول 30 يومًا»: a calm plan of the steps and the lessons', () => {
  it('thirty days, each opening what the app has; every step in it; review days say so', () => {
    expect(D.NM_PLAN.map((d) => d.day)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1))
    const starter = new Set((json('web/src/config/starter-path.json').steps as { id: string }[]).map((s) => s.id))
    const all = new Set<string>()
    for (const d of D.NM_PLAN) {
      expect(d.do.length).toBeGreaterThan(0)
      for (const k of d.do) {
        all.add(k)
        const [kind, id] = k.split(':')
        if (kind === 'nm') expect(D.stepById(id), k).toBeTruthy()
        else if (kind === 'starter') expect(starter.has(id), k).toBe(true)
        else if (kind === 'lesson') expect(fs.existsSync(path.join(ROOT, `web/src/lessons/${id}/meta.ts`)), k).toBe(true)
        else if (kind === 'screen') expect(D.SCREENS[id], k).toBeTruthy()
        else throw new Error(k)
      }
    }
    for (const s of D.NM_STEPS) expect(all.has(`nm:${s.id}`)).toBe(true)
    for (const l of ['wudu', 'prayer', 'hajj']) expect(all.has(`lesson:${l}`)).toBe(true)
  })
  it('no counter, score, streak or notification: the page and the store show and keep none', () => {
    // the code, without its comments (which say what is not done)
    const src = (read(`${DIR}/NewMuslim.tsx`) + read(`${DIR}/store.ts`)).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    expect(src).not.toMatch(/streak|score|percent|%\}|LocalNotifications|Notification\(|schedule\(|reminder/i)
    expect(src).not.toMatch(/seen\.length|steps\.length|Object\.keys\([^)]*\.q\)\.length/)
  })
  it('the storage round trip: start, next, skip, jump, pause, resume, ratings, the steps opened; restart; bad values', () => {
    mem.clear()
    S.resetCache()
    expect(S.getState()).toEqual({ steps: [], plan: { on: false, paused: false, day: 1, seen: [] }, q: {} })
    S.startPlan()
    S.nextDay()
    S.nextDay()
    S.skipDay()
    S.markStep('shahada')
    S.markStep('shahada')
    S.rate('wudu-1', 'again')
    S.rate('shahada-1', 'knew')
    S.pausePlan()
    const want = { steps: ['shahada'], plan: { on: true, paused: true, day: 4, seen: [1, 2] }, q: { 'wudu-1': 'again', 'shahada-1': 'knew' } }
    expect(S.getState()).toEqual(want)
    expect(JSON.parse(mem.getItem(S.KEY)!)).toEqual(want)
    S.resetCache()
    expect(S.getState()).toEqual(want) // read back from storage
    S.resumePlan()
    S.goToDay(30)
    S.nextDay()
    expect(S.getState().plan).toEqual({ on: true, paused: false, day: 30, seen: [1, 2, 30] }) // the last day stays
    S.restartPlan()
    expect(S.getState().plan).toEqual({ on: true, paused: false, day: 1, seen: [] })
    expect(S.getState().steps).toEqual(['shahada']) // a restart keeps what was read
    expect(S.parse('{"plan":{"on":"yes","day":99,"seen":[0,3,3,"x",31]},"q":{"a":"maybe","b":"knew"},"steps":[1,"x"]}')).toEqual({
      steps: ['x'],
      plan: { on: false, paused: false, day: 1, seen: [3] },
      q: { b: 'knew' },
    })
    expect(S.parse('not json')).toEqual({ steps: [], plan: { on: false, paused: false, day: 1, seen: [] }, q: {} })
    expect(S.KEY).toBe('imuslim.newmuslim.v1')
  })
})

describe('the way in: where the starting path is, and «شرح مبسّط للجديد على الإسلام»; never a home page', () => {
  it('the starting path’s sheet and the settings (only with «شرح مبسّط» on) open /today/newmuslim', () => {
    expect(read('web/src/starter/StarterSheet.tsx')).toMatch(/openToday\(NM_PATH\)/)
    const sheets = read('web/src/components/Sheets.tsx')
    expect(sheets).toMatch(/\{settings\.simple && \(\s*<button[\s\S]{0,300}openToday\(NM_PATH\)/)
    expect(read('web/src/v2/daily/TodayView.tsx')).toMatch(/newmuslim: NewMuslimScreen/)
    expect(read('web/src/quran/route.ts')).toMatch(/\\\/today\\\/newmuslim\\\/\[a-z\]\{2,20\}/)
  })
  it('no home page names it: the ask home, «يومك» and its cards', () => {
    const dirs = ['web/src/v2/home']
    const files: string[] = []
    const walk = (d: string) => {
      for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
        const p = `${d}/${e.name}`
        if (e.isDirectory()) walk(p)
        else if (/\.(tsx?|json)$/.test(e.name)) files.push(p)
      }
    }
    dirs.forEach(walk)
    for (const f of [...files, 'web/src/App.tsx']) expect(read(f), f).not.toMatch(/new-muslim|newmuslim|NM_PATH/)
  })
  it('the main bundle carries the way in only: the page, its words and texts are a lazy chunk', () => {
    expect(read(`${DIR}/lazy.tsx`)).toMatch(/lazy\(\(\) => import\('\.\/NewMuslim'\)/)
    for (const f of ['web/src/starter/StarterSheet.tsx', 'web/src/components/Sheets.tsx', 'web/src/v2/daily/TodayView.tsx'])
      expect(read(f), f).not.toMatch(/new-muslim\/(data|strings|texts|NewMuslim|store)'/)
  })
  it('the paths: /today/newmuslim and /today/newmuslim/<step>', async () => {
    const { parseRoute } = await import('../../web/src/quran/route')
    expect(parseRoute('/today/newmuslim')).toEqual({ view: 'today', tool: 'newmuslim' })
    expect(parseRoute('/today/newmuslim/wudu')).toEqual({ view: 'today', tool: 'newmuslim' })
    expect(D.nmStepOfPath('/today/newmuslim/wudu')).toBe('wudu')
    expect(D.nmStepOfPath('/today/newmuslim')).toBeNull()
  })
})

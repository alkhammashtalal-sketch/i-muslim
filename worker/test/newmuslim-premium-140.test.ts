// «المسلم الجديد» in the premium design (relay/w1/topics/newmuslim-premium.md B17; web/src/starter/new-muslim/premium),
// behind VITE_POLISH_NEWMUSLIM:
//   - off (the switch unset, as in these tests), nothing changes: every branch reads the switch where it is written, the
//     chunk is imported lazily behind it, and the phone's plan is the same with or without the reminder's alerts;
//   - the texts byte for byte: every ayah, al-Muyassar, every hadith with its grade and attribution as our data has them
//     (the same rows the current page reads), rendered in the premium frames;
//   - no count, points or streak: the new words in all 32 languages, the code;
//   - «ذكّرني كل يوم»: its text exactly «اليوم {n}: {اسم الخطوة}», none on a paused day, all taken away by a pause;
//   - the 64: the reminder never takes a prayer's place (every adhan alert of the plan without it stays with it);
//   - «استمع»: only where the reader's own button plays (timed sura, and online or on the phone), never a machine voice;
//   - every item of path.json still appears: the six steps, each step's texts and links, each plan day's items;
//   - the new words in all the languages, as their own block in each pack; the motion on the tokens; the hero image.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, String(v))
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
  key = (i: number) => [...this.m.keys()][i] ?? null
  get length() {
    return this.m.size
  }
}
vi.stubGlobal('localStorage', new MemStorage())
vi.stubGlobal('sessionStorage', new MemStorage())
vi.stubGlobal('location', new URL('https://example.invalid/today/newmuslim'))

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const DIR = 'web/src/starter/new-muslim'
const PDIR = `${DIR}/premium`

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const D = await import('../../web/src/starter/new-muslim/data')
const X = await import('../../web/src/starter/new-muslim/texts')
const store = await import('../../web/src/starter/new-muslim/store')
const { NM } = await import('../../web/src/starter/new-muslim/strings')
const M = await import('../../web/src/starter/new-muslim/premium/nm-premium-model')
const R = await import('../../web/src/starter/new-muslim/premium/nm-reminder')
const Prefs = await import('../../web/src/starter/new-muslim/premium/nm-remind-prefs')
const { nmAlertsNow } = await import('../../web/src/starter/new-muslim/premium/nm-remind-device')
const { NM_PREMIUM } = await import('../../web/src/starter/new-muslim/premium/strings-nm-premium')
const { TextFrame } = await import('../../web/src/starter/new-muslim/premium/NewMuslimPremium')
const { TextCard } = await import('../../web/src/starter/new-muslim/NewMuslim')
const { planAlerts, IOS_PENDING_LIMIT, ALL_KINDS, DAY_SLOTS } = await import('../../web/src/native/bells')
const { reschedule } = await import('../../web/src/native/notify')
const { ALERT_KEYS } = await import('../../web/src/storage/erase')
const { GOAL_ID_END } = await import('../../web/src/daily/goal-reminders')
const { TEST_ID } = await import('../../web/src/native/notify')
const { BASE_LANGS, PACK_LANGS } = await import('../../shared/langs')
type NotifyApi = import('../../web/src/native/notify').NotifyApi
type Lang = keyof typeof STRINGS

const ctxI18n = (lang: Lang) => ({ lang, t: STRINGS[lang], content: lang, world: null })
const render = (lang: Lang, node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: ctxI18n(lang) }, node as never))
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
/** The code without its comments (which say what is not done). */
const code = (f: string) => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const BELLS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
const NOW = new Date('2026-12-14T03:00:00Z')

function fakeSystem() {
  const state = { pending: [] as { id: number; at: number; title: string; extra: Record<string, unknown> }[] }
  const api = {
    checkPermissions: async () => ({ display: 'granted' }),
    requestPermissions: async () => ({ display: 'granted' }),
    getPending: async () => ({ notifications: state.pending.map((p) => ({ id: p.id, title: '', body: '' })) }),
    cancel: async ({ notifications }: { notifications: { id: number }[] }) => {
      const ids = new Set(notifications.map((n) => n.id))
      state.pending = state.pending.filter((p) => !ids.has(p.id))
    },
    schedule: async ({ notifications }: { notifications: { id: number; title: string; schedule: { at: Date }; extra: Record<string, unknown> }[] }) => {
      for (const n of notifications) {
        if (state.pending.some((p) => p.id === n.id)) throw new Error(`duplicate id ${n.id}`)
        state.pending.push({ id: n.id, at: n.schedule.at.getTime(), title: n.title, extra: n.extra })
      }
      if (state.pending.length > IOS_PENDING_LIMIT) throw new Error(`${state.pending.length} pending: iOS would drop some`)
      return { notifications: notifications.map((n) => ({ id: n.id })) }
    },
    checkExactNotificationSetting: async () => ({ exact_alarm: 'denied' }),
  }
  return { state, api: api as unknown as NotifyApi }
}
const alertCtx = (nm?: unknown) => ({
  place: { ...RIYADH, name: 'Riyadh', source: 'city' } as never,
  method: 'UmmAlQura' as const,
  asr: 'shafi' as const,
  lang: 'ar',
  platform: 'ios' as const,
  adhkarTexts: { title: 'مسلم', morning: 'أذكار الصباح', evening: 'أذكار المساء', morningUrl: '/a', eveningUrl: '/b' },
  ...(nm ? { nm: nm as never } : {}),
})
const everything = {
  bells: BELLS,
  ward: true,
  adhkar: { morning: true, evening: true, morningMin: 15, eveningMin: 15 },
  extra: { friday: true, fastBid: true, fastMonThu: true, nameDay: true, fridayMin: 60, fastBidMin: 30, fastMonThuMin: 30, nameDayMin: 30 },
  pre: { on: true, min: 15 },
}
const PRAYER = { method: 'UmmAlQura', asr: 'shafi', adjust: undefined } as never
/** The reader's plan at day `day`, on or paused, with the reminder on after Asr. */
function readerAt(day: number, paused = false) {
  localStorage.clear()
  store.resetCache()
  Prefs.resetRemindCache()
  store.startPlan()
  store.goToDay(day)
  if (paused) store.pausePlan()
  Prefs.saveRemind({ on: true, mode: 'asr', clock: '17:00' })
}

describe('off by default: nothing changes without VITE_POLISH_NEWMUSLIM=on', () => {
  it('every branch reads the switch where it is written; the chunk only lazily', () => {
    const page = read(`${DIR}/NewMuslim.tsx`)
    expect(page).toContain("const Premium = import.meta.env.VITE_POLISH_NEWMUSLIM === 'on' ? lazy(() => import('./premium/NewMuslimPremium')) : null")
    expect(page).toContain("if (import.meta.env.VITE_POLISH_NEWMUSLIM === 'on' && Premium)")
    // the current page's own branches are as they were, after the switch
    expect(page).toContain('if (id) return step ? <StepPage key={step.id} step={step} lang={lang} /> : null\n  return <IndexPage lang={lang} />')
    expect(read('web/src/native/device.ts')).toMatch(/import\.meta\.env\.VITE_POLISH_NEWMUSLIM === 'on'\s*\? await import\('\.\.\/starter\/new-muslim\/premium\/nm-remind-device'\)/)
    expect(read('web/src/native/notify.ts')).toContain("const nmOn = import.meta.env.VITE_POLISH_NEWMUSLIM === 'on' && !!ctx.nm?.length")
    // nothing else in the app reaches the premium files
    const hits: string[] = []
    const walk = (d: string) => {
      for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
        const p = `${d}/${e.name}`
        if (e.isDirectory()) walk(p)
        else if (/\.(tsx?|css)$/.test(e.name) && !p.startsWith(`${PDIR}/`) && /(import\(|from )['"][^'"]*new-muslim\/premium\//.test(read(p))) hits.push(p)
      }
    }
    walk('web/src')
    // and the same page in «حبر», in a chunk of its own behind the same switch and VITE_THEME_INK
    expect(hits.sort()).toEqual(['web/src/native/device.ts', 'web/src/native/notify.ts', 'web/src/theme/newmuslim/NewMuslimInk.tsx', 'web/src/theme/newmuslim/listen.tsx'])
    expect(code(`${DIR}/NewMuslim.tsx`)).toMatch(/import\('\.\/premium\/NewMuslimPremium'\)/)
  })
  it('the phone’s plan is the same with the reminder’s alerts given and the switch off; on, they are added', async () => {
    readerAt(4)
    const nm = nmAlertsNow(RIYADH as never, PRAYER, 'ar', NOW)
    expect(nm.length).toBeGreaterThan(0)
    const a = fakeSystem()
    const b = fakeSystem()
    // one bell: 60 days of it leave room in the 64 (with two bells the prayers fill it, and the reminder waits: below)
    await reschedule(a.api, { bells: ['fajr'], ward: false }, alertCtx(), NOW)
    await reschedule(b.api, { bells: ['fajr'], ward: false }, alertCtx(nm), NOW)
    expect(b.state.pending).toEqual(a.state.pending)
    // the reminder alone, the switch off: nothing planned, as before
    const c = fakeSystem()
    expect(await reschedule(c.api, { bells: [], ward: false }, alertCtx(nm), NOW)).toBe(0)
    vi.stubEnv('VITE_POLISH_NEWMUSLIM', 'on')
    try {
      const d = fakeSystem()
      await reschedule(d.api, { bells: ['fajr'], ward: false }, alertCtx(nm), NOW)
      expect(d.state.pending.filter((p) => p.extra.kind === 'newmuslim').map((p) => p.id)).toEqual(nm.map((x) => x.id))
      expect(d.state.pending.filter((p) => p.extra.kind !== 'newmuslim')).toEqual(a.state.pending)
      // the reminder alone (no bell): planned, with no place needed for a time of the reader's own
      const e = fakeSystem()
      await reschedule(e.api, { bells: [], ward: false }, alertCtx(nm), NOW)
      expect(e.state.pending.map((p) => p.extra.kind)).toEqual(nm.map(() => 'newmuslim'))
    } finally {
      vi.unstubAllEnvs()
    }
  })
  it('the current page’s markup of a text is unchanged by the premium one beside it (TextCard as before)', () => {
    const html = render('ar', h(TextCard, { id: 'quran:47:19', lang: 'ar', tr: null }))
    expect(html).toContain('class="nm-text nm-ayah-box"')
    expect(html).not.toContain('nmp-')
  })
})

describe('the texts byte for byte, in the premium frames', () => {
  // a word and the pause mark after it are one for the line (quran/waqf.tsx): their spans apart, the text is the data's
  const ayahOf = (html: string) => html.replace(/<span style="white-space:nowrap">([^<]*)<\/span>/g, '$1').replace(/<span style="display:inline-block;max-width:100%">([^<]*)<\/span>/g, '$1')
  it('every ayah of every step: its text, al-Muyassar (Arabic) and its reference, as our data has them', () => {
    for (const s of D.NM_STEPS)
      for (const id of s.texts.filter(X.isAyah)) {
        const a = X.AYAT[id]
        const html = ayahOf(decode(render('ar', h(TextFrame, { id, lang: 'ar', tr: null }))))
        expect(html, id).toContain(`>${a.text}</blockquote>`)
        expect(html, id).toContain(`>${a.muyassar}</p>`)
        expect(html, id).toContain(`القرآن الكريم · ${a.sura_name}: `)
        // the same text the current page shows
        expect(ayahOf(decode(render('ar', h(TextCard, { id, lang: 'ar', tr: null })))), id).toContain(`>${a.text}</blockquote>`)
        // English: the ayah in Arabic, its English meaning (Sahih International) beside it
        const en = ayahOf(decode(render('en', h(TextFrame, { id, lang: 'en', tr: null }))))
        expect(en, id).toContain(`>${a.text}</blockquote>`)
        expect(en, id).toContain(a.text_en)
      }
  })
  it('every hadith: its text, grade and attribution as HadeethEnc gives them', () => {
    for (const s of D.NM_STEPS)
      for (const id of s.texts.filter((x) => !X.isAyah(x))) {
        const hd = X.HADITH[X.hadithIdOf(id)!]
        // (the words that a line's end does not part are a box each in a text, v2/hadith/adab.tsx: taken off, every letter compared)
        const html = decode(render('ar', h(TextFrame, { id, lang: 'ar', tr: null })).replace(/<span style="display:inline-block;max-width:100%">([^<]*)<\/span>/g, '$1').replace(/<span role="text">([^<]*)<\/span><\/blockquote>/g, '$1</blockquote>'))
        expect(html, id).toContain(`>${hd.text}</blockquote>`)
        expect(html, id).toMatch(new RegExp(`data-testid="nm-grade">(<svg[\\s\\S]*?</svg>)${hd.grade.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</span>`))
        expect(html, id).toContain(`data-testid="nm-attribution">${hd.attribution}</span>`)
      }
  })
  it('no text of an ayah or a hadith is written in the premium files: they read ../texts.ts alone', () => {
    const src = code(`${PDIR}/NewMuslimPremium.tsx`)
    expect(src).toMatch(/\{ayahTied\(a\.text\)\}/)
    expect(src).toMatch(/\{adab\(h\.text\)\}/)
    expect(src).toMatch(/\{h\.grade\}/)
    expect(src).toMatch(/\{h\.attribution\}/)
    expect(src).toMatch(/\{a\.muyassar\}/)
    for (const f of fs.readdirSync(path.join(ROOT, PDIR)).filter((x) => /\.tsx?$/.test(x))) {
      const t = code(`${PDIR}/${f}`)
      for (const a of Object.values(X.AYAT)) expect(t.includes(a.text.slice(0, 24)), `${f} ${a.ref}`).toBe(false)
      for (const hd of Object.values(X.HADITH)) expect(t.includes(hd.text.slice(0, 24)), `${f} ${hd.id}`).toBe(false)
    }
  })
})

describe('no count, points or streak (CLAUDE.md §11)', () => {
  const KEYS = Object.keys(NM_PREMIUM.ar)
  it('the new words in all 32 languages: no digit, no score, points, streak or share', () => {
    for (const l of [...BASE_LANGS, ...PACK_LANGS])
      for (const k of KEYS) {
        const v = (NM_PREMIUM as Record<string, Record<string, string>>)[l][k]
        const words = v.replace(/\{\w+\}/g, '')
        expect(words, `${l}.${k}`).not.toMatch(/\p{Nd}/u)
        expect(M.countFree(v), `${l}.${k}`).toBe(true)
      }
  })
  it('the code: no counter, score, streak, percentage or share of the steps opened', () => {
    for (const f of ['NewMuslimPremium.tsx', 'nm-premium-model.ts', 'nm-reminder.ts', 'nm-remind-device.ts']) {
      // the check's own list of what is never said (nm-premium-model.ts NO_COUNT) left out
      const src = code(`${PDIR}/${f}`).replace(/export const NO_COUNT[\s\S]*?\n\]\n/, '')
      expect(src, f).not.toMatch(/streak|score|percent|points|%\}/i)
      expect(src, f).not.toMatch(/seen\.length|steps\.length|opened\.length|Object\.keys\([^)]*\.q\)\.length/)
    }
    // the dots carry no number, and the reader's state is kept as it was (no field added)
    expect(M.dayDots({ day: 4, seen: [1, 2, 3] }).every((d) => Object.keys(d).join() === 'day,seen,today,review')).toBe(true)
    expect(code(`${PDIR}/NewMuslimPremium.tsx`)).toMatch(/<div className="nmp-dots" aria-hidden="true"[^>]*>\s*\{dayDots\(plan\)\.map\(\(d\) => \(\s*<i key=\{d\.day\} className=/)
  })
  it('the check itself catches what it is for', () => {
    for (const bad of ['7 أيام متتالية', 'لديك ١٠ نقاط', '3/6 completed', '50%', 'Your streak', 'You earned 20 points']) expect(M.countFree(bad), bad).toBe(false)
    for (const ok of ['الخطوة ١ من ٦', 'آيتان وحديث · مع درس الوضوء', 'اليوم ٤: الطهارة']) expect(M.countFree(ok), ok).toBe(true)
  })
})

describe('«ذكّرني كل يوم»: one a day, its text alone, none while paused', () => {
  it('the text is exactly «اليوم {n}: {اسم الخطوة}»; three days ahead, half an hour after Asr, opening the plan', () => {
    readerAt(4)
    const nm = nmAlertsNow(RIYADH as never, PRAYER, 'ar', NOW)
    expect(nm).toHaveLength(R.NM_REMIND_DAYS)
    for (const a of nm) {
      expect(a.title).toBe('اليوم ٤: الطهارة')
      expect(a.body).toBe('')
      expect(a.url).toBe('/today/newmuslim')
      expect(a.kind).toBe('newmuslim')
    }
    // half an hour after the place's Asr, each its own day
    const bells = planAlerts({ place: RIYADH, bells: ['asr'], ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW })
    expect(nm.map((a) => a.at)).toEqual(bells.slice(0, 3).map((b) => b.at + R.AFTER_ASR_MS))
    readerAt(1)
    expect(nmAlertsNow(RIYADH as never, PRAYER, 'en', NOW)[0].title).toBe(`Day 1: ${D.stepById('shahada')!.title.en}`)
  })
  it('a time of the reader’s own: at that time, every day', () => {
    const today = { y: 2026, m: 12, d: 14 }
    const a = R.nmReminderAlerts({ plan: { on: true, paused: false, day: 2 }, remind: { on: true, mode: 'clock', clock: '20:15' }, text: 'x', url: '/u', now: new Date(2026, 11, 14, 8), today })
    expect(a.map((x) => new Date(x.at).getHours() * 60 + new Date(x.at).getMinutes())).toEqual([1215, 1215, 1215])
  })
  it('none on a paused day: the plan paused, not one is planned, whatever the time', () => {
    readerAt(6, true)
    expect(nmAlertsNow(RIYADH as never, PRAYER, 'ar', NOW)).toEqual([])
    const today = { y: 2026, m: 12, d: 14 }
    for (const mode of ['asr', 'clock'] as const)
      for (let days = 1; days <= 10; days++)
        expect(R.nmReminderAlerts({ plan: { on: true, paused: true, day: 6 }, remind: { on: true, mode, clock: '17:00' }, text: 'x', url: '/u', now: NOW, today, asrAt: () => NOW.getTime() + 3600_000, days })).toEqual([])
    // off, or no plan: none either
    expect(R.nmReminderAlerts({ plan: { on: false, paused: false, day: 1 }, remind: { on: true, mode: 'clock', clock: '17:00' }, text: 'x', url: '/u', now: NOW, today })).toEqual([])
    expect(R.nmReminderAlerts({ plan: { on: true, paused: false, day: 1 }, remind: { on: false, mode: 'clock', clock: '17:00' }, text: 'x', url: '/u', now: NOW, today })).toEqual([])
  })
  it('pausing the plan takes away those already pending on the phone; resuming brings them back', async () => {
    vi.stubEnv('VITE_POLISH_NEWMUSLIM', 'on')
    try {
      readerAt(4)
      const sys = fakeSystem()
      await reschedule(sys.api, { bells: ['fajr'], ward: false }, alertCtx(nmAlertsNow(RIYADH as never, PRAYER, 'ar', NOW)), NOW)
      expect(sys.state.pending.filter((p) => p.extra.kind === 'newmuslim')).toHaveLength(3)
      store.pausePlan()
      await reschedule(sys.api, { bells: ['fajr'], ward: false }, alertCtx(nmAlertsNow(RIYADH as never, PRAYER, 'ar', NOW)), NOW)
      expect(sys.state.pending.filter((p) => p.extra.kind === 'newmuslim')).toEqual([])
      expect(sys.state.pending.length).toBeGreaterThan(0) // the bells stay
      store.resumePlan()
      await reschedule(sys.api, { bells: ['fajr'], ward: false }, alertCtx(nmAlertsNow(RIYADH as never, PRAYER, 'ar', NOW)), NOW)
      expect(sys.state.pending.filter((p) => p.extra.kind === 'newmuslim')).toHaveLength(3)
    } finally {
      vi.unstubAllEnvs()
    }
  })
  it('the page re-plans after every change of the plan while the reminder is on (a pause cancels at once)', () => {
    const src = code(`${PDIR}/NewMuslimPremium.tsx`)
    expect(src).toMatch(/const act = \(f: \(\) => void\) => \(\) => \{\s*f\(\)\s*if \(loadRemind\(\)\.on\) void replan\(lang, false\)/)
    for (const f of ['startPlan', 'resumePlan', 'restartPlan', 'nextDay', 'skipDay', 'pausePlan']) expect(src, f).toMatch(new RegExp(`onClick=\\{act\\(${f}\\)\\}`))
    expect(src).toMatch(/onClick=\{act\(\(\) => goToDay\(d\.day\)\)\}/)
  })
  it('the last day done (opened), it stops: no «اليوم ٣٠» day after day; before that, day 30 is reminded', () => {
    readerAt(30)
    expect(nmAlertsNow(RIYADH as never, PRAYER, 'ar', NOW).map((a) => a.title)).toEqual(['اليوم ٣٠: ' + M.dayName(30, 'ar')].flatMap((t) => [t, t, t]))
    store.nextDay() // «افتح خطوة اليوم» on the last day keeps it as opened (the day stays 30)
    expect(store.getState().plan).toMatchObject({ day: 30, seen: [30] })
    expect(nmAlertsNow(RIYADH as never, PRAYER, 'ar', NOW)).toEqual([])
    expect(code(`${PDIR}/NewMuslimPremium.tsx`)).toMatch(/if \(plan\.day >= PLAN_DAYS && !plan\.seen\.includes\(PLAN_DAYS\)\) act\(nextDay\)\(\)\s*go\(first\.href\)\(e\)/)
  })
  it('after Asr with no city saved: one gentle line, in all the languages (its words in the table above)', () => {
    const src = code(`${PDIR}/NewMuslimPremium.tsx`)
    expect(src).toMatch(/\{r\.on && !paused && r\.mode === 'asr' && !place && \(\s*<p className="nmp-rem-note" data-testid="nm-remind-place">\s*\{P\.needPlace\}/)
    expect(NM_PREMIUM.ar.needPlace).toBe('ليعرف التذكير وقت العصر يحتاج مدينتك. اختر مدينتك، أو وقتًا آخر.')
    // with no place, after Asr, nothing is planned (no Asr to count from); a time of one's own needs none
    readerAt(4)
    expect(nmAlertsNow(null, PRAYER, 'ar', NOW)).toEqual([])
    Prefs.saveRemind({ on: true, mode: 'clock', clock: '23:30' })
    expect(nmAlertsNow(null, PRAYER, 'ar', NOW).length).toBeGreaterThan(0)
  })
  it('its choice: off by default, after Asr by default, read back safely; an alert choice kept by «احذف نشاطي»', () => {
    expect(Prefs.readRemind(null)).toEqual({ on: false, mode: 'asr', clock: '17:00' })
    expect(Prefs.readRemind('{"on":true,"mode":"clock","clock":"25:99"}')).toEqual({ on: true, mode: 'clock', clock: '17:00' })
    expect(Prefs.readRemind('nonsense')).toEqual({ on: false, mode: 'asr', clock: '17:00' })
    expect(ALERT_KEYS).toContain(Prefs.NM_REMIND_KEY)
  })
})

describe('the 64: every adhan alert and the suhoor stay; the reminder takes only the farthest other alert’s place', () => {
  const ids = (xs: { id: number; kind: string }[]) => xs.filter((x) => BELLS.includes(x.kind)).map((x) => x.id)
  const nm3 = (from: Date) => [0, 1, 2].map((k) => ({ id: 1e9 + k, at: from.getTime() + 13 * 3600_000 + k * 86_400_000, kind: 'newmuslim' as const, title: 'اليوم ٤: الطهارة', body: '', url: '/today/newmuslim' }))
  it('its ids: a fixed range of their own, never a bell’s id whatever the number of kinds (27 to 32)', { timeout: 60_000 }, () => {
    expect(ALL_KINDS.length).toBeLessThanOrEqual(DAY_SLOTS)
    expect(R.NM_ID_BASE).toBe(1_700_000_000)
    expect(R.NM_ID_END).toBe(1_800_000_000)
    // above the goals' range, under the adhan check's id and Android's int ids
    expect(R.NM_ID_BASE).toBeGreaterThanOrEqual(GOAL_ID_END)
    expect(R.NM_ID_END).toBeLessThanOrEqual(TEST_ID)
    expect(R.NM_ID_END).toBeLessThan(2 ** 31)
    const DAY = 86_400_000
    const from = Date.UTC(2026, 0, 1)
    const days = Array.from({ length: 366 * 75 }, (_, k) => new Date(from + k * DAY)).map((d) => ({ y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }))
    const nmIds = new Set<number>()
    const outside: number[] = []
    for (const d of days) {
      const id = R.nmAlertId(d)
      if (!R.isNmAlertId(id) || nmIds.has(id)) outside.push(id)
      nmIds.add(id)
    }
    expect(outside).toEqual([])
    expect(nmIds.size).toBe(days.length)
    // the bells' ids (bells.ts alertId: day × slots + kind + 1), for any number of kinds 27…32 and slots as many
    const clash: string[] = []
    for (let kinds = 27; kinds <= 32; kinds++)
      for (const slots of new Set([DAY_SLOTS, kinds]))
        for (const d of days) {
          const n = Math.round(Date.UTC(d.y, d.m - 1, d.d) / DAY)
          for (let k = 0; k < kinds; k++) if (nmIds.has(n * slots + k + 1)) clash.push(`${kinds}/${slots} ${d.y}-${d.m}-${d.d} ${k}`)
        }
    expect(clash).toEqual([])
    // and the real plan's ids
    const bells = planAlerts({ place: RIYADH, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW, adhkarTexts: alertCtx().adhkarTexts, ...everything })
    for (const b of bells) expect(R.isNmAlertId(b.id), b.kind).toBe(false)
  })
  const CITIES = [
    { ...RIYADH },
    { lat: 51.5072, lng: -0.1276, timeZone: 'Europe/London' },
    { lat: -6.2088, lng: 106.8456, timeZone: 'Asia/Jakarta' },
    { lat: 40.7128, lng: -74.006, timeZone: 'America/New_York' },
    { lat: 64.1466, lng: -21.9426, timeZone: 'Atlantic/Reykjavik' },
  ]
  const full = { ...everything, iqama: { on: true, min: { fajr: 25, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 } }, wird: { on: true, prayer: 'asr' as const, min: 10 } }
  /** The rule's three checks on one plan: the adhan and suhoor set identical, the dropped others the farthest, ≤ 64. */
  function checkRule(base: { id: number; at: number; kind: string }[], goals: unknown[], nm: ReturnType<typeof nm3>) {
    const fit = R.nmBudget(base, goals, nm)
    const keep = (xs: { kind: string }[]) => xs.filter((x) => R.keptForNm(x.kind))
    expect(keep(fit.base)).toEqual(keep(base))
    const dropped = base.filter((a) => !fit.base.includes(a))
    expect(dropped.every((a) => !R.keptForNm(a.kind))).toBe(true)
    const keptOthers = fit.base.filter((a) => !R.keptForNm(a.kind))
    const lastKept = Math.max(-Infinity, ...keptOthers.map((a) => a.at))
    for (const d of dropped) expect(d.at, d.kind).toBeGreaterThanOrEqual(lastKept)
    expect(fit.base.length + fit.nm.length + goals.length).toBeLessThanOrEqual(IOS_PENDING_LIMIT)
    // as many reminders as the room and the others' places allow, nearest first
    const can = Math.min(nm.length, Math.max(0, IOS_PENDING_LIMIT - goals.length - keep(base).length))
    expect(fit.nm).toEqual(nm.slice(0, can))
    return fit
  }
  it('across five cities and full toggles (and with the suhoor): the rule holds', () => {
    for (const place of CITIES)
      for (const settings of [full, everything, { bells: BELLS, ward: false }, { bells: ['fajr', 'maghrib'], ward: true, adhkar: everything.adhkar }]) {
        const base = planAlerts({ place, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW, adhkarTexts: alertCtx().adhkarTexts, ...settings })
        expect(base.length).toBeLessThanOrEqual(IOS_PENDING_LIMIT)
        checkRule(base, [], nm3(NOW))
        // with «منبّه السحور» in the budget, as notify.ts gives it
        const suhoor = [1, 2, 3].map((k) => ({ id: 900 + k, at: NOW.getTime() + k * 86_400_000 - 3600_000, kind: 'suhoor' }))
        checkRule([...base.slice(0, IOS_PENDING_LIMIT - 3), ...suhoor], [], nm3(NOW))
        // with goals the budget chose
        checkRule(base.slice(0, 60), [{}, {}], nm3(NOW))
      }
  })
  it('everything on (64 full): the reminders take the farthest other alerts’ places, no adhan alert leaves', () => {
    const base = planAlerts({ place: RIYADH, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW, adhkarTexts: alertCtx().adhkarTexts, ...full })
    expect(base).toHaveLength(IOS_PENDING_LIMIT)
    const fit = checkRule(base, [], nm3(NOW))
    expect(fit.nm).toHaveLength(3)
    expect(ids(fit.base)).toEqual(ids(base))
  })
  it('the prayers alone filling the 64: the reminder waits, every adhan alert stays', () => {
    const base = planAlerts({ place: RIYADH, bells: BELLS, ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW })
    expect(base).toHaveLength(IOS_PENDING_LIMIT)
    const fit = R.nmBudget(base, [], nm3(NOW))
    expect(fit.nm).toEqual([])
    expect(fit.base).toEqual(base)
  })
  it('room left: the reminder goes in it and nothing leaves', () => {
    const base = planAlerts({ place: RIYADH, bells: ['fajr'], ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW, days: 5 })
    const fit = R.nmBudget(base, [], nm3(NOW))
    expect(fit.base).toEqual(base)
    expect(fit.nm).toHaveLength(3)
  })
  it('through the phone’s plan with full settings: the same adhan alerts with the reminder as without it, at most 64', async () => {
    vi.stubEnv('VITE_POLISH_NEWMUSLIM', 'on')
    try {
      readerAt(4)
      for (const settings of [full, everything]) {
        const without = fakeSystem()
        await reschedule(without.api, settings, alertCtx(), NOW)
        const withNm = fakeSystem()
        await reschedule(withNm.api, settings, alertCtx(nmAlertsNow(RIYADH as never, PRAYER, 'ar', NOW)), NOW)
        const bellIds = (st: typeof without.state) => st.pending.filter((p) => BELLS.includes(String(p.extra.kind))).map((p) => p.id)
        expect(bellIds(withNm.state)).toEqual(bellIds(without.state))
        expect(withNm.state.pending.length).toBeLessThanOrEqual(IOS_PENDING_LIMIT)
        expect(withNm.state.pending.some((p) => p.extra.kind === 'newmuslim')).toBe(true)
      }
    } finally {
      vi.unstubAllEnvs()
    }
  })
})

describe('«استمع»: the reciter’s voice as the Quran reader plays it, hidden when it cannot play', () => {
  it('shown only with a timed sura and a way to play it now', () => {
    expect(M.listenShown({ timed: true, online: true, onPhone: false, playing: false })).toBe(true)
    expect(M.listenShown({ timed: true, online: false, onPhone: true, playing: false })).toBe(true)
    expect(M.listenShown({ timed: true, online: false, onPhone: false, playing: false })).toBe(false) // offline, not on the phone
    expect(M.listenShown({ timed: false, online: true, onPhone: true, playing: false })).toBe(false) // no timed recitation
    expect(M.listenShown({ timed: true, online: false, onPhone: false, playing: true })).toBe(true) // already playing
  })
  it('the reader’s own path (quran/recitation.ts play, the chosen reciter), no machine voice anywhere', () => {
    const src = code(`${PDIR}/NewMuslimPremium.tsx`)
    expect(src).toMatch(/if \(!listenShown\(\{ timed, online, onPhone: here, playing: on \}\)\) return null/)
    expect(src).toMatch(/else play\(sura, aya, aya\)/)
    expect(src).toMatch(/from '\.\.\/\.\.\/\.\.\/quran\/recitation'/)
    for (const f of fs.readdirSync(path.join(ROOT, PDIR)).filter((x) => /\.tsx?$/.test(x))) expect(code(`${PDIR}/${f}`), f).not.toMatch(/speechSynthesis|SpeechSynthesis|tts|textToSpeech/i)
  })
  it('a stop beside it while a recitation is on, as the reader has', () => {
    const src = code(`${PDIR}/NewMuslimPremium.tsx`)
    expect(src).toMatch(/\{on && \(\s*<button type="button" className="pe-btn nmp-act" onClick=\{stop\} data-testid="nm-listen-stop">\s*<IcStopS \/>\s*<span>\{t\.stop\}<\/span>/)
    // the reader's own is in its player at the foot now (24 December 2026, reader-1224)
    expect(read('web/src/quran/read/ReaderParts.tsx')).toMatch(/\{p\.on && \(\s*<button type="button" className="rdr-btn listen-stop" onClick=\{p\.stop\}/)
  })
  it('online with the sura timed (the server’s render is online): «استمع» beside «افتحها في المصحف»', () => {
    const html = render('ar', h(TextFrame, { id: 'quran:47:19', lang: 'ar', tr: null }))
    expect(html).toContain('data-testid="nm-open-ayah"')
    // shown whenever the chosen reciter has the sura timed, with the recitation's own word
    if (html.includes('data-testid="nm-listen"')) expect(decode(html)).toMatch(/data-testid="nm-listen">[\s\S]*?<span>استمع<\/span><\/button>/)
  })
})

describe('every item of path.json still appears', () => {
  it('the six steps, each with its line from path.json', () => {
    expect(D.NM_STEPS.map((s) => s.id)).toEqual(['shahada', 'taharah', 'wudu', 'salah', 'times', 'pillars'])
    expect(D.NM_STEPS.map((s) => M.stepLine(s, 'ar'))).toEqual([
      'آيتان وحديث',
      'آية وحديث · مع درس الوضوء',
      'آية وحديث · مع درس الوضوء',
      'آية وحديث · مع درس الصلاة',
      'آية وحديث · مع مواقيت الصلاة',
      'حديث وآيتان · مع درس الحج',
    ])
    expect(M.stepLine(D.stepById('shahada')!, 'en')).toBe('Two verses and a hadith')
    const src = code(`${PDIR}/NewMuslimPremium.tsx`)
    expect(src).toMatch(/\{NM_STEPS\.map\(\(s, i\) => \(\s*<li key=\{s\.id\}/)
  })
  it('each step: every text (rendered), every link (starter as chips, lessons and screens as «تعلّم أكثر»)', () => {
    for (const s of D.NM_STEPS) {
      for (const id of s.texts) expect(render('ar', h(TextFrame, { id, lang: 'ar', tr: null })), id).toContain(`data-text="${id}"`)
      const l = M.stepLinks(s, 'ar')
      expect([...l.starter, ...l.more].map((x) => x.key).sort(), s.id).toEqual(s.links.map(M.linkKey).sort())
    }
    const src = code(`${PDIR}/NewMuslimPremium.tsx`)
    expect(src).toMatch(/\{step\.texts\.map\(\(id\) => \(\s*<TextFrame key=\{id\}/)
    expect(src).toMatch(/<Chips items=\{links\.more\}/)
    expect(src).toMatch(/<Chips items=\{links\.starter\}/)
  })
  it('each of the thirty days: every item of it, by the current page’s own names', () => {
    for (const d of D.NM_PLAN) expect(M.dayItems(d.day, 'ar').map((x) => x.key), `day ${d.day}`).toEqual(d.do)
    expect(M.dayName(4, 'ar')).toBe('الطهارة')
    expect(code(`${PDIR}/NewMuslimPremium.tsx`)).toMatch(/\{NM_PLAN\.map\(\(d\) => \{\s*const titles = dayItems\(d\.day, lang\)/)
  })
  it('a chip shows its question under its title, as the current page’s list; a day of a question alone shows it', () => {
    const src = code(`${PDIR}/NewMuslimPremium.tsx`)
    expect(src).toMatch(/<b>\{it\.title\}<\/b>\s*\{it\.sub && <i>\{it\.sub\}<\/i>\}/)
    expect(src).toMatch(/\{items\.length === 1 && first\?\.sub && \(\s*<p className="nmp-q" data-testid="nm-today-q">\s*\{first\.sub\}/)
    // the days of one question of the starting path: each has its question to show
    const alone = D.NM_PLAN.filter((d) => d.do.length === 1 && d.do[0].startsWith('starter:')).map((d) => d.day)
    expect(alone).toEqual([2, 3, 13, 16, 17, 18, 19, 20, 22])
    for (const l of ['ar', 'en'] as const) for (const d of alone) expect(M.dayItems(d, l)[0].sub, `${l} ${d}`).toBeTruthy()
    // every starter link of a step keeps its question
    for (const s of D.NM_STEPS) for (const it of M.stepLinks(s, 'ar').starter) expect(it.sub, it.key).toBeTruthy()
  })
  it('the plan’s buttons, «من موقع دار الإسلام بلغتك», the intro, the privacy line: all there', () => {
    const src = code(`${PDIR}/NewMuslimPremium.tsx`)
    for (const k of ['planStart', 'resume', 'restart', 'next', 'skip', 'pause', 'paused', 'planEnd', 'allDays', 'review', 'intro', 'ihHead', 'ihNote', 'stepOf', 'texts', 'more', 'openAyah', 'hadithNo', 'trEnglish', 'opened', 'current', 'planIntro'])
      expect(src, k).toMatch(new RegExp(`S\\.${k}\\b`))
    expect(src).toMatch(/islamHouseLinks\(world \?\? lang, content\)/)
    expect(src).toMatch(/\{P\.privacy\}/)
    // nothing folded: al-Muyassar open beneath its ayah (the plan's thirty days behind «أيام الخطة» as now)
    expect(src).not.toMatch(/<details|<summary/)
  })
})

describe('the new words, the motion, the image', () => {
  const KEYS = Object.keys(NM_PREMIUM.ar)
  const TABLE = 'web/src/starter/new-muslim/premium/strings-nm-premium.ts#NM_PREMIUM'
  it('in all 32 languages; each pack its own block, right after «المسلم الجديد»’s table', () => {
    for (const l of BASE_LANGS) for (const k of KEYS) expect((NM_PREMIUM as Record<string, Record<string, string>>)[l][k], `${l}.${k}`).toBeTruthy()
    const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
    for (const l of PACK_LANGS) {
      const pack = JSON.parse(read(`web/src/i18n/packs/${l}.json`))
      const order = Object.keys(pack)
      expect(order.indexOf(TABLE), l).toBe(order.indexOf('web/src/starter/new-muslim/strings.ts#NM') + 1)
      const t = pack[TABLE]
      expect(Object.keys(t), l).toEqual(KEYS)
      for (const k of KEYS) {
        expect(String(t[k]).trim(), `${l}.${k}`).not.toBe('')
        expect(holes(t[k]), `${l}.${k}`).toBe(holes(NM_PREMIUM.en[k as keyof (typeof NM_PREMIUM)['en']]))
      }
      expect(t.openToday, l).not.toBe(NM_PREMIUM.en.openToday)
    }
    for (const l of BASE_LANGS) for (const k of KEYS) expect(holes(NM_PREMIUM[l][k as keyof (typeof NM_PREMIUM)['ar']]), `${l}.${k}`).toBe(holes(NM_PREMIUM.en[k as keyof (typeof NM_PREMIUM)['en']]))
  })
  it('motion within CLAUDE.md §11: tokens only, none over 200 ms, none with less motion', () => {
    const css = read(`${PDIR}/nm-premium.css`)
    for (const ms of css.match(/\b\d+ms\b/g) ?? []) expect(parseInt(ms), ms).toBeLessThanOrEqual(200)
    expect(css).toMatch(/animation: nmp-glow var\(--motion-slow, 200ms\)/)
    expect(css).toContain('@media (prefers-reduced-motion: reduce)')
    // text never under 13 px (0.8125rem)
    for (const m of css.matchAll(/font-size: ([\d.]+)rem/g)) expect(parseFloat(m[1]) * 16, m[0]).toBeGreaterThanOrEqual(13)
  })
  it('the hero painting is the coordinator’s file byte for byte, in COMPONENTS.csv as made with Gemini', () => {
    const relay = '/Users/talal/i-muslim/relay/w1/0072-review-queue/design-audit/newmuslim/assets/nm_hero.jpg'
    const mine = fs.readFileSync(path.join(ROOT, `${PDIR}/art/nm_hero.jpg`))
    if (fs.existsSync(relay)) expect(crypto.createHash('sha1').update(mine).digest('hex')).toBe(crypto.createHash('sha1').update(fs.readFileSync(relay)).digest('hex'))
    const row = read('docs/COMPONENTS.csv').split('\n').find((x) => x.includes('nm_hero.jpg'))
    expect(row).toBeTruthy()
    expect(row).toMatch(/Gemini/)
  })
})

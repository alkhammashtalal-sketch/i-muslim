// «يتوفر إصدار جديد» (Talal 10 Dec 14:36; relay/w1/topics/update-prompt.md §(ب); boards approved by the coordinator on
// 10 Dec at night). The version comparison and the show rules (web/src/native/update-rules.ts), the request that
// carries nothing about the person (update-check.ts), the server's GET /api/app-version (worker/src/app-version.ts),
// the screen's words in the 32 languages (web/src/v2/update/update-strings.ts and the packs), and its place in the app.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import config from '../src/config/app-version.json'
import { appVersionReply, handleAppVersion } from '../src/app-version'
import {
  ALERT_TAP_MS,
  BEFORE_FAJR_MS,
  compareVersions,
  EMPTY_UPDATE,
  inQuiet,
  LATER_MS,
  noteLater,
  noteShown,
  notesFor,
  parseReply,
  parseUpdateState,
  parseVersion,
  quietWindows,
  updateDecision,
  type AppVersionReply,
  type UpdateContext,
  type UpdateState,
} from '../../web/src/native/update-rules'
import { INTERFACE_LANGS } from '../../shared/langs'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const H = 3_600_000
const DAY = 24 * H
const NOW = Date.parse('2026-12-20T12:00:00+03:00')
const STORE = 'https://apps.apple.com/app/id6822315551'

const reply = (ios: Partial<AppVersionReply['ios']> = {}, notes: AppVersionReply['notes'] = {}): AppVersionReply =>
  parseReply({ ios: { latest: '1.4.0', minimum: null, prompt_from: null, store: STORE, ...ios }, android: { latest: null, store: null }, notes })!
const ctx = (c: Partial<UpdateContext> = {}): UpdateContext => ({
  now: NOW,
  native: true,
  platform: 'ios',
  installed: '1.3.4',
  firstRun: false,
  online: true,
  atRest: true,
  quiet: [],
  alertTap: null,
  ...c,
})
const fresh = (): UpdateState => ({ ...EMPTY_UPDATE, shown: [] })

describe('the versions', () => {
  it('x.y.z compared part by part as numbers, not as text', () => {
    expect(parseVersion('1.3.4')).toEqual([1, 3, 4])
    expect(parseVersion('1.3')).toBeNull()
    expect(parseVersion('1.3.4-beta')).toBeNull()
    expect(compareVersions('1.3.4', '1.4.0')).toBeLessThan(0)
    expect(compareVersions('1.10.0', '1.9.9')).toBeGreaterThan(0)
    expect(compareVersions('1.3.10', '1.3.9')).toBeGreaterThan(0)
    expect(compareVersions('2.0.0', '2.0.0')).toBe(0)
    expect(compareVersions('1.3.4', 'x')).toBeNull()
  })
})

describe('the show rules (§(ب)3, §(ب)5)', () => {
  it('normal: below `latest`, with the store’s page', () => {
    expect(updateDecision(fresh(), reply(), ctx())).toEqual({ show: 'normal', version: '1.4.0', store: STORE })
  })
  it('nothing when the installed version is `latest` or newer, or `latest` is unset', () => {
    expect(updateDecision(fresh(), reply(), ctx({ installed: '1.4.0' }))).toEqual({ show: false, why: 'current' })
    expect(updateDecision(fresh(), reply(), ctx({ installed: '1.4.1' }))).toEqual({ show: false, why: 'current' })
    expect(updateDecision(fresh(), reply({ latest: null }), ctx())).toEqual({ show: false, why: 'current' })
  })
  it('never: on the web, at the first run, offline, away from the home page at rest, without a reply or a version', () => {
    expect(updateDecision(fresh(), reply(), ctx({ native: false, platform: 'web' }))).toEqual({ show: false, why: 'web' })
    expect(updateDecision(fresh(), reply(), ctx({ firstRun: true }))).toEqual({ show: false, why: 'firstRun' })
    expect(updateDecision(fresh(), reply(), ctx({ online: false }))).toEqual({ show: false, why: 'offline' })
    expect(updateDecision(fresh(), reply(), ctx({ atRest: false }))).toEqual({ show: false, why: 'busy' })
    expect(updateDecision(fresh(), null, ctx())).toEqual({ show: false, why: 'noReply' })
    expect(updateDecision(fresh(), reply(), ctx({ installed: null }))).toEqual({ show: false, why: 'noVersion' })
    expect(updateDecision(fresh(), reply({ store: 'http://example.com' }), ctx())).toEqual({ show: false, why: 'noStore' })
  })
  it('never around an adhan or an alarm: 10 minutes before each bell to 40 after, and the 70 minutes before Fajr', () => {
    const day = Date.parse('2026-12-20T00:00:00+03:00')
    const six = [5.2, 6.5, 11.9, 15.0, 17.4, 18.9].map((h) => day + h * H)
    const bells = [...six.map((t) => t - DAY), ...six, ...six.map((t) => t + DAY)]
    const q = quietWindows(bells)
    const at = (h: number) => day + h * H
    for (const [h, quiet] of [
      [11.9 - 11 / 60, false],
      [11.9 - 9 / 60, true],
      [11.9 + 39 / 60, true],
      [11.9 + 41 / 60, false],
      [5.2 - 69 / 60, true], // a wake-up alarm before Fajr
      [5.2 - 71 / 60, false],
      [13, false],
    ] as const) {
      expect(inQuiet(at(h), q), `${h}`).toBe(quiet)
      expect(updateDecision(fresh(), reply(), ctx({ now: at(h), quiet: q })).show, `${h}`).toBe(quiet ? false : 'normal')
    }
    expect(BEFORE_FAJR_MS).toBe(70 * 60_000)
  })
  it('never in the half hour after an alert was opened', () => {
    expect(updateDecision(fresh(), reply(), ctx({ alertTap: NOW - ALERT_TAP_MS + 1000 }))).toEqual({ show: false, why: 'alert' })
    expect(updateDecision(fresh(), reply(), ctx({ alertTap: NOW - ALERT_TAP_MS - 1000 })).show).toBe('normal')
  })
  it('`prompt_from`: the normal kind waits for the staged rollout', () => {
    expect(updateDecision(fresh(), reply({ prompt_from: '2026-12-21T00:00:00Z' }), ctx())).toEqual({ show: false, why: 'notYet' })
    expect(updateDecision(fresh(), reply({ prompt_from: '2026-12-19T00:00:00Z' }), ctx()).show).toBe('normal')
  })
  it('once for each version; «لاحقًا» keeps any prompt away three days', () => {
    const shown = noteShown(fresh(), '1.4.0')
    expect(updateDecision(shown, reply(), ctx())).toEqual({ show: false, why: 'shown' })
    expect(noteShown(shown, '1.4.0')).toBe(shown)
    // a newer version is shown again …
    expect(updateDecision(shown, reply({ latest: '1.4.1' }), ctx()).show).toBe('normal')
    // … but not within three days of «لاحقًا»
    const later = noteLater(shown, NOW)
    expect(later.laterUntil).toBe(NOW + LATER_MS)
    expect(LATER_MS).toBe(3 * DAY)
    expect(updateDecision(later, reply({ latest: '1.4.1' }), ctx({ now: NOW + 3 * DAY - 60_000 }))).toEqual({ show: false, why: 'later' })
    expect(updateDecision(later, reply({ latest: '1.4.1' }), ctx({ now: NOW + 3 * DAY + 60_000 })).show).toBe('normal')
  })
  it('mandatory: below `minimum`, whatever was shown or put off; never at the quiet times either', () => {
    const r = reply({ latest: '1.4.0', minimum: '1.3.5' })
    const st = noteLater(noteShown(fresh(), '1.4.0'), NOW)
    expect(updateDecision(st, r, ctx())).toEqual({ show: 'mandatory', version: '1.4.0', store: STORE })
    expect(updateDecision(st, r, ctx({ installed: '1.3.5' }))).toEqual({ show: false, why: 'shown' })
    expect(updateDecision(fresh(), r, ctx({ atRest: false }))).toEqual({ show: false, why: 'busy' })
    expect(updateDecision(fresh(), r, ctx({ quiet: [[NOW - 1, NOW + 1]] }))).toEqual({ show: false, why: 'prayer' })
    // `latest` older than `minimum` (a file mistake): the minimum is what the store must give
    expect(updateDecision(fresh(), reply({ latest: '1.3.4', minimum: '1.3.5' }), ctx({ installed: '1.3.3' }))).toEqual({ show: 'mandatory', version: '1.3.5', store: STORE })
  })
  it('the device’s copy read as it may be', () => {
    expect(parseUpdateState(null)).toEqual(EMPTY_UPDATE)
    expect(parseUpdateState('{bad')).toEqual(EMPTY_UPDATE)
    expect(parseUpdateState(JSON.stringify({ shown: ['1.4.0', 'x'], laterUntil: 5, reply: { ios: { latest: '1.4.0' } }, fetched: 'no' }))).toMatchObject({
      shown: ['1.4.0'],
      laterUntil: 5,
      fetched: null,
    })
  })
})

describe('«ما الجديد»: the reader’s language alone', () => {
  const r = reply({}, { '1.4.0': { ar: ['مظاهر جديدة لودجت مسار الشمس.'], en: ['New looks for the Sun Path widget.', 'b', 'c', 'd'], xx1: ['?'] } })
  it('Arabic lines in Arabic; English never in their place; at most three lines', () => {
    expect(notesFor(r, '1.4.0', 'ar')).toEqual(['مظاهر جديدة لودجت مسار الشمس.'])
    expect(notesFor(r, '1.4.0', 'ur')).toEqual([])
    expect(notesFor(r, '1.4.0', 'en')).toHaveLength(3)
    expect(notesFor(r, '1.5.0', 'ar')).toEqual([])
  })
  it('the screen takes the lines through notesFor only, and shows none when there are none', () => {
    const ui = read('web/src/v2/update/UpdatePrompt.tsx')
    expect(ui).toContain('notes: notesFor(reply, d.version, lang)')
    expect(ui).toContain('{shown.notes.length > 0 && (')
  })
  it('a normal one does not open over another page that came to the home meanwhile, and is not counted as shown; a mandatory one opens', () => {
    const ui = read('web/src/v2/update/UpdatePrompt.tsx')
    const wait = ui.search(/if \(d\.show === 'normal' && document\.querySelector\('\[aria-modal="true"\]'\)\) \{\s*asked\.current = 0\s*return\s*\}/)
    expect(wait).toBeGreaterThan(ui.indexOf('.then((d) => {'))
    expect(wait).toBeLessThan(ui.indexOf('markShown(d.version)'))
  })
})

describe('the request carries nothing about the person (§(ب)2), and the last reply is kept', () => {
  const m = new Map<string, string>()
  beforeEach(() => {
    m.clear()
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear() })
  })
  afterEach(() => vi.unstubAllGlobals())
  it('GET /api/app-version alone: no query, no cookie, no referrer, no header; the reply kept; the kept one when the server fails', async () => {
    const { fetchReply } = await import('../../web/src/native/update-check')
    const seen: { url: string; init: RequestInit }[] = []
    const ok = (async (url: string, init: RequestInit) => {
      seen.push({ url, init })
      return new Response(JSON.stringify(appVersionReply({ ...config, ios: { ...config.ios, latest: '1.4.0' } })), { status: 200 })
    }) as unknown as typeof fetch
    const r = await fetchReply(ok, NOW)
    expect(r?.ios.latest).toBe('1.4.0')
    expect(seen).toHaveLength(1)
    expect(seen[0].url).toMatch(/\/api\/app-version$/)
    expect(seen[0].init).toMatchObject({ method: 'GET', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
    expect(seen[0].init.headers).toBeUndefined()
    expect(seen[0].init.body).toBeUndefined()
    expect(JSON.parse(m.get('muslim.update.v1')!)).toMatchObject({ reply: { ios: { latest: '1.4.0' } }, fetched: NOW })
    const down = (async () => {
      throw new Error('offline')
    }) as unknown as typeof fetch
    expect((await fetchReply(down, NOW + 1))?.ios.latest).toBe('1.4.0')
    const bad = (async () => new Response('nope', { status: 500 })) as unknown as typeof fetch
    expect((await fetchReply(bad, NOW + 2))?.ios.latest).toBe('1.4.0')
  })
  it('the device’s copy is neither in the backup nor in iCloud', async () => {
    const { NOT_IN_BACKUP } = await import('../../web/src/storage/backup')
    expect(NOT_IN_BACKUP.has('muslim.update.v1')).toBe(true)
    expect(read('web/src/storage/cloud.ts')).not.toContain('muslim.update.v1')
  })
})

describe('GET /api/app-version', () => {
  const get = (u: string, method = 'GET') => handleAppVersion(new Request(`https://x.test${u}`, { method }), new URL(`https://x.test${u}`))
  it('the file’s reply, the same whatever the query; an hour’s cache; other paths not taken', async () => {
    const a = get('/api/app-version')!
    expect(a.status).toBe(200)
    expect(a.headers.get('cache-control')).toBe('public, max-age=3600, s-maxage=3600')
    const body = await a.json()
    expect(body).toEqual(appVersionReply())
    expect(await get('/api/app-version?id=123&lang=ar&v=1.3.4')!.json()).toEqual(body)
    expect(get('/api/app-versions')).toBeNull()
    expect(get('/api/app-version', 'POST')!.status).toBe(405)
    expect(get('/api/app-version', 'HEAD')!.status).toBe(200)
  })
  it('the default file: no prompt and no mandatory kind until it is set (the mandatory kind only on Talal’s word)', () => {
    const r = appVersionReply()
    for (const p of ['ios', 'android'] as const) {
      expect(r[p].minimum).toBeNull()
      expect(r[p].latest).toBeNull()
    }
    expect(r.ios.store).toBe('https://apps.apple.com/app/id6822315551')
    // the Play page answered 404 on 10 Dec (not public yet): no store, so never a prompt on Android
    expect(r.android.store).toBeNull()
    expect(parseReply(config)).toEqual(r)
  })
  it('a malformed file drops what is malformed', () => {
    const r = appVersionReply({ ios: { latest: '1.4', minimum: 'x', prompt_from: 'soon', store: 'javascript:alert(1)' }, notes: { 'x.y': { ar: ['a'] }, '1.4.0': { ar: [5, 'ok', 'a'.repeat(200)] } } })
    expect(r.ios).toEqual({ latest: null, minimum: null, prompt_from: null, store: null })
    expect(r.notes).toEqual({ '1.4.0': { ar: ['ok'] } })
  })
  it('routed in the worker before the rest', () => {
    const idx = read('worker/src/index.ts')
    expect(idx).toContain("import { handleAppVersion } from './app-version'")
    expect(idx).toMatch(/const appVersion = handleAppVersion\(request, url\)\s+if \(appVersion\) return appVersion/)
  })
})

describe('the screen’s words in the 32 languages (CLAUDE.md §4), and its place in the app', () => {
  it('every finished language has the five, «{v}» kept, no exclamation mark, no emoji; the 22 packs their own, not English', async () => {
    const { UPDATE_TEXT } = await import('../../web/src/v2/update/update-strings')
    const en = UPDATE_TEXT.en
    expect(INTERFACE_LANGS).toHaveLength(32)
    const packs = 'web/src/i18n/packs'
    for (const l of INTERFACE_LANGS) {
      let t = UPDATE_TEXT[l as keyof typeof UPDATE_TEXT]
      if (!['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'].includes(l)) {
        t = JSON.parse(read(`${packs}/${l}.json`))['web/src/v2/update/update-strings.ts#UPDATE_TEXT']
        expect(t, l).toBeTruthy()
      }
      for (const k of ['title', 'version', 'update', 'later', 'must'] as const) {
        expect(t[k], `${l}.${k}`).toBeTruthy()
        expect(t[k], `${l}.${k}`).not.toMatch(/[!！¡]|\p{Extended_Pictographic}/u)
        if (l !== 'en' && k !== 'version') expect(t[k], `${l}.${k}`).not.toBe(en[k])
      }
      expect(t.version, l).toContain('{v}')
    }
    for (const [k, v] of Object.entries(UPDATE_TEXT.ar)) expect(v.replace('{v}', ''), k).not.toMatch(/[A-Za-z0-9]/)
    expect(UPDATE_TEXT.ar).toMatchObject({ title: 'يتوفر إصدار جديد', update: 'حدّث الآن', later: 'لاحقًا', must: 'فيه إصلاح مهم، فيلزم التحديث للمتابعة.' })
  })
  it('the version in the language’s digits («الإصدار ١٫٤٫٠»)', async () => {
    const { versionText } = await import('../../web/src/v2/update/version-text')
    expect(versionText('1.4.0', 'ar')).toBe('١٫٤٫٠')
    expect(versionText('1.4.0', 'ur')).toBe('۱٫۴٫۰')
    expect(versionText('1.4.0', 'en')).toBe('1.4.0')
    expect(versionText('1.4.0', 'bn')).toBe('১.৪.০')
  })
  it('mounted in the apps only, at rest only: past the welcome, the home page, no question, sheet or reading', () => {
    const app = read('web/src/App.tsx')
    expect(app).toContain("const UpdatePrompt = lazy(() => import('./v2/update/UpdatePrompt'))")
    // occasions-148: the same «at rest», named once for the update screen and the occasions' switch
    expect(app).toContain(
      "const atRest = !welcome && view === 'chat' && route.view === 'chat' && turns.length === 0 && !draft && !homeVoice && sheet === null && !building && aboutSource === null",
    )
    expect(app).toContain('atRest={atRest}')
    expect(app).toMatch(/\{isNative\(\) && \(\s*<Suspense fallback=\{null\}>\s*\{\/\*[^*]*\*\/\}\s*<UpdatePrompt/)
    // drawn after the question of the occasion's icon, on the same layer: one that must be taken stands over it
    expect(app.indexOf('<UpdatePrompt')).toBeGreaterThan(app.indexOf('<OccasionIcon'))
  })
  it('the store opened with the app’s own launcher; no new plugin, no native code', () => {
    const dev = read('web/src/native/update-check.ts')
    expect(dev).toContain("await import('@capacitor/app-launcher')")
    expect(dev).toContain("await import('@capacitor/app')")
    const pkg = read('web/package.json')
    expect(pkg).not.toContain('capacitor-app-update')
  })
})

describe('U5 (QUEUE A3): every text the ink tools centre is measured as painted (CLAUDE.md §8)', () => {
  // WebKit's measureText left «لاحقًا»'s tanween out (ascent 11.83 px where the paint reaches 18.00), so the nudge put the
  // word 2.25 px above its frame's middle, over the 1.5 px rule. The tool itself (ink-centre.ts textInk, and an input's
  // value in ink-nudge.ts) reads each line's ink from its paint, for every screen, the canvas's measure only where the
  // pixels cannot be read. The pixels in WebKit: e2e/update-prompt-ink-144.spec.ts, and
  // relay/w1/0072-review-queue/update-prompt/app-shots/ink.txt.

  /** A document whose one canvas draws every text as a box `glyph` (px about the alignment point) and measures it as
   *  `measured` says (WebKit's short ascent): enough for ink-centre.ts paintedInk to read its rows and columns. */
  function fakeCanvas(glyph: { up: number; down: number; left: number; right: number }, measured: { ascent: number; descent: number }, readable = true) {
    const loaded: (() => void)[] = []
    let paints = 0
    let k = 1
    let data = new Uint8ClampedArray(0)
    const canvas = { width: 0, height: 0 }
    const metrics = { width: 40, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 40, actualBoundingBoxAscent: measured.ascent, actualBoundingBoxDescent: measured.descent, fontBoundingBoxAscent: 17, fontBoundingBoxDescent: 7 }
    const ctx = {
      canvas,
      font: '600 16px "IBM Plex Sans Arabic"',
      direction: 'ltr',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      fillStyle: '#000',
      setTransform: (a: number) => void (k = a),
      measureText: () => metrics,
      fillText(_: string, x: number, y: number) {
        paints++
        data = new Uint8ClampedArray(canvas.width * canvas.height * 4)
        for (let py = Math.round((y - glyph.up) * k); py < Math.round((y + glyph.down) * k); py++)
          for (let px = Math.round((x - glyph.left) * k); px < Math.round((x + glyph.right) * k); px++) data[(py * canvas.width + px) * 4 + 3] = 255
      },
      getImageData: () => {
        if (!readable) throw new Error('tainted')
        return { data }
      },
    }
    const doc = { createElement: () => ({ getContext: () => ctx }), fonts: { check: () => true, addEventListener: (_: string, f: () => void) => void loaded.push(f) } }
    return { doc, ctx: ctx as unknown as CanvasRenderingContext2D, metrics: metrics as unknown as TextMetrics, paints: () => paints, fontLoaded: () => loaded.forEach((f) => f()) }
  }
  const fresh = async () => {
    vi.resetModules()
    return import('../../web/src/v2/ink-centre')
  }
  afterEach(() => vi.unstubAllGlobals())

  it('«لاحقًا»: the tanween as painted (18 px over the baseline), not the 11.83 px of WebKit\'s measureText', async () => {
    const f = fakeCanvas({ up: 18, down: 0, left: 0.5, right: 41.25 }, { ascent: 11.83, descent: 0 })
    vi.stubGlobal('document', f.doc)
    const { paintedInk, wordsInk } = await fresh()
    expect(paintedInk('لاحقًا', f.ctx.font, 17, 7, 'rtl')).toEqual({ ascent: 18, descent: 0, left: 0.5, right: 41.25 })
    const ink = wordsInk(f.ctx, f.metrics, 'لاحقًا', 'rtl')
    expect(ink.ascent).toBe(18)
    // the frame's middle as the nudge reads it: 3.08 px higher than measureText's box would put it
    expect((ink.ascent - 11.83) / 2).toBeGreaterThan(1.5)
  })

  it('a line is painted once (the watch passes read the kept measure) and again when a font comes', async () => {
    const f = fakeCanvas({ up: 12, down: 4, left: 0, right: 40 }, { ascent: 12, descent: 4 })
    vi.stubGlobal('document', f.doc)
    const { paintedInk } = await fresh()
    for (let i = 0; i < 3; i++) paintedInk('Update now', f.ctx.font, 17, 7)
    expect(f.paints()).toBe(1)
    f.fontLoaded()
    paintedInk('Update now', f.ctx.font, 17, 7)
    expect(f.paints()).toBe(2)
  })

  it('a paint in another face than the caller measured (a weight still loading) is neither used nor kept', async () => {
    // WebKit drew the adhkar's chosen chip (600) 71.41 px wide in a fallback while the page measured 66.35, and kept
    // that paint for every later pass; the advance is in the key, and a canvas whose advance differs is not read
    const f = fakeCanvas({ up: 13.5, down: 4.5, left: 0, right: 40 }, { ascent: 13.41, descent: 4.41 })
    vi.stubGlobal('document', f.doc)
    const { paintedInk, wordsInk } = await fresh()
    expect(paintedInk('أذكار الصباح', f.ctx.font, 17, 7, 'rtl', 44.5)).toBeNull()
    expect(f.paints()).toBe(0)
    expect(wordsInk(f.ctx, { ...f.metrics, width: 44.5 } as TextMetrics, 'أذكار الصباح', 'rtl').ascent).toBe(13.41)
    // the same words at another advance: painted again, not the kept one
    expect(paintedInk('أذكار الصباح', f.ctx.font, 17, 7, 'rtl', 40)).toEqual({ ascent: 13.5, descent: 4.5, left: 0, right: 40 })
    expect(paintedInk('أذكار الصباح', f.ctx.font, 17, 7, 'rtl', 40.1)).not.toBeNull()
    expect(f.paints()).toBe(2)
  })

  it('where the canvas cannot be read, the canvas\'s own measure', async () => {
    const f = fakeCanvas({ up: 18, down: 0, left: 0, right: 40 }, { ascent: 11.83, descent: 0 }, false)
    vi.stubGlobal('document', f.doc)
    const { paintedInk, wordsInk } = await fresh()
    expect(paintedInk('لاحقًا', f.ctx.font, 17, 7)).toBeNull()
    expect(wordsInk(f.ctx, f.metrics, 'لاحقًا')).toEqual({ ascent: 11.83, descent: 0, left: 0, right: 40 })
  })

  // widget-rtl-140 (the merge of widget-144 into ramadan-148): textInk and an input's value read ramadan-148's lettersOf
  // (the letters drawn where WebKit's measure leaves the marks out, ink-webkit-140), the same fix for «لاحقًا»'s tanween;
  // paintedInk and wordsInk stay exported beside it
  it('in the tool itself, for every screen: no opt-in, and no screen asks for it', () => {
    const centre = read('web/src/v2/ink-centre.ts')
    expect(centre).toContain('export function textInk(node: Text, g: CanvasRenderingContext2D): Box | null {')
    expect(centre).toContain('const k = lettersOf(w, font, dir, m, size)')
    expect(centre).toContain('export function inkBox(frame: HTMLElement): Box | null {')
    expect(centre).toContain("const p = document.createElement('canvas').getContext('2d', { willReadFrequently: true })")
    expect(centre).toContain('paintedInk(words, g.font, m.fontBoundingBoxAscent, m.fontBoundingBoxDescent, dir, m.width)')
    const nudge = read('web/src/v2/ink-nudge.ts')
    expect(nudge).toContain("const k = lettersOf(text, font, 'ltr', m, parseFloat(cs.fontSize))")
    expect(nudge).toContain('export function watchNudge(root: HTMLElement, frames: Record<string, InkAxes> = NUDGE_FRAMES, back = false): () => void {')
    expect(read('web/src/v2/use-ink.ts')).toContain('export function useInk(up = false, frames?: Record<string, InkAxes>): (el: HTMLElement | null) => void {')
    for (const f of ['web/src/v2/ink-centre.ts', 'web/src/v2/ink-nudge.ts', 'web/src/v2/use-ink.ts']) expect(read(f)).not.toMatch(/painted = false/)
    // the callers as they were, the update screen without its flag
    expect(read('web/src/v2/update/UpdatePrompt.tsx')).toContain('const ink = useInk(false, INK_FRAMES as never)\n')
    expect(read('web/src/components/Sheets.tsx')).toContain('const ink = useInk(true)')
    expect(read('web/src/v2/daily/Goals.tsx')).toContain('const ink = useInk(true)')
    expect(read('web/src/v2/home/mihrab/MihrabHome.tsx')).toContain('const ink = useInk(false, ASK_INK)')
    // the e2e that reads the pixels in WebKit, where the measure was short
    const spec = read('web/e2e/update-prompt-ink-144.spec.ts')
    expect(spec).toContain('await webkit.launch({ channel: undefined })')
    expect(spec).toContain("for (const lang of ['ar', 'en', 'ur', 'fr'] as const)")
  })
})

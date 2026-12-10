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
    expect(app).toContain(
      "atRest={!welcome && view === 'chat' && route.view === 'chat' && turns.length === 0 && !draft && !homeVoice && sheet === null && !building && aboutSource === null}",
    )
    expect(app).toMatch(/\{isNative\(\) && \(\s*<Suspense fallback=\{null\}>\s*\{\/\*[^*]*\*\/\}\s*<UpdatePrompt/)
  })
  it('the store opened with the app’s own launcher; no new plugin, no native code', () => {
    const dev = read('web/src/native/update-check.ts')
    expect(dev).toContain("await import('@capacitor/app-launcher')")
    expect(dev).toContain("await import('@capacitor/app')")
    const pkg = read('web/package.json')
    expect(pkg).not.toContain('capacitor-app-update')
  })
})

describe('U5: the buttons centred by their painted ink (CLAUDE.md §8, DECISIONS-PENDING U5)', () => {
  // WebKit's measureText left «لاحقًا»'s tanween out (2.25 px high after the nudge, over the 1.5 px rule); the update
  // screen reads its words' ink from their paint (ink-centre.ts paintedInk). Measured in WebKit and in the simulator:
  // relay/w1/0072-review-queue/update-prompt/app-shots/ink.txt and sim-shots/ink.txt.
  it('the update screen asks for the painted ink; the other screens keep the canvas measure by default', () => {
    expect(read('web/src/v2/update/UpdatePrompt.tsx')).toContain('const ink = useInk(false, INK_FRAMES as never, true)')
    const centre = read('web/src/v2/ink-centre.ts')
    expect(centre).toContain('export function paintedInk(words: string, font: string, fa: number, fd: number)')
    expect(centre).toContain('export function textInk(node: Text, g: CanvasRenderingContext2D, painted = false)')
    expect(centre).toContain("getContext('2d', { willReadFrequently: true })")
    expect(read('web/src/v2/ink-nudge.ts')).toContain('export function watchNudge(root: HTMLElement, frames: Record<string, InkAxes> = NUDGE_FRAMES, painted = false)')
    expect(read('web/src/v2/use-ink.ts')).toContain('painted = false): (el: HTMLElement | null) => void')
    // the settings, «أهدافي» and the home's capsule: unchanged calls
    expect(read('web/src/components/Sheets.tsx')).toContain('const ink = useInk(true)')
    expect(read('web/src/v2/daily/Goals.tsx')).toContain('const ink = useInk(true)')
    expect(read('web/src/v2/home/mihrab/MihrabHome.tsx')).toContain('const ink = useInk(false, ASK_INK)')
  })
})

describe('the approval shots’ hook never ships (update-shot.tsx, VITE_UPDATE_SHOT)', () => {
  it('App.tsx imports it only behind the build-time switch, which no build sets', () => {
    const app = read('web/src/App.tsx')
    expect(app).toContain("const UpdateShot = import.meta.env.VITE_UPDATE_SHOT ? lazy(() => import('./v2/update/update-shot')) : null")
    expect(app.match(/update-shot/g)).toHaveLength(2) // the comment's name and the import
    // no other file of the app imports it
    const walk = (d: string): string[] =>
      fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${d}/${e.name}`] : []))
    const users = walk('web/src').filter((f) => f !== 'web/src/App.tsx' && f !== 'web/src/v2/update/update-shot.tsx' && /update-shot['"]/.test(read(f)))
    expect(users).toEqual([])
    // the switch is set by hand for a TEST build only: not in the package's scripts, the vite config or an env file
    expect(read('web/package.json')).not.toContain('VITE_UPDATE_SHOT')
    expect(read('web/vite.config.ts')).not.toContain('VITE_UPDATE_SHOT')
    for (const f of fs.readdirSync(path.join(ROOT, 'web'))) if (/^\.env/.test(f)) expect(read(`web/${f}`)).not.toContain('VITE_UPDATE_SHOT')
  })
  it('the screen’s hour is forced only through the shots’ prop; the app passes none', () => {
    const screen = read('web/src/v2/update/UpdatePrompt.tsx')
    expect(screen).toContain('const light = shotLight ?? lightOf(sky.state)')
    const mount = screen.slice(screen.indexOf('export default function UpdatePrompt'))
    expect(mount).toContain('<UpdateScreen')
    expect(mount).not.toContain('light=')
  })
  it('an archive refuses a TEST build’s App/public', () => {
    const b = read('web/scripts/ios-build.sh')
    expect(b).toContain("grep -rqE 'update-shot\\.json|cal-test\\.json|sky-test\\.json' \"$APP_DIR/App/public/assets\"")
    // and the guard sits in the archive's own checks, before xcodebuild archive
    expect(b.indexOf('update-shot\\.json')).toBeLessThan(b.indexOf(' archive\n'))
  })
})

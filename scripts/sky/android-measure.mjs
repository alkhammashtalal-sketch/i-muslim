// «سماء» v11: the device measurements in the Android emulator, in the installed debug app's own web view (WebView 74 on
// Android 10), over its DevTools socket. Runs web/src/sky-probe.ts there, the same function the iOS simulator's test
// build runs (web/scripts' sky-test.ts), and saves its report and two screenshots per series.
//   node scripts/sky/android-measure.mjs <out dir> <name> <look> <qibla> [--night] [--settle ms] [--runs n]
// Before it: a debug APK of the build under test installed (npm run build:native:android, cap copy android,
// android-build.sh debug), the emulator booted, and ~/.lock-sim held (CLAUDE.md §12).
// Each series: the look and the qibla mark written to the app's storage (Capacitor Preferences, as the settings
// screen writes them) with Riyadh as the chosen city; a fresh launch (force-stop, then the launcher); with --night the
// page's clock moved to 21:30 in Riyadh, as sky-test.ts does in the simulator (a script before the app's own, then a
// reload); then the probe, «ابدأ» pressed by it as a person does.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const ROOT = path.resolve(import.meta.dirname, '../..')
const ADB = path.join(process.env.ANDROID_HOME ?? `${process.env.HOME}/Library/Android/sdk`, 'platform-tools/adb')
const PKG = 'com.alkhammashtalal.imuslim'
const PORT = 9333
const [out, name, look, qibla, ...rest] = process.argv.slice(2)
if (!out || !name || !look || !qibla) throw new Error('android-measure <out dir> <name> <look> <qibla> [--night] [--settle ms] [--runs n]')
const flag = (f, d) => (rest.includes(f) ? rest[rest.indexOf(f) + 1] : d)
const night = rest.includes('--night')
const settle = Number(flag('--settle', 8000))
const runs = Number(flag('--runs', 4))
fs.mkdirSync(out, { recursive: true })

const adb = (...a) => execFileSync(ADB, a, { encoding: 'utf8', maxBuffer: 64 << 20 })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const esbuild = createRequire(path.join(ROOT, 'worker/package.json'))('esbuild')
const probeJs = esbuild.transformSync(fs.readFileSync(path.join(ROOT, 'web/src/sky-probe.ts'), 'utf8'), {
  loader: 'ts',
  format: 'iife',
  globalName: '__SkyProbe',
  target: 'chrome74',
}).code

const SHIFT = `(() => { const at = Date.parse('2026-11-05T21:30:00+03:00'); const Real = Date; const off = at - Real.now();
  class Shifted extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off) } static now() { return Real.now() + off } }
  window.Date = Shifted })()`

async function connect() {
  for (let i = 0; i < 120; i++) {
    const socks = adb('shell', 'cat', '/proc/net/unix').match(/@?webview_devtools_remote_\d+/g) ?? []
    const pid = adb('shell', 'pidof', PKG).trim()
    const sock = socks.map((s) => s.replace(/^@/, '')).find((s) => s.endsWith(`_${pid}`))
    if (sock) {
      try {
        execFileSync(ADB, ['forward', '--remove', `tcp:${PORT}`], { stdio: 'ignore' })
      } catch {}
      adb('forward', `tcp:${PORT}`, `localabstract:${sock}`)
      try {
        const pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()
        const page = pages.find((p) => p.type === 'page' && p.webSocketDebuggerUrl)
        if (page) return cdp(page.webSocketDebuggerUrl)
      } catch {}
    }
    await sleep(500)
  }
  throw new Error('no web view socket')
}

function cdp(url) {
  const ws = new WebSocket(url)
  let id = 0
  const wait = new Map()
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data)
    if (d.id && wait.has(d.id)) (wait.get(d.id)(d), wait.delete(d.id))
  }
  const send = (method, params = {}) =>
    new Promise((res, rej) => {
      const n = ++id
      wait.set(n, (d) => (d.error ? rej(new Error(`${method}: ${d.error.message}`)) : res(d.result)))
      ws.send(JSON.stringify({ id: n, method, params }))
    })
  const evaluate = async (expression, awaitPromise = true) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true })
    if (r.exceptionDetails) throw new Error(`evaluate: ${JSON.stringify(r.exceptionDetails).slice(0, 400)}`)
    return r.result.value
  }
  return new Promise((res, rej) => {
    ws.onopen = () => res({ send, evaluate, close: () => ws.close() })
    ws.onerror = rej
  })
}

const launch = () => {
  adb('shell', 'am', 'force-stop', PKG)
  adb('shell', 'am', 'start', '-W', '-n', `${PKG}/.MainActivity`)
}
const shot = (file) => fs.writeFileSync(file, execFileSync(ADB, ['exec-out', 'screencap', '-p'], { maxBuffer: 64 << 20 }))

// 1. the settings, as the app keeps them
launch()
let c = await connect()
// the app's own first write of its settings comes when it has drawn: only then are they written over
for (let i = 0; i < 240 && !(await c.evaluate("!!document.querySelector('.wl, .dt-nextline, .v2-nav')", false).catch(() => false)); i++) await sleep(250)
await sleep(1500)
const place = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
const settings = { lang: 'ar', content: 'ar', fontSize: 'md', simple: false, ...(look === 'original' ? {} : { look }), ...(qibla === 'B' ? {} : { qibla }) }
const kv = { 'imuslim.settings.v1': JSON.stringify(settings), 'muslim.place.v1': JSON.stringify(place), 'muslim.welcome.v1': '1', 'muslim.journey.v1': JSON.stringify({ v: 1, asked: {}, dismissed: {}, done: { at: '2026-12-01T00:00:00.000Z', how: 'later', kind: 'upgrade' } }) }
await c.evaluate(`(async () => { const P = window.Capacitor.Plugins.Preferences; const kv = ${JSON.stringify(kv)};
  for (const [key, value] of Object.entries(kv)) { await P.set({ key, value }); localStorage.setItem(key, value) } return true })()`)
await sleep(1000)
const back = await c.evaluate(`window.Capacitor.Plugins.Preferences.get({ key: 'imuslim.settings.v1' }).then((r) => r.value)`)
if (back !== kv['imuslim.settings.v1']) throw new Error(`the settings did not stay: ${back}`)
c.close()

// 2. a fresh launch, then the probe
launch()
c = await connect()
if (night) {
  await c.send('Page.enable')
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: SHIFT })
  await c.send('Page.reload', { ignoreCache: false })
  await sleep(1500)
  c.close()
  c = await connect()
}
await c.evaluate(`${probeJs}; window.__probe = []; void __SkyProbe.skyProbe((mark, data) => window.__probe.push({ mark, data }), ${JSON.stringify({ runs, settle })}); true`, false)
const report = []
const seen = new Set()
let memory = null
for (let i = 0; i < 1200 && !seen.has('scrolled'); i++) {
  await sleep(250)
  const marks = (await c.evaluate('window.__probe', false)) ?? []
  for (const m of marks.slice(report.length)) {
    report.push(m)
    seen.add(m.mark)
    if (m.mark === 'top') {
      await sleep(800)
      shot(path.join(out, `${name}-first.png`))
      // memory at the first screen: the app's process and the web view's renderer (its sandboxed process)
      const all = adb('shell', 'dumpsys', 'meminfo')
      const pick = (re) => (all.match(re) ?? [])[1]?.replace(/,/g, '')
      memory = {
        appPssKB: Number(pick(new RegExp(`([\\d,]+)K: ${PKG.replace(/\./g, '\\.')} \\(pid`))),
        rendererPssKB: Number(pick(/([\d,]+)K: com\.google\.android\.webview:sandboxed_process\d+[^\n]*\(pid/)),
      }
    }
    if (m.mark === 'scrolled') shot(path.join(out, `${name}-scrolled.png`))
  }
}
c.close()
fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify({ name, look, qibla, night, settle, runs, memory, report }, null, 1))
const first = report.find((m) => m.mark === 'first')?.data
const sc = report.find((m) => m.mark === 'scroll')?.data
const mo = report.find((m) => m.mark === 'motion')?.data
console.log(
  `${name}: fit ${first?.fit} temp ${JSON.stringify(first?.temp)} next ${first?.next?.y}-${first?.next?.bottom} nav ${first?.navTop} whole ${first?.nextWhole} | p95 ${sc?.p95} over20 ${sc?.over20}/${sc?.frames} | reduce ${mo?.reduce} anims ${mo?.animatedElements} ${JSON.stringify(mo?.animatedNames)} changed ${mo?.canvasesChanged} shown ${JSON.stringify(mo?.shown)} heap ${mo?.jsHeapMB} | mem ${JSON.stringify(memory)}`,
)

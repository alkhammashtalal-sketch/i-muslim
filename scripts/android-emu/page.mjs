// Android's back button on the emulator, step by step (web/src/native/android/back.ts; DELIVERY-1.4 row 5.2): the real
// button (keyevent 4, and once the system's own back gesture), the app's page read over the web view's debugging port
// (a debug build's), and the system's word on what is in front. One case after another, PASS or FAIL for each.
//   node page.mjs back      (ANDROID_HOME, OUT; the app installed)
// And hands for the other rounds of cloud.sh. For the sound: `seed`, the app past its welcome with a place; `listen`, a sura
// opened and its recitation started by a touch. For a notification's tap: `open <link> [#hash]`, the app standing open on a
// page; `at <the page wanted> <what> [what must be in view]`, the page the tap opened; `welcome <what>`, the welcome page
// shown, as at every launch by the icon (CLAUDE.md §8). `walk <language>`: every page of the app, one after another.
// `bars`: the page's place between the phone's bars, whatever is done to them. `typing`: what is drawn while a person types.
// Node alone (24: fetch and WebSocket are built in); nothing to install.
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import zlib from 'node:zlib'
import path from 'node:path'
import { numbers } from './numbers.mjs'
import { icon } from './icon.mjs'

const ADB = path.join(process.env.ANDROID_HOME, 'platform-tools/adb')
const ID = 'com.alkhammashtalal.imuslim'
const OUT = process.env.OUT
const RES = path.join(OUT, 'result.txt')
const say = (s) => (console.log(s), fs.appendFileSync(RES, `${s}\n`))
const adb = (...a) => execFileSync(ADB, a, { encoding: 'utf8', maxBuffer: 256e6, timeout: 90_000 }).replace(/\r/g, '').trim()
const sh = (c) => adb('shell', c)
const quiet = (f, or = '') => { try { return f() } catch { return or } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const shot = (name) => fs.writeFileSync(path.join(OUT, `${name}.png`), execFileSync(ADB, ['exec-out', 'screencap', '-p'], { maxBuffer: 256e6, timeout: 60_000 }))
const pid = () => quiet(() => sh(`pidof ${ID}`)).split(' ')[0]
/** Is the app in front, by the system's own word? */
const front = () => /(?:topResumedActivity|mResumedActivity)[^\n]*com\.alkhammashtalal\.imuslim/.test(sh('dumpsys activity activities'))

// ---- the page, over the web view's debugging port
let ws = null
let n = 0
const waiting = new Map()
/** What the page's code threw and nothing caught, since it was last emptied (`walk`). */
const thrown = []
/** Every wait here has its own end: a port that takes the connection and never answers would hold the round for hours. */
async function attach() {
  quiet(() => ws?.close())
  for (const end = Date.now() + 90_000; Date.now() < end; await sleep(500)) {
    const p = pid()
    if (!p) continue
    quiet(() => adb('forward', 'tcp:9223', `localabstract:webview_devtools_remote_${p}`))
    const list = await fetch('http://127.0.0.1:9223/json', { signal: AbortSignal.timeout(5000) }).then((r) => r.json()).catch(() => [])
    const t = list.find((x) => x.type === 'page' && x.webSocketDebuggerUrl)
    if (!t) continue
    ws = new WebSocket(t.webSocketDebuggerUrl)
    const open = await Promise.race([new Promise((r) => ((ws.onopen = () => r(true)), (ws.onerror = () => r(false)))), sleep(5000).then(() => false)])
    if (!open) continue
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data)
      if (d.method === 'Runtime.exceptionThrown') thrown.push(((d.params.exceptionDetails.exception || {}).description || d.params.exceptionDetails.text || '').split('\n').slice(0, 2).join(' | ').slice(0, 260))
      const w = waiting.get(d.id)
      if (w) (waiting.delete(d.id), d.error ? w[1](new Error(d.error.message)) : w[0](d.result))
    }
    return
  }
  throw new Error('the web view did not answer on its debugging port')
}
const cdp = (method, params = {}) =>
  Promise.race([
    new Promise((ok, no) => (waiting.set(++n, [ok, no]), ws.send(JSON.stringify({ id: n, method, params })))),
    sleep(30_000).then(() => Promise.reject(new Error(`${method}: no answer in 30 s`))),
  ])
async function js(code) {
  const r = await cdp('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
  return r.result.value
}
async function until(what, code, ms = 30_000) {
  const end = Date.now() + ms
  for (;;) {
    if (await js(`!!(${code})`).catch(() => false)) return
    if (Date.now() > end) throw new Error(`${what}: not in ${ms / 1000} s`)
    await sleep(300)
  }
}
/** Where the app is: its address, the open sheets, the layers over the page, an answer. */
const where = async () =>
  JSON.parse(await js(`JSON.stringify({ at: location.pathname + location.hash, sheets: document.querySelectorAll('dialog[open]').length, over: document.querySelectorAll('[data-back]').length, answer: !!document.querySelector('.shell[data-answer]') })`))
const tap = (sel) => js(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.getClientRects().length); if (!e) throw new Error('not on the page: ' + ${JSON.stringify(sel)}); e.click() })()`)
/** As the app's own goTo() does (App.tsx): «عن التطبيق» left first, whose mark in the address tells no one when it goes
 *  (the walk of 25 Dec 2026 stood on that page to its end); then an entry in the history, and the page told. */
const go = (to) => js(`(() => { if (location.hash) { history.replaceState(null, '', location.pathname + location.search); dispatchEvent(new HashChangeEvent('hashchange')) } history.pushState(null, '', ${JSON.stringify(to)}); dispatchEvent(new PopStateEvent('popstate')) })()`)
/** A finger on a thing of the page: brought under it, at rest there (the same place twice, and the thing itself what lies at
 *  its middle; a page that still moves after it is brought back to it), then pressed. The web view passes over a page nobody
 *  touched when it is asked whether there is one to go back to (`canGoBack`), and back.ts then goes home: a page reached by
 *  `go` alone is not one a person was on (the sura's back of 25 Dec 2026, on Android 14, 15 and 16 alike). */
async function press(what, thing, ms = 45_000) {
  await until(what, thing, 60_000)
  const place = `(() => { const e = ${thing}; if (!e) return ''; const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, t = document.elementFromPoint(x, y); if (t && e.contains(t)) return JSON.stringify({ x, y }); e.scrollIntoView({ block: 'center' }); return '' })()`
  let p = null
  for (let end = Date.now() + ms, was = ''; Date.now() < end && !p; ) {
    await sleep(600)
    const now = await js(place)
    if (now && now === was) p = JSON.parse(now)
    was = now
  }
  if (!p) throw new Error(`${what} did not come to rest under the finger in ${ms / 1000} s`)
  // what the page itself heard is kept: on a machine that draws a frame in seconds the finger's going up comes long after its
  // coming down, and the web view takes that for a long press, not a tap (Android 10, 27 December: both buttons of the first
  // opening's page pressed, no click in the page, and nothing asked of the phone). Pressed again as a person would, and said.
  await js(`(() => { const e = ${thing}; const h = (window.__heard = []); for (const k of ['touchstart', 'touchend', 'touchcancel', 'contextmenu', 'click']) document.addEventListener(k, (v) => (e.contains(v.target) || v.target.contains(e)) && h.push(k), { capture: true, once: true }) })()`)
  let byPhone = false
  for (let n = 1; ; n++) {
    // Chrome 74's web view (Android 10) lets nothing of a touch given through its debugging port reach the page (as the keyboard's
    // round found on 25 December): the phone's own finger then, on the same place
    if (byPhone) {
      const w = JSON.parse(await js(`JSON.stringify({ up: window.screenY, d: devicePixelRatio })`))
      sh(`input tap ${Math.round(p.x * w.d)} ${Math.round((p.y + (w.up || 24)) * w.d)}`)
    } else await Promise.all([cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }), cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })])
    let heard = []
    for (let end = Date.now() + 8000; Date.now() < end && !heard.includes('click'); await sleep(250)) heard = JSON.parse(await js(`JSON.stringify(window.__heard || ['click'])`).catch(() => '[]'))
    if (heard.includes('click')) return n > 1 && say(`   ${what}: pressed ${n} times before the page took it for a tap${byPhone ? ', the last by the phone’s own finger' : ''}`)
    byPhone = !heard.length
    if (n === 4) throw new Error(`${what}: pressed ${n} times, and the page heard ${heard.join(', ') || 'nothing'}`)
  }
}

const SETTINGS = (extra) => ({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false, ...extra })
const PLACE = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
/** The app closed, its kept choices as a user who has been through the welcome would have (Preferences' own file). */
function seed(settings = {}, { told = true, place = PLACE, more = {} } = {}) {
  sh(`am force-stop ${ID}`)
  // past the welcome, and past what the first opening tells is newly on, which covers the home (v2/journey; 1.4.0)
  const keys = { 'muslim.welcome.v1': '1', 'muslim.journey.v1': JSON.stringify({ v: 1, asked: {}, dismissed: {}, done: { at: '2026-12-01T00:00:00.000Z', how: 'later', kind: 'upgrade' } }), 'muslim.place.v1': JSON.stringify(PLACE), 'imuslim.settings.v1': JSON.stringify(SETTINGS(settings)), 'storage.moved.v1': '{"at":"2026-12-24","n":0}', ...more }
  // `told` false: a phone of 1.3.5 on the day it is updated, which has never seen that page
  if (!told) delete keys['muslim.journey.v1']
  if (place) keys['muslim.place.v1'] = JSON.stringify(place)
  else delete keys['muslim.place.v1']
  const x = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
  const f = path.join(OUT, 'CapacitorStorage.xml')
  fs.writeFileSync(f, `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n${Object.entries(keys).map(([k, v]) => `<string name="${x(k)}">${x(v)}</string>`).join('\n')}\n</map>\n`)
  const uid = sh(`stat -c %u /data/data/${ID}`)
  sh(`mkdir -p /data/data/${ID}/shared_prefs`)
  adb('push', f, `/data/data/${ID}/shared_prefs/CapacitorStorage.xml`)
  sh(`chown -R ${uid}:${uid} /data/data/${ID}/shared_prefs && restorecon -R /data/data/${ID}/shared_prefs`)
  // the folder's own label: after the app was taken off and put on again, restorecon still gave the file the label of the app before it,
  // and the phone let the new one neither read nor write what it keeps (Android 14, run 52101822838)
  // (a label seen to be one alone: Android 10's stat has none to give, and the empty word shut the app out of its own files, run 52103748218)
  const label = quiet(() => sh(`ls -dZ /data/data/${ID}`)).match(/\bu:object_r:\w*app_data_file:s0[\w:,]*/)
  if (label) quiet(() => sh(`chcon -R ${label[0]} /data/data/${ID}/shared_prefs`))
}
async function start(link, { welcome = false } = {}) {
  // the app's one activity by its own name, which a build may have made another than its icon's entry (AndroidManifest.xml, .AppActivity):
  // the entry may be off
  const own = quiet(() => sh(`dumpsys package ${ID} | grep -c 'imuslim/.AppActivity'`), '0').trim() !== '0' ? 'AppActivity' : 'MainActivity'
  const open = () => sh(link ? `am start -W -a android.intent.action.VIEW -d '${link}' -n ${ID}/.${own}` : `am start -W -n ${ID}/.${own}`)
  open()
  try {
    await attach()
  } catch (e) {
    // the phone itself may end the app: Google's services bring themselves up to date in the first minutes of a new phone, and
    // every app that reads its fonts goes down with them (Android 14, 27 December: «depends on provider … FontsProvider in dying
    // proc com.google.android.gms.persist»). Opened again then, once, and said; any other end of it is the app's own
    const by = quiet(() => sh(`logcat -d -s ActivityManager:I | grep 'Killing .*${ID}/' | grep 'depends on provider' | tail -1`), '').trim()
    if (pid() || !by) throw e
    say(`   the phone ended the app as it opened, and it is opened again: ${by.slice(by.indexOf('Killing'))}`)
    open()
    await attach()
  }
  await until('the app drawn', `document.querySelector('.shell') && document.readyState === 'complete'`, 60_000)
  // the phone's own part of the app is a file of its own, read after the page is drawn; the back button is heard from it on
  // (NativeDevice.tsx). On these slow machines that is seconds after the first picture
  const since = Date.now()
  await until('the phone’s own part of the app', `performance.getEntriesByType('resource').some((e) => /NativeDevice-[\\w-]+\\.js/.test(e.name))`, 180_000)
  if (Date.now() - since > 5000) say(`   the phone’s own part of the app came ${Math.round((Date.now() - since) / 1000)} s after its first picture`)
  await sleep(2500)
  if (!welcome) await enter()
  await drawn()
}
/** The app draws at its own pace: two frames asked for and given within half a second, three times running. These machines have no
 *  graphics card, and the first pictures of a page take 9 to 17 seconds each (Android 17, runs 51688000684 and 52053458761, the
 *  code of 24 and 27 December alike); a press in that time is dropped by the phone itself after 5 seconds («Input dispatching timed
 *  out»), which says nothing of the button. What the wait was is said when it is long. */
async function drawn() {
  const from = Date.now()
  for (let good = 0; good < 3; ) {
    const t = Date.now()
    // one question to the page ends by itself after 30 seconds, and a first picture painted by the processor can take longer
    // (Android 14, run 52062539484): that is a slow picture, not an end of the wait, which has its own
    const told = await js(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))`).catch((e) => (/no answer in/.test(e.message) ? 0 : Promise.reject(e)))
    good = told && Date.now() - t < 500 ? good + 1 : 0
    if (Date.now() - from > 180_000) throw new Error('the app never drew two frames within half a second')
    await sleep(300)
  }
  if (Date.now() - from > 5000) say(`   the first pictures took ${Math.round((Date.now() - from) / 1000)} s to draw`)
}
/** The welcome stands over the app at every launch by its icon (CLAUDE.md §8), and the back button there leaves the app, as
 *  back.ts says. The app is entered as a person enters it, by «ابدأ»: the round of 25 Dec 2026 went on under the welcome and
 *  took its back for the pages' (eight steps, on Android 14 and 16 alike). */
async function enter() {
  if (!(await js(`[...document.querySelectorAll('[data-testid=welcome]')].some((e) => e.getClientRects().length)`))) return
  await until('«ابدأ»', `document.querySelector('[data-testid=welcome-start]')`)
  await sleep(1000)
  await tap('[data-testid=welcome-start]')
  await until('the welcome gone', `!document.querySelector('[data-testid=welcome]')`)
  await sleep(2000)
}
const back = async () => void sh('input keyevent 4')

/** The web view's own warning that the layers of what it shows pass its drawing memory («some content may not draw»): seen on
 *  25 Dec 2026 with the settings over the home page, a band of them blank on Android 16 half a minute later. */
const shortOf = () => Number(quiet(() => sh(`logcat -d -s chromium:E | grep -c 'tile memory limits exceeded'`), '0')) || 0

let bad = 0
/** One step: the back button once, then what is expected, waited for (these machines draw slowly) and still so a second
 *  later. `want.front` false: in the background, its process alive. `times`: how often the finger tries, for the system's
 *  own gesture, which it may not take from a machine this slow; it is made again only while nothing at all has moved. */
async function step(name, want, how = back, times = 1) {
  const was = pid()
  const read = async () => (want.front === false ? { front: front(), alive: pid() === was && !!was } : front() ? { front: true, ...(await where()) } : { front: false })
  const as = (got) => (want.front === false ? got.front === false && got.alive : got.front === true && Object.entries(want).every(([k, v]) => got[k] === v))
  const before = JSON.stringify(await read())
  let got
  let ok = false
  let made = 0
  while (!ok && made < times && (!made || JSON.stringify(got) === before)) {
    made++
    await how()
    for (const end = Date.now() + 10_000; Date.now() < end && !ok; ) {
      await sleep(700)
      got = await read()
      if (!as(got)) continue
      await sleep(1200)
      got = await read()
      ok = as(got)
    }
  }
  if (!ok) (bad++, quiet(() => shot(`fail-${name.replace(/[^\w]+/g, '-')}`)))
  say(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` wanted ${JSON.stringify(want)}`} ${JSON.stringify(got)}${made > 1 ? ` (the gesture made ${made} times)` : ''}`)
}
async function scene(title, f) {
  say(`== ${title}`)
  try {
    await f()
  } catch (e) {
    bad++
    quiet(() => shot(`stopped-${title.replace(/[^\w]+/g, '-')}`))
    say(`FAIL ${title}: stopped, ${e.message.split('\n')[0]}`)
  }
}

/** What the phone itself asks, answered as a person who allows it: its own dialog's button by its name, and on a page of its settings
 *  the switch, then the back button to the app. One answer a call; what it did, or nothing where the app is in front. */
function allow() {
  const top = quiet(() => sh('dumpsys activity activities')).match(/(?:topResumedActivity|mResumedActivity)[^\n]*? ([\w.]+)\/([\w.$]+)/)
  if (!top || top[1] === ID) return ''
  quiet(() => sh('uiautomator dump /sdcard/u.xml'))
  const xml = quiet(() => sh('cat /sdcard/u.xml'))
  const at = (re) => {
    const m = [...xml.matchAll(/<node [^>]*>/g)].map((x) => x[0]).find((x) => re.test(x))
    const b = m?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)
    return b && `${(+b[1] + +b[3]) >> 1} ${(+b[2] + +b[4]) >> 1}`
  }
  const yes = at(/resource-id="[^"]*permission_allow(_foreground_only|_one_time)?_button"/)
  if (yes) return (sh(`input tap ${yes}`), `allowed in ${top[1]}`)
  const off = at(/checkable="true" checked="false"/)
  if (off && /settings/.test(top[1])) return (sh(`input tap ${off}`), execFileSync('sleep', ['2']), sh('input keyevent 4'), `turned on in ${top[2]}`)
  return (sh('input keyevent 4'), `back from ${top[1]}/${top[2]}`)
}
/** «جديد: يعمل من أول فتح» (v2/journey, 1.4.0), the page every updated phone sees once after «ابدأ»: what it holds here, the back
 *  button over it, «لاحقًا» and «موافق» to their ends, and that it does not come again. */
async function journey() {
  const J = `document.querySelector('[data-testid=journey]')`
  const read = async () => JSON.parse(await js(`JSON.stringify((() => { const e = ${J}; if (!e) return { up: false }; const rows = (id) => [...(e.querySelector('[data-testid=' + id + ']') || { children: [] }).children].map((x) => x.innerText.split('\\n')[0]); return { up: true, kind: e.dataset.kind, light: e.dataset.light, on: rows('journey-on'), perms: rows('journey-perms'), wide: e.scrollWidth - e.clientWidth, long: e.scrollHeight - e.clientHeight } })())`))
  const kept = async (k) => JSON.parse(await js(`localStorage.getItem(${JSON.stringify(k)})`) ?? 'null')
  const is = (ok, name, more = '') => (ok || bad++, say(`${ok ? 'PASS' : 'FAIL'} ${name}${more && `: ${more}`}`))
  const alarms = () => Number(quiet(() => sh(`dumpsys alarm | grep -c '${ID}'`), '0')) || 0
  const come = async (name, kind) => {
    await until('the page after «ابدأ»', J, 60_000)
    await sleep(2500)
    const p = await read()
    is(p.kind === kind && p.on.length === 4 && p.wide <= 0, `${name}: the page is up, as ${kind}`, JSON.stringify(p))
    shot(`${name}-top`)
    // what moves is the part inside it (.jr-sc) since 27 December, the page itself before
    await js(`(${J}.querySelector('.jr-sc') || ${J}).scrollTop = 1e6`)
    await sleep(1200)
    shot(`${name}-foot`)
    const foot = JSON.parse(await js(`JSON.stringify([...${J}.querySelectorAll('[data-testid=journey-start], [data-testid=journey-later]')].map((e) => { const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { h: Math.round(r.height), end: Math.round(innerHeight - r.bottom), under: !!t && e.contains(t) } }))`))
    is(foot.length === 2 && foot.every((b) => b.h >= 44 && b.end >= 0 && b.under), `${name}: both buttons whole and under the finger at its foot`, JSON.stringify(foot))
  }
  await scene('an update, «لاحقًا»', async () => {
    seed({}, { told: false })
    await start()
    await come('update', 'upgrade')
    await step('the back button over it: to the background, kept alive', { front: false })
    await start(undefined, { welcome: true })
    is((await read()).up, 'back in the app, the page is still up')
    await press('«لاحقًا»', `document.querySelector('[data-testid=journey-later]')`)
    await until('the page closed', `!${J}`, 60_000)
    await sleep(3000)
    shot('update-after')
    // on web views 124 and 133 the paper under the belt showed the top of the home a second time (27 December): does it pass by
    // itself, does it pass when the page is moved, and does the page's own picture hold it
    await sleep(8000)
    shot('update-after-8s')
    const own = await cdp('Page.captureScreenshot', { format: 'png' }).catch((e) => say(`   no picture of the page's own (${e.message})`))
    if (own?.data) fs.writeFileSync(path.join(OUT, 'update-after-own.png'), Buffer.from(own.data, 'base64'))
    for (const [from, to] of [[600, 250], [250, 620]]) {
      await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: from }] })
      for (let i = 1; i <= 8; i++) (await cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: from + ((to - from) * i) / 8 }] }), await sleep(40))
      await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await sleep(2500)
    }
    shot('update-after-moved')
    is((await js(HERO)) >= 300, 'the home behind it is whole, its top too', `${await js(HERO)} high`)
    is((await js(TURNED)) === '[]', 'every number’s digits in their order', await js(TURNED))
    const done = (await kept('muslim.journey.v1'))?.done
    is(done?.how === 'later' && done?.kind === 'upgrade', 'told once, kept', JSON.stringify(done))
    say(`   the phone holds ${alarms()} lines of alarms for the app after it`)
    await step('the home page then: out', { front: false })
    sh(`am force-stop ${ID}`)
    await start()
    await sleep(4000)
    is(!(await read()).up, 'opened again: it does not come again')
  })
  await scene('a new install, «موافق»', async () => {
    sh(`pm clear ${ID}`)
    // nothing allowed yet, as on a phone it was just put on (the round installs it with all of it allowed)
    for (const k of ['POST_NOTIFICATIONS', 'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION']) quiet(() => sh(`pm revoke ${ID} android.permission.${k}`))
    adb('emu', 'geo', 'fix', String(PLACE.lng), String(PLACE.lat))
    await start(undefined, { welcome: true })
    shot('fresh-welcome')
    await enter()
    await come('fresh', 'fresh')
    await press('«موافق، ابدأ»', `document.querySelector('[data-testid=journey-start]')`)
    const did = []
    for (const end = Date.now() + 240_000; Date.now() < end; await sleep(2500)) {
      const a = allow()
      if (a) {
        did.push(a)
        quiet(() => shot(`fresh-asked-${did.length}`))
      } else if (!(await read().catch(() => ({ up: true }))).up) break
    }
    say(`   what the phone asked: ${did.join('; ') || 'nothing'}`)
    is(!(await read()).up && front(), 'every request answered, the page closes by itself on the app')
    await sleep(4000)
    shot('fresh-after')
    is((await js(HERO)) >= 300, 'the home behind it is whole, its top too', `${await js(HERO)} high`)
    is((await kept('muslim.journey.v1'))?.done?.how === 'start', 'told once, kept', JSON.stringify(await kept('muslim.journey.v1')))
    say(`   the place: ${JSON.stringify(await kept('muslim.place.v1'))}; the bells: ${JSON.stringify((await kept('muslim.push.v1'))?.bells ?? null)}; the phone holds ${alarms()} lines of alarms for the app`)
  })
}
async function backButton() {
  const premium = process.env.RELEASE_FLAGS === 'premium'
  seed()
  await scene('the home page', async () => {
    await start(undefined, { welcome: true })
    shot('welcome')
    await step('the welcome: to the background, kept alive', { front: false })
    await start()
    shot('home')
    await step('home: to the background, kept alive', { front: false })
    await start()
    await step('home, come back to and back again', { front: false })
  })
  await scene('the Quran', async () => {
    await start()
    await press('«المكتبة» in the bar', `document.querySelector('.v2-nav a[href="/quran"]')`)
    // by its link alone: «حبر», the premium build's own style, draws the list's rows with other names (theme/library/IndexInk.tsx)
    await press('the sura in the list', `[...document.querySelectorAll('a[href$="/quran/36"]')].find((e) => e.getClientRects().length)`)
    await until('the sura', `document.querySelector('button.ayah-num')`, 60_000)
    await tap('button.ayah-num')
    await until('the ayah’s sheet', `document.querySelector('dialog[open]')`)
    shot('ayah-sheet')
    await step('an ayah’s sheet closes, the sura stays', { sheets: 0, front: true })
    const at = (await where()).at
    say(`   the sura is at ${at}`)
    await step('the sura: to the list', { at: '/quran' })
    await step('the list: to the home page', { at: '/' })
    await step('and out', { front: false })
  })
  await scene('«حول»', async () => {
    await start()
    await go('/quran')
    await js(`location.hash = 'about'`)
    await sleep(1000)
    await step('«حول» over the library closes', { at: '/quran' })
    await step('the library: home', { at: '/' })
  })
  await scene('an answer', async () => {
    seed()
    await start()
    await go('/ask')
    await until('the question’s field', `[...document.querySelectorAll('textarea#q')].some((e) => e.getClientRects().length)`)
    await js(`(() => { const e = [...document.querySelectorAll('textarea#q')].find((x) => x.getClientRects().length); e.focus(); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(e, 'ما أركان الإسلام؟'); e.dispatchEvent(new Event('input', { bubbles: true })) })()`)
    await sleep(800)
    await tap('.send')
    await until('the answer’s mark', `document.querySelector('.shell[data-answer]')`, 60_000)
    await sleep(4000)
    shot('answer')
    // the keyboard, if it is up, takes the first back for itself, as in every app
    if (/mInputShown=true/.test(sh('dumpsys input_method'))) (say('   the keyboard is up: its own back first'), await back(), await sleep(1500))
    await step('an answer is cleared, the app stays', { answer: false, front: true })
    await step('then the home page', { at: '/' })
    await step('and out', { front: false })
  })
  await scene('a link from outside', async () => {
    seed()
    await start('imuslim://today/ramadan')
    await until('the Ramadan page', `location.pathname === '/today/ramadan'`)
    await step('a page the app was opened on: the home page', { at: '/' })
    await step('and out', { front: false })
  })
  await scene('the sky opened whole', async () => {
    seed({ look: 'viewer' })
    await start()
    await until('the sky’s own button', `document.querySelector('[data-testid=sky-open-whole]')`, 60_000)
    await tap('[data-testid=sky-open-whole]')
    await until('the whole sky', `document.querySelector('[data-testid=sky-whole]')`)
    await sleep(2500)
    shot('sky-whole')
    await step('the whole sky closes, the app stays', { over: 0, at: '/', front: true })
    await step('and out', { front: false })
  })
  await scene('the builder of the look', async () => {
    seed()
    await start()
    await tap('[data-testid=mihrab-settings]')
    // the entry of the settings as they are, or of the premium ones
    await until('the builder’s entry', `document.querySelector('[data-testid=build-start], [data-testid=sp-build]')`)
    await sleep(1500)
    shot('settings')
    await tap('[data-testid=build-start], [data-testid=sp-build]')
    await until('the builder', `document.querySelector('[data-testid=builder]')`)
    await sleep(1500)
    shot('builder')
    await step('the builder closes, the app stays', { over: 0, front: true })
  })
  if (premium)
    await scene('the tasbih’s focus', async () => {
      seed()
      await start('imuslim://today/tasbih')
      await until('the focus button', `document.querySelector('[data-testid=tasbih-focus-open]:not(:disabled)')`)
      await tap('[data-testid=tasbih-focus-open]')
      await until('the focus', `document.querySelector('[data-testid=tasbih-focus]')`)
      shot('tasbih-focus')
      await step('the focus closes, the tasbih stays', { over: 0, at: '/today/tasbih' })
      await step('then the home page', { at: '/' })
    })
  await scene('the system’s back gesture', async () => {
    seed()
    sh('cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.gestural')
    for (let i = 0; i < 20 && sh('settings get secure navigation_mode') !== '2'; i++) await sleep(1000)
    await sleep(6000)
    say(`   the system's navigation: ${sh('settings get secure navigation_mode')} (2: gestures)`)
    await start()
    await go('/quran')
    await sleep(1000)
    const [, w, h] = sh('wm size').match(/(\d+)x(\d+)/)
    // `input` sends the next move only when the app is done with the one before; where a picture takes 0.7 s to draw (Android 10 on
    // 27 December) the first move came after the 250 ms the system gives a finger to leave the edge, and it was no gesture. So every
    // second time the finger is the emulator's own screen's, which waits for nobody.
    let nth = 0
    const swipe = async () => {
      const y = Math.round(h / 2)
      if (nth++ % 2 === 0) return void sh(`input swipe 2 ${y} ${Math.round(w / 2)} ${y} 220`)
      for (const x of [2, 60, 160, 280, 400, 520]) adb('emu', 'event', 'mouse', String(x), String(y), '0', '1')
      adb('emu', 'event', 'mouse', '520', String(y), '0', '0')
    }
    await step('from the edge: the page before', { at: '/' }, swipe, 6)
    nth = 0
    await step('from the edge on the home page: out', { front: false }, swipe, 6)
  })
  const crash = quiet(() => sh('logcat -d -b crash')).split('\n').filter((l) => /FATAL|imuslim/.test(l))
  if (crash.length) (bad++, say(`FAIL the app crashed: ${crash.slice(0, 6).join(' | ')}`))
  else say('PASS no crash in the log')
}

async function listen() {
  await start('imuslim://quran/36')
  const button = `[...document.querySelectorAll('button')].find((b) => b.getClientRects().length && /^(استمع|Listen)/.test((b.innerText || b.getAttribute('aria-label') || '').trim()))`
  // The sura settles in its place first: a press sent while it still moved landed on an ayah and opened its sheet, and a
  // button brought once under the finger had gone from it again (25 Dec 2026, Android 14, 15 and 16).
  await press('the button «استمع»', button)
  await sleep(6000)
  shot(`listen-${Date.now()}`)
}

// ---- every page of the app (DELIVERY-1.4 row 5.8: the oldest web view it serves, Android 10's Chrome 74, and a later one)
/** The pages by the app's own links (web/src/quran/route.ts, web/src/v2/daily/TodayView.tsx). «/today/mosques» goes home
 *  on Android, by design (native/android/maps.ts). A page reached by a touch has the touch's own selector last. After «|»: the
 *  page the app gives instead, where it has that one switched off (the words and the tajweed lesson in the store's build), or
 *  its text is another page's (the situations are a part of the adhkar; a mushaf's page with no print on the phone opens its
 *  sura there, as a place left: Quran.tsx SuraFromPage, with no ayah in the address since 25 December). «=»: this build may show the page before it again («اسأل» with no question asked is the home in «مزخرف»; the cloud's has no Riyad, and both its pages say so). */
const WALK = `home / ; settings / [data-testid=mihrab-settings] ; voice / .voice-toggle ; ask /ask = ; about /#about ; language /language ; sources /sources
  translations /today/translations ; quran /quran ; sura /quran/36 ; sura-short /quran/112 ; ayah /quran/2/255 ; mushaf /quran/page/50|/quran/3
  saved /quran/saved ; ward /quran/ward ; reciters /quran/reciters ; downloads /quran/downloads ; display /quran/display
  search /quran/search ; hifz /quran/hifz ; books /books ; usul /book/usul ; tawhid /book/tawhid ; hadith /hadith/4196
  mawaqif /mawaqif|/today/adhkar ; graves /mawaqif/graves ; adhkar /today/adhkar ; tasbih /today/tasbih ; names /today/names ; words /today/words|/
  times /today/times ; month /today/month ; qibla /today/qibla ; calendar /today/calendar ; goals /today/goals ; name /today/name/5
  salaf /today/salaf/1 ; qudsi /today/qudsi/1 ; friday /today/reminder/friday ; ramadan /today/ramadan ; prayer /today/lesson/prayer
  wudu /today/lesson/wudu ; hajj /today/lesson/hajj ; tajweed /today/lesson/tajweed|/ ; wird /today/wird ; five /today/wirdfive
  selftest /today/selftest ; forty /today/forty ; riyad /today/riyad ; riyad-bab /today/riyad/1 = ; newmuslim /today/newmuslim
  shahada /today/newmuslim/shahada ; salah /start/salah ; islam /start/islam`
  .split(/[;\n]/).map((l) => l.trim().split(/\s+/)).filter((l) => l.length > 1)
/** What stands on the page, in words Chrome 74 reads: its letters on the screen, what runs past the phone's side, and the
 *  box of every piece from its top (walk-cmp.mjs sets two phones' boxes side by side). */
const STANDS = `(() => {
  const W = innerWidth, H = innerHeight, top = [...document.querySelectorAll('dialog[open]')].pop() || document.querySelector('.shell') || document.body
  const name = (e) => e.tagName.toLowerCase() + (e.getAttribute('class') || '').trim().split(/\\s+/).filter(Boolean).slice(0, 2).map((c) => '.' + c).join('')
  const nth = (e) => { let n = 0; for (let x = e.previousElementSibling; x; x = x.previousElementSibling) if (name(x) === name(e)) n++; return n ? ':' + n : '' }
  const boxes = {}, wide = []
  let letters = 0, count = 0
  const see = (e, way, scrolls) => {
    const s = getComputedStyle(e)
    if (s.display === 'none' || s.visibility === 'hidden') return
    const r = e.getBoundingClientRect(), here = way + '>' + name(e) + nth(e)
    if (r.width > 0 && r.height > 0 && r.top < H * 2.5 && r.bottom > -H) {
      if (count++ < 2500) boxes[here.slice(-180)] = [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 10) / 10)
      if (r.top < H && r.bottom > 0) for (const t of e.childNodes) if (t.nodeType === 3) letters += t.data.trim().length
      if (!scrolls && s.position !== 'absolute' && (r.right > W + 1.5 || r.left < -1.5)) wide.push(name(e) + ' ' + Math.round(r.left) + '…' + Math.round(r.right))
    }
    if (e.tagName === 'svg' || e.tagName === 'SVG' || e.tagName === 'CANVAS') return
    const on = scrolls || s.overflowX === 'auto' || s.overflowX === 'scroll' || s.overflowX === 'hidden'
    for (const c of e.children) see(c, here, on)
  }
  see(top, '', false)
  const long = [document.scrollingElement, ...document.querySelectorAll('.dt-screen, .thread, .shell, main')].filter((e) => e && e.scrollWidth > e.clientWidth + 1 && !/auto|scroll/.test(getComputedStyle(e).overflowX)).map((e) => name(e) + ' ' + e.scrollWidth + ' of ' + e.clientWidth)
  return JSON.stringify({ at: location.pathname + location.hash, W, H, letters, wide: wide.slice(0, 6), long, boxes })
})()`
/** Boxes given a height that came to nothing with something in them: a height the web view could not work out. On Android 10 the
 *  home's whole top (the arch, the date, «مسلم», the two buttons) was gone this way, its height a calc() with a variable of max(),
 *  and the round of 25 December passed the page: it read letters, and there were enough of them below. */
const FLAT = `JSON.stringify([...document.querySelectorAll('main [style*="height"], .shell [style*="height"], [data-testid=mihrab-hero-box]')].filter((e) => { const h = e.style.height; return h && !/^0(px)?$/.test(h) && e.childElementCount && e.getBoundingClientRect().height < 1 && getComputedStyle(e).display !== 'none' && e.parentElement.getClientRects().length }).map((e) => (e.dataset.testid || e.className || e.tagName) + ' (' + e.style.height + ')').slice(0, 4))`
/** The home as it stands: its top is there, and as high as an arch is. */
const HERO = `(() => { const e = document.querySelector('[data-testid=mihrab-hero-box]'); return e ? Math.round(e.getBoundingClientRect().height) : -1 })()`
/** Numbers whose digits stand in the wrong order: the home of Android 10 said «القبلة ٤٤٢°» for ٢٤٤° (27 December), and no check read the
 *  digits by their places. The first two digits or Latin letters side by side in a text, the second to the right of the first, in every script
 *  (its English page of the day's portion said «morF … ot …», and had passed). An ayah's number in the Complex's face is one drawing with its
 *  ring: on the web views that turn its digits it must stand in the cure (quran/whole-number.ts), and `numbers` reads it by its ink. */
const TURNED = `JSON.stringify((() => { const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n, seen = 0; const r = document.createRange(); while ((n = w.nextNode()) && seen < 600) { const t = n.data, m = /[0-9A-Za-z\u0660-\u0669\u06f0-\u06f9]{2,}/.exec(t); if (!m || !n.parentElement || !n.parentElement.getClientRects().length) continue; seen++; const st = getComputedStyle(n.parentElement); if (/^.?KFGQPC Hafs/.test(st.fontFamily) && Number((/Chrome\\/(\\d+)/.exec(navigator.userAgent) || [])[1]) < 99) { if (st.unicodeBidi !== 'bidi-override') out.push(t.trim().slice(0, 40) + ' uncured'); continue } const at = (i) => (r.setStart(n, i), r.setEnd(n, i + 1), r.getBoundingClientRect()); const a = at(m.index), b = at(m.index + 1); if (a.width && b.width && Math.abs(a.top - b.top) < 3 && b.left < a.left - 0.5) out.push(t.trim().slice(0, 40)) } return out.slice(0, 4) })())`
/** The reader's bar at its foot, where the page has one: in the screen (it stood under it on Android 10: its place a max() with an env()). */
const BAR = `(() => { const e = document.querySelector('.rdr-foot'); if (!e || getComputedStyle(e).display === 'none') return ''; const b = e.getBoundingClientRect(); return b.height > 0 && b.bottom <= innerHeight + 7 && b.top < innerHeight - 20 ? '' : 'from ' + Math.round(b.top) + ' to ' + Math.round(b.bottom) + ' of ' + innerHeight })()`
/** What stands out of its frame (a bordered or a rounded box of its own ground, that nothing scrolls or cuts), and what has lost the gap its
 *  row gives it (framed.js, in words Chrome 74 reads). On Android 10 the sura's name stood 36 points out of the frame of its ayah, and
 *  «صحيح» lay against «متفق عليه» (27 December): the walk of that morning passed both, and the pictures showed them. */
const FRAMED = `JSON.stringify(${fs.readFileSync(new URL('framed.js', import.meta.url), 'utf8').trim()})`
/** The page's own scroller moved by that much: the tallest there is. */
const DOWN = (y) => `(() => { const s = [document.scrollingElement, ...document.querySelectorAll('*')].filter((e) => e && e.scrollHeight > e.clientHeight + 40 && (e === document.scrollingElement || /auto|scroll/.test(getComputedStyle(e).overflowY))).sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth || b.scrollHeight - a.scrollHeight)[0]; if (!s) return 0; const was = s.scrollTop; s.scrollTop = was + ${y}; return s.scrollTop - was })()`
const picture = async (name) => {
  const r = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 72 }).catch(() => null)
  if (r) fs.writeFileSync(path.join(OUT, `${name}.jpg`), Buffer.from(r.data, 'base64'))
  else quiet(() => shot(name))
}
async function walk(lang) {
  const file = path.join(OUT, `walk-${lang}.json`)
  const all = { lang, agent: '', pages: {} }
  seed({ lang, content: lang })
  await start('imuslim://quran')
  await cdp('Runtime.enable')
  all.agent = await js('navigator.userAgent')
  say(`== every page in «${lang}», ${(all.agent.match(/Android \d+/) || [''])[0]}, web view ${(all.agent.match(/Chrome\/[\d.]+/) || [''])[0]}`)
  let before = ''
  // PAGES: a part of the list («2/2»: Android 10 does not reach its end in an hour), or pages by their names
  const part = /^(\d+)\/(\d+)$/.exec(process.env.PAGES || ''), named = part ? [] : (process.env.PAGES || '').split(/\s+/).filter(Boolean)
  const size = part ? Math.ceil(WALK.length / part[2]) : 0
  const list = part ? WALK.slice((part[1] - 1) * size, part[1] * size) : named.length ? WALK.filter(([k]) => named.includes(k)) : WALK
  if (!list.length) throw new Error(`no page of the walk is called «${process.env.PAGES}»`)
  say(`   ${list.length} of its ${WALK.length} pages`)
  for (const [key, ways, last] of list) {
    const [to, ...also] = ways.split('|')
    const touch = last === '=' ? '' : last
    let why = ''
    try {
      if (!pid() || !front()) (await start('imuslim://quran'), await cdp('Runtime.enable'))
      thrown.length = 0
      const lack = shortOf()
      const [route, hash] = to.split('#')
      await go('/quran')
      await sleep(300)
      await go(route)
      if (hash) await js(`location.hash = ${JSON.stringify(hash)}`)
      if (touch) (await until('its button', `document.querySelector(${JSON.stringify(touch)})`), await tap(touch))
      // drawn: its letters stand still for a second, and there are some
      let was = -1
      let s = null
      for (const end = Date.now() + 25_000; Date.now() < end; await sleep(1000)) {
        s = JSON.parse(await js(STANDS))
        if (s.letters === was && was >= 20) break
        was = s.letters
      }
      await js('document.fonts.ready.then(() => 1)')
      await sleep(400)
      s = JSON.parse(await js(STANDS))
      const flat = JSON.parse(await js(FLAT))
      const hero = key === 'home' ? await js(HERO) : null
      const turned = JSON.parse(await js(TURNED))
      const bar = await js(BAR)
      const framed = JSON.parse(await js(FRAMED))
      all.pages[key] = { ...s, flat, hero, turned, bar, framed, thrown: [...thrown] }
      await picture(`walk-${lang}-${key}`)
      if ((await js(DOWN(800))) > 60) (await sleep(700), await picture(`walk-${lang}-${key}-down`))
      if (['home', 'quran', 'times', 'ask'].includes(key)) shot(`walk-${lang}-${key}-phone`)
      const undrawn = shortOf() - lack
      if (undrawn > 0) say(`   ${lang} ${key}: the web view short of drawing memory, ${undrawn} times`)
      const past = [...s.long, ...s.wide]
      // the same boxes as the page before it: that page still stands there, whatever the address says
      const same = JSON.stringify(s.boxes) === before
      before = JSON.stringify(s.boxes)
      why = same && last !== '=' ? 'the page before it still stands there' : hero !== null && hero < 300 ? `the home’s top is ${hero} high` : turned.length ? `digits in the wrong order: ${turned.join(' | ')}` : framed.length ? `out of its place: ${framed.join(' | ')}` : bar ? `the reader’s bar is not in the screen: ${bar}` : flat.length ? `nothing of the height of ${flat.join(', ')}` : s.letters < 20 ? `nothing to read on it (${s.letters} letters)` : ![to, ...also].includes(s.at) ? `it is at ${s.at}` : thrown.length ? `threw ${thrown.length}: ${thrown[0]}` : past.length ? `past the phone's side: ${past.slice(0, 3).join(', ')}` : ''
      if (touch) (await back(), await sleep(1800))
    } catch (e) {
      why = `stopped, ${e.message.split('\n')[0]}`
      quiet(() => shot(`walk-${lang}-${key}-stopped`))
      await start('imuslim://quran').catch(() => {})
      await cdp('Runtime.enable').catch(() => {})
    }
    if (why) bad++
    say(`${why ? 'FAIL' : 'PASS'} ${lang} ${key}${why ? `: ${why}` : ''}`)
    fs.writeFileSync(file, JSON.stringify(all))
  }
}

// ---- the page between the bars
/** Where Android has the page's own view and what holds it (the view hierarchy's «left,top-right,bottom», each within its parent, in the
 *  screen's points), and the gesture bar as the window manager has it. */
const laid = (short = false) =>
  quiet(() => {
    const lines = sh('dumpsys activity top').split('\n')
    const at = lines.findIndex((l) => /CapacitorWebView\{/.test(l))
    const box = (l) => `${/([A-Za-z]+)\{/.exec(l)?.[1]} ${/ (-?\d+,-?\d+-\d+,\d+)/.exec(l)?.[1]}`
    if (short) return box(lines[at])
    let from = at
    while (from > 0 && !/DecorView[@{\[]/.test(lines[from])) from--
    const bar = sh('dumpsys window displays').split('\n').filter((l) => /InsetsSource/.test(l) && /navigationBars|NAVIGATION_BAR/i.test(l)).map((l) => l.trim().slice(0, 170))
    return [...lines.slice(from, at + 1).map(box), ...new Set(bar)].join(' | ')
  }, 'not read')

/** With a web view older than 140 the app keeps the page between the phone's bars (Capacitor pads the window), whose colours change
 *  with the pages: the welcome's painting, the lapis, the night, the paper. In the walk of 25 Dec 2026, on Android 10, the page
 *  was left under them from the first such change to the end: every head under the clock, in one language of the two. So:
 *  the page opens clear of the bars, and through pages of every ground, slowly and then at a run, the phone's dark theme on and
 *  off, the keyboard come and gone and the app left and given back, its height never changes; what it was given in between
 *  counts as well (a page laid out under the bar and back is a jump the eye sees). But at a change of the phone's own theme Android
 *  itself takes its gesture bar away and brings it back (14, on 25 December: 866 for an instant), so there the height after it is
 *  what counts, six times in each round: once in eight the page was left under that bar (AndroidBarsPlugin.java askRoom). A newer web
 *  view goes under the bars, by design: there its own safe area must hold the clock's height. */
async function bars() {
  const HOLD = `(() => { window.__h = []; if (!window.__held) { window.__held = 1; addEventListener('resize', () => window.__h.push(innerHeight)) } return 1 })()`
  const STATE = `JSON.stringify({ h: innerHeight, away: document.visibilityState !== 'visible', screen: screen.height, safe: (() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;visibility:hidden;height:env(safe-area-inset-top)'; document.body.appendChild(d); const v = d.getBoundingClientRect().height; d.remove(); return Math.round(v) })(), seen: (window.__h || []).slice(0, 12) })`
  const state = async () => JSON.parse(await js(STATE))
  const PAGES = ['/today/times', '/', '/quran', '/today/ramadan', '/ask', '/', '/books', '/quran/36', '/', '/today/adhkar', '/']
  // the pages at a run in rounds of their own, the last: on Android 14 it is there that the emulator program ends (a segmentation
  // fault of its own, three times of three on 25 December), and what the rounds before it found stands
  for (const [lang, run] of [['ar'], ['en'], ['ar'], ['en'], ['ar', true], ['en', true]]) {
    const name = `«${lang}»`
    try {
      seed({ lang, content: lang })
      await start()
      let s = await state()
      const first = s.h
      // (its rest: on Android 10 one opening of four was read while the launch gave the top bar its room, 867 then 843)
      await sleep(2000)
      s = await state()
      const own = s.h
      if (first !== own) say(`   ${name}: ${first} high as it opened, ${own} two seconds later`)
      const under = s.h >= s.screen - 4
      const clear = under ? s.safe >= 20 : s.h <= s.screen - 40
      if (!clear) bad++
      say(`${clear ? 'PASS' : 'FAIL'} ${name}: opened ${own} of ${s.screen} high, ${under ? `under the bars, its safe area ${s.safe}` : 'between the bars'}`)
      const same = async (what, keep = false) => {
        s = await state()
        // a page in the background proves nothing (Android 10, 25 December: 28 passes of 48 were asked of one)
        const ok = !s.away && s.h === own && (keep || s.seen.every((h) => h === own))
        if (!ok) (bad++, quiet(() => shot(`bars-${lang}-${what.replace(/[^a-z0-9]+/gi, '-').slice(0, 30)}`)))
        say(`${ok ? 'PASS' : 'FAIL'} ${name} ${what}: ${s.away ? 'the app is in the background, ' : ''}${s.h}${s.seen.length ? ` (given in between: ${s.seen.join(' ')})` : ''}`)
        // Who is wrong: the phone's own layout, or the number the page has not been told yet? On 26 December (14) the page said 866 and
        // the picture of the same moment showed it at its 842. So a fall at a change of the theme says where Android itself has the web
        // view and the gesture bar, and reads the page again after it. The verdict above is not touched by it.
        if (!ok && keep) {
          say(`      the phone's layout: ${laid()}`)
          for (const ms of [0, 1000, 3000, 6000]) (await sleep(ms), (s = await state()), say(`      ${ms} ms later the page says ${s.h}${s.seen.length ? `, told ${s.seen.join(' ')}` : ''}; the phone has ${laid(true)}`))
        }
        await js(HOLD)
      }
      await js(HOLD)
      if (run) {
        for (let i = 0; i < 3; i++) for (const to of PAGES) (await go(to), await sleep(120))
        await sleep(2500)
        await same('at a run')
        continue
      }
      for (const to of PAGES) (await go(to), await sleep(1600))
      await same('through the pages')
      await go('/')
      // (twice of four on 26 December, on Android 10, the settings were not open 30 s after the press, with nothing in the log: so each
      // opening and closing of a sheet is noted, and a press that brought nothing is told with what the page holds, then made again)
      await js(`(() => { if (window.__dl) return; const t0 = performance.now(), P = HTMLDialogElement.prototype; window.__dl = []; for (const k of ['showModal', 'close']) { const was = P[k]; P[k] = function (...a) { window.__dl.push(Math.round(performance.now() - t0) + ' ' + k + ' ' + this.className); return was.apply(this, a) } } addEventListener('click', (e) => window.__dl.push(Math.round(performance.now() - t0) + ' click ' + (e.target.closest && e.target.closest('button') || e.target).className), true); addEventListener('error', (e) => window.__dl.push('error ' + e.message)); addEventListener('unhandledrejection', (e) => window.__dl.push('refused ' + (e.reason && e.reason.message))) })()`)
      await tap('[data-testid=mihrab-settings]')
      // (open before Back is pressed: on a slow machine Back came first and sent the app away)
      await until('the settings open', `document.querySelector('dialog[open]')`).catch(async (e) => {
        const held = () => js(`JSON.stringify({ at: location.pathname, sheets: [...document.querySelectorAll('dialog')].map((d) => d.className + (d.open ? ' open' : ' shut') + ' ' + d.childElementCount), files: performance.getEntriesByType('resource').map((r) => r.name.split('/').pop()).filter((n) => /Sheet|Settings/i.test(n)).slice(0, 6), buttons: document.querySelectorAll('[data-testid=mihrab-settings]').length, noted: window.__dl })`)
        say(`      after the press: ${await held()}`)
        await tap('[data-testid=mihrab-settings]')
        await until('open', `document.querySelector('dialog[open]')`, 10_000).then(() => say('      pressed again: open'), () => say('      pressed again: still shut'))
        say(`      and then: ${await held()}`)
        throw e
      })
      await sleep(1500)
      await same('the settings over the home')
      await back()
      await until('the settings closed', `!document.querySelector('dialog[open]')`)
      await sleep(1500)
      for (const n of [1, 2, 3]) {
        sh('cmd uimode night yes')
        await sleep(4000)
        await same(`the phone gone dark, ${n}`, true)
        sh('cmd uimode night no')
        await sleep(4000)
        await same(`and light again, ${n}`, true)
      }
      await go('/ask')
      await until('the question’s box', `document.querySelector('textarea')`)
      await sleep(1500)
      let why = ''
      await press('the question’s box', `document.querySelector('textarea')`).catch((e) => (why = e.message))
      await sleep(3000)
      let typing = await state()
      if (typing.h === own) {
        // Chrome 74's web view (Android 10) takes the touch given through its debugging port for the page's alone, and the phone's
        // keyboard waits for one of its own: the phone's finger, then, on the same place
        const at = JSON.parse(await js(`JSON.stringify((() => { const r = document.querySelector('textarea').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, up: window.screenY, d: devicePixelRatio, focus: document.activeElement && document.activeElement.tagName } })())`))
        say(`   ${name}: no keyboard after the page’s own touch (focus ${at.focus}, the page ${at.up} down the screen)${why ? `: ${why}` : ''}`)
        await js('(document.activeElement && document.activeElement.blur(), 1)')
        sh(`input tap ${Math.round(at.x * at.d)} ${Math.round((at.y + (at.up || 24)) * at.d)}`)
        await sleep(3500)
        typing = await state()
      }
      // (this web view is older than 140 here, or lies under the bars: in both the keyboard takes its part of the page)
      if (typing.h === own) (bad++, say(`FAIL ${name}: the keyboard did not come`))
      if (/mInputShown=true/.test(quiet(() => sh('dumpsys input_method')))) await back()
      await sleep(3000)
      await same(`the keyboard come (${typing.h}) and gone`, true)
      // (the box left, for with it held the phone brings its keyboard back with the app)
      await js('(document.activeElement && document.activeElement.blur(), 1)')
      await sleep(500)
      sh('input keyevent 3')
      await sleep(2500)
      sh(`am start -W -n ${ID}/.MainActivity`)
      await sleep(4000)
      await attach()
      await same('left and given back')
      shot(`bars-${lang}`)
      // the box held, the app left and given back with its keyboard: what is drawn, at once and after some seconds (on 25 December
      // Android 16's emulator had the prayers' row twice over the box); pictures, to be looked at
      await press('the question’s box', `document.querySelector('textarea')`).catch(() => {})
      await sleep(3000)
      shot(`typing-${lang}`)
      sh('input keyevent 3')
      await sleep(2500)
      sh(`am start -W -n ${ID}/.MainActivity`)
      for (const [n, wait] of [[1, 1000], [2, 3000], [3, 5000]]) (await sleep(wait), shot(`typing-${lang}-back-${n}`))
      await attach()
      await js('(document.activeElement && document.activeElement.blur(), 1)')
    } catch (e) {
      bad++
      quiet(() => shot(`bars-${lang}-stopped`))
      say(`FAIL ${name}: stopped, ${e.message.split('\n')[0]}`)
    }
  }
  quiet(() => sh('cmd uimode night no'))
  // thirty openings from nothing: the room the bars are given as the app begins was missed in one of seven (Android 10)
  let off = 0
  let from = 0
  for (let i = 0; i < 30; i++) {
    try {
      seed({ lang: i % 2 ? 'en' : 'ar', content: i % 2 ? 'en' : 'ar' })
      await start()
      await sleep(1500)
      const s = await state()
      const under = s.h >= s.screen - 4
      if (!from) from = s.h
      if (s.away || s.h !== from || (under ? s.safe < 20 : s.h > s.screen - 40)) (off++, say(`   opening ${i + 1}: ${s.h} of ${s.screen}, its safe area ${s.safe}${s.away ? ', in the background' : ''}`))
    } catch (e) {
      off++
      say(`   opening ${i + 1}: stopped, ${e.message.split('\n')[0]}`)
    }
  }
  if (off) bad++
  say(`${off ? 'FAIL' : 'PASS'} thirty openings: ${30 - off} between the bars, or under them with their room, ${from} high`)
}

// ---- what is drawn while a person types
/** On 25 December 2026 Android 16's emulator (its web view is Chrome 133) drew a band of the home twice with the keyboard up, in
 *  Arabic and in English, in three drawing modes: one of the web view's own tiles showed what the tile above it shows, 350
 *  pixels apart. The pictures of this round tell whose it is: a plain page of numbered lines in the same web view (the web
 *  view's, or the phone's); the home, and the home without one kind of style at a time (ours); and beside each the page's own
 *  picture over the debugging port (`-own`: the window's alone where that one is right). To be looked at. */
async function typing(homes = 0) {
  const pic = async (name) => {
    shot(`typing-${name}`)
    const own = await cdp('Page.captureScreenshot', { format: 'png' }).catch((e) => say(`   ${name}: no picture of its own (${e.message})`))
    if (own && own.data) fs.writeFileSync(path.join(OUT, `typing-${name}-own.png`), Buffer.from(own.data, 'base64'))
  }
  const BOX = `[...document.querySelectorAll('textarea')].find((e) => e.getClientRects().length)`
  // who moves the page once the field is pressed (Android 17, 25 December: the home stood at its top with the keyboard up, the
  // field under it): the page's scroll, every hand of ours that writes it, and the window's own changes
  const WATCH = `(() => {
    const sc = document.querySelector('main'), d = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop'), L = (window.__moves = []), t0 = performance.now()
    const say = (w) => { if (L.length < 80) L.push(Math.round(performance.now() - t0) + ' ' + w) }
    if (!sc) return
    Object.defineProperty(sc, 'scrollTop', { configurable: true, get() { return d.get.call(this) }, set(v) { say('written ' + v + ' ' + String(new Error().stack).split('\\n').slice(2, 5).join(' < ')); d.set.call(this, v) } })
    for (const k of ['scrollTo', 'scrollBy', 'scroll']) { const was = sc[k]; sc[k] = function () { say(k + ' ' + JSON.stringify([].slice.call(arguments)) + ' ' + String(new Error().stack).split('\\n').slice(2, 5).join(' < ')); return was.apply(this, arguments) } }
    const into = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function () { say('scrollIntoView ' + this.className + ' ' + String(new Error().stack).split('\\n').slice(2, 5).join(' < ')); return into.apply(this, arguments) }
    sc.addEventListener('scroll', () => say('at ' + Math.round(sc.scrollTop) + ' of ' + sc.scrollHeight))
    addEventListener('resize', () => say('window ' + innerHeight + ', at ' + Math.round(sc.scrollTop)))
    if (window.visualViewport) for (const k of ['resize', 'scroll']) visualViewport.addEventListener(k, () => say('viewport ' + k + ' ' + Math.round(visualViewport.height) + ' from ' + Math.round(visualViewport.offsetTop)))
    for (const k of ['focusin', 'focusout']) addEventListener(k, (e) => say(k + ' ' + e.target.tagName))
  })()`
  // the same frame by frame (`field`): every frame that differs from the one before it, by the page's own clock. The scroll and the
  // page's height, the window's, the visual viewport's from its top, the hero's and the column's heights, the field's place
  const FRAMES = `(() => {
    const L = (window.__frames = []), t0 = performance.now(); let was = ''
    const h = (q) => { const e = document.querySelector(q); return e ? Math.round(e.getBoundingClientRect().height) : -1 }
    const step = () => {
      const sc = document.querySelector('main'), e = ${BOX}, v = window.visualViewport, r = e ? e.getBoundingClientRect() : { top: -1, height: -1 }
      const now = 'at ' + (sc ? Math.round(sc.scrollTop) + ' of ' + sc.scrollHeight : '-') + ', window ' + innerHeight + ', seen ' + Math.round(v.height) + ' from ' + Math.round(v.offsetTop) + ', hero ' + h('.mh-hero') + ', column ' + h('.column') + ', field ' + Math.round(r.top) + '+' + Math.round(r.height) + (document.activeElement === e ? ' held' : '')
      if (now !== was && L.length < 260) L.push(Math.round(performance.now() - t0) + ' ' + now)
      was = now
      requestAnimationFrame(step)
    }
    step()
  })()`
  const PLACE = `(() => { const e = ${BOX}, sc = document.querySelector('main'), r = e.getBoundingClientRect(); return JSON.stringify({ top: Math.round(r.top), foot: Math.round(r.bottom), window: innerHeight, at: sc ? Math.round(sc.scrollTop) : -1, focus: document.activeElement === e }) })()`
  const STYLE = (css) => `(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(css)}; document.head.appendChild(s) })()`
  const PLAIN = `(() => {
    document.querySelectorAll('link[rel=stylesheet],style').forEach((e) => e.remove())
    document.documentElement.removeAttribute('style'); document.body.removeAttribute('style')
    const line = (n) => '<p style="margin:0;height:40px;line-height:40px;padding:0 16px;font:700 22px/40px sans-serif;background:' + (n % 2 ? '#fff' : '#dce6f5') + '">line ' + n + '</p>'
    let html = ''
    for (let n = 1; n <= 80; n++) html += n === 24 ? '<textarea style="display:block;box-sizing:border-box;width:100%;height:80px;font-size:18px"></textarea>' : line(n)
    document.body.innerHTML = html
  })()`
  // `typing -4`: four rounds of the home as it is and four of each cure of the twice-drawn band: once the window has stood still for
  // 400 ms the page's column is given its own layer for two frames, or a filter that shows nothing, so that every tile is drawn anew (hidden for a frame it
  // would lose the field's focus, and the keyboard with it)
  const AGAIN = (how) => `(() => { let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { const m = document.querySelector('main'); ${how} }, 400) }) })()`
  const LAYER = AGAIN("m.style.willChange = 'transform'; requestAnimationFrame(() => requestAnimationFrame(() => { m.style.willChange = '' }))")
  const FILTER = AGAIN("m.style.filter = 'opacity(0.999)'; requestAnimationFrame(() => requestAnimationFrame(() => { m.style.filter = '' }))")
  const ROUNDS = homes < 0 ? Array.from({ length: -homes }, (_, i) => [[`cure-none-${i + 1}`, ''], [`cure-layer-${i + 1}`, LAYER], [`cure-filter-${i + 1}`, FILTER]]).flat() : homes ? Array.from({ length: homes }, (_, i) => [`home-${i + 1}`, '']) : [
    ['plain', PLAIN],
    ['home', ''],
    ['home-no-mask', STYLE('*,*::before,*::after{-webkit-mask-image:none!important;mask-image:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;filter:none!important;mix-blend-mode:normal!important;isolation:auto!important}')],
    ['home-still', STYLE('*,*::before,*::after{animation:none!important;transition:none!important;will-change:auto!important}')],
    ['home-no-bar', STYLE('.v2-nav,.mh-ground{display:none!important}')],
    ['home-no-hero', STYLE('.mh-hero{display:none!important}')],
    ['home-again', ''],
  ]
  for (const [name, dress] of ROUNDS) {
    try {
      seed({ lang: 'en', content: 'en' })
      await start()
      await go('/ask')
      await until('the question’s box', BOX)
      await sleep(1500)
      if (dress) (await js(dress), await sleep(1500))
      const rest = await js('innerHeight')
      await js(WATCH)
      if (homes > 0) await js(FRAMES)
      await press('the box', BOX)
      await sleep(3500)
      await pic(name)
      const it = JSON.parse(await js(PLACE))
      const seen = it.top >= 0 && it.foot <= it.window
      if (!seen) bad++
      say(`${seen ? 'PASS' : 'FAIL'} ${name}: the field at ${it.top} to ${it.foot} of the ${it.window} the keyboard leaves${it.focus ? '' : ', without the focus'}; the page at ${it.at}`)
      for (const w of JSON.parse(await js('JSON.stringify(window.__moves || [])')).slice(0, seen ? 12 : 60)) say(`      ${w}`)
      if (homes > 0) for (const w of JSON.parse(await js('JSON.stringify(window.__frames || [])'))) say(`      | ${w}`)
      say(`   ${name}: ${rest} high at rest, ${await js('innerHeight')} with the keyboard, scrolled ${await js('Math.round(scrollY)')} of ${await js('document.documentElement.scrollHeight')}`)
      if (name !== 'home' && name !== 'plain') continue
      // does it stay: the page moved by a finger, the keyboard sent away, and brought back
      const swipe = async (dy) => {
        const x = 200
        await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: 300 }] })
        for (let i = 1; i <= 8; i++) (await cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 300 + (dy * i) / 8 }] }), await sleep(30))
        await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await sleep(2500)
      }
      await swipe(120)
      await pic(`${name}-moved`)
      if (/mInputShown=true/.test(quiet(() => sh('dumpsys input_method')))) await back()
      await sleep(3000)
      await pic(`${name}-closed`)
    } catch (e) {
      bad++
      quiet(() => shot(`typing-${name}-stopped`))
      say(`FAIL ${name}: stopped, ${e.message.split('\n')[0]}`)
    }
  }
}

// ---- the home drawn with pieces of itself in the wrong place (27 December: web views 124 and 133, after the first opening's page
// closes and once the home is moved; its own picture is right, and so are the Quran's and the times' pages). `tile`: the home as it
// is and without one kind of thing at a time; each time what the phone shows is measured against the page's own picture.
/** A PNG as { w, h, at(x, y) → [r, g, b] }: 8 bits a channel, as screencap and the page's own pictures are. */
function png(buf) {
  let at = 8, w = 0, h = 0, n = 4
  const parts = []
  while (at < buf.length) {
    const len = buf.readUInt32BE(at), type = buf.toString('latin1', at + 4, at + 8), d = buf.subarray(at + 8, at + 8 + len)
    if (type === 'IHDR') (w = d.readUInt32BE(0), h = d.readUInt32BE(4), n = d[9] === 6 ? 4 : 3)
    if (type === 'IDAT') parts.push(d)
    at += len + 12
  }
  const raw = zlib.inflateSync(Buffer.concat(parts)), row = w * n, px = Buffer.alloc(row * h)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)]
    for (let x = 0; x < row; x++) {
      const v = raw[y * (row + 1) + 1 + x], a = x >= n ? px[y * row + x - n] : 0, b = y ? px[(y - 1) * row + x] : 0, c = y && x >= n ? px[(y - 1) * row + x - n] : 0
      const q = a + b - c, [pa, pb, pc] = [Math.abs(q - a), Math.abs(q - b), Math.abs(q - c)]
      px[y * row + x] = v + (f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0)
    }
  }
  return { w, h, at: (x, y) => { const i = Math.min(h - 1, y) * row + Math.min(w - 1, x) * n; return [px[i], px[i + 1], px[i + 2]] } }
}
/** The share, in hundredths, of the page's 24-point squares that the phone shows otherwise than the page's own picture. */
function apart(phone, own) {
  const Q = 24, mean = (p, x, y) => { const t = [0, 0, 0]; let k = 0; for (let j = 2; j < Q; j += 5) for (let i = 2; i < Q; i += 5) { const c = p.at(x + i, y + j); t[0] += c[0]; t[1] += c[1]; t[2] += c[2]; k++ } return t.map((v) => v / k) }
  let best = 100
  for (let top = 0; top <= phone.h - own.h + 4; top += 3) {
    let off = 0, all = 0
    for (let y = 0; y + Q < own.h; y += Q * 2) for (let x = 0; x + Q < Math.min(own.w, phone.w); x += Q * 2) { const a = mean(own, x, y), b = mean(phone, x, y + top); all++; if (Math.max(...a.map((v, i) => Math.abs(v - b[i]))) > 22) off++ }
    best = Math.min(best, (100 * off) / all)
  }
  return Math.round(best * 10) / 10
}
/** The film Google Play asks for with the declaration of FOREGROUND_SERVICE_MEDIA_PLAYBACK (the coordinator's order of 27 December 2026
 *  14:40): a sura played, the phone's home, the controls in the shade, the phone locked with the recitation going on, stopped; then the
 *  adhan of the app's own plan with the phone locked, and its button. In English, for who reads it at Google. What is kept of each
 *  recording is written in film.json, and cloud.sh puts it together. */
async function film() {
  const is = (ok, name, more = '') => (ok || bad++, say(`${ok ? 'PASS' : 'FAIL'} ${name}${more && `: ${more}`}`))
  const uid = sh(`stat -c %u /data/data/${ID}`)
  const runs = (s) => new RegExp(`${s}[\\s\\S]{0,2500}?isForeground=true`).test(quiet(() => sh(`dumpsys activity services ${ID}`)))
  const sounds = () => new RegExp(`u/pid:${uid}/.*state:started`).test(quiet(() => sh('dumpsys audio')))
  const wait = async (f, ms) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(700)) if (f()) return true; return f() }
  const keeps = []
  const roll = async (file) => {
    const p = spawn(ADB, ['shell', `screenrecord --size 540x1200 --bit-rate 4000000 --time-limit 175 /sdcard/${file}.mp4`], { stdio: 'ignore' })
    for (const end = Date.now() + 20_000; Date.now() < end && !quiet(() => sh(`ls /sdcard/${file}.mp4`)).endsWith('.mp4'); await sleep(200));
    const t0 = Date.now(), at = () => (Date.now() - t0) / 1000
    return {
      keep: (what, before, after) => (keeps.push({ file, what, from: Math.max(0, at() - before), to: at() + after }), sleep(after * 1000)),
      end: async () => (quiet(() => sh('pkill -INT screenrecord')), await sleep(5000), p.kill(), adb('pull', `/sdcard/${file}.mp4`, path.join(OUT, `${file}.mp4`))),
    }
  }
  /** The button of that word in the shade, pressed by the phone's own finger; read again while the shade is still on its way (28 December: the
   *  picture had it open, the reading a moment before had the launcher). */
  const inShade = async (word, name) => {
    for (let i = 0; i < 3; i++) {
      if (pressed(word, name)) return true
      sh('cmd statusbar expand-notifications')
      await sleep(2000)
    }
    return false
  }
  const pressed = (word, name) => {
    const said = quiet(() => sh('uiautomator dump /sdcard/u.xml')), xml = quiet(() => sh('cat /sdcard/u.xml'))
    fs.writeFileSync(path.join(OUT, `${name}.xml`), xml)
    const node = [...xml.matchAll(/<node [^>]*>/g)].map((x) => x[0]).find((x) => word.test(` ${(/ text="([^"]*)"/.exec(x) || [])[1]}|${(/content-desc="([^"]*)"/.exec(x) || [])[1]} `))
    const b = node?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)
    if (b) sh(`input tap ${(+b[1] + +b[3]) >> 1} ${(+b[2] + +b[4]) >> 1}`)
    else say(`   not in the shade (${said.split('\n')[0]}): ${[...xml.matchAll(/(?: text|content-desc)="([^"]+)"/g)].map((m) => m[1]).join(' | ').slice(0, 400)}`)
    return !!b
  }
  const awake = async () => (sh('input keyevent KEYCODE_WAKEUP'), sleep(400))
  const LISTEN = `[...document.querySelectorAll('button')].find((b) => b.getClientRects().length && /^Listen/.test((b.innerText || b.getAttribute('aria-label') || '').trim()))`
  // (the prayers' sound already chosen: its sheet, asked once, would stand over the sura)
  seed({ lang: 'en', content: 'en' }, { more: { 'muslim.push.v1': JSON.stringify({ bells: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: false }), 'muslim.alertSound.v1': JSON.stringify({ prayer: 'adhan', asked: true }), 'muslim.adhan.v1': JSON.stringify({ modes: { dhuhr: 'full', asr: 'full', maghrib: 'full', isha: 'full' } }) } })
  sh(`appops set ${ID} SCHEDULE_EXACT_ALARM allow`)
  // these phones come with their lock screen put off: the film of 27 December (52104789798) woke to the home page, not to a locked screen
  quiet(() => sh('locksettings set-disabled false'))
  const locked = () => /(isKeyguardShowing|mShowingLockscreen|mKeyguardShowing|KeyguardShowing)=true/.test(quiet(() => sh('dumpsys window | grep -i keyguard; dumpsys activity activities | grep -i keyguard')))
  await scene('the recitation', async () => {
    await start('imuslim://quran/36')
    await until('the sura', LISTEN, 60_000)
    await sleep(9000)
    const r = await roll('film-recitation')
    await r.keep('the sura', 0, 1.5)
    await press('«Listen»', LISTEN)
    await r.keep('pressed', 2, 2)
    is(await wait(sounds, 40_000), 'it plays')
    await r.keep('it plays', 0.5, 3)
    shot('film-1-plays')
    sh('input keyevent HOME')
    await r.keep('the phone’s home', 0.8, 2)
    sh('cmd statusbar expand-notifications')
    await r.keep('its controls in the shade', 0.8, 4)
    shot('film-2-shade')
    sh('cmd statusbar collapse')
    sh('input keyevent KEYCODE_SLEEP')
    await r.keep('locked', 0.8, 1)
    await sleep(6000)
    is(/mWakefulness=(Asleep|Dozing)/.test(sh('dumpsys power')) && runs('RecitationService') && sounds(), 'the phone asleep and locked, the recitation goes on in its foreground service')
    await awake()
    is(await wait(locked, 6000), 'woken to its locked screen')
    await r.keep('on the locked screen', 0.4, 5)
    shot('film-3-locked')
    quiet(() => sh('wm dismiss-keyguard'))
    await sleep(1500)
    sh('cmd statusbar expand-notifications')
    await sleep(2500)
    const there = await inShade(/[ |](Stop|إيقاف)[ |]/, 'film-stop')
    await r.keep('stopped', 1.5, 3)
    shot('film-4-stopped')
    is(there, '«Stop» is among its controls')
    if (there) is((await wait(() => !runs('RecitationService'), 8000)) && !sounds(), 'the service is gone, and its controls with it')
    sh('cmd statusbar collapse')
    await r.end()
  })
  await scene('the adhan', async () => {
    const plan = () => { try { return JSON.parse(quiet(() => sh(`cat /data/data/${ID}/shared_prefs/muslim.adhanAlarms.xml`)).match(/name="saved">([\s\S]*?)<\/string>/)[1].replaceAll('&quot;', '"').replaceAll('&amp;', '&')).items } catch { return [] } }
    const now = () => +sh('date +%s') * 1000
    await start('imuslim://today/times')
    const next = () => plan().filter((x) => x.file && !x.note && x.at > now() + 60_000).sort((a, b) => a.at - b.at)[0]
    is(await wait(() => !!next(), 150_000), 'the app has set the full adhan itself', JSON.stringify(next() ?? plan()[0] ?? 'nothing'))
    const a = next()
    if (!a) return
    sh('input keyevent HOME')
    sh('settings put global auto_time 0')
    const d = new Date(a.at - 40_000).toISOString()
    sh(`date -u ${d.slice(5, 7)}${d.slice(8, 10)}${d.slice(11, 13)}${d.slice(14, 16)}${d.slice(0, 4)}.${d.slice(17, 19)}`)
    await sleep(3000)
    const r = await roll('film-adhan')
    await sleep(1500)
    sh('input keyevent KEYCODE_SLEEP')
    is(await wait(() => runs('AdhanService'), 150_000), 'at the prayer’s time, the app not opened, the adhan rings', `${Math.round((now() - a.at) / 1000)} s after it`)
    await sleep(2000)
    await awake()
    is(await wait(locked, 6000), 'woken to its locked screen')
    await r.keep('the adhan on the locked screen', 0.4, 4)
    shot('film-5-adhan-locked')
    is(sounds(), 'it is heard')
    quiet(() => sh('wm dismiss-keyguard'))
    await sleep(1500)
    sh('cmd statusbar expand-notifications')
    await r.keep('its notification', 0.8, 3)
    shot('film-6-adhan-shade')
    is(await inShade(/[ |](Stop|إيقاف)[ |]/, 'film-adhan-stop'), '«Stop» is on it')
    await r.keep('stopped', 1, 2.5)
    shot('film-7-adhan-stopped')
    is((await wait(() => !runs('AdhanService'), 8000)) && !sounds(), 'the service is gone, and its notification with it')
    await r.end()
  })
  fs.writeFileSync(path.join(OUT, 'film.json'), JSON.stringify(keeps, null, 1))
}
/** «استعمل موقعي» with the approximate location alone (the coordinator's order of 27 December 2026 14:40): allowed, refused, and on a phone
 *  updated from an app that held the precise one, allowed (OLD_APK: this same app with the permission in its manifest). Then the qibla's
 *  line near the Kaaba in both looks. */
async function place() {
  const is = (ok, name, more = '') => (ok || bad++, say(`${ok ? 'PASS' : 'FAIL'} ${name}${more && `: ${more}`}`))
  const RUN = ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'POST_NOTIFICATIONS']
  const held = () => {
    const all = sh(`dumpsys package ${ID}`), says = (p) => ((new RegExp(`permission\\.${p}: granted=(true|false)`).exec(all) || [])[1] ?? 'not held')
    return { precise: says('ACCESS_FINE_LOCATION'), approximate: says('ACCESS_COARSE_LOCATION') }
  }
  const kept = async () => JSON.parse((await js(`localStorage.getItem('muslim.place.v1')`)) ?? 'null')
  const km = (p) => Math.round(111.2 * Math.hypot(p.lat - PLACE.lat, (p.lng - PLACE.lng) * Math.cos((PLACE.lat * Math.PI) / 180)) * 10) / 10
  // What the phone knows of its place: its satellites alone (`geo fix`), or the network's as well, which is what an approximate reading
  // goes by on a phone in a person's hand and an emulator has none of (a provider put there by the phone's own command; from Android 12)
  let net = false, told = ''
  const network = (on) => {
    if (on === net) return
    quiet(() => sh('appops set com.android.shell android:mock_location allow'))
    for (const c of on ? ['add-test-provider network --requiresNetwork', 'set-test-provider-enabled network true'] : ['remove-test-provider network']) say(`   ${c}: ${quiet(() => sh(`cmd location providers ${c} 2>&1`)).split('\n')[0] || 'done'}`)
    net = on
  }
  const fix = () => {
    quiet(() => adb('emu', 'geo', 'fix', String(PLACE.lng), String(PLACE.lat)))
    if (!net) return
    const said = quiet(() => sh(`cmd location providers set-test-provider-location network --location ${PLACE.lat},${PLACE.lng} --accuracy 900 2>&1`)).trim()
    if (said && said !== told) say(`   the network’s place was not taken: ${(told = said).split('\n')[0].slice(0, 200)}`)
  }
  // «Google Location Accuracy» of the phone's settings: off, the library leaves Google's client for the phone's own, which on Android 10
  // asks for the satellites, and the approximate permission alone is refused them (review-play-1227 §1). What the phone answered is written.
  const google = (on) => {
    quiet(() => sh(`content insert --uri content://com.google.settings/partner --bind name:s:network_location_opt_in --bind value:s:${on ? 1 : 0}`))
    quiet(() => sh(`settings put secure location_providers_allowed ${on ? '+' : '-'}network`))
    say(`   Google’s location accuracy ${on ? 'on' : 'off'}: ${quiet(() => sh(`content query --uri content://com.google.settings/partner --where "name='network_location_opt_in'"`)).split('\n')[0].slice(0, 120)}; providers ${quiet(() => sh('settings get secure location_providers_allowed'))}`)
  }
  const refusals = () => quiet(() => sh('logcat -d -v brief')).split('\n').filter((l) => /requires ACCESS_FINE_LOCATION|IONGeolocationController/.test(l))
  // the times page with no place, its sheet, the button; then what the phone asks, and what the app says and keeps
  const mine = async (name, answer) => {
    fix()
    await start('imuslim://today/times')
    await until('the times', `document.querySelector('.shell') && document.body.innerText.length > 80`)
    await sleep(3000)
    if (!(await js(`!!document.querySelector('.dt-place')`))) await press('the place', `document.querySelector('.ti-place') || [...document.querySelectorAll('button')].find((e) => e.offsetWidth && /مكانك/.test(e.innerText))`)
    await until('its sheet', `document.querySelector('.dt-place .dt-btn-primary')`)
    await sleep(1500)
    await press('«استعمل موقعي»', `document.querySelector('.dt-place .dt-btn-primary')`)
    const asked = []
    for (const end = Date.now() + 90_000; Date.now() < end; await sleep(2000)) {
      fix()
      const a = answer()
      if (a) (asked.push(a), quiet(() => shot(`place-${name}-asked-${asked.length}`)))
      else if ((await kept().catch(() => null)) || (await js(`(document.querySelector('.dt-place .dt-btn-primary:not([disabled])') && (document.querySelector('.dt-place [role=status]') || {}).innerText) || ''`).catch(() => ''))) break
    }
    await sleep(2500)
    shot(`place-${name}`)
    return { asked, place: await kept(), says: (await js(`(document.querySelector('.dt-place [role=status]') || {}).innerText || ''`)), held: held() }
  }
  const refuse = () => {
    const top = quiet(() => sh('dumpsys activity activities')).match(/(?:topResumedActivity|mResumedActivity)[^\n]*? ([\w.]+)\/([\w.$]+)/)
    if (!top || top[1] === ID) return ''
    quiet(() => sh('uiautomator dump /sdcard/u.xml'))
    const xml = quiet(() => sh('cat /sdcard/u.xml')), words = [...xml.matchAll(/ text="([^"]+)"/g)].map((m) => m[1]).join(' | ')
    quiet(() => shot('place-the-phone-asks'))
    const b = [...xml.matchAll(/<node [^>]*>/g)].map((x) => x[0]).find((x) => /permission_deny(_and_dont_ask_again)?_button"/.test(x))?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)
    sh(b ? `input tap ${(+b[1] + +b[3]) >> 1} ${(+b[2] + +b[4]) >> 1}` : 'input keyevent 4')
    return `refused: ${words}`
  }
  const none = () => {
    sh(`pm clear ${ID}`)
    for (const k of RUN) quiet(() => sh(`pm revoke ${ID} android.permission.${k}`))
    seed({}, { place: null })
  }
  const old = process.env.OLD_APK && fs.existsSync(process.env.OLD_APK)
  if (old)
    await scene('for comparison, the app that holds the precise one, both allowed, the satellites alone', async () => {
      adb('uninstall', ID)
      adb('install', '-r', '-g', process.env.OLD_APK)
      try {
        seed({}, { place: null })
        const r = await mine('before', allow)
        say(`   ${JSON.stringify(r.held)}: ${r.place ? `read, ${km(r.place)} km from where the phone is` : `not read; the app says «${r.says}»`}`)
      } finally {
        // the app of this build comes back though the comparison stopped (run 52105440897 went on with the older one on Android 14)
        adb('uninstall', ID)
        adb('install', '-r', process.env.APK)
      }
    })
  for (const n of [false, true])
    await scene(`a new phone, the place allowed, ${n ? 'the network’s place too' : 'the satellites alone'}`, async () => {
      if (n && parseFloat(process.env.API) < 31) return say('   no such command on this Android')
      network(n)
      none()
      const r = await mine(n ? 'allowed-network' : 'allowed', allow)
      is(r.held.precise === 'not held' && r.held.approximate === 'true', 'the approximate one alone is held', JSON.stringify(r.held))
      is(r.asked.length === 1, 'the phone asks once', r.asked.join('; '))
      is(r.place?.source === 'gps' && km(r.place) < 12, 'the place is read with it', r.place ? `${km(r.place)} km from where the phone is` : `none; the app says «${r.says}»`)
      if (!r.place) say(`   ${quiet(() => sh('dumpsys location')).split('\n').filter((l) => /last (coarse )?location=|enabled=|^ +\w+ provider( \[|:)/.test(l)).slice(0, 18).map((l) => l.trim().slice(0, 110)).join('\n   ')}`)
    })
  if (parseFloat(process.env.API) < 31)
    for (const on of [true, false])
      await scene(`the place allowed, Google’s location accuracy ${on ? 'on' : 'off'}`, async () => {
        google(on)
        none()
        const n = refusals().length
        const r = await mine(`accuracy-${on ? 'on' : 'off'}`, allow)
        const log = refusals().slice(n)
        say(`   the log: ${log.slice(0, 4).map((l) => l.slice(0, 200)).join(' || ') || 'nothing of it'}`)
        is(r.place?.source === 'gps' && km(r.place) < 12, 'the place is read with it', r.place ? `${km(r.place)} km from where the phone is` : `none; the app says «${r.says}»`)
      })
  await scene('refused', async () => {
    none()
    const r = await mine('refused', refuse)
    say(`   ${r.asked.join('; ')}`)
    is(!r.place && r.asked.length >= 1 && r.says.length > 10, 'no place, and the app says what to do', r.says)
  })
  if (old)
    await scene('updated from an app that held the precise one, allowed', async () => {
      adb('uninstall', ID)
      adb('install', '-r', process.env.OLD_APK)
      for (const k of RUN) quiet(() => sh(`pm grant ${ID} android.permission.${k}`))
      seed({}, { place: { ...PLACE, lat: PLACE.lat + 0.5, source: 'gps' } })
      const before = held()
      is(before.precise === 'true', 'before: the precise one held', JSON.stringify(before))
      adb('install', '-r', process.env.APK)
      const after = held()
      is(after.precise === 'not held' && after.approximate === 'true', 'after the update: the approximate one alone, still allowed', JSON.stringify(after))
      await start('imuslim://today/times')
      // (55 km off is another city: the reading waits for the person's word, on the times page)
      const read = async () => JSON.parse((await js(`localStorage.getItem('muslim.place.pending.v1')`)) ?? 'null') ?? (await kept())
      for (const end = Date.now() + 60_000; Date.now() < end && !(km(await read()) < 12); await sleep(3000)) fix()
      is(km(await read()) < 12, 'its place is read again by itself at the opening', `${km(await read())} km from where the phone is`)
      is(!allow(), 'and nothing is asked')
      shot('place-updated')
    })
  else (bad++, say('FAIL no older app to update from'))
  const MINA = { lat: 21.4133, lng: 39.8933, timeZone: 'Asia/Riyadh', name: 'منى', source: 'city' }
  for (const [look, at, lang] of [['ink', 'day', 'ar'], ['ink', 'night', 'en'], ['ornate', 'day', 'ar'], ['ornate', 'day', 'en']])
    await scene(`the qibla near the Kaaba, ${look} ${at} ${lang}`, async () => {
      const page = async (p, name) => {
        seed({ lang, content: lang }, { place: p, more: { 'muslim.style.v1': JSON.stringify({ style: look, appearance: at }) } })
        await start('imuslim://today/qibla')
        await until('the qibla', `document.querySelector('.shell') && document.body.innerText.length > 80`)
        await sleep(5000)
        if (name) shot(name)
        return JSON.parse(await js(`JSON.stringify((() => { const e = document.querySelector('[data-testid=qibla-near]'); if (!e) return null; const q = e.getBoundingClientRect(), k = [...e.parentElement.children], i = k.indexOf(e), g = (x) => x && x.getBoundingClientRect().height ? Math.round(x.getBoundingClientRect().top - q.bottom) : null; return { words: e.innerText, out: q.left < 0 || q.right > innerWidth, over: i ? Math.round(q.top - k[i - 1].getBoundingClientRect().bottom) : null, under: g(k[i + 1]) } })())`))
      }
      const near = await page(MINA, `qibla-near-${look}-${at}-${lang}`)
      is(near && !near.out, 'in Mina the line is there', JSON.stringify(near))
      if (look === 'ink' && lang === 'ar') is(!(await page(PLACE)), 'in Riyadh it is not')
    })
}
/** «يعمل والتطبيق مغلق»: the row of «فحص الأذان» and the card of the times page (android/background.ts, the coordinator's order of 27
 *  December 2026 14:10). The phone's own word first (an emulator is Google's: it works closed, and there is no card); then a device of
 *  Honor, whose name alone is told to the page (the rest is the phone's); then the app truly restricted by Android's own switch. */
async function closed() {
  const is = (ok, name, more = '') => (ok || bad++, say(`${ok ? 'PASS' : 'FAIL'} ${name}${more && `: ${more}`}`))
  const ROW = `document.querySelector('[data-testid=adhan-check-background]')`, CARD = `document.querySelector('[data-testid=journey-card]')`
  // the maker's name as the page asks for it, on every page of the app's process from here on
  const maker = (name) => js(`(() => { const c = window.Capacitor, was = c.__was || (c.__was = c.nativePromise.bind(c)); c.nativePromise = (p, m, o) => was(p, m, o).then((r) => (p === 'AdhanService' && m === 'background' ? { ...r, maker: ${JSON.stringify(name)} } : r)); return 1 })()`)
  const settled = () => sh('dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" | head -1').trim()
  const restrict = (on) => sh(`cmd appops set ${ID} RUN_ANY_IN_BACKGROUND ${on ? 'ignore' : 'allow'}`)
  // a prayer's alert on, without which nothing is asked of the phone; and its exact minute allowed, whose card comes before this one
  const BELLS = { 'muslim.push.v1': JSON.stringify({ bells: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: false }) }
  quiet(() => sh(`appops set ${ID} SCHEDULE_EXACT_ALARM allow`))
  // and «عدم الإزعاج»: on the emulator's own word its card is shown, and there is no other new card on the same day (run 52101826419)
  quiet(() => sh(`cmd notification allow_dnd ${ID}`))
  // the settings are a page over the page: closed as a person closes them, by the phone's own back
  const shut = async () => {
    for (let k = 0; k < 4 && (await js(`!!document.querySelector('dialog[open]')`)); k++) (sh('input keyevent 4'), await sleep(2000))
    if (await js(`!!document.querySelector('dialog[open]')`)) throw new Error('the settings stay open over the page')
  }
  const row = async (name) => {
    await shut()
    await go('/')
    await sleep(1500)
    await press('the settings', `document.querySelector('[data-testid=mihrab-settings]')`)
    await sleep(2000)
    await js(`(() => { const b = document.querySelector('[aria-controls=sp-sound-panel][aria-expanded=false]'); if (b) b.click(); return 1 })()`)
    await until('the row', ROW, 60_000)
    await sleep(1500)
    await js(`${ROW}.scrollIntoView({ block: 'center' })`)
    await sleep(1500)
    shot(`closed-${name}-row`)
    return JSON.parse(await js(`JSON.stringify((() => { const e = ${ROW}, f = e.querySelector('button'), q = e.getBoundingClientRect(), w = e.querySelector('.adhan-check-text').getBoundingClientRect(), b = f && f.getBoundingClientRect(); return { ok: e.dataset.ok, words: e.innerText.replace(/\\s+/g, ' '), fix: !!f, apart: b ? Math.round(Math.max(b.top - w.bottom, b.left - w.right, w.left - b.right) * 10) / 10 : null, out: q.left < 0 || q.right > innerWidth } })())`))
  }
  const opens = async (what, thing, name) => {
    await press(what, thing)
    let page = ''
    for (let end = Date.now() + 30_000; Date.now() < end && !/settings/i.test(page); await sleep(1000)) page = settled()
    shot(`closed-${name}-settings`)
    is(/settings/i.test(page), `${what} opens the phone's settings`, page.replace(/.*\{|\}.*/g, '').slice(0, 120))
    sh('input keyevent 4')
    for (let end = Date.now() + 30_000; Date.now() < end && !front(); await sleep(1000));
    is(front(), 'and the back button comes back to the app')
    await sleep(2500)
  }
  const times = async (name) => {
    await shut()
    await go('/quran')
    await sleep(800)
    await go('/today/times')
    await until('the times', `document.querySelector('.shell') && document.body.innerText.length > 200`)
    await sleep(6000)
    if (await js(`!!${CARD}`)) (await js(`${CARD}.scrollIntoView({ block: 'center' })`), await sleep(1200))
    shot(`closed-${name}-times`)
    const card = await js(`${CARD} ? ${CARD}.dataset.perm : ''`)
    say(`   the times page shows ${card ? `the card «${card}»` : 'no card'}`)
    return card
  }
  for (const [lang, word] of [['ar', 'أونر'], ['en', 'Honor']]) {
    await scene(`the phone's own word, then a device of ${word}, in ${lang}`, async () => {
      restrict(false)
      seed({ lang, content: lang }, { more: BELLS })
      await start('imuslim://quran')
      say(`   the phone says: ${await js(`window.Capacitor.nativePromise('AdhanService', 'background', {}).then((r) => JSON.stringify(r))`)}`)
      const own = await row(`${lang}-own`)
      is(own.ok === 'true' && !own.fix, 'the emulator: it works closed, and nothing to press', JSON.stringify(own))
      is((await times(`${lang}-own`)) !== 'background', 'and no card of it on the times page')
      await maker('honor honor')
      const r = await row(`${lang}-honor`)
      is(r.ok === 'unknown' && r.fix && !r.out && (r.apart === null || r.apart >= 0), 'Honor: the row says it cannot be known, with its way', JSON.stringify(r))
      await opens('the row’s button', `document.querySelector('[data-testid=adhan-check-background-fix]')`, `${lang}-honor-row`)
      is((await times(`${lang}-honor`)) === 'background', 'the card on the times page')
      await opens('the card’s button', `document.querySelector('[data-testid=journey-card-open]')`, `${lang}-honor-card`)
      is(await js(`!!${CARD}`), 'its words are still there on the way back')
      is((await times(`${lang}-honor-again`)) !== 'background', 'the card does not come again')
    })
  }
  await scene('restricted by Android itself', async () => {
    restrict(true)
    seed({ lang: 'ar', content: 'ar' }, { more: BELLS })
    await start('imuslim://quran')
    say(`   the phone says: ${await js(`window.Capacitor.nativePromise('AdhanService', 'background', {}).then((r) => JSON.stringify(r))`)}`)
    const r = await row('restricted')
    is(r.ok === 'false' && r.fix, 'the row says it does not work closed', JSON.stringify(r))
    is((await times('restricted')) === 'background', 'the card on the times page')
    await opens('the card’s button', `document.querySelector('[data-testid=journey-card-open]')`, 'restricted-card')
    restrict(false)
    await times('allowed')
    const after = await row('allowed')
    is(after.ok === 'true', 'allowed again in the settings: the row says it works', JSON.stringify(after))
  })
  restrict(false)
}
/** What the app reads out of a file: a backup saved by the app itself and read again by it on a phone without that goal, one that is no
 *  backup refused, and a question by voice, from what the phone's recorder made of a sound to what is sent and to the field (both were
 *  dead on Android 10's own web view, which has no Blob.text and no Blob.arrayBuffer: the reviewer, 27 December 2026). */
async function files() {
  const TITLE = 'هدف من النسخة'
  const goals = JSON.stringify([{ id: 'file-1', title: TITLE, createdAt: '2026-12-01', doneDays: ['2026-12-02'], target: 30 }])
  const kept = () => quiet(() => sh(`cat /data/data/${ID}/shared_prefs/CapacitorStorage.xml`))
  const verdict = (ok, name, got = '') => {
    if (!ok) (bad++, quiet(() => shot(`fail-${name.replace(/[^\w]+/g, '-')}`)))
    say(`${ok ? 'PASS' : 'FAIL'} ${name}${got ? `: ${got}` : ''}`)
  }
  const data = async () => {
    await tap('[data-testid=mihrab-settings]')
    await until('the backup in the settings', `(() => { const b = document.querySelector('[data-testid=backup-restore]'); return b && !b.disabled })()`)
    await js(`document.querySelector('[data-testid=backup-settings]').scrollIntoView({ block: 'center' })`)
    await sleep(1500)
  }
  const choose = (text) =>
    js(`(() => { const t = new DataTransfer(); t.items.add(new File([${JSON.stringify(text)}], 'muslim-backup.json', { type: 'application/json' })); const i = document.querySelector('[data-testid=backup-file]'); i.files = t.files; i.dispatchEvent(new Event('change', { bubbles: true })) })()`)
  let backup = ''
  await scene('a backup, saved and read again', async () => {
    seed({}, { more: { 'muslim.goals.v1': goals } })
    sh(`rm -rf /data/data/${ID}/cache/share`)
    await start()
    say(`   the web view: ${await js(`navigator.userAgent.match(/Chrome\\/[\\d.]+/)[0]`)}`)
    await data()
    await tap('[data-testid=backup-save]')
    for (const end = Date.now() + 60_000; Date.now() < end && !backup; await sleep(1000)) backup = quiet(() => sh(`cat /data/data/${ID}/cache/share/muslim-backup-*.json`))
    verdict(backup.includes(TITLE), 'the app writes its backup, the goal in it', `${backup.length} letters`)
    await sleep(3000)
    shot('backup-shared')
    sh('input keyevent 4')
    // another phone: the same app without that goal
    seed()
    await start()
    verdict(!kept().includes(TITLE), 'a phone without that goal')
    await data()
    await choose('{"not":"a backup"')
    await sleep(3000)
    verdict(await js(`!document.querySelector('[data-testid=backup-confirm]')`), 'a file that is no backup is refused')
    shot('backup-refused')
    await choose(backup)
    await until('the backup is taken for one', `document.querySelector('[data-testid=backup-confirm]')`).then(() => verdict(true, 'the backup is taken for one'), () => verdict(false, 'the backup is taken for one'))
    shot('backup-asked')
    await tap('[data-testid=backup-confirm]')
    for (const end = Date.now() + 60_000; Date.now() < end && !kept().includes(TITLE); ) await sleep(1000)
    verdict(kept().includes(TITLE), 'the goal is back, kept by the phone')
  })
  await scene('a question by voice', async () => {
    seed()
    sh(`pm grant ${ID} android.permission.RECORD_AUDIO`)
    await start()
    await go('/ask')
    // a machine has nobody to speak: the phone's recorder is given a tone, and the server's answer is given here
    await js(`(() => {
      navigator.mediaDevices.getUserMedia = async () => { const c = new AudioContext(); await c.resume(); const o = c.createOscillator(), d = c.createMediaStreamDestination(); o.frequency.value = 440; o.connect(d); o.start(); return d.stream }
      const real = window.fetch
      window.fetch = async (u, i) => {
        if (!/\\/api\\/transcribe/.test(String((u && u.url) || u))) return real(u, i)
        const v = new DataView(await new Response(i.body).arrayBuffer())
        let top = 0
        for (let k = 44; k + 1 < v.byteLength; k += 2) top = Math.max(top, Math.abs(v.getInt16(k, true)))
        window.__sent = { head: String.fromCharCode(v.getUint8(0), v.getUint8(1), v.getUint8(2), v.getUint8(3)), rate: v.getUint32(24, true), seconds: (v.byteLength - 44) / 2 / v.getUint32(24, true), top }
        return new Response(JSON.stringify({ text: 'ما أركان الإسلام' }), { headers: { 'content-type': 'application/json' } })
      }
    })()`)
    const MIC = `[...document.querySelectorAll('.mic-btn')].find((e) => e.getClientRects().length)`
    await press('the microphone', MIC)
    await until('it records', `document.querySelector('.mic-btn.is-recording')`)
    await sleep(4000)
    shot('voice-recording')
    await press('the microphone again', MIC)
    await until('the recording is sent', 'window.__sent', 60_000).catch(() => undefined)
    const sent = JSON.parse(await js(`JSON.stringify(window.__sent || null)`))
    verdict(!!sent && sent.head === 'RIFF' && sent.rate === 16000 && sent.seconds > 1 && sent.top > 500, 'what was recorded is read, and sent as sound', JSON.stringify(sent))
    await until('the words in the field', `[...document.querySelectorAll('textarea, input')].some((e) => e.value.includes('ما أركان الإسلام'))`).then(() => verdict(true, 'its words are in the question’s field'), () => verdict(false, 'its words are in the question’s field'))
    shot('voice-heard')
  })
}
async function tile() {
  const none = (sel, css) => `${sel}{${css.split(';').map((c) => `${c}!important`).join(';')}}`
  const ALL = '*,*::before,*::after'
  const DRESS = [
    ['as-it-is', ''],
    ['no-mask', none(ALL, '-webkit-mask-image:none;mask-image:none;-webkit-backdrop-filter:none;backdrop-filter:none;filter:none;mix-blend-mode:normal;isolation:auto')],
    ['no-pictures', none(ALL, 'background-image:none;border-image:none') + none('img', 'visibility:hidden')],
    ['no-svg', none('svg', 'display:none')],
    ['no-shadow', none(ALL, 'text-shadow:none;box-shadow:none')],
    ['no-canvas', none('canvas', 'display:none')],
    ['no-motion', none(ALL, 'animation:none;transition:none;will-change:auto')],
    ['no-hero', none('.mh-hero', 'display:none')],
    ['no-bar', none('.v2-nav', 'display:none')],
    ['as-it-is-again', ''],
  ]
  for (const [name, css] of DRESS) {
    try {
      seed()
      await start()
      if (css) await js(`(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(css)}; document.head.appendChild(s) })()`)
      await sleep(3000)
      const seen = []
      const look = async (when) => {
        const file = `tile-${name}-${when}`
        shot(file)
        const own = Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')
        fs.writeFileSync(path.join(OUT, `${file}-own.png`), own)
        seen.push(`${when} ${apart(png(fs.readFileSync(path.join(OUT, `${file}.png`))), png(own))}`)
      }
      const move = async (from, to) => {
        await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: from }] })
        for (let i = 1; i <= 10; i++) (await cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: from + ((to - from) * i) / 10 }] }), await sleep(40))
        await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await sleep(3500)
      }
      await look('rest')
      await move(620, 220)
      await look('moved')
      await move(620, 120)
      await look('further')
      await move(200, 640)
      await move(200, 640)
      await look('back')
      say(`   ${name}: of the squares shown otherwise than drawn, in hundredths: ${seen.join(', ')}`)
    } catch (e) {
      bad++
      say(`FAIL ${name}: stopped, ${e.message.split('\n')[0]}`)
    }
  }
}

const what = process.argv[2]
// the phone's own keyboard comes though the emulator has one of its own (Android 10's image kept it away)
if (['typing', 'bars'].includes(what)) quiet(() => sh('settings put secure show_ime_with_hard_keyboard 1'))
if (what === 'typing') {
  await typing(Number(process.argv[3]) || 0)
  process.exit(bad ? 1 : 0)
}
if (what === 'files') {
  await files()
  say(bad ? `${bad} not as wanted` : 'all as wanted')
  process.exit(bad ? 1 : 0)
}
if (what === 'film') {
  await film()
  say(bad ? `${bad} not as wanted` : 'all as wanted')
  process.exit(bad ? 1 : 0)
}
if (what === 'place') {
  await place()
  say(bad ? `${bad} not as wanted` : 'all as wanted')
  process.exit(bad ? 1 : 0)
}
if (what === 'closed') {
  await closed()
  say(bad ? `${bad} not as wanted` : 'all as wanted')
  process.exit(bad ? 1 : 0)
}
if (what === 'numbers') {
  // the picture whole and without loss: it is measured
  const whole = async (name) => {
    const b = Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')
    fs.writeFileSync(path.join(OUT, `${name}.png`), b)
    return b
  }
  await numbers({ js, seed, start, go, press, until, sh, picture: whole, screen: async (name) => (await sleep(4000), shot(name), fs.readFileSync(path.join(OUT, `${name}.png`))), say, png, fail: (s) => (bad++, say(`FAIL ${s}`)) }).catch((e) => (bad++, say(`FAIL the numbers stopped: ${e.message.split('\n')[0]}`)))
  process.exit(bad ? 1 : 0)
}
if (what === 'icon') {
  const is = (ok, name, more = '') => (ok || bad++, say(`${ok ? 'PASS' : 'FAIL'} ${name}${more && `: ${more}`}`))
  await icon({ js, seed, start, go, attach, press, until, sh, adb, say, shot, scene, front, quiet, sleep, ID, OUT, is })
  say(bad ? `${bad} not as wanted` : 'all as wanted')
  process.exit(bad ? 1 : 0)
}
if (what === 'tile') {
  await tile()
  process.exit(bad ? 1 : 0)
}
if (what === 'bars') {
  await bars()
  process.exit(bad ? 1 : 0)
}
if (what === 'journey') {
  await journey()
  say(bad ? `${bad} not as wanted` : 'all as wanted')
  process.exit(bad ? 1 : 0)
}
if (what === 'walk') {
  await walk(process.argv[3] || 'ar').catch((e) => (bad++, say(`FAIL the walk stopped: ${e.message.split('\n')[0]}`)))
  process.exit(bad ? 1 : 0)
}
if (what === 'seed') (seed(), process.exit(0))
if (what === 'listen') {
  try {
    await listen()
    process.exit(0)
  } catch (e) {
    quiet(() => shot('listen-stopped'))
    say(`FAIL the recitation not started: ${e.message.split('\n')[0]}`)
    process.exit(1)
  }
}
if (what === 'open') {
  const [, , , link, hash] = process.argv
  try {
    seed()
    await start(link)
    if (hash) (await js(`location.hash = ${JSON.stringify(hash)}`), await sleep(1500))
    say(`   the app stands open at ${await js('location.pathname + location.search + location.hash')}`)
    process.exit(0)
  } catch (e) {
    quiet(() => shot('open-stopped'))
    say(`FAIL the app not opened at ${link}: ${e.message.split('\n')[0]}`)
    process.exit(1)
  }
}
if (what === 'at') {
  // the page a notification's tap opened: the running app's own address, whole (its query and what lies over it too), no
  // start of ours; and, where one is named, its part of the page on the screen
  const [, , , want, name, sel] = process.argv
  let got = 'no page'
  let seen = ''
  try {
    await attach()
    for (const end = Date.now() + 60_000; Date.now() < end; await sleep(500)) {
      got = await js('location.pathname + location.search + location.hash').catch(() => got)
      if (got === want) break
    }
    await sleep(4000)
    got = await js('location.pathname + location.search + location.hash')
    if (sel) seen = await js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return 'its part is not there'; const r = e.getBoundingClientRect(); return r.height > 0 && r.top > -8 && r.top < innerHeight * 0.6 ? '' : 'its part at ' + Math.round(r.top) + ' of ' + innerHeight })()`)
  } catch (e) {
    got = e.message.split('\n')[0]
  }
  const ok = got === want && !seen && front()
  say(`${ok ? 'PASS' : 'FAIL'} ${name}: opens ${got}${ok ? '' : ` (wanted ${want}; ${seen || 'its part in view or not asked'}; in front: ${front()})`}`)
  process.exit(ok ? 0 : 1)
}
if (what === 'welcome') {
  const name = process.argv[3]
  let got = 'no page'
  let ok = false
  try {
    await attach()
    await until('the page drawn', `document.readyState === 'complete' && document.querySelector('[data-testid=welcome], .shell')`, 60_000)
    await sleep(5000)
    got = JSON.parse(await js(`JSON.stringify({ at: location.pathname + location.search + location.hash, welcome: [...document.querySelectorAll('[data-testid=welcome]')].some((e) => e.getClientRects().length) })`))
    ok = got.welcome && got.at === '/' && front()
  } catch (e) {
    got = e.message.split('\n')[0]
  }
  say(`${ok ? 'PASS' : 'FAIL'} ${name}: ${JSON.stringify(got)}${ok ? '' : ` (wanted the welcome page at /; in front: ${front()})`}`)
  process.exit(ok ? 0 : 1)
}
if (what !== 'back') (console.error('page.mjs back | seed | listen | open | at | welcome | walk | bars | typing'), process.exit(2))
await backButton()
say(bad ? `${bad} not as wanted` : 'all as wanted')
process.exit(bad ? 1 : 0)

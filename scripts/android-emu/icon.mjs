// The app's icon in Ramadan, and back (Talal, 27 December 2026 15:30; AppIconPlugin.java): the launcher's entry goes from one alias to
// another, which a phone may answer by taking the icon off the home screen, or the alarms, the widgets and a pinned dhikr with it. So
// each is looked at before the change, after it, after the occasion, and after an update from an app whose entry was MainActivity itself
// (1.3.4; OLD_APK). The phone's own launcher, its own finger, its own word: a picture of the home screen at every step.
// And the review of that evening (relay/w1/0072-review-queue/review-occ-all-1227.md): one of the icon's own shortcuts, dragged from its
// menu to the home screen, before the update and before a change; what is no leaving of the app (its screen made anew by the phone's font
// size, opened again within three seconds, the phone locked over a sura, home from a sura, a page of the phone's, a call); and the update
// with the launcher not running, which then finds the icon by the name it had.
import fs from 'node:fs'
import path from 'node:path'

const NAME = /^(مسلم|Muslim)$/

export async function icon({ js, seed, start, go, attach, press, until, sh, adb, say, shot, scene, front, quiet, sleep, ID, OUT, is }) {
  const nodes = (label) => {
    let xml = ''
    for (let k = 0; k < 4 && !/<node /.test(xml); k++) {
      quiet(() => sh('uiautomator dump /sdcard/u.xml'))
      xml = quiet(() => sh('cat /sdcard/u.xml'))
    }
    if (label) fs.writeFileSync(path.join(OUT, `${label}.xml`), xml)
    return [...xml.matchAll(/<node [^>]*>/g)].map((m) => {
      const a = (k) => (new RegExp(` ${k}="([^"]*)"`).exec(m[0]) || [])[1] || ''
      const b = /bounds="\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]"/.exec(m[0]) || [0, 0, 0, 0, 0]
      return { text: a('text'), desc: a('content-desc'), id: a('resource-id'), cls: a('class'), pkg: a('package'), x: (+b[1] + +b[3]) >> 1, y: (+b[2] + +b[4]) >> 1, w: b[3] - b[1], h: b[4] - b[2] }
    })
  }
  const [W, H] = sh('wm size').match(/(\d+)x(\d+)/).slice(1).map(Number)
  /** Home, and its first page: the launcher goes to it at a second press, once it is itself in front (run 52121252067: it was not yet). */
  const home = async () => {
    for (const ms of [2000, 2000, 2500]) {
      sh('input keyevent HOME')
      await sleep(ms)
    }
  }
  /** A finger that holds, carries and lets go. `draganddrop` starts to move by the clock and not by the phone, which on a machine this slow
   *  has not yet seen a long press (run 52121252067: the icon not taken from the list, three times): held first, in so many words. */
  const carry = (a, b, held = 2) => {
    const step = (k) => `input motionevent MOVE ${Math.round(a.x + ((b.x - a.x) * k) / 10)} ${Math.round(a.y + ((b.y - a.y) * k) / 10)}`
    sh([`input motionevent DOWN ${a.x} ${a.y}`, `sleep ${held}`, ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(step), 'sleep 1', step(10), 'sleep 1', `input motionevent UP ${b.x} ${b.y}`].join('; '))
  }
  /** The icon as the home screen has it (not the row of guesses under it). */
  const onHome = async (name) => {
    await home()
    const found = nodes(`icon-${name}`).filter((n) => NAME.test(n.text.trim()) && !/^Predicted/.test(n.desc) && n.w > 0)
    shot(`icon-${name}`)
    return found
  }
  const setDate = (iso) => {
    sh('settings put global auto_time 0')
    const d = new Date(iso).toISOString()
    sh(`date -u ${d.slice(5, 7)}${d.slice(8, 10)}${d.slice(11, 13)}${d.slice(14, 16)}${d.slice(0, 4)}.${d.slice(17, 19)}`)
  }
  const now = () => +sh('date +%s') * 1000
  /** What the phone holds set for the app: each alarm's tag and moment. */
  const alarms = () => {
    const out = []
    let mine = null
    for (const l of quiet(() => sh('dumpsys alarm')).split('\n')) {
      if (/^ *[A-Z_]+ #\d+: *Alarm\{/.test(l)) mine = l.includes(ID) ? { when: (/ (?:origWhen|when) (\S+)/.exec(l) || [])[1] || '' } : null
      else if (mine && /tag=/.test(l)) {
        out.push(`${(/tag=(\S+)/.exec(l) || [])[1].replace(/^\*[a-z]+\*:?/i, '').replace(`${ID}/`, '')} ${mine.when}`)
        mine = null
      }
    }
    return out.sort()
  }
  const sameAlarms = (a, b, what) => {
    const gone = a.filter((x) => !b.includes(x)), come = b.filter((x) => !a.includes(x))
    is(b.length >= a.length && a.length > 0, `${what}: the phone's alarms for the app are all there`, `${a.length} before, ${b.length} after${gone.length || come.length ? `; gone: ${gone.slice(0, 5).join(' | ') || 'none'}; new: ${come.slice(0, 5).join(' | ') || 'none'}` : ', the same ones'}`)
  }
  /** The launcher's entries by the system's own word. */
  const entries = () => [...new Set([...quiet(() => sh(`cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -p ${ID}`)).matchAll(/imuslim\/(\S+)/g), ...quiet(() => sh('cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER')).matchAll(/com\.alkhammashtalal\.imuslim\/(\S+)/g)].map((m) => m[1].replace(/^.*\./, '')))]
  /** Android 10 to 16 write their lists each in a way of its own: the lines of the bound widgets that are ours. */
  const bound = () => {
    const t = quiet(() => sh('dumpsys appwidget')), i = t.search(/^Widgets:/m), j = t.search(/^Hosts:/m)
    return i < 0 ? '' : [...t.slice(i, j > i ? j : undefined).matchAll(/imuslim\/[\w.$]*?([\w$]+)\}/g)].map((m) => m[1]).sort().join(', ')
  }
  /** The ordinary icon's entry, as this build names it; and Ramadan's. */
  let ORD = ''
  /** The icon's shortcuts by the system's own word: each one's marks (Dis: greyed; Dyn: in the icon's menu; Pin: on the home screen) and entry. */
  const shortcuts = () => {
    const t = quiet(() => sh(`dumpsys shortcut -p ${ID}`)) || quiet(() => sh('dumpsys shortcut'))
    const all = [...t.matchAll(/ShortcutInfo \{id=([\w-]+), flags=0x\w+ \[(.*?)\][\s\S]{0,200}?packageName=([\w.]+)[\s\S]{0,40}?activity=(?:ComponentInfo\{[^/]*\/([\w.$]+)\}|null)/g)]
    const mine = all.filter((m) => m[3] === ID).map((m) => ({ id: m[1], marks: (m[2].match(/Dis|Dyn|Pin/g) || []).join(' '), of: (m[4] || 'none').replace(/^.*\./, '') }))
    return mine.filter((x, i) => mine.findIndex((y) => y.id === x.id && y.marks === x.marks) === i)
  }
  const told = () => shortcuts().map((x) => `${x.id} [${x.marks}] of ${x.of}`).join(', ') || 'none'
  /** The four of the icon's menu are there, under the entry that is on. */
  const menu = (what, want) => {
    const four = shortcuts().filter((x) => /Dyn/.test(x.marks))
    is(four.length === 4 && four.every((x) => x.of === want && !/Dis/.test(x.marks)), `${what}: the icon's menu has its four shortcuts, under the icon that is up`, told())
  }
  const DRAG = /^(القبلة|Qibla)$/, DRAG_AT = '/today/qibla'
  /** An empty cell of the home screen's first page: under no icon, widget or line of it. */
  const free = async () => {
    await home()
    const taken = nodes('icon-free').filter((n) => n.w > 0 && n.h > 0 && !(n.w > W * 0.85 && n.h > H * 0.3))
    for (const y of [0.6, 0.5, 0.4, 0.27]) for (const x of [0.15, 0.38, 0.62, 0.85]) {
      const at = { x: Math.round(W * x), y: Math.round(H * y) }
      if (!taken.some((n) => Math.abs(n.x - at.x) < n.w / 2 + W * 0.09 && Math.abs(n.y - at.y) < n.h / 2 + W * 0.09)) return at
    }
    return { x: Math.round(W * 0.7), y: Math.round(H * 0.45) }
  }
  const onScreen = async (name) => {
    await home()
    const p = nodes(`icon-${name}`).find((n) => DRAG.test(n.text.trim()) && n.w > 0 && n.pkg !== ID)
    shot(`icon-${name}`)
    return p
  }
  /** One of the icon's own shortcuts, dragged from its menu (the icon held) to the home screen, as a person drags it. */
  const dragOut = async (name) => {
    const cell = await free()
    for (let k = 1; k <= 3; k++) {
      const [i] = await onHome(`${name}-to-hold`)
      if (!i) return is(false, 'the icon is there to be held')
      sh(`input swipe ${i.x} ${i.y} ${i.x} ${i.y} ${1000 + k * 300}`)
      await sleep(3000)
      const m = nodes(`icon-${name}-held`).find((n) => DRAG.test(n.text.trim()) && n.w > 0)
      shot(`icon-${name}-held`)
      if (m) {
        carry(m, cell)
        await sleep(4000)
        if (await onScreen(`${name}-dragged-out`)) return is(true, `«${m.text}» is dragged from the icon's menu to the home screen`, told())
      }
      say(`   the shortcut was not taken from the icon's menu at try ${k}${m ? '' : ', where it is not'}`)
    }
    is(false, 'one of the icon’s shortcuts is dragged to the home screen', told())
  }
  /** It is still there, and opens its page. `must`: what was found is a fault of the app; without it, it is written down. */
  const dragged = async (what, name, must = true) => {
    const verdict = must ? is : (ok, n, more) => say(`${ok ? 'PASS' : 'SEEN, NOT SO:'} ${n}${more ? `: ${more}` : ''}`)
    const p = await onScreen(`${name}-shortcut`)
    verdict(!!p, `${what}: the dragged shortcut is on the home screen`, told())
    if (!p) return false
    sh(`input tap ${p.x} ${p.y}`)
    for (let end = Date.now() + 30_000; Date.now() < end && !front(); await sleep(800));
    if (!front()) shot(`icon-${name}-dragged-not-opened`)
    verdict(front(), `${what}: the dragged shortcut opens the app`)
    if (!front()) return false
    await attach()
    await until('its page', `location.pathname === '${DRAG_AT}'`, 60_000).then(() => say(`   on its page, ${DRAG_AT}`), async () => verdict(false, `${what}: the dragged shortcut opens its page`, await js('location.pathname')))
    await sleep(2000)
    return true
  }
  const drawer = async (label) => {
    // open when it shows what no home screen of these phones does; the swipe is not always taken (run 52115744962)
    for (let k = 0; k < 5; k++) {
      await home()
      sh(`input swipe ${W >> 1} ${Math.round(H * (k % 2 ? 0.7 : 0.8))} ${W >> 1} ${Math.round(H * 0.15)} ${[250, 500, 120, 800, 250][k]}`)
      await sleep(3500)
      if (nodes(label).filter((n) => /^(Calendar|Camera|Clock|Contacts|Drive|Files|Maps|Settings)$/.test(n.text) && n.w > 0).length > 3) break
      say(`   the list of all apps did not open at swipe ${k + 1}`)
    }
    let last = null
    for (let k = 0; k < 8; k++) {
      const it = nodes(label).find((n) => NAME.test(n.text.trim()) && n.w > 0 && n.y < H * 0.92)
      // held at the foot of the list, Android 16 took it for a gesture of its own (run 52115744962): brought up where the list goes on
      if (it && (it.y < H * 0.8 || it.y === last?.y)) return it
      last = it
      sh(`input swipe ${W >> 1} ${Math.round(H * 0.75)} ${W >> 1} ${Math.round(H * 0.35)} 400`)
      await sleep(1500)
    }
    return last
  }
  /** As a person puts it there: held in the list of all apps, and carried to the home screen. */
  const putOnHome = async (name) => {
    if ((await onHome(`${name}-was`)).length) return true
    for (let k = 1; k <= 3; k++) {
      const it = await drawer(`icon-${name}-list`)
      shot(`icon-${name}-list`)
      if (it) {
        carry(it, { x: Math.round(W * 0.3), y: Math.round(H * 0.45) })
        await sleep(3000)
        if ((await onHome(`${name}-put`)).length) return true
      }
      say(`   the icon was not taken from the list at try ${k}`)
    }
    return false
  }
  /** One of the app's widgets, from the icon's own menu on the home screen. Where the launcher has it otherwise, it is said and no more. */
  const putWidget = async (name) => {
    for (let k = 1; k <= 2 && !bound(); k++) {
      const [i] = await onHome(`${name}-for-widget`)
      if (!i) return
      sh(`input swipe ${i.x} ${i.y} ${i.x} ${i.y} 1200`)
      await sleep(2500)
      const w = nodes(`icon-${name}-menu`).find((n) => /^(Widgets|الأدوات|التطبيقات المصغّرة)$/i.test(n.desc || n.text))
      shot(`icon-${name}-menu`)
      if (!w) break
      sh(`input tap ${w.x} ${w.y}`)
      await sleep(5000)
      const all = nodes(`icon-${name}-widgets`)
      shot(`icon-${name}-widgets`)
      let cell = all.find((n) => /widget_preview|WidgetCell|widget_cell|widget_image|widget, \d wide by/i.test(`${n.id} ${n.cls} ${n.desc}`) && n.w > 60 && n.h > 40)
      // Android 14's list names no picture of the widget: it is the one over the first name
      const named = all.find((n) => /widget_name/.test(n.id) && n.w > 0)
      if (!cell && named) cell = { x: named.x, y: named.y - Math.round(H * 0.14) }
      if (!cell) break
      if (k === 1) carry(cell, { x: W >> 1, y: Math.round(H * 0.27) })
      else {
        // pressed, the newer lists show «Add»
        sh(`input tap ${cell.x} ${cell.y}`)
        await sleep(2500)
        const add = nodes(`icon-${name}-widget-add`).find((n) => /^(add|إضافة)$/i.test(n.text.trim()) || /^add\b.*widget/i.test(n.desc))
        shot(`icon-${name}-widget-add`)
        if (add) sh(`input tap ${add.x} ${add.y}`)
      }
      await sleep(6000)
    }
    await home()
    shot(`icon-${name}-with-widget`)
    say(`   the app's widgets on the home screen: ${bound() || 'none (the launcher did not take one: looked at in the pictures)'}`)
  }
  const pin = async () => {
    const r = await js(`window.Capacitor.nativePromise('AndroidShortcuts', 'pin', { id: 'check-pin', label: 'ذكر', url: 'imuslim://today/adhkar', icon: 'home' }).then((x) => JSON.stringify(x)).catch((e) => String(e))`)
    await sleep(4000)
    // the button, not the sheet's title of the same words (Android 10): the lowest of them
    const b = nodes('icon-pin').filter((n) => /^(add automatically|add to home screen|add|إضافة.*)$/i.test(n.text.trim())).sort((x, y) => y.y - x.y)[0]
    shot('icon-pin')
    if (b) sh(`input tap ${b.x} ${b.y}`)
    await sleep(3000)
    dhikr = !!(await dhikrAt('icon-pin-there'))
    say(`   a dhikr pinned: ${r}, ${b ? `«${b.text}» pressed` : 'the phone asked nothing'}; ${dhikr ? 'it is on the home screen' : 'not seen on the home screen'}`)
  }
  /** Android puts it on the home screen's second page where the first is the launcher's own. */
  let dhikr = false
  const dhikrAt = async (label) => {
    await home()
    for (const y of [0.72, 0.6, 0.72, 0.5]) {
      const p = nodes(label).find((n) => n.text.trim() === 'ذكر' && n.w > 0 && n.pkg !== ID)
      if (p) return shot(label), p
      sh(`input swipe ${Math.round(W * 0.85)} ${Math.round(H * y)} ${Math.round(W * 0.1)} ${Math.round(H * y)} 250`)
      await sleep(2000)
    }
    return shot(label), null
  }
  const pinned = async (what) => {
    const p = await dhikrAt(`icon-pinned-${what.replace(/[^a-z]+/g, '-')}`)
    if (!p) return dhikr ? is(false, `${what}: the pinned dhikr is on the home screen`, told()) : say(`   ${what}: no pinned dhikr on this home screen`)
    sh(`input tap ${p.x} ${p.y}`)
    for (let end = Date.now() + 30_000; Date.now() < end && !front(); await sleep(800));
    is(front(), `${what}: the pinned dhikr opens the app`)
    await sleep(2000)
  }
  const tapIcon = async (what, name) => {
    const [i] = await onHome(name)
    is(!!i, `${what}: the icon is on the home screen`, i ? `at ${i.x},${i.y}` : 'not there')
    if (!i) return
    sh('logcat -c')
    sh(`input tap ${i.x} ${i.y}`)
    for (let end = Date.now() + 30_000; Date.now() < end && !front(); await sleep(800));
    if (!front()) shot(`${name}-not-opened`)
    is(front(), `${what}: pressed, it opens the app`, front() ? '' : quiet(() => sh("logcat -d | grep -iE 'ActivityTaskManager|Launcher|intent' | grep -iE 'imuslim|blocked|not found|unable' | tail -3")).slice(0, 500))
    await sleep(3000)
  }
  const changed = async (want) => {
    for (let end = Date.now() + 25_000; Date.now() < end; await sleep(1000)) if (entries().join() === want) break
    await sleep(4000)
    return entries().join(', ')
  }
  const BELLS = {
    'muslim.push.v1': JSON.stringify({ bells: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: false }),
    'muslim.alertSound.v1': JSON.stringify({ prayer: 'adhan', asked: true }),
    // noon's with the phone's own sound, a notification that stays in the shade (the adhan's goes when it ends)
    'muslim.adhan.v1': JSON.stringify({ modes: { dhuhr: 'system', asr: 'full', maghrib: 'full' } }),
  }
  const seedIt = () => seed({ lang: 'ar', content: 'ar' }, { more: BELLS })
  quiet(() => sh(`appops set ${ID} SCHEDULE_EXACT_ALARM allow`))
  quiet(() => sh(`cmd notification allow_dnd ${ID}`))
  const plan = () => { try { return JSON.parse(quiet(() => sh(`cat /data/data/${ID}/shared_prefs/muslim.adhanAlarms.xml`)).match(/name="saved">([\s\S]*?)<\/string>/)[1].replaceAll('&quot;', '"').replaceAll('&amp;', '&')).items } catch { return [] } }
  const runs = (s) => new RegExp(`${s}[\\s\\S]{0,2500}?isForeground=true`).test(quiet(() => sh(`dumpsys activity services ${ID}`)))
  const wait = async (f, ms) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(1000)) if (f()) return true; return f() }
  const ASK = `document.querySelector('[data-testid=occasion-icon]')`

  const MARK = `window.__here = 1`
  /** The person is where they were: the app in front, its page the same and never loaded again, and no icon changed. */
  const same = async (what, name, at) => {
    shot(`icon-${name}`)
    const page = front() ? await js(`location.pathname + (window.__here === 1 ? '' : ', loaded again')`).catch((e) => e.message.split('\n')[0]) : 'the app is not in front'
    is(page === at && entries().join() === ORD, `${what}: the page is there as it was, and the icon is not changed`, `${page}; ${entries().join(', ')}`)
  }
  /** After «نعم», all that is no leaving of the app from its home page. */
  const noLeaving = async (name) => {
    sh('settings put system font_scale 1.3')
    await sleep(15_000)
    shot(`icon-${name}-larger`)
    is(front() && entries().join() === ORD, 'the phone’s font size changed, the app’s screen made anew: it is in front, and the icon is not changed', `${front() ? 'in front' : 'closed'}; ${entries().join(', ')}`)
    await start()
    await js(MARK)
    sh(`input keyevent HOME; sleep 2; am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -f 0x10200000 -n ${ID}/.${ORD}`)
    await sleep(12_000)
    await same('home, and opened again within three seconds', `${name}-again`, '/')
    await go('/quran/112')
    await until('the sura', `document.querySelector('button.ayah-num')`, 90_000)
    await sleep(3000)
    sh('input keyevent KEYCODE_SLEEP')
    await sleep(15_000)
    is(entries().join() === ORD, 'locked over a sura for fifteen seconds: the icon is not changed', entries().join(', '))
    sh('input keyevent KEYCODE_WAKEUP')
    await sleep(1500)
    quiet(() => sh('wm dismiss-keyguard'))
    await sleep(4000)
    await same('unlocked', `${name}-unlocked`, '/quran/112')
    sh('input keyevent HOME')
    await sleep(12_000)
    is(entries().join() === ORD, 'home from a sura: the icon waits', entries().join(', '))
    sh(`am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -f 0x10200000 -n ${ID}/.${ORD}`)
    await sleep(5000)
    await same('opened again', `${name}-sura-again`, '/quran/112')
    await go('/')
    await sleep(3000)
    await js(`void window.Capacitor.nativePromise('AdhanService', 'openAppSettings', {})`)
    await sleep(12_000)
    say(`   a page of the phone's, opened by the app: ${front() ? 'the phone did not show it' : 'in front'}`)
    is(entries().join() === ORD, 'a page of the phone’s opened by the app: the icon is not changed', entries().join(', '))
    if (!front()) sh('input keyevent 4')
    await sleep(5000)
    if (!front()) sh(`am start -n ${ID}/.${ORD}`)
    await sleep(3000)
    await same('back from it', `${name}-from-settings`, '/')
    quiet(() => adb('emu', 'gsm', 'call', '5550100'))
    await sleep(5000)
    quiet(() => sh('input keyevent KEYCODE_CALL'))
    await sleep(12_000)
    shot(`icon-${name}-call`)
    say(`   a call answered over the app: ${front() ? 'the app stayed in front' : 'the call in front'}`)
    is(entries().join() === ORD, 'a call: the icon is not changed', entries().join(', '))
    quiet(() => adb('emu', 'gsm', 'cancel', '5550100'))
    await sleep(5000)
    if (!front()) sh(`am start -n ${ID}/.${ORD}`)
    await sleep(4000)
    await same('after the call', `${name}-after-call`, '/')
    sh('settings put system font_scale 1.0')
    await sleep(12_000)
    await start()
  }

  const ramadan = async (name, { whole = false } = {}) => {
    // 3 Ramadan 1448, before noon in Riyadh; not within ten minutes before a prayer nor forty after it, when nothing is asked
    setDate('2027-02-10T11:30:00+03:00')
    await sleep(2000)
    await start()
    await go('/') // asked on the home page alone; a dhikr's own page may be where the app was left
    await until('the question', ASK, 90_000)
    await sleep(2500)
    shot(`icon-${name}-question`)
    say(`   it says: ${(await js(`${ASK}.innerText`)).replace(/\s+/g, ' ')}`)
    // set by now: the prayers' alarms of the days ahead
    await wait(() => alarms().length > 0, 60_000)
    await sleep(6000)
    // left without an answer and come back to, so that what the app sets anew at every leaving is not put down to the icon
    await home()
    const before = alarms(), w = bound()
    // noon's alert comes before the change, and is pressed after it
    setDate('2027-02-10T12:05:00+03:00')
    const posted = () => /NotificationRecord\(.*pkg=com\.alkhammashtalal\.imuslim/.test(quiet(() => sh('dumpsys notification --noredact')))
    const old = await wait(posted, 240_000)
    say(`   an alert of the app from before the change stands in the shade: ${old}`)
    setDate('2027-02-10T12:55:00+03:00')
    await sleep(6000)
    const mid = alarms()
    await start()
    await until('the question again', ASK, 90_000)
    await press('«نعم، بدّلها»', `document.querySelector('[data-testid=occasion-icon-yes]')`)
    await sleep(3000)
    is(entries().join() === ORD, 'with the app in front nothing changes yet', entries().join(', '))
    const stands = old && posted()
    if (old) say(`   it stands there still after the app was opened: ${stands}`)
    if (whole) await noLeaving(name)
    const was = quiet(() => sh(`pidof ${ID}`))
    await home()
    const e = await changed('IconRamadan')
    is(e === 'IconRamadan', 'three seconds after the app is left, Ramadan’s is the one entry', e)
    say(`   the app's process ${was === quiet(() => sh(`pidof ${ID}`)) ? 'goes on' : 'was ended by the phone'}`)
    sameAlarms(mid.length ? mid : before, alarms(), 'after the change')
    is(bound() === w, 'the widgets are as they were', `${w || 'none'} → ${bound() || 'none'}`)
    menu('after the change', 'IconRamadan')
    if (stands) {
      sh('cmd statusbar expand-notifications')
      await sleep(3000)
      const n = nodes(`icon-${name}-shade`).find((x) => /الظهر|Dhuhr/.test(`${x.text} ${x.desc}`))
      shot(`icon-${name}-shade`)
      if (n) {
        sh(`input tap ${n.x} ${n.y}`)
        is(await wait(front, 30_000), 'the alert from before the change opens the app')
        await sleep(2500)
      } else (is(false, 'the alert from before the change is found in the shade'), sh('cmd statusbar collapse'))
    }
    await tapIcon('after the change', `${name}-ramadan`)
    await pinned('after the change')
    await dragged('after the change', `${name}-ramadan`)
    // the afternoon's adhan, set before the change, the app closed
    const a = plan().filter((x) => x.file && !x.note && x.at > now()).sort((x, y) => x.at - y.at)[0]
    if (!a) return is(false, 'a full adhan stands set', JSON.stringify(plan().slice(0, 2)))
    await home()
    await sleep(6000)
    sh(`kill -9 $(pidof ${ID})`)
    await sleep(2000)
    setDate(new Date(a.at - 40_000).toISOString())
    is(await wait(() => runs('AdhanService'), 150_000), 'the adhan rings after the change, the app closed', `${Math.round((now() - a.at) / 1000)} s after its time`)
    await sleep(3000)
    quiet(() => sh(`kill -9 $(pidof ${ID})`))
  }
  const after = async (name, how) => {
    // the third day after the Eid of the calendar, nobody having announced anything
    setDate('2027-03-12T10:00:00+03:00')
    await sleep(2000)
    await start()
    await sleep(9000)
    is(!(await js(`!!${ASK}`)), 'after the occasion nothing is asked')
    await go('/')
    await sleep(2000)
    if (how === 'back') {
      sh('input keyevent 4')
      await sleep(3000)
      say(`   left by the back button: ${front() ? 'still in front' : 'out'}`)
    } else {
      sh('input keyevent KEYCODE_APP_SWITCH')
      await sleep(9000)
      shot(`icon-${name}-recents`)
      say(`   nine seconds in the recent apps: ${entries().join(', ')}`)
      if (entries().join() !== ORD) await start()
      await home()
    }
    const e = await changed(ORD)
    is(e === ORD, `after the occasion the ordinary icon is the one entry again (left by ${how})`, e)
    menu('after the occasion', ORD)
    is(alarms().length > 0, 'the prayers are still set', `${alarms().length}`)
    await tapIcon('after the occasion', `${name}-after`)
    await pinned('after the occasion')
    await dragged('after the occasion', `${name}-after`)
    say(`   the app's widgets on the home screen: ${bound() || 'none'}`)
  }

  ORD = entries().join()
  is(/^(IconDefault|MainActivity)$/.test(ORD), 'the app under test has one entry, the ordinary icon’s', ORD)
  const fresh = async (apk) => {
    adb('uninstall', ID)
    await sleep(3000)
    adb('install', '-r', '-g', apk)
    quiet(() => sh(`appops set ${ID} SCHEDULE_EXACT_ALARM allow`))
    quiet(() => sh(`cmd notification allow_dnd ${ID}`))
  }
  /** The app as every version to 1.3.4 had it, on the home screen with a widget, a pinned dhikr and a dragged shortcut. */
  const older = async (name) => {
    const old = process.env.OLD_APK
    if (!old || !fs.existsSync(old)) throw new Error('no older app')
    await fresh(old)
    setDate('2027-02-10T11:30:00+03:00')
    is(entries().join() === 'MainActivity', 'the older app’s entry is MainActivity', entries().join(', '))
    is(await putOnHome(name), 'the icon is carried to the home screen')
    await putWidget(name)
    seedIt()
    await start('imuslim://today/times')
    await wait(() => alarms().length > 0, 60_000)
    await pin()
    await dragOut(name)
    await home()
  }
  // Where the update takes the old entry away, Android's own launcher takes a dragged shortcut with it, before the app can say a word
  // (Launcher3's PackageUpdatedTask, 10 to 16; seen on 10 and 16 in run 52121252067, on 184b079f8): written down as seen. Where the entry
  // keeps its name there is no excuse.
  const KEEPS = () => ORD === 'MainActivity'
  await scene('an app whose entry was MainActivity, updated', async () => {
    await older('old')
    say(`   its shortcuts before the update: ${told()}`)
    adb('install', '-r', '-g', process.env.APK)
    await sleep(15_000)
    is(entries().join() === ORD, 'updated: the ordinary icon is the one entry', entries().join(', '))
    say(`   its shortcuts after the update, the app not opened: ${told()}`)
    await dragged('updated, the app not opened', 'updated', KEEPS())
    await tapIcon('updated, before any change', 'updated')
    await pinned('updated, before any change')
    say(`   the app's widgets on the home screen: ${bound() || 'none'}`)
    if (!(await onScreen('updated-before-drag'))) await dragOut('updated')
    await ramadan('updated')
  })
  /** The Eid, announced: the app shows it by the server's word alone (occasions/engine.ts isEid), so the file it keeps of the server's says
   *  it here as it will on that morning, and the phone has no network to read today's own over it. From Ramadan's icon straight to the Eid's. */
  await scene('the updated app on an announced Eid', async () => {
    setDate('2027-03-09T10:00:00+03:00')
    quiet(() => sh('svc wifi disable; svc data disable'))
    try {
      await start()
      const said = await js(`(() => { const z = [...new Set(['Asia/Riyadh', Intl.DateTimeFormat().resolvedOptions().timeZone])]; const value = JSON.stringify({ at: Date.now(), occasions: { eidFitr: { on: true, date: '2027-03-09', zones: z } } }); return window.Capacitor.nativePromise('Preferences', 'set', { key: 'muslim.hijri.server.v1', value }).then(() => value) })()`)
      say(`   announced: ${said}`)
      await sleep(2000)
      sh(`kill -9 $(pidof ${ID})`)
      await sleep(2000)
      await start()
      await go('/')
      await sleep(9000)
      shot('icon-updated-eid-open')
      await home()
      const e = await changed('IconEid')
      is(e === 'IconEid', 'on the Eid its icon is the one entry', e)
      menu('on the Eid', 'IconEid')
      is(alarms().length > 0, 'the prayers are still set', `${alarms().length}`)
      await tapIcon('on the Eid', 'updated-eid')
      await pinned('on the Eid')
      await dragged('on the Eid', 'updated-eid')
    } finally {
      quiet(() => sh('svc wifi enable; svc data enable'))
    }
  })
  await scene('the updated app after Ramadan', () => after('updated', 'home'))
  await scene('the update with the launcher not running', async () => {
    await older('stopped')
    const launcher = sh('cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME').split('\n').pop().split('/')[0]
    sh('am start -a android.settings.SETTINGS')
    await sleep(5000)
    sh(`am force-stop ${launcher}`)
    adb('install', '-r', '-g', process.env.APK)
    sh(`am force-stop ${launcher}`)
    say(`   the launcher, ${launcher}, stopped before the update and after it`)
    await sleep(15_000)
    await tapIcon('updated with the launcher not running', 'stopped-updated')
    const kept = await dragged('updated with the launcher not running', 'stopped-updated', KEEPS())
    await pinned('updated with the launcher not running')
    say(`   the app's widgets on the home screen: ${bound() || 'none'}`)
    // does the icon this launcher kept by its old name follow?
    await start()
    await go('/')
    await until('the question', ASK, 90_000)
    await press('«نعم، بدّلها»', `document.querySelector('[data-testid=occasion-icon-yes]')`)
    await sleep(3000)
    await home()
    is((await changed('IconRamadan')) === 'IconRamadan', 'Ramadan’s is the one entry', entries().join(', '))
    await tapIcon('after the change, on that home screen', 'stopped-ramadan')
    if (kept) await dragged('after the change, on that home screen', 'stopped-ramadan')
    await pinned('after the change, on that home screen')
  })
  // last, for its lock: Android 10's own machine froze at the waking of the screen (run 52127413184), and nothing after it was seen
  await scene('a new install, in Ramadan', async () => {
    await fresh(process.env.APK)
    setDate('2027-02-10T11:40:00+03:00')
    is(entries().join() === ORD, 'one entry, the ordinary icon’s', entries().join(', '))
    is(await putOnHome('new'), 'the icon is carried to the home screen')
    await putWidget('new')
    seedIt()
    await start()
    await sleep(2000)
    await pin()
    await dragOut('new')
    await ramadan('new', { whole: true })
  })
  await scene('after Ramadan', () => after('new', 'back'))
}

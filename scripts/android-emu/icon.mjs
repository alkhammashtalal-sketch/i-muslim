// The app's icon in Ramadan, and back (Talal, 27 December 2026 15:30; AppIconPlugin.java): the launcher's entry goes from one alias to
// another, which a phone may answer by taking the icon off the home screen, or the alarms, the widgets and a pinned dhikr with it. So
// each is looked at before the change, after it, after the occasion, and after an update from an app whose entry was MainActivity itself
// (1.3.4; OLD_APK). The phone's own launcher, its own finger, its own word: a picture of the home screen at every step.
import fs from 'node:fs'
import path from 'node:path'

const NAME = /^(مسلم|Muslim)$/

export async function icon({ js, seed, start, press, until, sh, adb, say, shot, scene, front, quiet, sleep, ID, OUT, is }) {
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
  const home = async () => {
    sh('input keyevent HOME')
    await sleep(1500)
    sh('input keyevent HOME')
    await sleep(2500)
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
  const drawer = async (label) => {
    await home()
    sh(`input swipe ${W >> 1} ${Math.round(H * 0.8)} ${W >> 1} ${Math.round(H * 0.2)} 250`)
    await sleep(3500)
    for (let k = 0; k < 8; k++) {
      const it = nodes(label).find((n) => NAME.test(n.text.trim()) && n.w > 0 && n.y < H * 0.92)
      if (it) return it
      sh(`input swipe ${W >> 1} ${Math.round(H * 0.75)} ${W >> 1} ${Math.round(H * 0.35)} 400`)
      await sleep(1500)
    }
    return null
  }
  /** As a person puts it there: held in the list of all apps, and carried to the home screen. */
  const putOnHome = async (name) => {
    if ((await onHome(`${name}-was`)).length) return true
    const it = await drawer(`icon-${name}-list`)
    shot(`icon-${name}-list`)
    if (!it) return false
    sh(`input draganddrop ${it.x} ${it.y} ${Math.round(W * 0.3)} ${Math.round(H * 0.45)} 3000`)
    await sleep(3000)
    return (await onHome(`${name}-put`)).length > 0
  }
  /** One of the app's widgets, from the icon's own menu on the home screen. Where the launcher has it otherwise, it is said and no more. */
  const putWidget = async (name) => {
    const [i] = await onHome(`${name}-for-widget`)
    if (!i) return
    sh(`input swipe ${i.x} ${i.y} ${i.x} ${i.y} 1200`)
    await sleep(2500)
    const w = nodes(`icon-${name}-menu`).find((n) => /^(Widgets|الأدوات|التطبيقات المصغّرة)$/i.test(n.desc || n.text))
    shot(`icon-${name}-menu`)
    if (w) {
      sh(`input tap ${w.x} ${w.y}`)
      await sleep(4000)
      const all = nodes(`icon-${name}-widgets`)
      shot(`icon-${name}-widgets`)
      const cell = all.find((n) => /widget_preview|WidgetCell|widget_cell|widget_image/i.test(`${n.id} ${n.cls}`) && n.w > 60 && n.h > 40)
      if (cell) {
        sh(`input draganddrop ${cell.x} ${cell.y} ${W >> 1} ${Math.round(H * 0.25)} 3000`)
        await sleep(5000)
      }
    }
    await home()
    shot(`icon-${name}-with-widget`)
    say(`   the app's widgets on the home screen: ${bound() || 'none (the launcher did not take one: looked at in the pictures)'}`)
  }
  const pin = async () => {
    const r = await js(`window.Capacitor.nativePromise('AndroidShortcuts', 'pin', { id: 'check-pin', label: 'ذكر', url: 'imuslim://today/adhkar', icon: 'home' }).then((x) => JSON.stringify(x)).catch((e) => String(e))`)
    await sleep(4000)
    const b = nodes('icon-pin').find((n) => /^(add automatically|add to home screen|add|إضافة.*)$/i.test(n.text.trim()))
    if (b) sh(`input tap ${b.x} ${b.y}`)
    await sleep(3000)
    say(`   a dhikr pinned: ${r}, ${b ? `«${b.text}» pressed` : 'the phone asked nothing'}`)
  }
  const pinned = async (what) => {
    await home()
    const p = nodes('icon-pinned').find((n) => n.text.trim() === 'ذكر')
    if (!p) return say(`   ${what}: no pinned dhikr on this home screen`)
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
    'muslim.adhan.v1': JSON.stringify({ modes: { asr: 'full', maghrib: 'full' } }),
  }
  const seedIt = () => seed({ lang: 'ar', content: 'ar' }, { more: BELLS })
  quiet(() => sh(`appops set ${ID} SCHEDULE_EXACT_ALARM allow`))
  quiet(() => sh(`cmd notification allow_dnd ${ID}`))
  const plan = () => { try { return JSON.parse(quiet(() => sh(`cat /data/data/${ID}/shared_prefs/muslim.adhanAlarms.xml`)).match(/name="saved">([\s\S]*?)<\/string>/)[1].replaceAll('&quot;', '"').replaceAll('&amp;', '&')).items } catch { return [] } }
  const runs = (s) => new RegExp(`${s}[\\s\\S]{0,2500}?isForeground=true`).test(quiet(() => sh(`dumpsys activity services ${ID}`)))
  const wait = async (f, ms) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(1000)) if (f()) return true; return f() }
  const ASK = `document.querySelector('[data-testid=occasion-icon]')`

  const ramadan = async (name) => {
    // 3 Ramadan 1448, before noon in Riyadh
    setDate('2027-02-10T11:50:00+03:00')
    await sleep(2000)
    await start()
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
    const mid = alarms()
    await start()
    await until('the question again', ASK, 90_000)
    await press('«نعم، بدّلها»', `document.querySelector('[data-testid=occasion-icon-yes]')`)
    await sleep(3000)
    is(entries().join() === 'IconDefault', 'with the app in front nothing changes yet', entries().join(', '))
    const was = quiet(() => sh(`pidof ${ID}`))
    await home()
    const e = await changed('IconRamadan')
    is(e === 'IconRamadan', 'three seconds after the app is left, Ramadan’s is the one entry', e)
    say(`   the app's process ${was === quiet(() => sh(`pidof ${ID}`)) ? 'goes on' : 'was ended by the phone'}`)
    sameAlarms(mid.length ? mid : before, alarms(), 'after the change')
    is(bound() === w, 'the widgets are as they were', `${w || 'none'} → ${bound() || 'none'}`)
    if (old) {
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
  const after = async (name) => {
    // the third day after the Eid of the calendar, nobody having announced anything
    setDate('2027-03-12T10:00:00+03:00')
    await sleep(2000)
    await start()
    await sleep(9000)
    is(!(await js(`!!${ASK}`)), 'after the occasion nothing is asked')
    await home()
    const e = await changed('IconDefault')
    is(e === 'IconDefault', 'after the occasion the ordinary icon is the one entry again', e)
    is(alarms().length > 0, 'the prayers are still set', `${alarms().length}`)
    await tapIcon('after the occasion', `${name}-after`)
    await pinned('after the occasion')
    say(`   the app's widgets on the home screen: ${bound() || 'none'}`)
  }

  await scene('a new install, in Ramadan', async () => {
    setDate('2027-02-10T11:40:00+03:00')
    await home()
    is(await putOnHome('new'), 'the icon is carried to the home screen')
    await putWidget('new')
    seedIt()
    await start()
    await sleep(2000)
    await pin()
    await ramadan('new')
  })
  await scene('after Ramadan', () => after('new'))
  await scene('an app whose entry was MainActivity, updated', async () => {
    const old = process.env.OLD_APK
    if (!old || !fs.existsSync(old)) throw new Error('no older app')
    adb('uninstall', ID)
    await sleep(3000)
    adb('install', '-r', '-g', old)
    quiet(() => sh(`appops set ${ID} SCHEDULE_EXACT_ALARM allow`))
    quiet(() => sh(`cmd notification allow_dnd ${ID}`))
    setDate('2027-02-10T11:30:00+03:00')
    is(entries().join() === 'MainActivity', 'the older app’s entry is MainActivity', entries().join(', '))
    is(await putOnHome('old'), 'the icon is carried to the home screen')
    await putWidget('old')
    seedIt()
    await start('imuslim://today/times')
    await wait(() => alarms().length > 0, 60_000)
    await pin()
    await home()
    adb('install', '-r', '-g', process.env.APK)
    await sleep(15_000)
    is(entries().join() === 'IconDefault', 'updated: the ordinary icon is the one entry', entries().join(', '))
    await tapIcon('updated, before any change', 'updated')
    await pinned('updated, before any change')
    say(`   the app's widgets on the home screen: ${bound() || 'none'}`)
    await ramadan('updated')
  })
  await scene('the updated app after Ramadan', () => after('updated'))
}

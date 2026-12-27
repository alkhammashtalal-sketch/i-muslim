// Every ayah's number as the phone's own web view draws it, in every look, read and compared (the coordinator, 27 December 2026
// 13:45: «أضف فحصًا دائمًا يقرأ رقم كل آية مرسومًا على محرك 74 لكل الأنماط»). Android 10's web view turned the digits of 249 of the
// 286 numbers round in the Complex's face (12 stood as «٢١»), and nothing that reads the page's words can see it: the words are right.
//
// So the drawing itself is read. On the phone, over the app's own page and by the app's own styles, the 286 numbers stand in one
// table: in each place that has a marker, in each look, and on a canvas as the cards and the shared picture write them. The same
// numbers in the same face are drawn on this machine by its own current Chrome, one plain cell each, without a line of the app's.
// Each of the phone's cells is set beside all the 286 of that table, and the one it is most like must be its own number.
//
// And the check is asked whether it sees: on a web view older than Chrome 99 the same table without the app's cure must come out wrong
// for at least 200 numbers. If it does not, the check is blind and says so.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const LAST = 286, COLS = 12, CELL = 32, AT = 8
/** On the phone's own screen the table stands this much lower, clear of the clock's line, with a corner of a colour the app has nowhere. */
const LOWER = 48, CORNER = 6
const arabic = (n) => String(n).replace(/\d/g, (d) => String.fromCharCode(0x660 + Number(d)))

/** Run on the phone's page: the table of one place; says the face, the size and the weight its numbers have there. */
const TABLE = (place, how) => `(async () => {
  const old = document.getElementById('nums-check'); if (old) old.remove()
  await document.fonts.load('28px "KFGQPC Hafs"', '\\u0662').catch(() => 0)
  await document.fonts.ready
  await new Promise((r) => setTimeout(r, 400))
  const g = document.createElement('div'), w = document.createElement('div')
  g.id = 'nums-check'
  g.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;background:#fff;z-index:2147483647;overflow:hidden'
  w.className = ${JSON.stringify(place)}
  w.style.cssText = 'display:block;position:absolute;left:${AT}px;top:${LOWER + AT}px;width:${COLS * CELL}px;height:800px;margin:0;padding:0;border:0;background:#fff;transform:none;animation:none;opacity:1;visibility:visible;max-width:none;max-height:none;overflow:visible;direction:ltr'
  const z = document.createElement('div')
  z.style.cssText = 'position:absolute;left:0;top:${LOWER}px;width:${CORNER}px;height:${CORNER}px;background:#ff00ff'
  g.appendChild(z); g.appendChild(w); document.body.appendChild(g)
  const cut = ${JSON.stringify(how)}, ar = (n) => String(n).replace(/[0-9]/g, (d) => String.fromCharCode(0x660 + Number(d)))
  if (cut === 'canvas') {
    const c = document.createElement('canvas'), k = devicePixelRatio, x = c.getContext('2d'), face = '"KFGQPC Hafs"'
    c.width = ${COLS * CELL + 2 * AT} * k; c.height = ${24 * CELL + 2 * AT} * k; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height)
    x.font = '100px ' + face
    // as quran/whole-number.ts has it for the cards and the shared picture
    const turn = x.measureText('\\u0662\\u0665\\u0665').width > 1.5 * x.measureText('\\u0667').width
    x.setTransform(k, 0, 0, k, ${AT} * k, ${AT} * k); x.font = '400 28px ' + face; x.textAlign = 'center'; x.direction = 'rtl'; x.fillStyle = '#6b4f16'
    for (let n = 1; n <= ${LAST}; n++) { const i = n - 1, t = ar(n); x.fillText(turn ? '\\u202E' + t + '\\u202C' : t, (i % ${COLS}) * ${CELL} + 16, Math.floor(i / ${COLS}) * ${CELL} + 22.75) }
    // the file it is saved as, which is how a card leaves the app (the emulator's screen shows no canvas at all)
    window.__nums = c.toDataURL('image/png').split(',')[1]
    return JSON.stringify({ family: face, size: 28, weight: '400', turn, file: window.__nums.length })
  }
  for (let n = 1; n <= ${LAST}; n++) {
    const i = n - 1, cell = document.createElement('div'), m = document.createElement('span'), t = document.createElement('span')
    cell.style.cssText = 'position:absolute;width:${CELL}px;height:${CELL}px;direction:rtl;left:' + (i % ${COLS}) * ${CELL} + 'px;top:' + Math.floor(i / ${COLS}) * ${CELL} + 'px'
    m.className = 'mkp'; m.style.cssText = 'position:absolute;left:2px;top:2px;width:28px;height:28px'
    t.className = 'mkp-n'; t.textContent = ar(n)
    if (cut === 'uncured') t.style.cssText = 'direction:ltr;unicode-bidi:normal'
    m.appendChild(t); cell.appendChild(m); w.appendChild(cell)
  }
  const s = getComputedStyle(w.querySelector('.mkp-n'))
  // at a larger text the rings of one row reach the next one's: written small enough to stand apart, in the same face and the same way
  if (parseFloat(s.fontSize) > 32) for (const t of w.querySelectorAll('.mkp-n')) t.style.setProperty('font-size', '30px', 'important')
  return JSON.stringify({ family: s.fontFamily, size: parseFloat(s.fontSize), weight: s.fontWeight, turn: /override/.test(s.unicodeBidi) })
})()`

/** The app's own font file for a face, out of the package. */
function fontOf(family, weight) {
  const hafs = /KFGQPC Hafs/.test(family.split(',')[0])
  const names = execFileSync('unzip', ['-Z1', process.env.APK], { encoding: 'utf8', maxBuffer: 64e6 }).split('\n')
  const want = hafs ? /UthmanicHafs1[^/]*\.ttf$/ : new RegExp(`ibm-plex-sans-arabic-arabic-${weight}-normal[^/]*\\.woff2$`)
  const name = names.find((x) => want.test(x))
  if (!name) throw new Error(`no file of «${family.split(',')[0]}» ${weight} in the package`)
  return { data: execFileSync('unzip', ['-p', process.env.APK, name], { maxBuffer: 64e6 }), kind: /\.ttf$/.test(name) ? 'truetype' : 'woff2' }
}
const made = new Map()
/** The same table drawn by this machine's own Chrome in the plain face. */
function drawnHere({ family, size, weight }, dpr) {
  const key = `${family.split(',')[0]} ${size} ${weight}`
  if (made.has(key)) return made.get(key)
  const f = fontOf(family, weight), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nums-')), out = path.join(process.env.OUT, `numbers-own-${made.size + 1}.png`)
  const cells = Array.from({ length: LAST }, (_, i) => `<b style="left:${AT + (i % COLS) * CELL}px;top:${AT + Math.floor(i / COLS) * CELL}px">${arabic(i + 1)}</b>`).join('')
  fs.writeFileSync(path.join(dir, 'own.html'), `<!doctype html><meta charset=utf8><style>@font-face{font-family:own;src:url(data:font/${f.kind === 'woff2' ? 'woff2' : 'ttf'};base64,${f.data.toString('base64')}) format('${f.kind}')}body{margin:0;background:#fff}b{position:absolute;width:${CELL}px;height:${CELL}px;display:flex;align-items:center;justify-content:center;font:400 ${size}px/1 own;color:#6b4f16}</style>${cells}`)
  execFileSync(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--hide-scrollbars', '--disable-gpu', '--font-render-hinting=none', '--disable-lcd-text', `--force-device-scale-factor=${dpr}`, '--window-size=420,820', '--virtual-time-budget=8000', `--user-data-dir=${path.join(dir, 'p')}`, `--screenshot=${out}`, `file://${path.join(dir, 'own.html')}`], { stdio: 'ignore', timeout: 120_000 })
  made.set(key, fs.readFileSync(out))
  return made.get(key)
}
/** The picture from the table's corner on, wherever the page stands on the screen. */
function fromCorner(img) {
  for (let y = 0; y < img.h / 3; y++) {
    const [r, g, b] = img.at(2, y)
    if (r > 230 && g < 40 && b > 230) return { w: img.w, h: img.h - y, at: (x, q) => img.at(x, q + y) }
  }
  throw new Error('the table is not on the screen')
}
const N = 28
/** Each cell's ink, brought to one square by its own box (its height and width in one measure): what is written, wherever it stands. */
function read(img, dpr) {
  const side = Math.round(CELL * dpr)
  return Array.from({ length: LAST }, (_, i) => {
    const x0 = Math.round((AT + (i % COLS) * CELL) * dpr), y0 = Math.round((AT + Math.floor(i / COLS) * CELL) * dpr), v = new Float32Array(side * side)
    let most = 0
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) { const [r, g, b] = img.at(x0 + x, y0 + y), d = 255 - (0.3 * r + 0.59 * g + 0.11 * b); v[y * side + x] = d; if (d > most) most = d }
    if (most < 40) return null
    let l = side, r = 0, t = side, b = 0
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) if (v[y * side + x] > most * 0.4) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y }
    const w = r - l + 1, h = b - t + 1, k = Math.max(w, h) / N, out = new Float32Array(N * N), cx = l + w / 2, cy = t + h / 2
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      // the mean of the small square of the picture that this one stands for
      let s = 0, c = 0
      for (let j = 0; j < 3; j++) for (let q = 0; q < 3; q++) { const px = Math.floor(cx + (x + (q + 0.5) / 3 - N / 2) * k), py = Math.floor(cy + (y + (j + 0.5) / 3 - N / 2) * k); if (px >= 0 && py >= 0 && px < side && py < side) s += v[py * side + px]; c++ }
      out[y * N + x] = s / c / most
    }
    return { shape: out, v, side, most, cx, cy }
  })
}
/** Two cells laid one on the other at the phone's own points, at the best of 25 places round their middles: the last word between numbers
 *  that differ by one small digit («٦٩» and «٦٦» at 11 points, where a third of a point aside weighs more than the digit). */
function laid(a, b, limit = Infinity) {
  const X = Math.round(a.cx - b.cx), Y = Math.round(a.cy - b.cy), n = a.side
  let least = limit
  for (let sy = Y - 2; sy <= Y + 2; sy++) for (let sx = X - 2; sx <= X + 2; sx++) {
    let s = 0
    for (let y = 0; y < n && s < least; y++) for (let x = 0; x < n; x++) {
      const px = x - sx, py = y - sy, d = a.v[y * n + x] / a.most - (px >= 0 && py >= 0 && px < n && py < n ? b.v[py * n + px] / b.most : 0)
      s += d * d
    }
    if (s < least) least = s
  }
  return least
}
/** A number in a face of separate digits, cut into them from left to right: an engine may set two of them nearer each other than another
 *  does («٨٧» a point and a half on Android 10), and laid as one picture it was then read as «٨٢», right as it stood. */
function digits({ v, side: n, most }) {
  const mark = new Uint8Array(n * n), out = []
  for (let i = 0; i < v.length; i++) {
    if (mark[i] || v[i] <= most * 0.4) continue
    const one = [], line = [i]
    mark[i] = 1
    while (line.length) {
      const c = line.pop(), x = c % n, y = (c - x) / n
      one.push(c)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const q = x + dx, w = y + dy, k = w * n + q
        if (q >= 0 && w >= 0 && q < n && w < n && !mark[k] && v[k] > most * 0.4) { mark[k] = 1; line.push(k) }
      }
    }
    if (one.length < 3) continue
    const xs = one.map((c) => c % n), ys = one.map((c) => Math.floor(c / n)), cx = (Math.min(...xs) + Math.max(...xs) + 1) / 2, cy = (Math.min(...ys) + Math.max(...ys) + 1) / 2
    // the digit and its soft edge in a square of its own, and nothing of the one beside it
    const m = Math.ceil(n * 0.6), ox = Math.round(cx - m / 2), oy = Math.round(cy - m / 2), only = new Float32Array(m * m), mine = new Set(one)
    for (const c of one) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = (c % n) + dx, y = Math.floor(c / n) + dy, k = y * n + x
      if (x >= 0 && y >= 0 && x < n && y < n && x >= ox && y >= oy && x < ox + m && y < oy + m && (v[k] <= most * 0.4 || mine.has(k))) only[(y - oy) * m + x - ox] = v[k]
    }
    out.push({ v: only, side: m, most, cx: cx - ox, cy: cy - oy, at: cx })
  }
  return out.sort((a, b) => a.at - b.at)
}
/** The ten digits as this machine draws them, a few of each, from the numbers that fall into as many pieces as they have digits. */
function tenOf(own) {
  const ten = Array.from({ length: 10 }, () => [])
  for (let i = 0; i < own.length; i++) {
    const name = String(i + 1), cut = digits(own[i])
    if (cut.length === name.length) cut.forEach((d, k) => ten[name[k]].length < 4 && ten[name[k]].push(d))
  }
  return ten.every((x) => x.length) ? ten : null
}
/** The number that is written, digit by digit from left to right, each as the one of the ten it lies on best. */
const spelt = (cut, ten) => Number(cut.map((d) => { let best = Infinity, as = ''; ten.forEach((all, n) => all.forEach((x) => { const s = laid(d, x, best); if (s < best) (best = s, as = n) })); return as }).join(''))
const off = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d } return s }
/** What the numbers are read as: the numbers that are not themselves, as «12 → 21». */
export function misread(phone, own, dpr, family = 'KFGQPC Hafs', told = (i) => i) {
  // the Complex's face draws a number whole, ring and digits; the others write digit after digit, and there a number that falls into as many
  // pieces as it has digits is read digit by digit (two that touch are one piece, and such a number is read whole)
  const cells = read(phone, dpr), p = cells.map((_, i) => cells[told(i)]), o = read(own, dpr), wrong = []
  const lost = o.findIndex((x) => !x)
  if (lost >= 0) throw new Error(`this machine drew no ${lost + 1}`)
  const ten = /KFGQPC Hafs/.test(family.split(',')[0]) ? null : tenOf(o)
  for (let i = 0; i < LAST; i++) {
    if (!p[i]) { wrong.push(`${i + 1} → nothing`); continue }
    const cut = ten ? (p[i].digits ??= digits(p[i])) : []
    if (cut.length === String(i + 1).length && ten) {
      const as = spelt(cut, ten)
      if (as !== i + 1) wrong.push(`${i + 1} → ${as}`)
      continue
    }
    // the eight it is most like of all the 286 by their shape, then the one of them it lies on best
    const like = o.map((x, j) => [off(p[i].shape, x.shape), j]).sort((a, b) => a[0] - b[0])
    let best = Infinity, as = -1
    for (const [, j] of like.slice(0, 8)) { const d = laid(p[i], o[j], best); if (d < best) (best = d, as = j) }
    if (as !== i) wrong.push(`${i + 1} → ${as + 1}`)
  }
  return wrong
}

/** The round: `hands` are page.mjs's own (the phone's page, its picture, what is said and counted). */
export async function numbers({ js, seed, start, go, press, until, sh, picture, screen, say, fail, png }) {
  const ink = ['is-reading', 'ayah-sheet', 'rdd-preview', 'mp-fallback', 'aq-reply', 'dhikr-ayat']
  let turns = null
  for (const [look, places] of [['ink', ink], ['ornate', ['mushaf-text', 'dhikr-ayat', '']]]) {
    seed({ lang: 'ar', content: 'ar' }, { more: { 'muslim.style.v1': JSON.stringify({ style: look, appearance: 'day' }) } })
    await start('imuslim://quran')
    await go('/quran/2')
    await new Promise((r) => setTimeout(r, 4000))
    const { dpr, agent, style, wide } = JSON.parse(await js(`JSON.stringify({ dpr: devicePixelRatio, agent: navigator.userAgent, style: document.documentElement.getAttribute('data-style'), wide: innerWidth })`))
    const chrome = Number((/Chrome\/(\d+)/.exec(agent) || [])[1])
    if (turns === null) say(`== the 286 numbers, web view ${chrome}, ${wide} points at ${dpr}`)
    if ((style === 'ink') !== (look === 'ink')) { fail(`${look}: the page stands in another look (${style})`); continue }
    const all = places.map((p) => [p, 'as the app has it'])
    if (look === 'ink') all.push(['', 'canvas'], ['is-reading', 'uncured'])
    for (const [place, how] of all) {
      const what = `${look}, ${how === 'canvas' ? 'a card and the shared picture' : place ? `.${place}` : 'a marker by itself'}`
      try {
        const face = JSON.parse(await js(TABLE(place, how)))
        if (look === 'ink' && how !== 'canvas' && !/KFGQPC Hafs/.test(face.family.split(',')[0])) { fail(`${what}: its number is in «${face.family.split(',')[0]}»`); continue }
        await new Promise((r) => setTimeout(r, 1200))
        const name = `numbers-${look}-${how === 'canvas' ? 'canvas' : place || 'alone'}${how === 'uncured' ? '-uncured' : ''}`
        let shot
        if (face.file) {
          let b = ''
          for (let i = 0; i < face.file; i += 200_000) b += await js(`window.__nums.slice(${i}, ${i + 200_000})`)
          shot = Buffer.from(b, 'base64')
          fs.writeFileSync(path.join(process.env.OUT, `${name}.png`), shot)
          shot = png(shot)
          // Android 10's web view (74) gives no picture of its page: the phone's own screen then, which is what a person sees
        } else shot = fromCorner(png(chrome < 80 ? await screen(name) : await picture(name)))
        const wrong = misread(shot, png(drawnHere(face, dpr)), dpr, face.family)
        if (how === 'uncured') {
          turns = wrong.length
          if (chrome < 99 && wrong.length < 200) fail(`the check is blind: without the cure it reads only ${wrong.length} wrong on web view ${chrome}`)
          else say(`   without the cure: ${wrong.length} wrong (${wrong.slice(0, 4).join(', ')})`)
          continue
        }
        if (wrong.length) fail(`${what}: ${wrong.length} of ${LAST} read as another number: ${wrong.slice(0, 8).join(', ')}`)
        else say(`PASS ${what}: every number from 1 to ${LAST} reads as itself${face.turn ? ' (cured)' : ''}`)
      } catch (e) {
        fail(`${what}: ${e.message.split('\n')[0]}`)
      }
    }
  }
  // The phone's own font size: the old web view writes it on a canvas outside the page too, by which the app knows the ring, and at 1.15
  // the cure stood off and the numbers were turned again (the reviewer's reading of Chromium 74, 27 December 2026). At each size the
  // numbers are read again, and what a person sees is kept to be looked at: a real sura, a card by the app's own hand, and the welcome.
  try {
    for (const size of ['1.0', '1.15', '1.3', '2.0']) {
      sh(`settings put system font_scale ${size}`)
      seed({ lang: 'ar', content: 'ar' }, { more: { 'muslim.style.v1': JSON.stringify({ style: 'ink', appearance: 'day' }) } })
      try {
        await start('imuslim://quran')
        await go('/quran/2')
        await new Promise((r) => setTimeout(r, 5000))
        const { dpr, chrome, marked } = JSON.parse(await js(`JSON.stringify({ dpr: devicePixelRatio, chrome: Number((/Chrome\\/(\\d+)/.exec(navigator.userAgent) || [])[1]), marked: document.documentElement.hasAttribute('data-number-rtl') })`))
        say(`== the phone's font size ${size}`)
        // the web view leaves the sizes as they are written, and the page's root has the phone's (PhoneTextPlugin.java, 1.4.0)
        const read = JSON.parse(await js(`(() => { const e = document.createElement('span'); e.style.cssText = 'position:absolute;visibility:hidden;font-size:100px'; document.body.appendChild(e); const px = parseFloat(getComputedStyle(e).fontSize); e.remove(); return JSON.stringify({ px, root: parseFloat(getComputedStyle(document.documentElement).fontSize) }) })()`))
        const as = Math.abs(read.px - 100) < 0.5 && Math.abs(read.root - 16 * Math.min(2, Number(size))) < 0.2
        if (as) say(`PASS font size ${size}: what is written 100 px is 100, and the root is ${read.root}`)
        else fail(`font size ${size}: what is written 100 px is ${read.px}, and the root is ${read.root}`)
        if (marked !== chrome < 99) fail(`font size ${size}: the page is ${marked ? '' : 'not '}marked for the cure on web view ${chrome}`)
        else say(`PASS font size ${size}: the page is ${marked ? '' : 'not '}marked for the cure`)
        await js(`(() => { const e = [...document.querySelectorAll('.mkp-n')].find((x) => /\u0661\u0662/.test(x.textContent)); if (e) e.scrollIntoView({ block: 'center' }); return !!e })()`)
        await new Promise((r) => setTimeout(r, 1500))
        await screen(`numbers-sura-${size}`)
        if (size !== '1.0')
          for (const place of ['is-reading', 'dhikr-ayat']) {
            const face = JSON.parse(await js(TABLE(place, 'as the app has it')))
            await new Promise((r) => setTimeout(r, 1200))
            const name = `numbers-ink-${place}-${size}`
            const wrong = misread(fromCorner(png(chrome < 80 ? await screen(name) : await picture(name))), png(drawnHere(face, dpr)), dpr, face.family)
            if (wrong.length) fail(`font size ${size}, .${place}: ${wrong.length} of ${LAST} read as another number: ${wrong.slice(0, 8).join(', ')}`)
            else say(`PASS font size ${size}, .${place}: every number from 1 to ${LAST} reads as itself${face.turn ? ' (cured)' : ''}`)
          }
        // a card of 2:12, drawn by the app's own code; the first three of its files are kept (the cover, and the ayah with its number)
        await go('/quran/2/12')
        await until('the ayah’s sheet', `document.querySelector('[data-testid=make-cards]')`, 60000)
        await press('«صمّم بطاقة»', `document.querySelector('[data-testid=make-cards]')`)
        await until('the card drawn', `document.querySelector('[data-testid=cards-preview][data-ready=true] img.cd-thumb')`, 90000)
        await new Promise((r) => setTimeout(r, 3000))
        await screen(`numbers-card-screen-${size}`)
        for (const k of [0, 1, 2]) {
          const long = Number(await js(`(() => { const i = document.querySelectorAll('[data-testid=cards-preview] img.cd-thumb')[${k}]; if (!i) return 0; const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); window.__card = c.toDataURL('image/png').split(',')[1]; return window.__card.length })()`))
          let b = ''
          for (let i = 0; i < long; i += 200_000) b += await js(`window.__card.slice(${i}, ${i + 200_000})`)
          if (b) fs.writeFileSync(path.join(process.env.OUT, `numbers-card${k + 1}-${size}.png`), Buffer.from(b, 'base64'))
        }
        say(`   a card of 2:12 and the sura are kept to be looked at`)
      } catch (e) {
        fail(`font size ${size}: ${e.message.split('\n')[0]}`)
      }
      try {
        seed({ lang: 'ar', content: 'ar' })
        await start(null, { welcome: true })
        await new Promise((r) => setTimeout(r, 4000))
        await screen(`numbers-welcome-${size}`)
      } catch (e) {
        fail(`font size ${size}, the welcome: ${e.message.split('\n')[0]}`)
      }
    }
    // and what people open every day, at the two larger sizes, to be looked at
    for (const size of ['1.3', '2.0']) {
      sh(`settings put system font_scale ${size}`)
      try {
        seed({ lang: 'ar', content: 'ar' }, { more: { 'muslim.style.v1': JSON.stringify({ style: 'ink', appearance: 'day' }) } })
        await start('imuslim://quran')
        for (const [name, route] of [['home', '/'], ['times', '/today/times'], ['ask', '/ask'], ['quran', '/quran'], ['ayah', '/quran/2/255'], ['adhkar', '/today/adhkar'], ['names', '/today/names'], ['tasbih', '/today/tasbih'], ['calendar', '/today/calendar'], ['qibla', '/today/qibla'], ['month', '/today/month'], ['language', '/language']]) {
          await go(route)
          await new Promise((r) => setTimeout(r, 2500))
          await screen(`font-${size}-${name}`)
        }
        say(`   the pages at ${size} are kept to be looked at`)
      } catch (e) {
        fail(`the pages at ${size}: ${e.message.split('\n')[0]}`)
      }
    }
  } finally {
    sh('settings put system font_scale 1.0')
  }
}

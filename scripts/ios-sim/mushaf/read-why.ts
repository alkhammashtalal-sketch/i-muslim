// Where the reading stands and what is kept of it, told step by step (cloud.sh mushaf with «why» in LIST puts this beside web/src/sky-test.ts, in a
// TEST build alone; no other build holds it). In run 52328260012 a sura left at ayah 22 opened at 23 after the app was shut. It only looks: nothing
// is moved or written but its own notes, kept in localStorage since a start by XCUITest has no console; the next start by the console prints them.
import { deviceStorage } from './storage/device'

const KEY = 'readwhy'
const MAX = 4000

export function readWhy() {
  const old = localStorage.getItem(KEY)
  const notes: string[] = old ? (JSON.parse(old) as string[]) : []
  notes.forEach((n, i) => console.log(`READWHY ${i} ${n}`))
  console.log('READWHY end')
  const say = (n: string) => {
    if (notes.length < MAX) notes.push(`${Math.round(performance.now())} ${n}`)
  }
  const kept = () => `${/"18":\[(\d+)/.exec(deviceStorage.getItem('muslim.reader.places.v1') ?? '')?.[1] ?? '-'}/${/"last":\{"sura":18,"aya":(\d+)/.exec(deviceStorage.getItem('imuslim.reader.v1') ?? '')?.[1] ?? '-'}`
  say(`== start, kept ${kept()}`)
  const into = Element.prototype.scrollIntoView
  let asked = 0
  Element.prototype.scrollIntoView = function (this: Element, a?: boolean | ScrollIntoViewOptions) {
    say(`into ${this.id} ${JSON.stringify(a)}`)
    asked = performance.now()
    into.call(this, a)
  }
  document.addEventListener(
    'scroll',
    () => {
      if (!asked) return
      say(`its scroll told ${Math.round(performance.now() - asked)} later`)
      asked = 0
    },
    { capture: true, passive: true },
  )
  let was = ''
  let at = 0
  const look = () => {
    requestAnimationFrame(look)
    const el = document.getElementById('main')
    const first = document.getElementById('a-22')?.getClientRects()[0]
    const next = document.getElementById('a-23')?.getClientRects()[0]
    const top = el ? el.getBoundingClientRect().top + (parseFloat(getComputedStyle(el).scrollPaddingTop) || 0) : 0
    const label = document.querySelector('[data-testid="reading-bookmark"]')?.getAttribute('aria-label') ?? '-'
    const now = `bars ${el?.dataset.bars ?? '-'} bar ${el?.style.getPropertyValue('--rdr-bar') || '-'} tall ${el?.scrollHeight ?? 0} font ${document.fonts.status} label ${label} kept ${kept()} shown ${document.visibilityState}`
    const where = `y ${Math.round(el?.scrollTop ?? 0)} line ${Math.round(top)} a22 ${first ? `${first.top.toFixed(1)}+${first.height.toFixed(1)}` : '-'} a23 ${next ? next.top.toFixed(1) : '-'}`
    const t = performance.now()
    // each change of what it is; the scrolling itself four times a second
    if (now === was.split(' | ')[0] && (`${now} | ${where}` === was || t - at < 250)) return
    was = `${now} | ${where}`
    at = t
    say(`${where} ${now}`)
  }
  requestAnimationFrame(look)
  document.addEventListener('visibilitychange', () => say(`visibility ${document.visibilityState}`))
  window.addEventListener('pagehide', () => say('pagehide'))
  setInterval(() => localStorage.setItem(KEY, JSON.stringify(notes)), 400)
}

// The iOS simulator's shots of the calendar and «أضف إلى تقويم الجهاز» (reply 0062, reply 0072 item 14), in TEST builds
// only: built in when VITE_CAL_TEST=1 (never set for the store or the web; main.tsx imports this file behind that switch,
// so other builds do not contain it), as sky-test.ts is for the sky. Before the first paint it reads /cal-test.json, which
// web/scripts/cal-sim-shots.sh writes into the installed app's own folder for each shot, then:
//   - saves the interface language, «welcomed» and the user's Hijri offset, as a user who chose them would have;
//   - sets the text size (the phone's Dynamic Type at 135%);
//   - after the page is drawn, plays the shot's steps: a tap on a button found by its selector (and, with `text`, by its
//     visible text), text typed into a field, or a scroll to an element, each waiting for its element up to ten seconds.
// Nothing here reaches the server or the calendar by itself: the steps press the page's own buttons, so the event is
// created by the same code as a person's tap. The simulator's calendar is its own, never Talal's.
import { deviceStorage } from './storage/device'
type Step = { tap: string; text?: string } | { type: string; value: string } | { scroll: string } | { wait: number } | { style: string; prop: string; value: string } | { dump: string }
/** `store`: keys of the storage layer written before the first paint, as a person's own use would have left them (the
 *  goals and their reminders of add-on 0072-add280's shots). */
type CalTest = { lang?: string; textScale?: string; offset?: number; steps?: Step[]; store?: Record<string, string> }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function find(sel: string, text?: string): Promise<HTMLElement | null> {
  for (let i = 0; i < 100; i++) {
    const all = [...document.querySelectorAll<HTMLElement>(sel)]
    const el = text ? all.find((e) => e.textContent?.includes(text)) : all[0]
    if (el) return el
    await sleep(100)
  }
  return null
}

async function play(steps: Step[]) {
  for (const s of steps) {
    if ('wait' in s) await sleep(s.wait)
    else if ('scroll' in s) (await find(s.scroll))?.scrollIntoView({ block: 'center' })
    else if ('dump' in s) {
      // a measuring shot's numbers on the screen itself (the simulator gives no console): the element's box and style
      const el = await find(s.dump)
      const d = document.createElement('pre')
      d.style.cssText = 'position:fixed;top:60px;left:0;right:0;z-index:99999;margin:0;padding:6px;background:#fff;color:#000;font:11px/1.3 monospace;white-space:pre-wrap;word-break:break-all;direction:ltr'
      if (el) {
        const r = el.getBoundingClientRect()
        const f = (el as HTMLTextAreaElement).form
        const a = f?.querySelector('.ask-actions')?.getBoundingClientRect()
        d.textContent = JSON.stringify({ fit: el.dataset.fit, top: r.top, h: r.height, sh: el.scrollHeight, ch: el.clientHeight, css: el.style.cssText, rows: f ? getComputedStyle(f).gridTemplateRows : '', cls: f?.className, actTop: a?.top, actH: a?.height, kids: f ? [...f.children].map((c) => `${c.tagName}.${c.className}:${Math.round(c.getBoundingClientRect().top)}+${Math.round(c.getBoundingClientRect().height)}`) : [] })
      }
      document.body.append(d)
    } else if ('style' in s) for (const el of document.querySelectorAll<HTMLElement>(s.style)) el.style.setProperty(s.prop, s.value)
    else if ('tap' in s) (await find(s.tap, s.text))?.click()
    else if ('type' in s) {
      const el = (await find(s.type)) as HTMLInputElement | HTMLTextAreaElement | null
      if (!el) continue
      // React's own setter (an input's or a text area's, the question box of add-on 0072-add286), so its onChange sees it.
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set?.call(el, s.value)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }
    await sleep(350)
  }
}

export async function applyCalTest() {
  let t: CalTest
  try {
    const r = await fetch('/cal-test.json', { cache: 'no-store' })
    if (!r.ok) return
    t = (await r.json()) as CalTest
  } catch {
    return
  }
  try {
    deviceStorage.setItem('muslim.welcome.v1', '1')
    if (t.lang) deviceStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: t.lang, content: t.lang, fontSize: 'md', simple: false }))
    if (typeof t.offset === 'number') deviceStorage.setItem('muslim.hijri.offset.v1', String(t.offset))
    for (const [k, v] of Object.entries(t.store ?? {})) if (/^muslim\.[A-Za-z0-9_.-]+$/.test(k)) deviceStorage.setItem(k, v)
  } catch {
    // no storage: the shot shows the first run
  }
  if (t.textScale) document.documentElement.style.setProperty('font-size', t.textScale)
  if (t.steps?.length) void sleep(1500).then(() => play(t.steps!))
}

// The checks of the visual and press audit (add-on 0072-add151 §2, e2e/v2-0072-visual-audit.spec.ts), run in the page
// (page.evaluate): self-contained, no imports. Each returns one line per problem: kind, a short path to the element,
// and its text.

/** The touchable elements on screen now: the open dialog's when one is open (the page under it is inert), else the
 *  page's. A radio or checkbox hidden under its label stands as that label. Each with a key that finds it again after a
 *  reload: its tag, class, name, and its rank among elements of the same key. */
export function touchables(): { key: string; label: string; shared: boolean }[] {
  const w = window as unknown as { __audit?: { list: () => Element[]; key: (e: Element) => string; label: (e: Element) => string } }
  if (!w.__audit) {
    const SEL =
      'button, a[href], [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="menuitem"], [role="link"], summary, input:not([type="hidden"]), select, textarea'
    const shown = (e: Element) => {
      const r = e.getBoundingClientRect()
      if (r.width < 1 || r.height < 1) return false
      for (let a: Element | null = e; a; a = a.parentElement) {
        const cs = getComputedStyle(a)
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false
        if (a.getAttribute('aria-hidden') === 'true' && a !== document.body) return false
        if ((a as HTMLElement).inert) return false
        if (a.tagName === 'DIALOG' && !(a as HTMLDialogElement).open) return false
        if (a.classList.contains('sr-only')) return false
        // Inside a closed <details>, outside its summary: not drawn.
        if (a.parentElement?.tagName === 'DETAILS' && !(a.parentElement as HTMLDetailsElement).open && a.tagName !== 'SUMMARY') return false
      }
      return true
    }
    const name = (e: Element) =>
      (e.getAttribute('aria-label') || (e as HTMLElement).innerText || e.getAttribute('title') || (e as HTMLInputElement).value || '')
        .trim()
        .replace(/\s+/g, ' ')
        .slice(0, 40)
    const label = (e: Element) => {
      const cls = typeof e.className === 'string' ? e.className.split(/\s+/).filter(Boolean).slice(0, 2).join('.') : ''
      return `${e.tagName.toLowerCase()}${cls ? '.' + cls : ''} «${name(e)}»`
    }
    const list = () => {
      const dialogs = [...document.querySelectorAll('dialog[open]')]
      const root = dialogs.length ? dialogs[dialogs.length - 1] : document.body
      const out: Element[] = []
      for (const e of root.querySelectorAll(SEL)) {
        let t: Element = e
        // A radio or checkbox inside its label: the label is what is touched.
        if (e.matches('input[type="radio"], input[type="checkbox"]')) {
          const lab = e.closest('label')
          if (lab) t = lab
        }
        if (!out.includes(t) && shown(t) && !(t as HTMLButtonElement).disabled) out.push(t)
      }
      return out
    }
    const key = (e: Element) => {
      const base = `${e.tagName.toLowerCase()}|${typeof e.className === 'string' ? e.className : ''}|${name(e)}`
      const same = list().filter((x) => `${x.tagName.toLowerCase()}|${typeof x.className === 'string' ? x.className : ''}|${name(x)}` === base)
      return `${base}#${same.indexOf(e)}`
    }
    w.__audit = { list, key, label }
  }
  const a = w.__audit
  // shared: in the header or the floating bar, the same on every screen
  return a.list().map((e) => ({ key: a.key(e), label: a.label(e), shared: !!e.closest('header.topbar, nav.v2-nav') }))
}

/** The geometry checks for every touchable element: brought to the middle of the screen (or as far as its page goes),
 *  it is whole on the screen, nothing covers its centre, an icon-only control has its icon in its middle, it is 44×44
 *  at least (an inline link inside a sentence is exempt, as in WCAG 2.5.8), no text runs out of it, a <button> that
 *  holds an svg or an image is not a grid (WebView 74 puts the icon at the start of such a button), and no two of them
 *  overlap. Then the digits (digits below). */
export function geometry(lang: string): string[] {
  const out: string[] = []
  const vw = document.documentElement.clientWidth
  const vh = window.innerHeight
  touchables()
  const A = (window as unknown as { __audit: { list: () => Element[]; label: (e: Element) => string } }).__audit
  const els = A.list()
  const ownText = (e: Element) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())
  const visibleText = (e: Element) => {
    for (const n of e.querySelectorAll('*')) {
      if (n.closest('svg') || n.classList.contains('sr-only') || n.closest('.sr-only')) continue
      if (ownText(n) && n.getBoundingClientRect().width > 0) return true
    }
    return ownText(e)
  }
  // The floating bar out of the screen on purpose: it steps aside while «بعد الصلاة» stands in its place (the tasbih, item 7
  // of its design: src/v2/nav/useBarAutoHide.ts COVER_ALWAYS), and tasbih-inapp-140.spec.ts holds it to that. Its links
  // are measured on every other screen; anywhere else a bar out of the screen is a finding.
  const aside = (e: Element) => !!e.closest('.v2-nav.is-hidden') && !!document.querySelector('.tasbih-after, .tb-after')
  for (const e of els) {
    if (aside(e)) continue
    const he = e as HTMLElement
    he.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' as ScrollBehavior })
    const r = e.getBoundingClientRect()
    const L = A.label(e)
    // Whole on the screen. A question of the strip under the box is whole on one line and dragged sideways (add-on
    // 0072-add271, 2 December): one longer than the strip itself cannot be, so there the strip is asked to be, and
    // fit-check.ts, run on the same screen, asks that the drag reaches all of the question.
    const strip = e.closest('.mh-strip')
    const q = strip && r.width > strip.clientWidth ? strip.getBoundingClientRect() : r
    if (q.left < -1 || q.right > vw + 1 || (r.height <= vh && (r.top < -1 || r.bottom > vh + 1)))
      out.push(`off-screen ${Math.round(r.left)},${Math.round(r.top)}..${Math.round(r.right)},${Math.round(r.bottom)} of ${vw}×${vh} ${L}`)
    // Not covered: what is under its centre is itself, inside it, or the label it belongs to. (A link that wraps over
    // two lines: the centre of its first line, since the middle of its box may fall between the words.)
    const rects = e.getClientRects()
    const c0 = getComputedStyle(e).display === 'inline' && rects.length > 1 ? rects[0] : r
    const cx = Math.min(Math.max(c0.left + c0.width / 2, 0), vw - 1)
    const cy = Math.min(Math.max(c0.top + Math.min(c0.height, vh) / 2, 0), vh - 1)
    const hit = document.elementFromPoint(cx, cy)
    if (hit && hit !== e && !e.contains(hit) && !(hit.tagName === 'LABEL' && hit.contains(e))) {
      const by = hit.closest('nav, header, dialog, [role="dialog"], .v2-nav, .np-bar, .rd-mini, [class*="bar"], [class*="sheet"]') ?? hit
      out.push(`covered by ${A.label(by).split(' ')[0]} ${L}`)
    }
    // An icon-only control: its icon in its middle.
    const icons = [...e.querySelectorAll('svg, img')].filter((x) => !x.parentElement?.closest('svg') && x.getBoundingClientRect().width > 2)
    if (icons.length === 1 && !visibleText(e)) {
      const i = icons[0].getBoundingClientRect()
      const dx = i.left + i.width / 2 - (r.left + r.width / 2)
      const dy = i.top + i.height / 2 - (r.top + r.height / 2)
      if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) out.push(`icon-off ${dx.toFixed(1)},${dy.toFixed(1)} ${L}`)
    }
    // The touch area.
    const cs = getComputedStyle(e)
    // In a line of text (WCAG 2.5.8's inline exception): an inline control among the words of its sentence, as a link
    // in a paragraph or an ayah's number in its text.
    const inline = cs.display.startsWith('inline') && !!e.parentElement && (e.parentElement.textContent ?? '').trim().length > (e.textContent ?? '').trim().length + 2
    // The area that answers a touch: the box, or more where an invisible extension (a pseudo-element) reaches past it,
    // found by asking what is under the points 22 px either side of its centre: the first and the last pixel of the 44, at
    // −22 and at +21, since Chrome answers for a point with the pixel to its right and below it (at ±21.5 the second was
    // half a pixel past the 44, in the next button's own).
    const answers = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= vw || y >= vh) return false
      const h = document.elementFromPoint(x, y)
      return !!h && (h === e || e.contains(h))
    }
    const tall = r.height >= 43.5 || (answers(cx, cy - 22) && answers(cx, cy + 21))
    const wide = r.width >= 43.5 || (answers(cx - 22, cy) && answers(cx + 21, cy))
    if (!inline && (!tall || !wide)) out.push(`small ${Math.round(r.width)}×${Math.round(r.height)} ${L}`)
    // Text that runs out of it: an element of its own text, wider than its box (and not a box that scrolls).
    for (const t of [e, ...e.querySelectorAll('*')]) {
      const th = t as HTMLElement
      // (The day card's hadith is cut on purpose, its whole text one press away: e2e/fit-check.ts ON_PURPOSE.)
      if (!ownText(t) || t.closest('svg') || t.closest('.sr-only') || t.closest('.dc-hadith-text, .hd-ex.is-cut')) continue
      const tcs = getComputedStyle(t)
      if (tcs.display.startsWith('inline') && tcs.display !== 'inline-block') continue
      // a box that scrolls; a text kept for screen readers alone (a 1 px clipped box, as the mihrab's cards keep their
      // titles); a text not drawn (font-size 0: an icon button's label, whose hit area may run past its box, add252 §3.3)
      if (/auto|scroll/.test(tcs.overflowX) || th.clientWidth <= 1 || parseFloat(tcs.fontSize) === 0) continue
      if (th.scrollWidth > th.clientWidth + 1) {
        out.push(`text-overflow ${th.scrollWidth}>${th.clientWidth} ${A.label(t)} in ${L}`)
        break
      }
    }
    // WebView 74's grid button.
    if (e.tagName === 'BUTTON' && /grid/.test(cs.display) && [...e.children].some((k) => /^(svg|img|canvas|video|picture)$/i.test(k.tagName)))
      out.push(`grid-button ${L}`)
  }
  // Overlaps, at each screenful of the page from its top.
  const scroller = (document.querySelector('dialog[open] .sheet-body, dialog[open]') as HTMLElement | null) ?? (document.querySelector('main') as HTMLElement | null)
  const scrollers = [document.scrollingElement as HTMLElement, ...(scroller ? [scroller] : []), ...[...document.querySelectorAll('main, .scroll, .dt-main')] as HTMLElement[]].filter(
    (s, i, a) => s && a.indexOf(s) === i && s.scrollHeight > s.clientHeight + 2,
  )
  const seen = new Set<string>()
  // Two controls overlap only within one layer: the same scrolling box, neither of them in a fixed or sticky part (the
  // page scrolls under the header and the floating bar by design; what it hides there is the "covered" check's).
  const layer = (e: Element) => {
    for (let a: Element | null = e; a; a = a.parentElement) {
      const cs = getComputedStyle(a)
      if (cs.position === 'fixed' || cs.position === 'sticky') return null
      if (a !== e && /auto|scroll/.test(cs.overflowY + cs.overflowX) && a.scrollHeight + a.scrollWidth > a.clientHeight + a.clientWidth) return a
    }
    return document.documentElement
  }
  const layers = new Map(els.map((e) => [e, layer(e)]))
  // What a control takes of the page: its box; of a text field that draws nothing of its own (no border, no ground, no
  // shadow) the box of its text, without its empty padding: the home's question field is moved whole by its ink to the
  // middle of the capsule (add-on 0072-add286 §3; the capsule is the form's), so 4 px of its padding pass under the row
  // of buttons, which are drawn and touched over it.
  const place = (e: Element) => {
    const r = e.getBoundingClientRect()
    if (!e.matches('textarea, input')) return r
    const cs = getComputedStyle(e)
    const px = (k: string) => parseFloat(cs.getPropertyValue(k)) || 0
    const drawn =
      ['top', 'right', 'bottom', 'left'].some((k) => px(`border-${k}-width`) > 0) ||
      !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor) ||
      cs.backgroundImage !== 'none' ||
      cs.boxShadow !== 'none'
    if (drawn) return r
    return new DOMRect(r.left + px('padding-left'), r.top + px('padding-top'), r.width - px('padding-left') - px('padding-right'), r.height - px('padding-top') - px('padding-bottom'))
  }
  const pass = () => {
    const rs = els
      .filter((e) => layers.get(e))
      .map((e) => ({ e, r: place(e) }))
      .filter(({ r }) => r.bottom > 0 && r.top < vh && r.width > 0)
    for (let i = 0; i < rs.length; i++)
      for (let j = i + 1; j < rs.length; j++) {
        const a = rs[i]
        const b = rs[j]
        if (a.e.contains(b.e) || b.e.contains(a.e) || layers.get(a.e) !== layers.get(b.e)) continue
        const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
        const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
        if (w > 2 && h > 2) {
          const k = `${A.label(a.e)} / ${A.label(b.e)}`
          if (!seen.has(k)) {
            seen.add(k)
            out.push(`overlap ${Math.round(w)}×${Math.round(h)} ${k}`)
          }
        }
      }
  }
  for (const s of scrollers) s.scrollTop = 0
  const main = scrollers[scrollers.length - 1]
  if (main) {
    for (let y = 0; ; y += Math.round(vh * 0.8)) {
      main.scrollTop = y
      pass()
      if (main.scrollTop + main.clientHeight >= main.scrollHeight - 1) break
      if (y > 60000) break
    }
    main.scrollTop = 0
  } else pass()
  out.push(...digits(lang))
  return [...new Set(out)]
}

/** Each number in the interface language's own digits (add-on 0072-add152 §1; web/src/i18n/digits.ts): in the text
 *  of the interface language (its element's lang), no digit of another numbering system. Arabic arab (٠١٢), Urdu
 *  arabext (۰۱۲), Bengali beng (০১২), the others Latin (Hindi too, as CLDR). Not a number of the interface: a web
 *  address, an e-mail, a version, a reference written in Latin inside a Latin-script interface, text in another
 *  language than the interface's (lang), and, in an interface not written in the Arabic script, a quoted Arabic text
 *  (its letters Arabic). Each finding: `digits <found system>-in-<lang>` (latin, arab, arabext, beng, deva). */
export function digits(lang: string): string[] {
  const out: string[] = []
  const label = (e: Element) => {
    const cls = typeof e.className === 'string' ? e.className.split(/\s+/).filter(Boolean).slice(0, 2).join('.') : ''
    return `${e.tagName.toLowerCase()}${cls ? '.' + cls : ''}`
  }
  const SYS: Record<string, RegExp> = { latin: /[0-9]/, arab: /[٠-٩]/, arabext: /[۰-۹]/, beng: /[০-৯]/, deva: /[०-९]/ }
  // The interface's own digits (web/src/i18n/digits.ts, shared/langs.ts `numbering`): Central Kurdish keeps the Arabic
  // digits. Kurdish and Filipino write their `lang` attribute with their tag (ckb, fil: shared/langs.ts `tag`).
  const OWN: Record<string, string> = { ar: 'arab', ur: 'arabext', fa: 'arabext', ps: 'arabext', ku: 'arab', bn: 'beng' }
  const TAG: Record<string, string> = { ku: 'ckb', tl: 'fil' }
  const base = lang.split('-')[0]
  const own = OWN[base] ?? 'latin'
  const arabicScript = own === 'arab' || own === 'arabext'
  const dialogs = [...document.querySelectorAll('dialog[open]')]
  const root = dialogs.length ? dialogs[dialogs.length - 1] : document.body
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const flagged = new Set<Element>()
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n.textContent ?? ''
    const el = n.parentElement
    if (!el || flagged.has(el) || !t.trim()) continue
    if (el.closest('script, style, code, kbd, pre, .sr-only, svg, [aria-hidden="true"], input, textarea')) continue
    if (el.getBoundingClientRect().width < 1) continue
    const lang0 = (el.closest('[lang]')?.getAttribute('lang') ?? document.documentElement.lang).split('-')[0]
    if (lang0 !== base && lang0 !== TAG[base]) continue
    if (/https?:|www\.|@|\.(com|net|org|sa|ws)\b/.test(t)) continue
    // Inside an interface not written in the Arabic script, a run of Arabic letters is quoted Arabic.
    if (!arabicScript && /[\u0600-\u06FF]{2}/.test(t)) continue
    // A Latin reference or name inside an Arabic-script interface (left to right, or an isolated run in another language).
    if (arabicScript && el.closest(`[dir="ltr"], bdi[lang]:not([lang="${base}"])`)) continue
    for (const [sys, re] of Object.entries(SYS)) {
      if (sys === own || !re.test(t)) continue
      flagged.add(el)
      out.push(`digits ${sys}-in-${base} ${label(el)} «${t.trim().slice(0, 40)}»`)
      break
    }
  }
  return [...new Set(out)]
}

/** The page's state, to see what a press changed: the address, the open dialogs, every aria state and checked control,
 *  and the counters the init script keeps (sound started, share, copy, new window, changes to the page). */
export function snapshot(): { url: string; dialogs: number; aria: string; counts: string; muts: number; moved: string } {
  const w = window as unknown as { __press?: Record<string, number> }
  const aria = [...document.querySelectorAll('[aria-pressed], [aria-checked], [aria-expanded], [aria-selected], [aria-current], input, select, details')]
    .map((e) =>
      [
        e.getAttribute('aria-pressed'),
        e.getAttribute('aria-checked'),
        e.getAttribute('aria-expanded'),
        e.getAttribute('aria-selected'),
        e.getAttribute('aria-current'),
        (e as HTMLInputElement).checked,
        (e as HTMLInputElement).value,
        (e as HTMLDetailsElement).open,
      ].join(','),
    )
    .join(';')
  const c = w.__press ?? {}
  return {
    url: location.pathname + location.search + location.hash,
    dialogs: document.querySelectorAll('dialog[open], [role="dialog"]:not([hidden]):not(dialog), [role="alertdialog"]').length,
    aria,
    counts: ['audio', 'speech', 'share', 'copy', 'open', 'vibrate', 'download'].map((k) => c[k] ?? 0).join(','),
    muts: c.muts ?? 0,
    // where the focus is («اسأل» brings the question box into view and focuses it); the pressed control's own focus
    // does not count
    moved:
      !document.activeElement || document.activeElement === document.body || document.activeElement.closest('[data-audit-target]')
        ? ''
        : document.activeElement.tagName + '#' + (document.activeElement.id || ''),
  }
}

/** Run before the app (page.addInitScript): counts what a press may start that leaves no mark in the page. */
export function pressHooks() {
  const w = window as unknown as { __press: Record<string, number> }
  w.__press = {}
  const bump = (k: string) => (w.__press[k] = (w.__press[k] ?? 0) + 1)
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
    bump('audio')
    return play.call(this).catch(() => undefined) as Promise<void>
  }
  if ('speechSynthesis' in window) {
    const speak = speechSynthesis.speak.bind(speechSynthesis)
    speechSynthesis.speak = (u: SpeechSynthesisUtterance) => (bump('speech'), speak(u))
  }
  Object.defineProperty(navigator, 'share', { configurable: true, value: async () => void bump('share') })
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true })
  try {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async () => void bump('copy'), write: async () => void bump('copy'), readText: async () => '' },
    })
  } catch {
    // a browser that will not let it be replaced: copying is not counted
  }
  window.open = (() => (bump('open'), null)) as typeof window.open
  navigator.vibrate = (() => (bump('vibrate'), true)) as typeof navigator.vibrate
  const click = HTMLAnchorElement.prototype.click
  HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
    if (this.download) return void bump('download')
    return click.call(this)
  }
  const start = () =>
    new MutationObserver((list) => {
      for (const m of list) {
        const t = m.target as Element
        if (m.type === 'attributes' && m.attributeName === 'style') continue
        const el = t.nodeType === 1 ? t : t.parentElement
        if (el && el.closest && el.closest('svg') && el.tagName !== 'svg') continue
        w.__press.muts = (w.__press.muts ?? 0) + 1
      }
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden', 'open', 'data-state'] })
  if (document.documentElement) start()
  else document.addEventListener('DOMContentLoaded', start)
}

/** Finds the element of a key from touchables() and marks it, for the spec to press. */
export function mark(key: string): boolean {
  touchables()
  const A = (window as unknown as { __audit: { list: () => Element[]; key: (e: Element) => string } }).__audit
  document.querySelectorAll('[data-audit-target]').forEach((e) => e.removeAttribute('data-audit-target'))
  const e = A.list().find((x) => A.key(x) === key)
  if (!e) return false
  e.setAttribute('data-audit-target', '')
  return true
}

// «فحص آلي: يفشل عند أي عنصر إدخال أو زر بمظهر المتصفح الافتراضي» (final-review-1224 أ4). Run in the page
// (page.evaluate): self-contained, no imports. Every button, field, list box, slider, tick and round choice in sight is
// set against the same element with no style of ours (one made in a shadow root, where the page's rules do not reach):
//   a button, a field, a list box or a text area is raw when its border (style, width, colour) is the browser's own; or
//     when it has the browser's ground and the browser's square corners with no border;
//   a tick, a round choice or a slider is raw when it is the browser's (appearance) in the browser's own blue
//     (accent-color auto) and in sight (the app's own drawn ones lie under a drawing, at opacity 0).
// Returns one line per raw control: its tag and type, its class, its words and where it stands.
export function rawControls(): string[] {
  const seen = (e: Element) => {
    const r = e.getBoundingClientRect()
    if (r.width < 4 || r.height < 4) return false
    for (let x: Element | null = e; x; x = x.parentElement) {
      const c = getComputedStyle(x)
      if (c.display === 'none' || c.visibility === 'hidden' || Number(c.opacity) === 0) return false
    }
    // cut to nothing for the screen reader alone
    const c = getComputedStyle(e)
    return c.clipPath === 'none' || !/inset\((50%|100%)/.test(c.clipPath)
  }
  const host = document.createElement('div')
  host.style.cssText = 'position:absolute;left:-9999px;top:0'
  document.body.append(host)
  const root = host.attachShadow({ mode: 'open' })
  const plain = new Map<string, CSSStyleDeclaration>()
  const plainOf = (e: Element) => {
    const type = e instanceof HTMLInputElement ? e.type : ''
    const scheme = getComputedStyle(e).colorScheme
    const key = `${e.tagName}|${type}|${scheme}|${(e as HTMLButtonElement).disabled}`
    if (!plain.has(key)) {
      const p = document.createElement(e.tagName) as HTMLInputElement
      if (type) p.type = type
      p.disabled = !!(e as HTMLButtonElement).disabled
      p.style.colorScheme = scheme
      root.append(p)
      plain.set(key, getComputedStyle(p))
    }
    return plain.get(key)!
  }
  const out: string[] = []
  for (const e of document.querySelectorAll('button, input, select, textarea')) {
    const type = e instanceof HTMLInputElement ? e.type : ''
    if (type === 'hidden' || type === 'file' || !seen(e)) continue
    const c = getComputedStyle(e)
    const p = plainOf(e)
    let why = ''
    if (type === 'checkbox' || type === 'radio' || type === 'range') {
      if (c.appearance !== 'none' && c.accentColor === 'auto') why = 'the browser’s own blue'
    } else {
      const edge = (s: CSSStyleDeclaration) => `${s.borderTopStyle} ${s.borderTopWidth} ${s.borderTopColor}`
      if (c.borderTopStyle !== 'none' && c.borderTopWidth !== '0px' && edge(c) === edge(p)) why = `border ${edge(c)}`
      else if (c.borderTopWidth === '0px' && c.backgroundColor === p.backgroundColor && c.borderTopLeftRadius === p.borderTopLeftRadius && c.boxShadow === 'none' && e.tagName !== 'BUTTON' && e.parentElement && getComputedStyle(e.parentElement).borderTopWidth === '0px' && c.backgroundColor !== 'rgba(0, 0, 0, 0)') why = `ground ${c.backgroundColor}, square, no border`
      else if (e.tagName === 'BUTTON' && c.backgroundColor === p.backgroundColor && c.backgroundImage === 'none') why = `ground ${c.backgroundColor}`
    }
    if (!why) continue
    const r = e.getBoundingClientRect()
    const words = (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 30)
    out.push(`${e.tagName.toLowerCase()}${type ? `[${type}]` : ''}${e.className ? `.${String(e.className).trim().replace(/\s+/g, '.')}` : ''} «${words}» ${Math.round(r.width)}×${Math.round(r.height)}: ${why}`)
  }
  host.remove()
  return [...new Set(out)]
}

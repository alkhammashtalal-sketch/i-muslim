(() => {
  const out = [], name = (e) => e.tagName.toLowerCase() + (e.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((c) => '.' + c).join('')
  // a gap can only be lost where the web view has none for a flex box (before Chrome 84)
  const old = Number((/Chrome\/(\d+)/.exec(navigator.userAgent) || [])[1]) < 84
  const top = [...document.querySelectorAll('dialog[open]')].pop() || document.querySelector('.shell') || document.body
  const seen = (e, s) => s.display !== 'none' && s.visibility !== 'hidden' && e.getClientRects().length
  const look = (e, frame) => {
    const s = getComputedStyle(e)
    if (!seen(e, s) || e.tagName === 'svg' || e.tagName === 'CANVAS') return
    const q = e.getBoundingClientRect()
    if (q.top > innerHeight * 3 || out.length > 7) return
    if (s.position === 'absolute' || s.position === 'fixed') frame = null
    if (frame && q.width > 1 && (q.left < frame.q.left - 2 || q.right > frame.q.right + 2)) out.push(name(e) + ' ' + Math.round(q.left) + '…' + Math.round(q.right) + ' out of ' + frame.n + ' ' + Math.round(frame.q.left) + '…' + Math.round(frame.q.right))
    const flex = /flex$/.test(s.display) && s.flexDirection.indexOf('row') === 0, gap = parseFloat(s.columnGap)
    if (old && flex && gap > 0) {
      const kids = [...e.children].filter((k) => { const c = getComputedStyle(k); return seen(k, c) && c.position !== 'absolute' && c.position !== 'fixed' && k.getBoundingClientRect().width > 0 && !(parseFloat(c.marginLeft) < 0 || parseFloat(c.marginRight) < 0) })
      for (let i = 1; i < kids.length; i++) {
        const a = kids[i - 1].getBoundingClientRect(), b = kids[i].getBoundingClientRect()
        // two lines of a row that wraps, though the boxes of one reach a little into the other's
        if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) < Math.min(a.height, b.height) / 2) continue
        // (a link's frame for the finger is taller than its line and reaches back over the one before: it is on the next line if its middle is under all of that)
        if ((b.top + b.bottom) / 2 >= a.bottom - 1 && b.top > a.top + 1) continue
        const apart = Math.max(a.left, b.left) - Math.min(a.right, b.right)
        if (apart < gap - 1.5) out.push(name(kids[i - 1]) + ' and ' + name(kids[i]) + ' ' + Math.round(apart * 10) / 10 + ' apart, not ' + gap)
      }
    }
    const holds = /visible|clip/.test(s.overflowX), edge = (parseFloat(s.borderLeftWidth) > 0 && parseFloat(s.borderRightWidth) > 0) || (parseFloat(s.borderTopLeftRadius) > 3 && s.backgroundColor !== 'rgba(0, 0, 0, 0)')
    const next = !holds ? null : edge ? { q, n: name(e) } : frame
    for (const c of e.children) look(c, next)
  }
  look(top, null)
  return out
})()

(() => {
  const out = [], name = (e) => e.tagName.toLowerCase() + (e.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((c) => '.' + c).join('')
  // a gap can only be lost where the web view has none for a flex box (before Chrome 84)
  const old = Number((/Chrome\/(\d+)/.exec(navigator.userAgent) || [])[1]) < 84
  const top = [...document.querySelectorAll('dialog[open]')].pop() || document.querySelector('.shell') || document.body
  const seen = (e, s) => s.display !== 'none' && s.visibility !== 'hidden' && e.getClientRects().length
  const held = (e) => {
    const q = e.getBoundingClientRect(), c = getComputedStyle(e), top = q.top + parseFloat(c.paddingTop), bottom = q.bottom - parseFloat(c.paddingBottom)
    return { left: q.left, right: q.right, top, bottom, height: bottom - top }
  }
  // in a box of one point, cut: what a screen reader alone reads, at whatever depth
  const unseen = (e) => { for (let x = e, i = 0; x && i < 6; x = x.parentElement, i++) if (x.clientWidth <= 2 && getComputedStyle(x).position === 'absolute' && getComputedStyle(x).overflowX === 'hidden') return true; return false }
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
        // (what each holds, without its padding above and below: a link's frame for the finger, 23 points over its words, is no part of its line)
        const a = held(kids[i - 1]), b = held(kids[i])
        // two lines of a row that wraps, though the boxes of one reach a little into the other's
        if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) < Math.min(a.height, b.height) / 2) continue
        // (a link's frame for the finger is taller than its line and reaches back over the one before: it is on the next line if its middle is under all of that)
        if ((b.top + b.bottom) / 2 >= a.bottom - 1 && b.top > a.top + 1) continue
        // measured in the row's own points: the words over a look's small picture are laid at 430 wide and drawn at a fifth of it (thumb-text.tsx),
        // where 12 points apart stand 2.3 on the screen
        const k = e.offsetWidth > 0 && q.width > 0 ? q.width / e.offsetWidth : 1
        const apart = (Math.max(a.left, b.left) - Math.min(a.right, b.right)) / k
        // an item's own margin under nothing brings it nearer by design (a heading's count, 4 of its 10): the margin the fill-in wrote on it is
        // the gap with that one in it
        const m = parseFloat(kids[i].style.marginLeft || kids[i].style.marginRight), want = m < gap ? Math.max(m, 0) : gap
        if (apart < want - 1.5) out.push(name(kids[i - 1]) + ' and ' + name(kids[i]) + ' ' + Math.round(apart * 10) / 10 + ' apart, not ' + want + ' (in ' + name(e) + ': «' + [kids[i - 1], kids[i]].map((k) => (k.textContent || '').trim().slice(0, 24)).join('» «') + '»)')
      }
    }
    // a text the frame is laid round is one piece (theme/kit/kit.css .ik-framed, a column): in two, a word stands on a line of its own
    if (/(^| )ik-framed( |$)/.test(e.getAttribute('class') || '') && /flex$/.test(s.display)) {
      // (the frame's own drawing, art.tsx InkFramed, is a box of no height beside the text, and no piece of it)
      const own = [...e.childNodes].filter((k) => k.nodeType === 3 ? k.data.trim() : k.nodeType === 1 && !k.classList.contains('ik-framed-art') && ((c) => seen(k, c) && c.position !== 'absolute' && c.position !== 'fixed' && /^inline/.test(k.style.display || (k.tagName === 'SPAN' ? 'inline' : '')))(getComputedStyle(k)))
      if (own.length > 1) out.push('the framed text ' + name(e) + ' stands in ' + own.length + ' pieces, each on a line of its own')
    }
    const holds = /visible|clip/.test(s.overflowX), edge = (parseFloat(s.borderLeftWidth) > 0 && parseFloat(s.borderRightWidth) > 0) || (parseFloat(s.borderTopLeftRadius) > 3 && s.backgroundColor !== 'rgba(0, 0, 0, 0)')
    const next = !holds ? null : edge ? { q, n: name(e) } : frame
    for (const c of e.children) look(c, next)
  }
  look(top, null)
  // a word broken inside («مناسبا / تي» under the calendar's button on Android 10): its first letter and its last on two lines
  const walk = document.createTreeWalker(top, NodeFilter.SHOW_TEXT), r = document.createRange()
  for (let n = walk.nextNode(), k = 0; n && k < 900 && out.length < 8; n = walk.nextNode(), k++) {
    const p = n.parentElement, s = p && getComputedStyle(p)
    if (!p || !seen(p, s) || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.tagName) || p.getBoundingClientRect().top > innerHeight * 3) continue
    // written from top to bottom (a book's back), or in the box of one point that a screen reader alone reads: each letter is under the last there
    if (/^vertical/.test(s.writingMode) || unseen(p)) continue
    const words = /[A-Za-z\u0621-\u064a\u0671-\u06d3]{2,24}(?![A-Za-z\u0610-\u06ed])/g
    for (let m = words.exec(n.data); m; m = words.exec(n.data)) {
      const at = (i) => { r.setStart(n, i); r.setEnd(n, i + 1); return r.getBoundingClientRect() }
      const a = at(m.index), b = at(m.index + m[0].length - 1)
      if (a.height > 0 && b.height > 0 && b.top > a.top + a.height / 2) { out.push('the word «' + m[0] + '» broken in two (' + [p.parentElement && p.parentElement.parentElement, p.parentElement, p].filter(Boolean).map((x) => name(x) + ' ' + Math.round(x.getBoundingClientRect().width)).join(' > ') + ', ' + Math.round(a.top) + ' and ' + Math.round(b.top) + ', in «' + n.data.slice(Math.max(0, m.index - 14), m.index + 22).trim() + '»)'); break }
    }
  }
  // the ayah's number in the Complex's own ring, where this web view turns its digits round (12 drawn «٢١»): only as a run from right to left
  const mark = [...top.querySelectorAll('.mkp-n')].find((e) => /^["']?KFGQPC Hafs/.test(getComputedStyle(e).fontFamily))
  if (mark) {
    const c = document.createElement('canvas').getContext('2d')
    c.font = '100px "KFGQPC Hafs"'
    if (c.measureText('\u0662\u0665\u0665').width > 1.5 * c.measureText('\u0667').width && !/override/.test(getComputedStyle(mark).unicodeBidi)) out.push('the ayah’s number is drawn with its digits turned round')
  }
  return out
})()

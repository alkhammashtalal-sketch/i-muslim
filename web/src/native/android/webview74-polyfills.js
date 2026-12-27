// The few web features the app calls that Android 10's built-in web view (WebView 74, add-on 0072-add122 §5) lacks and
// core-js does not provide. Only the Android build carries this file: vite.config.ts hands it to plugin-legacy as an
// additional modern polyfill, so it runs in the polyfills chunk before the app's code. Each piece first checks that the
// browser lacks the feature, so a current web view is left as it is. Plain ES2019 on purpose: the polyfills chunk is
// built apart from the app (no TypeScript checks, no syntax lowering). worker/test/android-webview74.test.ts checks it.
;(function () {
  'use strict'

  // AbortSignal.timeout (Chrome 103): the questions' requests (src/api/client.ts).
  if (typeof AbortSignal !== 'undefined' && typeof AbortController !== 'undefined' && typeof AbortSignal.timeout !== 'function') {
    AbortSignal.timeout = function timeout(ms) {
      var c = new AbortController()
      setTimeout(function () {
        c.abort()
      }, ms)
      return c.signal
    }
  }

  // Blob.text and Blob.arrayBuffer (Chrome 76), a file's too: the backup read again in the settings (src/storage/BackupSettings.tsx,
  // where every good one was refused as a bad file) and the question by voice (src/voice/wav.ts, which could not be read at all).
  if (typeof Blob !== 'undefined' && typeof Response !== 'undefined')
    ['text', 'arrayBuffer'].forEach(function (how) {
      if (typeof Blob.prototype[how] === 'function') return
      Object.defineProperty(Blob.prototype, how, {
        value: function () {
          return new Response(this)[how]()
        },
        writable: true,
        configurable: true,
      })
    })

  // replaceChildren (Chrome 86): the «علّمني» lessons (src/lessons/*/lesson.js).
  var replaceChildren = function replaceChildren() {
    while (this.lastChild) this.removeChild(this.lastChild)
    if (arguments.length) this.append.apply(this, arguments)
  }
  var protos = [typeof Element !== 'undefined' && Element.prototype, typeof Document !== 'undefined' && Document.prototype, typeof DocumentFragment !== 'undefined' && DocumentFragment.prototype]
  for (var i = 0; i < protos.length; i++) {
    var p = protos[i]
    if (p && typeof p.replaceChildren !== 'function') Object.defineProperty(p, 'replaceChildren', { value: replaceChildren, writable: true, configurable: true })
  }

  // The isolating marks in a text (U+2066 to U+2069): the line layout before Chrome 77 does not know them, and turns the digits
  // after one round: the home said «القبلة ٤٤٢°» for ٢٤٤° (Android 10, 27 December 2026). A text on its way to the page or to a
  // canvas has the embedding of the same direction instead (U+202A or U+202B, closed by U+202C), which every engine knows
  // and which orders what is inside it alike; U+2068 takes the direction of its first letter, left to right without one.
  // An embedding is not neutral to what stands beside it, as an isolate is: the numbers after a sura's Arabic name joined it in
  // an English line («200–1 آل عمران»), so the outermost one stands between two marks of the page's own direction (U+200E,
  // U+200F). The app's own strings keep theirs. Chrome 84 tells the two apart (`revert`); on 77 to 83 both read the same
  // (web/e2e/isolates-74-1227.spec.ts lays both side by side).
  if (typeof CSS !== 'undefined' && typeof document !== 'undefined' && CSS.supports && !CSS.supports('color', 'revert')) {
    var ISO = /[\u2066-\u2069]/
    var LETTER = /[A-Za-z\u00c0-\u02b8\u0370-\u05ff\u0620-\u064a\u066e-\u06d3\u06fa-\u06ff\u0750-\u077f\u08a0-\u08c7\u0900-\u1fff\u2c00-\uffdc]/
    var RIGHT = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/
    var embed = function (t) {
      if (typeof t !== 'string' || !ISO.test(t)) return t
      var out = ''
      var open = 0
      var side = document.documentElement.dir === 'rtl' ? '\u200f' : '\u200e'
      for (var i = 0; i < t.length; i++) {
        var c = t[i]
        if (!ISO.test(c)) {
          out += c
          continue
        }
        if (c === '\u2069') {
          if (open) (open--, (out += open ? '\u202c' : '\u202c' + side))
          continue
        }
        var rtl = c === '\u2067'
        if (c === '\u2068') {
          for (var j = i + 1, deep = 1; j < t.length && deep; j++) {
            if (t[j] === '\u2069') deep--
            else if (ISO.test(t[j])) deep++
            else if (deep === 1 && LETTER.test(t[j])) {
              rtl = RIGHT.test(t[j])
              break
            }
          }
        }
        out += (open ? '' : side) + (rtl ? '\u202b' : '\u202a')
        open++
      }
      while (open > 0) out += --open ? '\u202c' : '\u202c' + side
      return out
    }
    // what React writes a text by: createTextNode, nodeValue, textContent
    var setter = function (proto, name) {
      var d = proto && Object.getOwnPropertyDescriptor(proto, name)
      if (d && d.set)
        Object.defineProperty(proto, name, {
          configurable: true,
          enumerable: d.enumerable,
          get: d.get,
          set: function (v) {
            d.set.call(this, embed(v))
          },
        })
    }
    var firstArg = function (proto, name) {
      var f = proto && proto[name]
      if (typeof f === 'function')
        proto[name] = function (t) {
          var args = Array.prototype.slice.call(arguments)
          args[0] = embed(t)
          return f.apply(this, args)
        }
    }
    if (typeof Document !== 'undefined') firstArg(Document.prototype, 'createTextNode')
    if (typeof Node !== 'undefined') (setter(Node.prototype, 'nodeValue'), setter(Node.prototype, 'textContent'))
    if (typeof CharacterData !== 'undefined') setter(CharacterData.prototype, 'data')
    if (typeof CanvasRenderingContext2D !== 'undefined')
      ['fillText', 'strokeText', 'measureText'].forEach(function (name) {
        firstArg(CanvasRenderingContext2D.prototype, name)
      })
  }

  // Two layout features, from the custom properties the Android build's CSS adds (web/android-css74.ts), which Chrome 74
  // keeps in the style sheets though it drops the features themselves:
  //  - aspect-ratio (Chrome 88; the date card, the shamsas, the tasbih ring): --ar74 "<width/height> height|width". The
  //    elements its rules match get the missing side set from the other one (the width where a rule sets the height).
  //  - gap in a flex box (Chrome 84; Chrome 74 has it for grids only): --gap74. In the flex boxes its rules match, each
  //    item after the first gets the box's own computed gap as a margin on its start side (on the item before it where
  //    it is text), the top in a column, added to its own margin there (where that margin is auto, on the item before it); in a wrapping
  //    row the items that start a line get none, and those on the second line and after the row gap above them. A gap
  //    written on the element itself has no rule: found by its style (the tasbih's «إعادة», the share sheet's two choices).
  // Again whenever the page, a size or the style sheets change. A web view that has both features never runs this.
  var inPage = typeof document !== 'undefined' && typeof CSS !== 'undefined'
  // A sheet of these fill-ins' own rules, which the page adopts (Chrome 73): the app's content policy (style-src 'self') refuses a <style> a
  // script writes.
  var rules = function (text) {
    var sheet = new CSSStyleSheet()
    sheet.replaceSync(text)
    document.adoptedStyleSheets = Array.prototype.slice.call(document.adoptedStyleSheets || []).concat(sheet)
  }
  // :focus-visible (Chrome 86): Chrome 74 draws its ring round whatever has the focus, so a button kept it after a finger's touch. None after a
  // touch, until a key moves the focus (any key outside a field, Tab and the arrows in one); a field keeps its own, and
  // «هدف خاص بك» its dashed edge, an outline that is no ring.
  if (inPage && !CSS.supports('selector(:focus-visible)')) {
    rules('html[data-touch74] :focus:not(input):not(textarea):not(select):not(.is-own){outline:0}')
    addEventListener(
      'pointerdown',
      function () {
        if (!document.documentElement.hasAttribute('data-touch74')) document.documentElement.setAttribute('data-touch74', '')
      },
      true
    )
    addEventListener(
      'keydown',
      function (e) {
        var field = e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')
        if (e.key === 'Tab' || /^Arrow/.test(e.key) || (!field && e.key && e.key !== 'Unidentified')) document.documentElement.removeAttribute('data-touch74')
      },
      true
    )
  }
  var hasAspect = !inPage || CSS.supports('aspect-ratio', '1 / 1')
  var hasFlexGap = !inPage || (function () {
    var f = document.createElement('div')
    f.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden'
    f.appendChild(document.createElement('div'))
    f.appendChild(document.createElement('div'))
    document.documentElement.appendChild(f)
    var ok = f.scrollHeight === 1
    document.documentElement.removeChild(f)
    return ok
  })()
  if ((!hasAspect || !hasFlexGap) && typeof ResizeObserver === 'function' && typeof MutationObserver === 'function') {
    var sheetCount = -1
    var width = -1
    var ratios = []
    var gapSelector = ''
    var sized = new Map()
    var spaced = new Map()
    var walk = function (rules, out) {
      for (var j = 0; j < rules.length; j++) {
        var r = rules[j]
        if (r.type === 1) {
          var v = r.style.getPropertyValue('--ar74').trim().split(/\s+/)
          if (!hasAspect && +v[0] > 0) out.ratios.push({ sel: r.selectorText, ratio: +v[0], side: v[1] === 'width' ? 'width' : 'height' })
          if (!hasFlexGap && r.style.getPropertyValue('--gap74').trim()) out.gaps.push(r.selectorText)
        } else if (r.type === 4) {
          if (matchMedia(r.media.mediaText).matches) walk(r.cssRules, out)
        } else if (r.type === 12) {
          if (CSS.supports(r.conditionText)) walk(r.cssRules, out)
        }
      }
    }
    var collect = function () {
      var out = { ratios: [], gaps: [] }
      for (var i = 0; i < document.styleSheets.length; i++) {
        var rules = null
        try {
          rules = document.styleSheets[i].cssRules
        } catch {
          rules = null
        }
        if (rules) walk(rules, out)
      }
      ratios = out.ratios
      gapSelector = out.gaps.concat('[style*="gap:"]').join(',')
    }
    var size = function (el, o) {
      var cs = getComputedStyle(el)
      var from = parseFloat(o.side === 'height' ? cs.width : cs.height)
      if (!(from > 0)) return
      var want = o.side === 'height' ? from / o.ratio : from * o.ratio
      if (!el.style[o.side] || Math.abs(parseFloat(el.style[o.side]) - want) > 0.5) el.style[o.side] = want + 'px'
    }
    var ro = new ResizeObserver(function (list) {
      for (var k = 0; k < list.length; k++) {
        var o = sized.get(list[k].target)
        if (o) size(list[k].target, o)
      }
    })
    var applyRatios = function () {
      var found = new Map()
      for (var i = 0; i < ratios.length; i++) {
        var nodes
        try {
          nodes = document.querySelectorAll(ratios[i].sel)
        } catch {
          continue
        }
        for (var n = 0; n < nodes.length; n++) {
          var cur = found.get(nodes[n]) || { ratio: 0, side: 'height' }
          cur.ratio = ratios[i].ratio
          if (ratios[i].side === 'width') cur.side = 'width'
          found.set(nodes[n], cur)
        }
      }
      sized.forEach(function (o, el) {
        if (!found.has(el) || found.get(el).side !== o.side) {
          ro.unobserve(el)
          el.style.removeProperty(o.side)
          sized.delete(el)
        }
      })
      found.forEach(function (o, el) {
        if (!sized.has(el)) ro.observe(el)
        sized.set(el, o)
        size(el, o)
      })
    }
    // The margins this pass wants: el -> { property: px }, the element's own margin on that side plus the gap; none on a
    // side whose margin is auto (it takes the free space), where put answers no and the item before has the gap on its far
    // side, as a real one stands beside that free space: a row's value and its arrow lay against its words. Our own margins
    // are taken off first.
    var want = new Map()
    var own = function (el, prop) {
      if (typeof el.computedStyleMap === 'function') {
        try {
          var v = el.computedStyleMap().get(prop)
          if (v && String(v) === 'auto') return null
        } catch {
          // a property the Typed OM of this web view does not know: the computed value alone
        }
      }
      return parseFloat(getComputedStyle(el).getPropertyValue(prop)) || 0
    }
    var put = function (el, prop, px) {
      var w = want.get(el) || {}
      if (!(prop in w)) {
        var base = own(el, prop)
        if (base === null) return false
        w[prop] = base + px
      }
      want.set(el, w)
      return true
    }
    // The items stand in the box by their `order`, not by their place in the page (a hadith's grade before who relates it).
    var place = function (n) {
      return n.nodeType === 1 ? parseInt(getComputedStyle(n).order, 10) || 0 : 0
    }
    var items = function (box) {
      var out = []
      for (var c = box.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) {
          if (/\S/.test(c.data)) out.push(c)
        } else if (c.nodeType === 1) {
          var cs = getComputedStyle(c)
          // a child with no box of its own (display: contents): what is in it are the items (a sura's name, its order and its count)
          if (cs.display === 'contents') out = out.concat(items(c))
          else if (cs.display !== 'none' && cs.position !== 'absolute' && cs.position !== 'fixed') out.push(c)
        }
      }
      return out
    }
    // A margin on a box's own ::before or ::after, which no style of an element reaches: its name in data-gap74, its four margins in a variable.
    if (!hasFlexGap) rules('[data-gap74~=b]:before{margin:var(--gap74b)!important}[data-gap74~=a]:after{margin:var(--gap74a)!important}')
    var marked = []
    var mark = function (el, which, ps, side, gap) {
      if (marked.indexOf(el) < 0) marked.push(el)
      el.setAttribute('data-gap74', ((el.getAttribute('data-gap74') || '') + ' ' + which).trim())
      el.style.setProperty(
        '--gap74' + which,
        ['margin-top', 'margin-right', 'margin-bottom', 'margin-left']
          .map(function (m) {
            return (parseFloat(ps.getPropertyValue(m)) || 0) + (m === side ? gap : 0) + 'px'
          })
          .join(' ')
      )
    }
    var applyGaps = function () {
      spaced.forEach(function (props, el) {
        for (var p in props) el.style.removeProperty(p)
      })
      spaced = new Map()
      want = new Map()
      marked.forEach(function (el) {
        el.removeAttribute('data-gap74')
        el.style.removeProperty('--gap74b')
        el.style.removeProperty('--gap74a')
      })
      marked = []
      var boxes = []
      if (gapSelector) {
        try {
          boxes = document.querySelectorAll(gapSelector)
        } catch {
          boxes = []
        }
      }
      var wraps = []
      for (var b = 0; b < boxes.length; b++) {
        var cs = getComputedStyle(boxes[b])
        if (!/flex$/.test(cs.display)) continue
        var column = cs.flexDirection.indexOf('column') === 0
        var reverse = /reverse$/.test(cs.flexDirection)
        var gap = parseFloat(column ? cs.rowGap : cs.columnGap)
        var list = items(boxes[b])
        if (list.some(place)) list.sort(function (x, y) { return place(x) - place(y) })
        var wrap = !column && cs.flexWrap !== 'nowrap' && parseFloat(cs.rowGap) > 0
        // the side an item starts on is the box's, not its own: an Arabic word in an English line has its start at its right
        var start = cs.direction === 'rtl' ? 'margin-right' : 'margin-left'
        var end = cs.direction === 'rtl' ? 'margin-left' : 'margin-right'
        if (wrap) wraps.push({ list: list, row: parseFloat(cs.rowGap), gap: gap || 0, after: reverse ? end : start, end: reverse ? start : end })
        if (!(gap > 0)) continue
        var after = column ? (reverse ? 'margin-bottom' : 'margin-top') : reverse ? end : start
        var before = column ? (reverse ? 'margin-top' : 'margin-bottom') : reverse ? start : end
        // what the box draws before and after its items is an item too: the ornament of a Ramadan heading lay against its first letter
        var drawn = [':before', ':after'].map(function (which) {
          var ps = getComputedStyle(boxes[b], which)
          return ps.content && ps.content !== 'none' && ps.content !== 'normal' && ps.display !== 'none' && ps.position !== 'absolute' && ps.position !== 'fixed' ? ps : null
        })
        if (drawn[0] && (list.length || drawn[1])) mark(boxes[b], 'b', drawn[0], before, gap)
        if (drawn[1] && list.length) mark(boxes[b], 'a', drawn[1], after, gap)
        for (var i = 1; i < list.length; i++) {
          if (list[i].nodeType === 1 && put(list[i], after, gap)) continue
          if (list[i - 1].nodeType === 1) put(list[i - 1], before, gap)
        }
      }
      set()
      // A wrapping row: an item that starts a line has no start margin, and the lines after the first the row gap. An item
      // that is only lower in its line (a short value centred beside a name of two lines) starts none: a line starts at an
      // item whose middle is under all that the line in hand holds.
      var starters = []
      for (var w = 0; w < wraps.length; w++) {
        var l = wraps[w].list
        var line = 0
        var top = 0
        var foot = 0
        for (var k = 0; k < l.length; k++) {
          if (l[k].nodeType !== 1) continue
          var t = l[k].offsetTop
          var tall = l[k].offsetHeight || 0
          var starts = line > 0 && t > top + 1 && t + tall / 2 >= foot
          if (!line || starts) {
            line++
            top = t
            foot = t + tall
          } else foot = Math.max(foot, t + tall)
          if (line > 1) put(l[k], 'margin-top', wraps[w].row)
          if (starts && l[k - 1].nodeType === 1) {
            var m = want.get(l[k])
            if (m) delete m[wraps[w].after]
            starters.push([l[k - 1], l[k], wraps[w]])
          }
        }
      }
      if (wraps.length) set()
      // Without that margin the item may have room in the line above, against the last one there («الله أكبر» and «لا إله إلا الله» on the tasbih): the
      // gap is then on that one's far side, and the item goes back to its line.
      var again = false
      for (var s = 0; s < starters.length; s++) {
        var last = starters[s][0]
        var first = starters[s][1]
        // (where it would stand without the row gap it was given over it: a dot of 6 px is 4 px lower for it, with its middle under its own line)
        if (first.offsetTop - starters[s][2].row + (first.offsetHeight || 0) / 2 < last.offsetTop + (last.offsetHeight || 0)) {
          put(last, starters[s][2].end, starters[s][2].gap)
          again = true
        }
      }
      if (again) set()
    }
    var set = function () {
      spaced.forEach(function (props, el) {
        var w = want.get(el) || {}
        for (var p in props) if (!(p in w)) el.style.removeProperty(p)
      })
      spaced = new Map()
      want.forEach(function (props, el) {
        for (var p in props) if (el.style.getPropertyValue(p) !== props[p] + 'px') el.style.setProperty(p, props[p] + 'px')
        spaced.set(el, Object.assign({}, props))
      })
    }
    var apply = function () {
      if (document.styleSheets.length !== sheetCount || innerWidth !== width) {
        sheetCount = document.styleSheets.length
        width = innerWidth
        collect()
      }
      if (!hasFlexGap) applyGaps()
      if (!hasAspect) applyRatios()
    }
    var queued = false
    var later = function () {
      if (queued) return
      queued = true
      requestAnimationFrame(function () {
        queued = false
        apply()
      })
    }
    new MutationObserver(function (list) {
      for (var m = 0; m < list.length; m++) if (list[m].attributeName !== 'style' && list[m].attributeName !== 'data-gap74') return later()
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true })
    addEventListener('resize', later)
    addEventListener('load', later)
    later()
  }

  // Canvas 2D, for the cards (src/v2/cards): three features Chrome 74 lacks.
  //  - roundRect (Chrome 99): the path of the spec (a radius, or a list of 1 to 4, each a number or {x, y}), its radii
  //    scaled down together where two of them would overlap on a side.
  //  - direction (Chrome 77): Chrome 74 draws and measures a canvas's text in the direction of the canvas element's own
  //    computed style, and a canvas outside the page has none (left to right). So the property is kept per context
  //    (saved and restored with its state), and for each text call the canvas gets that direction as its dir attribute
  //    and, when it is outside the page, is put for the call into a hidden box in the page and taken out after.
  //  - TextMetrics' actualBoundingBox* (Chrome 77): measured from the ink, the text drawn once more on a canvas of its
  //    own in the same face, direction, alignment and baseline, its inked pixels found row by row and column by column;
  //    each text's measure kept (the cards' layout asks for the same lines again and again) until a face loads.
  var C2D = typeof CanvasRenderingContext2D !== 'undefined' && CanvasRenderingContext2D.prototype
  if (C2D && typeof C2D.roundRect !== 'function') {
    var radius = function (r) {
      if (typeof r === 'number') return { x: r, y: r }
      if (r && typeof r === 'object') return { x: +r.x || 0, y: +r.y || 0 }
      return { x: +r || 0, y: +r || 0 }
    }
    Object.defineProperty(C2D, 'roundRect', {
      configurable: true,
      writable: true,
      value: function roundRect(x, y, w, h, radii) {
        if (![x, y, w, h].every(isFinite)) return
        var list = radii === undefined ? [0] : Array.isArray(radii) ? radii : [radii]
        if (list.length < 1 || list.length > 4) throw new RangeError('roundRect: ' + list.length + ' radii are not 1 to 4')
        var r = list.map(radius)
        for (var i = 0; i < r.length; i++) if (r[i].x < 0 || r[i].y < 0) throw new RangeError('roundRect: a radius is negative')
        // upper left, upper right, lower right, lower left, from 1 to 4 radii as the spec reads them
        var at = [[0, 0, 0, 0], [0, 1, 0, 1], [0, 1, 2, 1], [0, 1, 2, 3]][r.length - 1]
        var ul = r[at[0]]
        var ur = r[at[1]]
        var lr = r[at[2]]
        var ll = r[at[3]]
        // a negative width or height: the corners mirrored
        if (w < 0) {
          x += w
          w = -w
          var t = ul
          ul = ur
          ur = t
          t = ll
          ll = lr
          lr = t
        }
        if (h < 0) {
          y += h
          h = -h
          var u = ul
          ul = ll
          ll = u
          u = ur
          ur = lr
          lr = u
        }
        // two radii longer together than their side: all of them scaled down by the same factor
        var top = ul.x + ur.x
        var right = ur.y + lr.y
        var bottom = lr.x + ll.x
        var left = ul.y + ll.y
        var scale = Math.min(1, top > w ? w / top : 1, bottom > w ? w / bottom : 1, left > h ? h / left : 1, right > h ? h / right : 1)
        var s = function (c) {
          return { x: c.x * scale, y: c.y * scale }
        }
        ul = s(ul)
        ur = s(ur)
        lr = s(lr)
        ll = s(ll)
        this.moveTo(x + ul.x, y)
        this.lineTo(x + w - ur.x, y)
        if (ur.x || ur.y) this.ellipse(x + w - ur.x, y + ur.y, ur.x, ur.y, 0, -Math.PI / 2, 0)
        this.lineTo(x + w, y + h - lr.y)
        if (lr.x || lr.y) this.ellipse(x + w - lr.x, y + h - lr.y, lr.x, lr.y, 0, 0, Math.PI / 2)
        this.lineTo(x + ll.x, y + h)
        if (ll.x || ll.y) this.ellipse(x + ll.x, y + h - ll.y, ll.x, ll.y, 0, Math.PI / 2, Math.PI)
        this.lineTo(x, y + ul.y)
        if (ul.x || ul.y) this.ellipse(x + ul.x, y + ul.y, ul.x, ul.y, 0, Math.PI, (3 * Math.PI) / 2)
        this.closePath()
        this.moveTo(x, y)
      },
    })
  }
  if (C2D && !('direction' in C2D) && typeof document !== 'undefined') {
    var states = new WeakMap()
    var stateOf = function (ctx) {
      var s = states.get(ctx)
      if (!s) states.set(ctx, (s = { dir: 'inherit', stack: [] }))
      return s
    }
    var save = C2D.save
    var restore = C2D.restore
    C2D.save = function () {
      var s = stateOf(this)
      s.stack.push(s.dir)
      return save.apply(this, arguments)
    }
    C2D.restore = function () {
      var s = stateOf(this)
      if (s.stack.length) s.dir = s.stack.pop()
      return restore.apply(this, arguments)
    }
    Object.defineProperty(C2D, 'direction', {
      configurable: true,
      enumerable: true,
      // as Chrome gives it: «inherit» read as the canvas's own direction (left to right outside the page)
      get: function () {
        var dir = stateOf(this).dir
        if (dir !== 'inherit') return dir
        var c = this.canvas
        return c && c.isConnected && getComputedStyle(c).direction === 'rtl' ? 'rtl' : 'ltr'
      },
      set: function (v) {
        if (v === 'ltr' || v === 'rtl' || v === 'inherit') stateOf(this).dir = v
      },
    })
    var box = null
    // fn called with the canvas in the context's direction
    var inDirection = function (ctx, fn) {
      var dir = stateOf(ctx).dir
      var c = ctx.canvas
      if (dir === 'inherit' || !c || typeof c.setAttribute !== 'function') return fn()
      var had = c.getAttribute('dir')
      if (had !== dir) c.setAttribute('dir', dir)
      var out = !c.isConnected
      if (out) {
        if (!box || !box.isConnected) {
          box = document.createElement('div')
          box.setAttribute('aria-hidden', 'true')
          box.style.cssText = 'display:none'
          ;(document.body || document.documentElement).appendChild(box)
        }
        box.appendChild(c)
      }
      try {
        return fn()
      } finally {
        if (out) box.removeChild(c)
        if (had !== dir) {
          if (had === null) c.removeAttribute('dir')
          else c.setAttribute('dir', had)
        }
      }
    }
    ;['fillText', 'strokeText', 'measureText'].forEach(function (name) {
      var f = C2D[name]
      C2D[name] = function () {
        var ctx = this
        var args = arguments
        return inDirection(ctx, function () {
          return f.apply(ctx, args)
        })
      }
    })
  }
  if (C2D && typeof TextMetrics !== 'undefined' && !('actualBoundingBoxAscent' in TextMetrics.prototype) && typeof document !== 'undefined') {
    var measure = C2D.measureText
    var inkCtx = null
    var inks = new Map()
    if (document.fonts && typeof document.fonts.addEventListener === 'function')
      document.fonts.addEventListener('loadingdone', function () {
        inks.clear()
      })
    var inkOf = function (font, dir, align, baseline, text, width) {
      var px = parseFloat((/(\d+(?:\.\d+)?)px/.exec(font) || [0, 40])[1])
      var pad = Math.ceil(px) + 4
      if (!inkCtx) inkCtx = document.createElement('canvas').getContext('2d')
      var x = inkCtx
      var c = x.canvas
      c.width = Math.ceil(width) + 2 * pad
      c.height = Math.ceil(px * 4)
      x.font = font
      x.direction = dir
      x.textAlign = align
      x.textBaseline = baseline
      var ox = align === 'right' || (align === 'end' && dir !== 'rtl') || (align === 'start' && dir === 'rtl') ? c.width - pad : align === 'center' ? c.width / 2 : pad
      var oy = Math.round(c.height / 2)
      x.fillText(text, ox, oy)
      var W = c.width
      var H = c.height
      var d = new Uint32Array(x.getImageData(0, 0, W, H).data.buffer)
      var top = -1
      var bot = -1
      var l = W
      var r = -1
      var inked = function (y) {
        for (var i = y * W, e = i + W; i < e; i++) if (d[i]) return true
        return false
      }
      for (var yy = 0; yy < H && top < 0; yy++) if (inked(yy)) top = yy
      if (top < 0) return { a: 0, d: 0, l: 0, r: 0 }
      for (var zz = H - 1; zz >= top && bot < 0; zz--) if (inked(zz)) bot = zz
      for (var k = top; k <= bot; k++)
        for (var xx = 0, row = k * W; xx < W; xx++)
          if (d[row + xx]) {
            if (xx < l) l = xx
            if (xx > r) r = xx
          }
      return { a: oy - top, d: bot + 1 - oy, l: ox - l, r: r + 1 - ox }
    }
    C2D.measureText = function (text) {
      var m = measure.apply(this, arguments)
      var font = this.font
      var dir = this.direction === 'rtl' ? 'rtl' : 'ltr'
      var align = this.textAlign
      var baseline = this.textBaseline
      var ink = null
      var get = function (k) {
        return function () {
          if (!ink) {
            var key = font + '|' + dir + '|' + align + '|' + baseline + '|' + text
            ink = inks.get(key)
            if (!ink) {
              if (inks.size >= 5000) inks.clear()
              inks.set(key, (ink = inkOf(font, dir, align, baseline, String(text), m.width)))
            }
          }
          return ink[k]
        }
      }
      Object.defineProperty(m, 'actualBoundingBoxAscent', { configurable: true, get: get('a') })
      Object.defineProperty(m, 'actualBoundingBoxDescent', { configurable: true, get: get('d') })
      Object.defineProperty(m, 'actualBoundingBoxLeft', { configurable: true, get: get('l') })
      Object.defineProperty(m, 'actualBoundingBoxRight', { configurable: true, get: get('r') })
      return m
    }
  }

  // Intl.NumberFormat with style 'unit' (Chrome 77): distances (src/v2/daily/format.ts) and sizes (src/native/offline-data.ts,
  // src/quran/downloads.ts). Chrome 74 throws a RangeError for it. Here the number is formatted by Chrome's own
  // NumberFormat with the same options, and the unit is placed by the pattern CLDR gives for that language, unit and
  // plural form: the units and lengths the app uses, exactly as a current Chrome writes them (the test compares them
  // with Node's ICU). Any other unit still throws, as it did.
  var NF = Intl.NumberFormat
  var unitOk = true
  try {
    new NF('en', { style: 'unit', unit: 'meter' }).format(1)
  } catch {
    unitOk = false
  }
  if (unitOk) return
  var UNITS = {
    ar: {"meter short": {"few": "{0} أمتار", "many": "{0} مترًا", "one": "متر", "other": "{0} متر", "two": "متران", "zero": "{0} متر"}, "kilometer short": "{0} كم", "megabyte short": "{0} م.ب", "gigabyte short": "{0} غ.ب", "megabyte long": "{0} ميغابايت", "gigabyte long": "{0} غيغابايت"},
    en: {"meter short": "{0} m", "kilometer short": "{0} km", "megabyte short": "{0} MB", "gigabyte short": "{0} GB"},
    ur: {"meter short": "{0} میٹر", "kilometer short": "{0} کلو میٹر", "megabyte short": "{0} MB", "gigabyte short": "{0} GB", "megabyte long": {"one": "{0} میگابائٹ", "other": "{0} ميگابائٹس"}, "gigabyte long": "{0} گیگابائٹ"},
    id: {"meter short": "{0} m", "kilometer short": "{0} km", "megabyte short": "{0} MB", "gigabyte short": "{0} GB"},
    ms: {"meter short": "{0} m", "kilometer short": "{0} km", "megabyte short": "{0} MB", "gigabyte short": "{0} GB"},
    tr: {"meter short": "{0} m", "kilometer short": "{0} km", "megabyte short": "{0} MB", "gigabyte short": "{0} GB"},
    fr: {"meter short": "{0}\u202fm", "kilometer short": "{0}\u202fkm", "megabyte short": "{0}\u202fMo", "gigabyte short": "{0}\u202fGo"},
    es: {"meter short": "{0} m", "kilometer short": "{0} km", "megabyte short": "{0} MB", "gigabyte short": "{0} GB"},
    bn: {"meter short": "{0} মি", "kilometer short": "{0} কিমি", "megabyte short": "{0} MB", "gigabyte short": "{0} GB", "megabyte long": "{0} মেগাবাইট", "gigabyte long": "{0} গিগাবাইট"},
    hi: {"meter short": "{0} मी", "kilometer short": "{0} कि॰मी॰", "megabyte short": "{0} MB", "gigabyte short": "{0} GB", "megabyte long": "{0} मेगाबाइट", "gigabyte long": "{0} गीगाबाइट"},
  }
  var PLURAL_KEYS = ['minimumIntegerDigits', 'minimumFractionDigits', 'maximumFractionDigits', 'minimumSignificantDigits', 'maximumSignificantDigits']
  var UnitNumberFormat = function NumberFormat(locales, options) {
    if (!options || options.style !== 'unit') return new NF(locales, options)
    var rest = {}
    var pluralOptions = {}
    for (var k in options) if (k !== 'style' && k !== 'unit' && k !== 'unitDisplay') rest[k] = options[k]
    for (var j = 0; j < PLURAL_KEYS.length; j++) if (options[PLURAL_KEYS[j]] !== undefined) pluralOptions[PLURAL_KEYS[j]] = options[PLURAL_KEYS[j]]
    var nf = new NF(locales, rest)
    var resolved = nf.resolvedOptions()
    var lang = resolved.locale.split('-')[0]
    var key = options.unit + ' ' + (options.unitDisplay || 'short')
    var pattern = (UNITS[lang] || {})[key] || UNITS.en[key]
    if (!pattern) throw new RangeError('Intl.NumberFormat: unit ' + key + ' is not available in this web view')
    var pr = new Intl.PluralRules(resolved.locale, pluralOptions)
    return {
      format: function (n) {
        var p = typeof pattern === 'string' ? pattern : pattern[pr.select(n)] || pattern.other
        return p.replace('{0}', nf.format(n))
      },
      resolvedOptions: function () {
        var r = nf.resolvedOptions()
        r.style = 'unit'
        r.unit = options.unit
        r.unitDisplay = options.unitDisplay || 'short'
        return r
      },
    }
  }
  UnitNumberFormat.prototype = NF.prototype
  UnitNumberFormat.supportedLocalesOf = NF.supportedLocalesOf
  Intl.NumberFormat = UnitNumberFormat
})()

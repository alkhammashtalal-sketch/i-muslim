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

  // Two layout features, from the custom properties the Android build's CSS adds (web/android-css74.ts), which Chrome 74
  // keeps in the style sheets though it drops the features themselves:
  //  - aspect-ratio (Chrome 88; the date card, the shamsas, the tasbih ring): --ar74 "<width/height> height|width". The
  //    elements its rules match get the missing side set from the other one (the width where a rule sets the height).
  //  - gap in a flex box (Chrome 84; Chrome 74 has it for grids only): --gap74. In the flex boxes its rules match, each
  //    item after the first gets the box's own computed gap as a margin on its start side (on the item before it where
  //    it is text), the top in a column, added to its own margin there (none where that margin is auto); in a wrapping
  //    row the items that start a line get none, and those on the second line and after the row gap above them.
  // Again whenever the page, a size or the style sheets change. A web view that has both features never runs this.
  var inPage = typeof document !== 'undefined' && typeof CSS !== 'undefined'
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
      gapSelector = out.gaps.join(',')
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
    // side whose margin is auto (it takes the free space, as with a real gap). Our own margins are taken off first.
    var want = new Map()
    var physical = function (el, prop) {
      if (prop.indexOf('inline') < 0) return prop
      var rtl = getComputedStyle(el).direction === 'rtl'
      return (prop === 'margin-inline-start') !== rtl ? 'margin-left' : 'margin-right'
    }
    var own = function (el, prop) {
      var side = physical(el, prop)
      if (typeof el.computedStyleMap === 'function') {
        try {
          var v = el.computedStyleMap().get(side)
          if (v && String(v) === 'auto') return null
        } catch {
          // a property the Typed OM of this web view does not know: the computed value alone
        }
      }
      return parseFloat(getComputedStyle(el).getPropertyValue(side)) || 0
    }
    var put = function (el, prop, px) {
      var w = want.get(el) || {}
      if (!(prop in w)) {
        var base = own(el, prop)
        if (base === null) return
        w[prop] = base + px
      }
      want.set(el, w)
    }
    var items = function (box) {
      var out = []
      for (var c = box.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) {
          if (/\S/.test(c.data)) out.push(c)
        } else if (c.nodeType === 1) {
          var cs = getComputedStyle(c)
          if (cs.display !== 'none' && cs.position !== 'absolute' && cs.position !== 'fixed') out.push(c)
        }
      }
      return out
    }
    var applyGaps = function () {
      spaced.forEach(function (props, el) {
        for (var p in props) el.style.removeProperty(p)
      })
      spaced = new Map()
      want = new Map()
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
        var wrap = !column && cs.flexWrap !== 'nowrap' && parseFloat(cs.rowGap) > 0
        if (wrap) wraps.push({ list: list, row: parseFloat(cs.rowGap) })
        if (!(gap > 0)) continue
        var after = column ? (reverse ? 'margin-bottom' : 'margin-top') : reverse ? 'margin-inline-end' : 'margin-inline-start'
        var before = column ? (reverse ? 'margin-top' : 'margin-bottom') : reverse ? 'margin-inline-start' : 'margin-inline-end'
        for (var i = 1; i < list.length; i++) {
          if (list[i].nodeType === 1) put(list[i], after, gap)
          else if (list[i - 1].nodeType === 1) put(list[i - 1], before, gap)
        }
      }
      set()
      // A wrapping row: an item that starts a line has no start margin, and the lines after the first the row gap.
      for (var w = 0; w < wraps.length; w++) {
        var l = wraps[w].list
        var top = null
        for (var k = 0; k < l.length; k++) {
          if (l[k].nodeType !== 1) continue
          var t = l[k].offsetTop
          if (top === null) top = t
          else if (t > top + 1) {
            put(l[k], 'margin-top', wraps[w].row)
            if (k && l[k - 1].nodeType === 1 && l[k - 1].offsetTop < t - 1) {
              var m = want.get(l[k])
              if (m) delete m['margin-inline-start']
            }
          }
        }
      }
      if (wraps.length) set()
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
      for (var m = 0; m < list.length; m++) if (list[m].attributeName !== 'style') return later()
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true })
    addEventListener('resize', later)
    addEventListener('load', later)
    later()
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

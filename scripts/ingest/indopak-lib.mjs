// The Indo-Pak mushaf's build, pure parts (add-on 0072-add147 §4): read the King Fahd Complex's «رواية حفص نستعليق»
// 0.10 zip (source أ٢), its Word file's text, its 610 pages and 6,236 ayat, and lay each page on QUL's lines. Nothing
// here runs a program: the zip is read with node:zlib, the Word 97 file through its compound-file directory and piece
// table (MS-CFB, MS-DOC 2.4.1), as data/sources/qurancomplex-nastaleeq/check/doctext.py did on 3 November.
// No letter of the Complex's text is changed: every ayah and every line is a run of the file's own characters, and
// only the whitespace between words is where a line breaks.
import crypto from 'node:crypto'
import zlib from 'node:zlib'

export const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex')

// ---- zip (central directory, stored or deflated members) ------------------------------------------------------------
export function unzip(buf) {
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  if (eocd < 0) throw new Error('zip: no end of central directory')
  const n = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)
  const out = new Map()
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('zip: bad central entry')
    const method = buf.readUInt16LE(p + 10)
    const csize = buf.readUInt32LE(p + 20)
    const usize = buf.readUInt32LE(p + 24)
    const nlen = buf.readUInt16LE(p + 28)
    const xlen = buf.readUInt16LE(p + 30)
    const clen = buf.readUInt16LE(p + 32)
    const local = buf.readUInt32LE(p + 42)
    const name = buf.subarray(p + 46, p + 46 + nlen).toString('utf8')
    p += 46 + nlen + xlen + clen
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error('zip: bad local header')
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28)
    const raw = buf.subarray(start, start + csize)
    const data = method === 0 ? Buffer.from(raw) : method === 8 ? zlib.inflateRawSync(raw) : null
    if (!data) throw new Error(`zip: ${name}: method ${method}`)
    if (data.length !== usize) throw new Error(`zip: ${name}: size`)
    if (!name.endsWith('/')) out.set(name, data)
  }
  return out
}

// ---- compound file (OLE) streams ---------------------------------------------------------------------------------------
export function cfbStreams(buf) {
  if (buf.readUInt32LE(0) !== 0xe011cfd0 || buf.readUInt32LE(4) !== 0xe11ab1a1) throw new Error('cfb: not a compound file')
  const ss = 1 << buf.readUInt16LE(0x1e)
  const mss = 1 << buf.readUInt16LE(0x20)
  const nFat = buf.readUInt32LE(0x2c)
  const dir0 = buf.readUInt32LE(0x30)
  const cutoff = buf.readUInt32LE(0x38)
  const miniFat0 = buf.readUInt32LE(0x3c)
  let difat0 = buf.readUInt32LE(0x44)
  const sec = (i) => buf.subarray(512 + i * ss, 512 + (i + 1) * ss)
  const fatSecs = []
  for (let k = 0; k < 109 && fatSecs.length < nFat; k++) fatSecs.push(buf.readUInt32LE(0x4c + 4 * k))
  while (fatSecs.length < nFat && difat0 < 0xfffffffa) {
    const s = sec(difat0)
    for (let k = 0; k < ss / 4 - 1 && fatSecs.length < nFat; k++) fatSecs.push(s.readUInt32LE(4 * k))
    difat0 = s.readUInt32LE(ss - 4)
  }
  const fat = []
  for (const f of fatSecs) {
    const s = sec(f)
    for (let k = 0; k < ss / 4; k++) fat.push(s.readUInt32LE(4 * k))
  }
  const chain = (start) => {
    const out = []
    for (let i = start, guard = 0; i < 0xfffffffa; i = fat[i]) {
      if (++guard > fat.length) throw new Error('cfb: chain loop')
      out.push(sec(i))
    }
    return Buffer.concat(out)
  }
  const dir = chain(dir0)
  const entries = []
  for (let o = 0; o + 128 <= dir.length; o += 128) {
    const nl = dir.readUInt16LE(o + 0x40)
    const type = dir[o + 0x42]
    if (!type) continue
    entries.push({ name: dir.subarray(o, o + Math.max(0, nl - 2)).toString('utf16le'), type, start: dir.readUInt32LE(o + 0x74), size: dir.readUInt32LE(o + 0x78) })
  }
  const root = entries.find((e) => e.type === 5)
  const ministream = root ? chain(root.start) : Buffer.alloc(0)
  const minifat = []
  if (miniFat0 < 0xfffffffa) {
    const m = chain(miniFat0)
    for (let k = 0; k + 4 <= m.length; k += 4) minifat.push(m.readUInt32LE(k))
  }
  const read = (e) => {
    if (e.size >= cutoff) return chain(e.start).subarray(0, e.size)
    const out = []
    for (let i = e.start, guard = 0; i < 0xfffffffa; i = minifat[i]) {
      if (++guard > minifat.length + 1) throw new Error('cfb: mini chain loop')
      out.push(ministream.subarray(i * mss, (i + 1) * mss))
    }
    return Buffer.concat(out).subarray(0, e.size)
  }
  const streams = new Map()
  for (const e of entries) if (e.type === 2) streams.set(e.name, read(e))
  return streams
}

/** The main document's text of a Word 97–2003 file, through its piece table (MS-DOC 2.4.1), as stored. */
export function docText(buf) {
  const st = cfbStreams(buf)
  const wd = st.get('WordDocument')
  if (!wd) throw new Error('doc: no WordDocument stream')
  const flags = wd.readUInt16LE(0x0a)
  const table = st.get(flags & 0x0200 ? '1Table' : '0Table')
  if (!table) throw new Error('doc: no table stream')
  const csw = wd.readUInt16LE(32)
  let pos = 34 + csw * 2
  const cslw = wd.readUInt16LE(pos)
  const ccpText = wd.readInt32LE(pos + 2 + 3 * 4)
  pos += 2 + cslw * 4
  pos += 2
  const fcClx = wd.readUInt32LE(pos + 66 * 4)
  const lcbClx = wd.readUInt32LE(pos + 66 * 4 + 4)
  const clx = table.subarray(fcClx, fcClx + lcbClx)
  let i = 0
  while (clx[i] === 1) i += 3 + clx.readInt16LE(i + 1)
  if (clx[i] !== 2) throw new Error('doc: no piece table')
  const lcb = clx.readUInt32LE(i + 1)
  const plc = clx.subarray(i + 5, i + 5 + lcb)
  const n = (lcb - 4) / 12
  const cps = Array.from({ length: n + 1 }, (_, k) => plc.readInt32LE(4 * k))
  const cp1252 = new TextDecoder('windows-1252')
  let out = ''
  for (let k = 0; k < n; k++) {
    const pcd = plc.subarray((n + 1) * 4 + k * 8, (n + 1) * 4 + (k + 1) * 8)
    let fc = pcd.readUInt32LE(2)
    const comp = fc & 0x40000000
    fc &= 0x3fffffff
    const cnt = cps[k + 1] - cps[k]
    out += comp ? cp1252.decode(wd.subarray(fc / 2, fc / 2 + cnt)) : wd.subarray(fc, fc + 2 * cnt).toString('utf16le')
  }
  return out.slice(0, ccpText)
}

// ---- the Complex's pages and ayat ----------------------------------------------------------------------------------
const DIG = '٠١٢٣٤٥٦٧٨٩'
/** An ayah's end in the file: its number in Arabic-Indic digits, and the pause mark written after it (Presentation
 *  Forms, which the font draws as marks), as one word. */
export const END = /^([٠-٩]+)([ﭐ-﷿ﹰ-﻿]*)$/
export const num = (s) => Number([...s].map((c) => DIG.indexOf(c)).join(''))
const TITLE = /^\s*سُوْرَةُ /

/**
 * The file's 610 pages, each a list of items in reading order: { k: 'h', s, t } a sura's title, { k: 'b', s, t } its
 * basmala, { k: 'w', s, a, p, t, end? } a word of an ayah (p: its place in the ayah, from 1) (its number and mark the ayah's last word, `end`). `t` is the
 * file's characters as they are. And the 6,236 ayat: { s, a, words, page, endPage }.
 */
export function complexPages(text) {
  const segs = text.split('\x0c')
  if (segs.length !== 611) throw new Error(`doc: ${segs.length - 1} pages, not 610`)
  const pages = []
  const ayat = []
  let sura = 0
  let expectBasmala = false
  let cur = null // the ayah being read
  for (let p = 1; p <= 610; p++) {
    const items = []
    for (const para of segs[p].split('\r')) {
      if (!para.trim()) continue
      if (TITLE.test(para) && !/[٠-٩]/.test(para)) {
        if (cur && cur.words.length) throw new Error(`p${p}: a title inside ${cur.s}:${cur.a}`)
        sura++
        items.push({ k: 'h', s: sura, t: para.trim() })
        expectBasmala = sura !== 1 && sura !== 9
        cur = { s: sura, a: 1, words: [], page: p }
        continue
      }
      if (expectBasmala) {
        if (!para.trim().startsWith('بِسْمِ')) throw new Error(`p${p}: sura ${sura} has no basmala`)
        items.push({ k: 'b', s: sura, t: para.trim() })
        expectBasmala = false
        continue
      }
      for (const t of para.split(/\s+/).filter(Boolean)) {
        if (!cur.words.length) cur.page = p
        cur.words.push(t)
        const m = t.match(END)
        items.push({ k: 'w', s: cur.s, a: cur.a, p: cur.words.length, t, ...(m ? { end: true } : {}) })
        if (m) {
          if (num(m[1]) !== cur.a) throw new Error(`p${p}: ${cur.s}:${cur.a} ends with number ${num(m[1])}`)
          ayat.push({ s: cur.s, a: cur.a, words: cur.words, page: cur.page, endPage: p })
          cur = { s: cur.s, a: cur.a + 1, words: [], page: p }
        }
      }
    }
    pages.push(items)
  }
  if (cur.words.length) throw new Error(`words after the last ayah: ${cur.words.join(' ')}`)
  if (sura !== 114 || ayat.length !== 6236) throw new Error(`doc: ${sura} suras, ${ayat.length} ayat`)
  return { pages, ayat }
}

/** An ayah's fingerprint: SHA-256 of its words exactly as in the file (its number and mark the last), joined by one
 *  space. Only the whitespace between words is not part of it (the line breaks move it). */
export const ayahText = (words) => words.join(' ')
export const ayahSha = (words) => sha256(Buffer.from(ayahText(words), 'utf8'))

// ---- QUL's preview page -----------------------------------------------------------------------------------------------
/** QUL's lines: { line, kinds: ['h'|'b'...], sura (of a header), center, items: [{ s, a, p, end, g }] }. */
export function parseQulPage(html, page, mushaf) {
  const i = html.indexOf(`<turbo-frame id="page_${page}_mushaf_${mushaf}"`)
  if (i < 0) throw new Error(`QUL p${page}: no page frame`)
  const seg = html.slice(i, html.indexOf('</turbo-frame>', i))
  const parts = seg.split(/<div class="line-container" data-line="(\d+)">/)
  const lines = []
  for (let k = 1; k < parts.length; k += 2) {
    const line = Number(parts[k])
    const body = parts[k + 1]
    const cls = (body.match(/<div class="line([^"]*)"/)?.[1] ?? '').split(/\s+/).filter(Boolean)
    const items = []
    for (const m of body.matchAll(/<span class="char([^"]*)"([\s\S]*?)>\s*<a[^>]*>([\s\S]*?)<\/a>/g)) {
      const loc = m[2].match(/data-location="(\d+):(\d+):(\d+)"/)
      if (!loc) throw new Error(`QUL p${page} line ${line}: an item with no location`)
      const end = /\bchar-end\b/.test(m[1])
      if (!end && !/\bchar-word\b/.test(m[1])) throw new Error(`QUL p${page} line ${line}: an item of kind «${m[1].trim()}»`)
      items.push({ s: +loc[1], a: +loc[2], p: +loc[3], end, g: m[3].trim() })
    }
    const kinds = []
    if (cls.includes('line--surah-name')) kinds.push('h')
    if (cls.includes('line--bismillah')) kinds.push('b')
    const sura = Number(body.match(/surah(\d{3})/)?.[1] ?? 0) || null
    lines.push({ line, kinds, sura, center: cls.includes('line--center'), items })
  }
  return lines
}

const strip = (s) => s.replace(/\s+/g, '')

/**
 * One page on QUL's lines. The file's words and QUL's line items are the same characters in the same order (whitespace
 * aside) on nearly every line; each QUL line ends at a character of that stream, and the line takes the file's next
 * words that start before it. Where QUL's data is not the file's text, the line is listed in `notes` and the file's
 * words still keep their order and their letters, unchanged:
 *  - 'split-word': QUL ends the line inside one of the file's words (QUL writes «لَوْ مَا» as two words, the file
 *    «لَوْمَا» as one): the word stays whole, on the line where it starts;
 *  - 'qul-script': QUL's words in the Madinah script (sukun «ۡ» or alif wasla «ٱ», never in the file's Nastaleeq): the
 *    line takes as many of the file's words as QUL's line has words;
 *  - 'mark-order' / 'crossed': the same characters, a mark on the word before, or two words' lines crossed in QUL.
 * A header line takes the next title (of its sura), a basmala line the next basmala. Anything else stops the build:
 * nothing is guessed or filled in.
 * Returns { lines, notes }: lines { k: 'h', s, t } | { k: 'b', s, t } | { k: 'hb', s, t, b } | { k: '-' } |
 * { k: 'a', c?: 1, w: [[t, s, a, end?]] } — `t` the Complex's words as they are.
 */
export function layPage(page, items, qul) {
  const out = []
  const notes = []
  let at = 0
  let qCur = 0 // QUL's characters so far (ayah lines)
  let fCur = 0 // the file's characters so far
  let shift = 0 // the file's characters less QUL's, after lines where QUL's text is another script
  const take = (k) => {
    const it = items[at]
    if (!it || it.k !== k) throw new Error(`p${page}: QUL wants ${k}, the file has ${it ? `${it.k} «${it.t}»` : 'nothing'}`)
    at++
    return it
  }
  const sorted = (x) => [...x].sort().join('')
  const word = (it) => (it.end ? [it.t, it.s, it.a, 1] : [it.t, it.s, it.a])
  for (const L of qul) {
    if (L.kinds.length) {
      if (L.items.length) throw new Error(`p${page} line ${L.line}: a header line with words`)
      const parts = []
      for (const k of L.kinds) parts.push(take(k))
      if (L.kinds.includes('h') && parts[0].s !== L.sura) throw new Error(`p${page} line ${L.line}: QUL's header is sura ${L.sura}, the file's ${parts[0].s}`)
      if (parts.length === 2) out.push({ k: 'hb', s: parts[0].s, t: parts[0].t, b: parts[1].t })
      else out.push({ k: parts[0].k, s: parts[0].s, t: parts[0].t })
      continue
    }
    if (!L.items.length) {
      out.push({ k: '-' })
      continue
    }
    const want = strip(L.items.map((x) => x.g).join(''))
    const qEnd = qCur + want.length
    const w = []
    let got = ''
    const locs = []
    const qulLocs = L.items.map((x) => `${x.s}:${x.a}:${x.p}`)
    if (/[\u06E1\u0671]/.test(want)) {
      for (let k = 0; k < L.items.length; k++) {
        const it = take('w')
        got += strip(it.t)
        locs.push(`${it.s}:${it.a}:${it.p}`)
        w.push(word(it))
      }
      // By count, the line's words are QUL's words, place for place (else it is written in the note).
      notes.push({ page, line: L.line, kind: 'qul-script', file: got.slice(0, 16), qul: want.slice(0, 16), samePlaces: locs.join() === qulLocs.join() })
      shift = fCur + got.length - qEnd
    } else {
      const end = qEnd + shift
      while (items[at]?.k === 'w' && fCur + got.length < end) {
        const it = take('w')
        got += strip(it.t)
        locs.push(`${it.s}:${it.a}:${it.p}`)
        w.push(word(it))
      }
      if (!w.length) throw new Error(`p${page} line ${L.line}: no word of the file left for QUL's line`)
      if (fCur + got.length !== end) notes.push({ page, line: L.line, kind: 'split-word', file: w.at(-1)[0], qul: L.items.at(-1).g })
      else if (got !== want) {
        const kind = sorted(got) === sorted(want) ? (qulLocs.join() === locs.join() ? 'mark-order' : 'crossed') : 'qul-text'
        const k = [...got].findIndex((c, j) => c !== want[j])
        notes.push({ page, line: L.line, kind, file: got.slice(Math.max(0, k - 6), k + 10), qul: want.slice(Math.max(0, k - 6), k + 10) })
      }
    }
    fCur += got.length
    qCur = qEnd
    out.push(L.center ? { k: 'a', c: 1, w } : { k: 'a', w })
  }
  if (at !== items.length) throw new Error(`p${page}: ${items.length - at} items of the file left after QUL's lines`)
  return { lines: out, notes }
}

/** The ayat as the laid pages hold them (their words in order), for the check against the file's fingerprints. */
export function ayatOfPages(pages) {
  const m = new Map()
  for (const pg of pages)
    for (const L of pg)
      if (L.k === 'a')
        for (const [t, s, a] of L.w) {
          const k = `${s}:${a}`
          if (!m.has(k)) m.set(k, [])
          m.get(k).push(t)
        }
  return m
}

// ---- the letters of a word, for the match with the Complex's Hafs words (as nast_compare.py) ------------------------
const MAP = { 'ٱ': 'ا', 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ى': 'ي', 'ی': 'ي', 'ک': 'ك' }
export function letters(w) {
  let out = ''
  for (const ch of w) {
    const o = ch.codePointAt(0)
    if (((o >= 0x0621 && o <= 0x064a) || (o >= 0x0671 && o <= 0x06d3)) && /\p{Lo}/u.test(ch)) out += MAP[ch] ?? ch
  }
  return out
}
const lettersOf = (words) => words.map(letters).filter(Boolean)
const dropAlif = (ws) => ws.map((w) => w.replaceAll('ا', '').replaceAll('ء', ''))
const seat = (ws) => ws.map((w) => w.replaceAll('ئ', 'ي').replaceAll('ؤ', ''))

/**
 * The tiers of docs/sources-quran-reader.md «مقابلة الكلمات بحفص المجمع»: 'same' (letters and words), 'split' (the same
 * letters, split otherwise), 'alif' (only the spelling of alif and lone hamza), 'seat' (and the hamza's seat), 'other'.
 */
export function matchTier(hafsWords, nastWords) {
  const hw = lettersOf(hafsWords)
  const nw = lettersOf(nastWords.filter((t) => !END.test(t)))
  if (hw.join(' ') === nw.join(' ')) return 'same'
  if (hw.join('') === nw.join('')) return 'split'
  if (dropAlif(hw).join('') === dropAlif(nw).join('')) return 'alif'
  if (seat(dropAlif(hw)).join('') === seat(dropAlif(nw)).join('')) return 'seat'
  return 'other'
}

// ---- the font's characters (cmap formats 4 and 12) ------------------------------------------------------------------
export function cmapChars(font) {
  const n = font.readUInt16BE(4)
  let cmap = -1
  for (let k = 0; k < n; k++) if (font.toString('latin1', 12 + 16 * k, 16 + 16 * k) === 'cmap') cmap = font.readUInt32BE(12 + 16 * k + 8)
  if (cmap < 0) throw new Error('font: no cmap')
  const set = new Set()
  const nt = font.readUInt16BE(cmap + 2)
  for (let k = 0; k < nt; k++) {
    const off = cmap + font.readUInt32BE(cmap + 4 + 8 * k + 4)
    const fmt = font.readUInt16BE(off)
    if (fmt === 4) {
      const seg = font.readUInt16BE(off + 6) / 2
      for (let j = 0; j < seg; j++) {
        const end = font.readUInt16BE(off + 14 + 2 * j)
        const start = font.readUInt16BE(off + 16 + 2 * seg + 2 * j)
        const delta = font.readInt16BE(off + 16 + 4 * seg + 2 * j)
        const roOff = off + 16 + 6 * seg + 2 * j
        const ro = font.readUInt16BE(roOff)
        for (let c = start; c <= end && c !== 0xffff; c++) {
          const g = ro === 0 ? (c + delta) & 0xffff : (() => { const gi = font.readUInt16BE(roOff + ro + 2 * (c - start)); return gi ? (gi + delta) & 0xffff : 0 })()
          if (g) set.add(c)
        }
      }
    } else if (fmt === 12) {
      const groups = font.readUInt32BE(off + 12)
      for (let j = 0; j < groups; j++) {
        const s = font.readUInt32BE(off + 16 + 12 * j)
        const e = font.readUInt32BE(off + 20 + 12 * j)
        for (let c = s; c <= e; c++) set.add(c)
      }
    }
  }
  return set
}

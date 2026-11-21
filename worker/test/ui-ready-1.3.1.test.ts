// Release 1.3.1 (add-on 0072-add231 §2): a listed language beyond the 32 whose interface ships in the app
// (web/src/anylang/ready-ui/<code>.json) holds every string of the Worker's source, with the same {slots} and line
// breaks, no key of its own, and no string left as the English where the English has letters (a gate line fails alone).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import source from '../src/config/anylang-ui-source.json'

const DIR = path.resolve(__dirname, '../../web/src/anylang/ready-ui')
const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith('.json')) : []
const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',')
// strings that are the same in every language (a direction, a name, a pair of placeholders)
const SAME_OK = new Set(['ltr', '{n}', '{b}, {card}', '{hijri}, {greg}', '{l}: {v}', '{title}, {date}', '{p}: {s}', 'Amiri', 'Flickr', 'Dorar.net', 'sunnah.com', 'Open-Meteo', 'Tarteel', 'Amiri Quran'])

describe('ready UI packs (1.3.1)', () => {
  it('has at least Korean', () => expect(files).toContain('ko.json'))
  for (const f of files) {
    const pack = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as Record<string, Record<string, string>>
    describe(f, () => {
      it('covers every source string, with its slots and line breaks', () => {
        const bad: string[] = []
        for (const r of source.rows) {
          const t = pack[r.t]?.[r.k]
          if (typeof t !== 'string' || !t.trim()) bad.push(`missing ${r.t}/${r.k}`)
          else if (slots(t) !== slots(r.en) || t.split('\n').length !== r.en.split('\n').length) bad.push(`shape ${r.t}/${r.k}`)
        }
        expect(bad.slice(0, 10)).toEqual([])
      })
      it('holds no key outside the source', () => {
        const known = new Set(source.rows.map((r) => `${r.t}\u0000${r.k}`))
        const extra: string[] = []
        for (const [t, rows] of Object.entries(pack)) if (!t.startsWith('_')) for (const k of Object.keys(rows)) if (!known.has(`${t}\u0000${k}`)) extra.push(`${t}/${k}`)
        expect(extra).toEqual([])
      })
      it('leaves no sentence in English', () => {
        const same: string[] = []
        for (const r of source.rows) {
          const t = pack[r.t]?.[r.k]
          if (t === r.en && /[A-Za-z]{4,}\s+[A-Za-z]{3,}/.test(r.en) && !SAME_OK.has(r.en)) same.push(`${r.t}/${r.k}: ${r.en.slice(0, 40)}`)
        }
        expect(same.slice(0, 10)).toEqual([])
      })
    })
  }
})

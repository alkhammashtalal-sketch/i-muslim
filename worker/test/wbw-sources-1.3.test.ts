// Item A7 of 1.3 (decisions 9 and 24 of relay/w1/0072-review-queue/decisions-1.3.md): which source gives each of the
// 32 languages its word meanings, kept the same in every place that says it, and each QUL resource credited by name on
// «المصادر والشكر» (add-on 0072-add64 §2).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { LANG_REGISTRY } from '../../shared/langs'
import { QF_WBW_LANGS } from '../src/qf-wbw'
import { QF_WBW_LANGS as WEB_QF_WBW_LANGS } from '../../web/src/quran/word-meanings'
// @ts-expect-error a plain .mjs script
import { WBW_LANGS, WBW_LEFT_OUT, WBW_NAMES, WBW_RESOURCES } from '../../scripts/ingest/qul-tajweed.mjs'
import sources from '../../data/sources.json'
import index from '../../web/public/qul/index.json'

const ROOT = path.resolve(import.meta.dirname, '../..')
type Src = { id: string; resources?: string[]; take: Record<string, string> }
const src = (id: string) => (sources.sources as unknown as Src[]).find((s) => s.id === id)!

describe('the word meanings by language', () => {
  it('QUL for the seven it has with no restriction on their pages, QF for Persian and Tamil, English for the rest', () => {
    const by = (w: string | null) => LANG_REGISTRY.filter((l) => l.wbw === w).map((l) => l.code).sort()
    expect(by('qul')).toEqual([...WBW_LANGS].sort())
    expect(by('qf')).toEqual(Object.keys(QF_WBW_LANGS).sort())
    expect([...WEB_QF_WBW_LANGS].sort()).toEqual(Object.keys(QF_WBW_LANGS).sort())
    expect(by('qf')).toEqual(['fa', 'ta'])
    // Arabic has none (the words are the reader's own); every other language shows the English word with the ayah's
    // human meaning beside it
    expect(LANG_REGISTRY.find((l) => l.code === 'ar')!.wbw).toBeNull()
    expect(LANG_REGISTRY.length).toBe(32)
  })

  it('a resource left out is never built: Russian (permission required), German (© copyrighted), and Persian and Tamil (QF)', () => {
    expect(Object.keys(WBW_LEFT_OUT).sort()).toEqual(['de', 'fa', 'ru', 'ta'])
    for (const l of Object.keys(WBW_LEFT_OUT)) {
      expect(WBW_LANGS, l).not.toContain(l)
      expect(Object.keys(index.wbw.langs), l).not.toContain(l)
    }
    expect(WBW_LEFT_OUT.ru.resource).toBe(97)
    expect(WBW_LEFT_OUT.de.resource).toBe(472)
  })
})

describe('each QUL resource credited by name (add-on 0072-add64 §2)', () => {
  it('«المصادر والشكر» names every word-by-word resource built, with its number, as the index and the build name it', () => {
    const want = (WBW_LANGS as string[]).map((l) => `${WBW_NAMES[l]} (${WBW_RESOURCES[l]})`)
    expect(src('qul').resources).toEqual(want)
    for (const [l, e] of Object.entries(index.wbw.langs as Record<string, { resource: number; name?: string; url: string }>)) {
      expect(e.name, l).toBe(WBW_NAMES[l])
      expect(e.url).toBe(`https://qul.tarteel.ai/resources/translation/${WBW_RESOURCES[l]}`)
    }
  })

  it('Quran Foundation\'s row says it gives the Persian and Tamil words, in Arabic and English', () => {
    expect(src('qf').take.ar).toContain('معنى الكلمة كلمة كلمة بالفارسية والتاميلية')
    expect(src('qf').take.en).toContain('the meaning word by word in Persian and Tamil')
  })

  // relay/ is the windows' local folder, outside git: checked where it is here.
  const README = path.join(ROOT, 'relay/w1/0072-review-queue/wbw-1.3/README.md')
  it.skipIf(!fs.existsSync(README))('every resource, its language, link and the day it was read are in the review README', () => {
    const readme = fs.readFileSync(README, 'utf8')
    for (const id of [...Object.values(WBW_RESOURCES as Record<string, number>), 97, 472, 91, 98]) expect(readme, String(id)).toContain(`https://qul.tarteel.ai/resources/translation/${id}`)
  })
})

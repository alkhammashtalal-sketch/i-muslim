// «تدقيق عائق اللغة» (add-on 0072-add160 §أ, §د1; CLAUDE.md §1, the first rule): scripts/audit/lang-barrier.mjs counts,
// for each of the 32 languages and each kind of content, the texts a reader meets in Arabic alone or with only an
// English meaning. Its baseline (scripts/audit/lang-barrier-baseline.json) is a ratchet: no count may rise above it,
// and it is lowered as the gaps close, down to zero. The interface strings are left to their own gate
// (langs-complete-0072-add157.test.ts): this runs the audit with --no-ui. Without data/processed the kinds that read it
// are skipped by the audit itself, and the rest is still held.
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { audit, compare, latinLeft, BASELINE, KINDS, RATCHET } from '../../scripts/audit/lang-barrier.mjs'
import { LANG_REGISTRY } from '../../shared/langs'

type Cell = { total: number; human: number; machine: number; englishOnly: number; arabicOnly: number; absent: number; latinLeak: number; fields: Record<string, Cell> }
type Result = { langs: string[]; rows: Record<string, Record<string, Cell>>; via: Record<string, Record<string, number>>; skipped: { kind: string; why: string }[]; notes: string[] }
type Diff = { lang: string; kind: string; count: string; now: number; baseline: number }

const ROOT = path.resolve(import.meta.dirname, '../..')
// PROCESSED_DIR: the audit reads data/processed from another checkout (scripts/audit/lang-barrier.mjs)
const DATA = fs.existsSync(path.join(process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed'), 'hadith.jsonl'))
const baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8')) as { counts: Record<string, Record<string, Record<string, number>>> }

describe('the language-barrier audit (add-on 0072-add160)', () => {
  let r: Result
  beforeAll(async () => {
    r = (await audit({ ui: false })) as Result
  }, 300_000)

  it('measures every language of the registry, and the baseline has a line for each', () => {
    const codes = LANG_REGISTRY.map((l) => l.code)
    expect(r.langs).toEqual(codes)
    expect(Object.keys(baseline.counts).sort()).toEqual([...codes].sort())
  })

  it('no barrier, absent or Latin count rises above the baseline (it only goes down, to zero)', () => {
    // Without data/processed (a clean deploy worktree, scripts/deploy.sh), the fasting days' hadith rows and the
    // per-ayah al-Mukhtasar (data/raw) cannot be read, so those two kinds count as untranslated though nothing changed;
    // they are measured where the data is (the coordinator's gate, decision 420), like the hadiths above.
    const { above: all } = compare(r, baseline) as { above: Diff[] }
    const above = DATA ? all : all.filter((x) => x.kind !== 'fasting' && x.kind !== 'tafsir')
    expect(
      above.slice(0, 30).map((x) => `${x.lang} ${x.kind} ${x.count}: ${x.now} > ${x.baseline}`),
      'translate or show the meaning; the baseline is not to be raised',
    ).toEqual([])
  })

  it('every count the baseline holds is a known kind and count', () => {
    for (const byKind of Object.values(baseline.counts))
      for (const [k, c] of Object.entries(byKind)) {
        expect(KINDS, k).toContain(k)
        expect(Object.keys(c).sort()).toEqual([...RATCHET].sort())
      }
  })

  it('each kind adds up: total = human + machine + englishOnly + arabicOnly + absent', () => {
    for (const l of r.langs)
      for (const [k, c] of Object.entries(r.rows[l])) {
        expect(c.total, `${l} ${k}`).toBe(c.human + c.machine + c.englishOnly + c.arabicOnly + c.absent)
        for (const [f, fc] of Object.entries(c.fields)) expect(fc.total, `${l} ${k}.${f}`).toBe(fc.human + fc.machine + fc.englishOnly + fc.arabicOnly + fc.absent)
      }
  })

  it('Arabic is the original: no barrier in Arabic, and English is never «English only»', () => {
    for (const c of Object.values(r.rows.ar)) expect(c.englishOnly + c.arabicOnly).toBe(0)
    for (const c of Object.values(r.rows.en)) expect(c.englishOnly).toBe(0)
  })

  it('the meanings of the ayat are human in all 31 other languages (QuranEnc and the Ayat archive), but those hidden', () => {
    // shared/meaning-exclusions.json (decisions-1.3 #202 (ب)): Hausa 27:48–55 shows Sahih International, said in `via`
    const hidden: Record<string, number> = { ha: 8 }
    for (const l of r.langs.filter((x) => x !== 'ar')) {
      const m = r.rows[l].ayah.fields.meaning
      expect(m.total, l).toBe(6236)
      expect(m.human, l).toBe(6236 - (hidden[l] ?? 0))
      expect(m.englishOnly, l).toBe(hidden[l] ?? 0)
      expect(r.via[l]?.['ayah.meaning:hidden-202'] ?? 0, l).toBe(hidden[l] ?? 0)
    }
  })

  it.skipIf(!DATA)('the hadiths: every language row is HadeethEnc’s, and a hadith with none is Arabic alone, or understood from its published «معناه» (decision 82)', () => {
    for (const l of r.langs) {
      const t = r.rows[l].hadith.fields.text
      expect(t.total, l).toBeGreaterThan(3500)
      // the text is never translated: machine only where it is understood from its translated explanation, published
      expect(t.machine, l).toBe(r.via[l]['hadith.text:understood-from-published-sharh'] ?? 0)
      expect(t.machine, l).toBeLessThanOrEqual(r.rows[l].hadith.fields.sharh?.machine ?? 0)
      expect(t.englishOnly, l).toBe(0)
    }
    // German: HadeethEnc has 622 rows (data/served-langs.json), so most hadiths are Arabic alone there
    expect(r.rows.de.hadith.fields.text.human).toBeGreaterThan(600)
    expect(r.rows.de.hadith.fields.text.arabicOnly).toBeGreaterThan(2900)
  })

  it('Latin letters left in a non-Latin text are found, and names and links kept by decision are not', () => {
    expect(latinLeft('۵:۳۰ PM')).toEqual(['PM'])
    expect(latinLeft('AH 1 जुम्डा द्वितीय 1448')).toEqual(['AH'])
    expect(latinLeft('قرآن کا متن اور Sahih International: quran.ksu.edu.sa')).toBeNull()
    expect(latinLeft('تلاوت: {n} · mp3quran.net')).toBeNull()
  })

  it('says what it could not measure', () => {
    if (!DATA) expect(r.skipped.map((s) => s.kind)).toContain('hadith')
    expect(r.skipped.map((s) => s.kind)).toContain('ui.strings')
  })
})

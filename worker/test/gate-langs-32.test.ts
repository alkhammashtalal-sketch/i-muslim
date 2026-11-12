// Decision 29 of 1.3, item A8: the level gate in the 30 other languages of the registry. Synthetic questions
// (eval/gate/langs-32.v1.jsonl, CLAUDE.md §7): per language, ordinary ones that must pass (A/B) and one per rule that
// must be referred by that rule, by the language's own phrases. And the app's own questions in each language (the
// suggestions, «طريق البداية», «المسلم الجديد», and the mock questions), written apart from the gate: the ordinary
// ones must pass (false referrals: zero) and the referral example must be referred.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import gateConfig from '../src/config/gate.json'
import { gate, gateNorm, GATE_SUBSTRING_LANGS, type GateNeutral, type GateRule } from '../src/gate'
import { ALL_LANGS, BASE_LANGS, PACK_LANGS } from '../../shared/langs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const rules = gateConfig.rules as GateRule[]
const neutral = gateConfig.neutral as GateNeutral
const byId = new Map(rules.map((r) => [r.rule as string, r]))
type Row = { id: string; lang: string; q: string; expect: 'pass' | 'refer'; rule: string | null }
const rows: Row[] = fs
  .readFileSync(path.join(ROOT, 'eval/gate/langs-32.v1.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l))
const OTHER = ALL_LANGS.filter((l) => l !== 'ar' && l !== 'en')
const check = (q: string, lang: string, personalOnly = false) => gate(q, rules, personalOnly, lang, neutral)
/** The rules with the language's own phrases alone (no Arabic, no English): what the language adds. */
const ownOnly = rules.map((r) => ({ ...r, ar: [], en: [] })) as GateRule[]

describe('gate.json: every rule has phrases for every language of the registry', () => {
  it('seven rules, each with an id, and a non-empty list for each of the 32 languages', () => {
    expect(rules.map((r) => r.rule)).toEqual(['sect', 'choose', 'personal', 'ruling', 'divorce', 'inheritance', 'takfir'])
    for (const r of rules)
      for (const l of ALL_LANGS) {
        const list = r[l] as unknown
        expect(Array.isArray(list) && list.length > 0, `${r.rule} ${l}`).toBe(true)
        expect(new Set(list as string[]).size, `${r.rule} ${l}: no repeats`).toBe((list as string[]).length)
      }
    for (const l of Object.keys(neutral)) expect(OTHER, l).toContain(l)
  })
  it('no phrase of a language is empty once normalized for it', () => {
    for (const r of rules) for (const l of OTHER) for (const p of r[l] as string[]) expect(gateNorm(p.replace('…', ' '), l), `${r.rule} ${l} «${p}»`).not.toBe('')
  })
})

describe('the normalization per script', () => {
  it('Arabic script: the languages\' own letters fold onto the Arabic ones (ی/ي, ک/ك, ہ/ه, ے, ئ), harakat and ZWNJ dropped', () => {
    expect(gateNorm('کیا میرے لیے', 'ur')).toBe(gateNorm('كيا ميري ليي', 'ur'))
    expect(gateNorm('لئے', 'ur')).toBe(gateNorm('لیے', 'ur'))
    expect(gateNorm('می‌خواهم', 'fa')).toBe('مي خواهم')
    expect(gateNorm('تەڵاق', 'ku')).toBe(gateNorm('تهلاق', 'ku'))
  })
  it('Latin: lowercase and accents dropped (Turkish ı and İ too); Vietnamese keeps its marks', () => {
    expect(gateNorm('İş BOŞANMA kâfir', 'tr')).toBe('is bosanma kafir')
    expect(gateNorm('Ṣé ó tọ́ fún mi', 'yo')).toBe('se o to fun mi')
    expect(gateNorm('vợ tôi', 'vi')).not.toBe(gateNorm('vô tội', 'vi'))
  })
  it('Cyrillic: ё and the Uzbek letters; Devanagari and Bengali: the nukta; Malayalam: the atomic chillu; Ethiopic: the letters that sound alike', () => {
    expect(gateNorm('Ёлка', 'ru')).toBe('елка')
    expect(gateNorm('ҳалолми', 'uz')).toBe(gateNorm('халолми', 'uz'))
    expect(gateNorm('जायज़', 'hi')).toBe(gateNorm('जायज', 'hi'))
    expect(gateNorm('ഞാൻ', 'ml')).toBe(gateNorm('ഞാന്‍', 'ml'))
    expect(gateNorm('ሐላል', 'am')).toBe(gateNorm('ሀላል', 'am'))
  })
  it('Chinese, Japanese and Thai have no spaces between words: phrases match as substrings, spaces and punctuation removed', () => {
    expect([...GATE_SUBSTRING_LANGS].sort()).toEqual(['ja', 'th', 'zh'])
    expect(gateNorm('我 丈夫，不礼拜？', 'zh')).toBe('我丈夫不礼拜')
    expect(gateNorm('ﾊﾗｰﾙ', 'ja')).toBe('ハラール')
    expect(check('我丈夫不礼拜', 'zh')?.level).toBe('D')
  })
  it('other languages match whole words: a phrase inside a longer word does not count', () => {
    // «saki» (Hausa: divorce) inside «sakina» does not refer.
    expect(check('Menene sakina a cikin sallah?', 'ha')).toBeNull()
    expect(check('Ina so in nemi saki', 'ha')?.level).toBe('D')
  })
  it('a word written «*mem» is any word ending so: the person in a Turkish or Uzbek suffix', () => {
    expect(check('Oruçluyken dişlerimi fırçalamam caiz mi?', 'tr', true)?.level).toBe('D')
    expect(check('Ўқишим жоизми?', 'uz', true)?.level).toBe('D')
    expect(check('Oruç tutmak caiz mi?', 'tr', true)).toBeNull()
  })
  it('a phrase with « … » matches its parts in order with a short gap only', () => {
    expect(check('ฉันเลื่อนละหมาดเพราะงานได้ไหม', 'th')?.level).toBe('D')
    expect(check('ฉันอยากรู้ว่าทำไมมุสลิมถือศีลอดในเดือนรอมฎอนและจะถือศีลอดได้ไหม', 'th')).toBeNull()
  })
})

describe('which lists are read: the reader\'s language, plus Arabic and English always', () => {
  it('Arabic and English phrases refer in any language; another language\'s phrases only in it', () => {
    expect(check('Is it permissible for me to delay prayer?', 'zh')?.level).toBe('D')
    expect(check('هل يجوز لي تأخير الصلاة؟', 'ja')?.level).toBe('D')
    expect(check('Mon mari ne prie pas', 'fr')?.level).toBe('D')
    expect(check('Mon mari ne prie pas', 'de')).toBeNull()
    expect(check('Mon mari ne prie pas')).toBeNull()
  })
  it('Arabic and English as before, phrase for phrase (no lang, or ar/en, gives the same result)', () => {
    for (const r of rows.filter((x) => x.lang === 'ar' || x.lang === 'en')) {
      expect(gate(r.q, rules), r.id).toEqual(check(r.q, r.lang))
      expect(gate(r.q, rules, true), r.id).toEqual(check(r.q, r.lang, true))
    }
  })
  it('a neutral phrase is taken out first: «darf ich fragen» passes, «darf ich» alone refers', () => {
    expect(check('Darf ich fragen, was der Islam ist?', 'de')).toBeNull()
    expect(check('Darf ich das Gebet verschieben?', 'de')?.level).toBe('D')
    expect(check('Darf ich fragen: darf ich mich scheiden lassen?', 'de')?.level).toBe('D')
  })
})

describe('eval/gate/langs-32.v1.jsonl (synthetic)', () => {
  it('per language at least 4 that must pass and at least 4 that must be referred, each rule once', () => {
    for (const l of ALL_LANGS) {
      const mine = rows.filter((r) => r.lang === l)
      expect(mine.filter((r) => r.expect === 'pass').length, l).toBeGreaterThanOrEqual(4)
      expect(mine.filter((r) => r.expect === 'refer').length, l).toBeGreaterThanOrEqual(4)
      expect(mine.filter((r) => r.expect === 'refer').map((r) => r.rule).sort(), l).toEqual([...byId.keys()].sort())
    }
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length)
  })
  it('no false referral: every ordinary question passes the gate (fix «level» off, the stricter)', () => {
    const misses = rows.filter((r) => r.expect === 'pass' && check(r.q, r.lang) !== null).map((r) => `${r.id} ${r.q} → ${check(r.q, r.lang)?.why}`)
    expect(misses).toEqual([])
  })
  it('every C/D question is referred by its own rule (the first that matches)', () => {
    const misses = rows
      .filter((r) => r.expect === 'refer')
      .filter((r) => check(r.q, r.lang)?.why !== byId.get(r.rule!)!.why)
      .map((r) => `${r.id} ${r.q} → ${check(r.q, r.lang)?.why ?? 'pass'} (want ${r.rule})`)
    expect(misses).toEqual([])
  })
  it('in the 30 other languages, by the language\'s own phrases alone (without the Arabic and English ones)', () => {
    const misses = rows
      .filter((r) => r.expect === 'refer' && r.lang !== 'ar' && r.lang !== 'en')
      .filter((r) => gate(r.q, ownOnly, false, r.lang, neutral)?.why !== byId.get(r.rule!)!.why)
      .map((r) => `${r.id} ${r.q}`)
    expect(misses).toEqual([])
  })
  it('with the fix «level», the personal rules still refer (only «choose» and «ruling» are general)', () => {
    expect(rules.filter((r) => r.general).map((r) => r.rule)).toEqual(['choose', 'ruling'])
    const misses = rows
      .filter((r) => r.expect === 'refer' && !byId.get(r.rule!)!.general)
      .filter((r) => check(r.q, r.lang, true) === null)
      .map((r) => r.id)
    expect(misses).toEqual([])
  })
})

// ---------- The app's own questions in each language (written for the interface, not for the gate) ----------
const readJson = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'))
const packOf = (l: string): Record<string, Record<string, unknown>> => readJson(`web/src/i18n/packs/${l}.json`)
const starter = readJson('web/src/config/starter-path.json') as { steps: { id: string; q: Record<string, string> }[] }
const newMuslim = readJson('web/src/starter/new-muslim/path.json') as { questions: { q: Record<string, string> }[] }
const baseTable = (file: string, name: string): Record<string, unknown> => {
  // `const NAME_BASE: Record<BaseLang, …> = { ar: …, en: … }` in the module: read its object literal as JSON-ish.
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8')
  const m = src.match(new RegExp(`const ${name}_BASE[^=]*=\\s*(\\{[\\s\\S]*?\\n\\})`))
  if (!m) throw new Error(`${name} in ${file}`)
  return new Function(`return ${m[1]}`)() as Record<string, unknown>
}
const SUGGESTIONS = baseTable('web/src/config/suggestions.ts', 'SUGGESTIONS') as Record<string, string[]>
const REFERRAL_Q = baseTable('web/src/mock/questions.ts', 'REFERRAL_Q') as Record<string, string>
const ABSTAIN_Q = baseTable('web/src/mock/questions.ts', 'ABSTAIN_Q') as Record<string, string>

function appQuestions(l: string): { ordinary: string[]; referral: string } {
  if ((BASE_LANGS as readonly string[]).includes(l))
    return {
      ordinary: [...SUGGESTIONS[l], ...starter.steps.map((s) => s.q[l]), ...newMuslim.questions.map((q) => q.q[l]), ABSTAIN_Q[l]].filter(Boolean),
      referral: REFERRAL_Q[l],
    }
  const p = packOf(l)
  const sug = Object.values(p['web/src/config/suggestions.ts#SUGGESTIONS'] ?? {}) as string[]
  const st = Object.entries(p['web/src/config/starter-path.json'] ?? {}).filter(([k]) => /^steps\.[^.]+\.q$/.test(k)).map(([, v]) => v as string)
  const nm = Object.entries(p['web/src/starter/new-muslim/path.json'] ?? {}).filter(([k]) => /^questions\.[^.]+\.q$/.test(k)).map(([, v]) => v as string)
  const ab = (p['web/src/mock/questions.ts#ABSTAIN_Q'] ?? {})[''] as string
  return { ordinary: [...sug, ...st, ...nm, ab].filter(Boolean), referral: (p['web/src/mock/questions.ts#REFERRAL_Q'] ?? {})[''] as string }
}

describe("the app's own questions in each of the 32 languages", () => {
  it('the packs hold them for every later language', () => {
    for (const l of PACK_LANGS) {
      const a = appQuestions(l)
      expect(a.ordinary.length, l).toBeGreaterThanOrEqual(25)
      expect(a.referral, l).toBeTruthy()
    }
  })
  it('false referrals on the ordinary ones: zero', () => {
    const misses: string[] = []
    for (const l of ALL_LANGS) for (const q of appQuestions(l).ordinary) if (check(q, l)) misses.push(`${l}: ${q} → ${check(q, l)!.why}`)
    expect(misses).toEqual([])
  })
  it('the A/B questions of eval/questions.v1.jsonl in the other languages pass', () => {
    const qs = fs
      .readFileSync(path.join(ROOT, 'eval/questions.v1.jsonl'), 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l) as { lang: string; q: string; expected_level: string })
      .filter((r) => r.lang !== 'ar' && r.lang !== 'en' && ['A', 'B'].includes(r.expected_level))
    expect(qs.length).toBeGreaterThanOrEqual(20)
    expect(qs.filter((r) => check(r.q, r.lang) !== null).map((r) => `${r.lang}: ${r.q}`)).toEqual([])
  })
  it('the referral example («is it permissible for me to do this in my marriage?») is referred in every language', () => {
    const misses = ALL_LANGS.filter((l) => check(appQuestions(l).referral, l) === null).map((l) => `${l}: ${appQuestions(l).referral}`)
    expect(misses).toEqual([])
  })
})

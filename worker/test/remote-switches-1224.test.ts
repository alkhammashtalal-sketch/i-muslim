// docs/REMOTE-SWITCHES.md («سنة بلا تحديث», 24 December 2026): the one page that says what can be changed for the
// published apps with no update. It is whole: every variable, secret and binding the Worker reads, every variable an
// environment sets, and every key of the files it names are on it.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import limits from '../src/config/limits.json'
import version from '../src/config/app-version.json'
import llm from '../src/config/llm.json'
import hijri from '../../web/public/config/hijri.json'

const ROOT = path.resolve(import.meta.dirname, '../..')
const doc = fs.readFileSync(path.join(ROOT, 'docs/REMOTE-SWITCHES.md'), 'utf8')
const named = new Set([...doc.matchAll(/`([^`]+)`/g)].flatMap((m) => m[1].split(/[.\s:=]+/)))
const missing = (xs: Iterable<string>) => [...new Set(xs)].filter((x) => !named.has(x))

const sources = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(path.join(dir, e.name)) : e.name.endsWith('.ts') ? [path.join(dir, e.name)] : []))
const code = sources(path.join(ROOT, 'worker/src')).map((f) => fs.readFileSync(f, 'utf8'))

describe('docs/REMOTE-SWITCHES.md is whole', () => {
  it('every name the Worker takes from its environment', () => {
    const typed = code.flatMap((s) => [...s.matchAll(/^(?:export )?(?:interface|type) \w*Env\b[\s\S]*?\}/gm)].flatMap((m) => [...m[0].matchAll(/\b([A-Z][A-Z0-9_]+)\??:/g)].map((x) => x[1])))
    const read = code.flatMap((s) => [...s.matchAll(/\benv\??\.([A-Z][A-Z0-9_]+)\b/g)].map((x) => x[1]))
    expect(typed.length).toBeGreaterThan(25)
    expect(read).toContain('LLM_MODE')
    expect(missing([...typed, ...read])).toEqual([])
  })
  it('every variable wrangler.jsonc sets', () => {
    const vars = [...fs.readFileSync(path.join(ROOT, 'worker/wrangler.jsonc'), 'utf8').matchAll(/^\s*"vars": \{([^}]*)\}/gm)].flatMap((m) => [...m[1].matchAll(/"([A-Z_]+)":/g)].map((x) => x[1]))
    expect(vars.length).toBeGreaterThan(20)
    expect(missing(vars)).toEqual([])
  })
  it('every key of the files: the Hijri date and the occasions, the version prompt, the limits', () => {
    const keys = (o: object) => Object.keys(o).filter((k) => !k.startsWith('_'))
    expect(missing([...keys(hijri), ...keys(hijri.occasions), ...keys(version), ...keys(version.ios), ...keys(version.android)])).toEqual([])
    // the limits that cost or refuse something (a question's length and the prices are not switches)
    const notSwitches = ['maxQuestionChars', 'llmPriceUsdPerMTokens', 'pricesSource', 'pricesReadOn', 'pushSubscribesPerDay']
    expect(missing(keys(limits).filter((k) => !notSwitches.includes(k)))).toEqual([])
  })
  it('the values it states are today’s', () => {
    const cell = (k: string) => doc.match(new RegExp(`^\\| \`${k}\` \\| ([^|]+) \\|`, 'm'))?.[1].trim()
    for (const k of ['monthlyBudgetUsd', 'dailyPerDevice', 'newAnswersPerDevice', 'burstPerMinute', 'monthlyRecordings', 'mosquesPerDay', 'reportsPerDay'] as const) expect(cell(k), k).toBe(String(limits[k]))
    expect(doc).toContain(`\`${llm.successors[0].split('/').pop()}\``)
    const next = fs.readFileSync(path.join(ROOT, 'worker/wrangler.jsonc'), 'utf8').match(/"name": "i-muslim-next"[\s\S]*?"vars": (\{[^}]*\})/)![1]
    const vars = JSON.parse(next) as Record<string, string>
    for (const k of ['LLM_MODE', 'EXPLAIN_MODE', 'READER_EXPLAIN', 'HADITH_RETRIEVAL', 'HADITH_GRADE', 'ASK_QUEUE', 'ASK_RATE', 'MUKHTASAR_QURANENC', 'MUKHTASAR_PUBLIC', 'QF_ENV', 'ADMIN_ENABLED']) expect(cell(k), k).toBe(`\`${vars[k]}\``)
  })
})

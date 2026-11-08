// Add-on 0072-add155 §6, the six «اسأل» cases of the Sharia review (eval/sharia-155.v1.jsonl, run on next on
// 6 November: eval/reports/sharia155-2026-11-06.md). «كيف يصلي المريض؟» was answered with al-Baqarah 184 (the sick
// person's fast), and «بماذا يثبت دخول شهر رمضان؟» with Kurayb's report alone (one land's sighting). The fix
// «same-matter» (src/fixes.ts) adds one rule to the model's instructions; like every fix it is off until measured on
// v11 (eval/run-basic.mjs, then this set); next names it since add-on 0072-add158 §1.3, after the full rerun.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Env } from '../src/index'
import { fixesKey, fixesOf } from '../src/fixes'
import { SAME_MATTER, systemPrompt } from '../src/prompt'

const env = (ASK_FIXES?: string) => ({ ASK_FIXES }) as unknown as Env
const CASES = path.resolve(import.meta.dirname, '../../eval/sharia-155.v1.jsonl')
const WRANGLER = path.resolve(import.meta.dirname, '../wrangler.jsonc')

describe('fix «same-matter» (0072-add155 §6)', () => {
  it('is a known fix, and changes the answers’ cache key when on', () => {
    expect(fixesOf(env('level,same-matter')).has('same-matter')).toBe(true)
    expect(fixesKey(fixesOf(env('level,same-matter')))).not.toBe(fixesKey(fixesOf(env('level'))))
  })

  it('adds its rule to the selection prompt and to the answer prompt only when on', () => {
    for (const mode of ['on_demand', 'generated'] as const) {
      expect(systemPrompt('ar', false, mode, true)).not.toContain(SAME_MATTER)
      expect(systemPrompt('ar', false, mode, true, true)).toContain(SAME_MATTER)
    }
    // the rule names the case it was written for, and asks for a passage that states the ruling itself
    expect(SAME_MATTER).toContain('fasting when the question asks about prayer')
    expect(SAME_MATTER).toContain('states the ruling itself')
  })

  it('on in next after the full rerun on v11 lost no question (add-on 0072-add158 §1.3), with the fixes of add157 §4', () => {
    const text = fs.readFileSync(WRANGLER, 'utf8')
    const next = text.slice(text.indexOf('"next": {'), text.indexOf('"v11": {'))
    const v11 = text.slice(text.indexOf('"v11": {'))
    const fixesIn = (s: string) => [...s.matchAll(/"ASK_FIXES":\s*"([^"]*)"/g)].map((m) => m[1].split(','))
    expect(fixesIn(next)).toHaveLength(1)
    for (const f of ['same-matter', 'all-evidence', 'followup', 'hadith-lex', 'fatwa-ref']) expect(fixesIn(next)[0]).toContain(f)
    // v11 measures what next serves: the same list
    expect(fixesIn(v11)[0].slice().sort()).toEqual(fixesIn(next)[0].slice().sort())
    // never the live config
    expect(text.slice(0, text.indexOf('"env": {'))).not.toContain('ASK_FIXES')
  })

  it('the six cases are in the eval set, each with its expected behaviour and checks', () => {
    const rows = fs.readFileSync(CASES, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { id: string; q: string; expected: string; checks: object })
    expect(rows.map((r) => r.id)).toEqual(['s155-01', 's155-02', 's155-03', 's155-04', 's155-05', 's155-06'])
    for (const r of rows) {
      expect(r.q.length).toBeGreaterThan(5)
      expect(r.expected.length).toBeGreaterThan(20)
      expect(Object.keys(r.checks).length).toBeGreaterThan(0)
    }
  })
})

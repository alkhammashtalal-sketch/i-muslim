// Add-on 0072-add72 §5: the fatwas' index into env next. The target guard of scripts/index/fatwa-index.mjs
// (scripts/index/fatwa-target.mjs), the binding in worker/wrangler.jsonc, and the dry runs of scripts/night/fatwa-next.sh
// and scripts/night/fatwa-check.sh, which call nothing remote (a fake npx and curl on PATH record any call).
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error: a plain .mjs script module, no types
import { checkPreview, checkTarget, estimateNeurons, fatwaIndexOf, stripJsonc } from '../../scripts/index/fatwa-target.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const config = JSON.parse(stripJsonc(fs.readFileSync(path.join(ROOT, 'worker/wrangler.jsonc'), 'utf8')))
const LOCAL = 'http://127.0.0.1:8797'
const preview = JSON.parse(stripJsonc(fs.readFileSync(path.join(ROOT, 'scripts/night/fatwa-preview.jsonc'), 'utf8')))

/** A copy of the config with env.next's VECTORIZE_FATWA (and optionally the top level's) set to `idx`. */
const withNextIndex = (idx: string | null, top: string | null = null) => {
  const c = structuredClone(config)
  c.env.next.vectorize = c.env.next.vectorize.filter((v: { binding: string }) => v.binding !== 'VECTORIZE_FATWA')
  if (idx) c.env.next.vectorize.push({ binding: 'VECTORIZE_FATWA', index_name: idx })
  if (top) c.vectorize = [...c.vectorize, { binding: 'VECTORIZE_FATWA', index_name: top }]
  return c
}

describe('the binding (add-on 0072-add72 §5)', () => {
  it('env.next binds VECTORIZE_FATWA to imuslim-next-fatwas, v11 keeps its own, and the live top level binds none', () => {
    expect(fatwaIndexOf(config.env.next)).toBe('imuslim-next-fatwas')
    expect(fatwaIndexOf(config.env.v11)).toBe('imuslim-v11-fatwas')
    expect(fatwaIndexOf(config)).toBeNull()
    expect(config.vectorize).toEqual([{ binding: 'VECTORIZE', index_name: 'imuslim-passages' }])
    // fatwa-ref stays named on next, behind the guard of add69 §2.
    expect(config.env.next.vars.ASK_FIXES.split(',')).toContain('fatwa-ref')
  })
  it('stripJsonc keeps // inside strings', () => {
    expect(JSON.parse(stripJsonc('{ "u": "https://x//y", // c\n "a": [1, 2,], /* b */ "b": 1 }'))).toEqual({ u: 'https://x//y', a: [1, 2], b: 1 })
  })
})

describe('the step (e) preview config (scripts/night/fatwa-preview.jsonc)', () => {
  it("binds only AI, next's D1 (env.next's id) and imuslim-next-fatwas, with the Worker's own code", () => {
    expect(checkPreview(preview, config)).toBe(true)
    expect(preview.main).toBe('../../worker/src/index.ts')
    expect(preview.env.next.ai).toEqual({ binding: 'AI' })
    expect(preview.compatibility_date).toBe(config.compatibility_date)
  })
  it('refuses a preview that binds another index or database, a Durable Object, a cron or a deployed name', () => {
    const bad = (f: (p: typeof preview) => void) => {
      const p = structuredClone(preview)
      f(p)
      return p
    }
    for (const p of [
      bad((p) => (p.env.next.vectorize[0].index_name = 'imuslim-passages')),
      bad((p) => p.env.next.vectorize.push({ binding: 'VECTORIZE', index_name: 'imuslim-next-passages' })),
      bad((p) => (p.env.next.d1_databases[0].database_id = '2cbc4d13-be31-4043-9105-241aae43e76e')),
      bad((p) => (p.env.next.d1_databases[0].database_name = 'imuslim')),
      bad((p) => (p.env.next.durable_objects = config.env.next.durable_objects)),
      bad((p) => (p.env.next.triggers = { crons: ['* * * * *'] })),
      bad((p) => (p.env.next.name = 'i-muslim-next')),
      bad((p) => (p.vectorize = [{ binding: 'VECTORIZE_FATWA', index_name: 'imuslim-next-fatwas' }])),
      bad((p) => delete p.env.next),
    ])
      expect(() => checkPreview(p, config)).toThrow()
  })
})

describe('fatwa-index.mjs target guard', () => {
  it('--env next: a local preview with env.next bound to imuslim-next-fatwas only', () => {
    expect(checkTarget({ env: 'next', workerUrl: LOCAL, config })).toBe('imuslim-next-fatwas')
    expect(checkTarget({ env: 'next', workerUrl: 'http://localhost:9000', config })).toBe('imuslim-next-fatwas')
  })
  it('--env next refuses next public Worker, the live link, v11, https and any other host', () => {
    for (const u of [
      'https://i-muslim-next.alkhammashtalal.workers.dev',
      'https://i-muslim.alkhammashtalal.workers.dev',
      'https://i-muslim-v11.alkhammashtalal.workers.dev',
      'https://127.0.0.1:8797',
      'http://10.0.0.2:8797',
      'http://127.0.0.1.evil.example:8797',
      'not a url',
    ])
      expect(() => checkTarget({ env: 'next', workerUrl: u, config }), u).toThrow()
  })
  it('--env next refuses a config where env.next binds another index or none', () => {
    for (const idx of ['imuslim-passages', 'imuslim-v11-fatwas', 'imuslim-next-passages', null])
      expect(() => checkTarget({ env: 'next', workerUrl: LOCAL, config: withNextIndex(idx) }), String(idx)).toThrow()
  })
  it('refuses any target when the live top level binds VECTORIZE_FATWA', () => {
    expect(() => checkTarget({ env: 'next', workerUrl: LOCAL, config: withNextIndex('imuslim-next-fatwas', 'imuslim-passages') })).toThrow(/top-level/)
    expect(() => checkTarget({ env: 'v11', workerUrl: 'https://i-muslim-v11.x.workers.dev', config: withNextIndex('imuslim-next-fatwas', 'imuslim-next-fatwas') })).toThrow(/top-level/)
  })
  it('the default (v11) is as before: the v11 Worker only', () => {
    expect(checkTarget({ env: 'v11', workerUrl: 'https://i-muslim-v11.alkhammashtalal.workers.dev', config })).toBe('imuslim-v11-fatwas')
    expect(() => checkTarget({ env: 'v11', workerUrl: LOCAL, config })).toThrow()
    expect(() => checkTarget({ env: 'v11', workerUrl: 'https://i-muslim-next.alkhammashtalal.workers.dev', config })).toThrow()
    expect(() => checkTarget({ env: 'live', workerUrl: LOCAL, config })).toThrow(/unknown env/)
  })
  it('the neurons estimate: each batch at its longest text, cut at 2,000 characters', () => {
    const e = estimateNeurons(['a'.repeat(100), 'b'.repeat(300), 'c'.repeat(5000)], { batch: 2 })
    expect(e).toMatchObject({ fatwas: 3, requests: 2, chars: 2400, tokensUpperBound: (300 * 2 + 2000) * 1.5 })
    expect(e.neuronsUpperBound).toBe(Math.ceil(((300 * 2 + 2000) * 1.5 * 1075) / 1e6))
  })
})

/** A temp data folder with three fatwas, a fake npx and curl that record any call, and the env to run the scripts with. */
const sandbox = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fatwa-next-'))
  fs.mkdirSync(path.join(dir, 'data/processed'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'bin'))
  const row = (n: number, general: number) =>
    JSON.stringify({ id: `fatwa:binbaz:${n}`, site: 'binbaz.org.sa', number: String(n), question: 'سؤال '.repeat(n % 7 + 1), url: `https://binbaz.org.sa/fatwas/${n}/x`, general })
  fs.writeFileSync(path.join(dir, 'data/processed/fatwas.jsonl'), [row(1, 1), row(2, 0), row(3, 1)].join('\n') + '\n')
  const calls = path.join(dir, 'calls.log')
  for (const b of ['npx', 'curl', 'wrangler']) {
    fs.writeFileSync(path.join(dir, 'bin', b), `#!/bin/sh\necho "${b} $*" >> "${calls}"\nexit 97\n`)
    fs.chmodSync(path.join(dir, 'bin', b), 0o755)
  }
  const env = { ...process.env, PATH: `${path.join(dir, 'bin')}:${process.env.PATH}`, DATA_DIR: path.join(dir, 'data'), FATWA_NEXT_OUT: path.join(dir, 'out'), WR_DRY: '' }
  return { env, calls: () => (fs.existsSync(calls) ? fs.readFileSync(calls, 'utf8') : ''), done: () => fs.rmSync(dir, { recursive: true, force: true }) }
}

describe('scripts/night/fatwa-next.sh', () => {
  it('passes bash -n', () => {
    expect(spawnSync('bash', ['-n', path.join(ROOT, 'scripts/night/fatwa-next.sh')]).status).toBe(0)
    expect(spawnSync('bash', ['-n', path.join(ROOT, 'scripts/night/fatwa-check.sh')]).status).toBe(0)
  })
  it('--dry-run walks (a)–(f), prints the guard decision of each wrangler step and the estimate, and calls nothing remote', () => {
    const s = sandbox()
    try {
      const r = spawnSync('bash', [path.join(ROOT, 'scripts/night/fatwa-next.sh'), '--dry-run'], { env: s.env, encoding: 'utf8' })
      const out = `${r.stdout}${r.stderr}`
      expect(r.status, out).toBe(0)
      for (const st of ['(a)', '(b)', '(c)', '(d)', '(e)', '(f)']) expect(out).toContain(`: ${st}`)
      expect(out).toContain('[dry] scripts/wr.sh d1 time-travel info imuslim-next --env next --json')
      expect(out).toContain('[dry] scripts/wr.sh d1 migrations apply imuslim-next --remote --env next')
      expect(out).toContain('[dry] scripts/wr.sh vectorize create imuslim-next-fatwas --dimensions=1024 --metric=cosine --env next')
      expect(out).toMatch(/\[dry\] scripts\/wr\.sh dev --remote --env next -c \.\.\/scripts\/night\/fatwa-preview\.jsonc .*ADMIN_ENABLED:true/)
      // Every wrangler step got a decision from the guard (ALLOW or REFUSE, the latter while FREEZE_NEXT is in the tree).
      expect((out.match(/\[dry\] → (ALLOW|REFUSE)/g) ?? []).length).toBe(7)
      expect(out).toContain('3 rows (2 general) would be upserted by id')
      expect(out).toMatch(/"estimate":\{"fatwas":2,"requests":1/)
      expect(s.calls()).toBe('')
    } finally {
      s.done()
    }
  })
  it('without --dry-run, stops before any remote call while FREEZE_NEXT exists', () => {
    if (!fs.existsSync(path.join(ROOT, 'FREEZE_NEXT'))) return
    const s = sandbox()
    try {
      const r = spawnSync('bash', [path.join(ROOT, 'scripts/night/fatwa-next.sh')], { env: s.env, encoding: 'utf8' })
      expect(r.status).toBe(1)
      expect(r.stderr).toContain('FREEZE_NEXT exists')
      expect(r.stdout).not.toContain('(a)')
      expect(s.calls()).toBe('')
    } finally {
      s.done()
    }
  })
  it('fatwa-index.mjs --env next refuses next public Worker before any request', () => {
    const s = sandbox()
    try {
      const r = spawnSync('node', [path.join(ROOT, 'scripts/index/fatwa-index.mjs'), '--env', 'next'], {
        env: { ...s.env, WORKER_URL: 'https://i-muslim-next.alkhammashtalal.workers.dev', ADMIN_TOKEN: 'x' },
        encoding: 'utf8',
      })
      expect(r.status).toBe(2)
      expect(r.stderr).toMatch(/local .*preview/)
      expect(r.stdout).not.toContain('fatwa-index: env next, index')
    } finally {
      s.done()
    }
  })
})

describe('scripts/night/fatwa-check.sh', () => {
  it('--dry-run lists the three synthetic questions and sends nothing', () => {
    const s = sandbox()
    try {
      const r = spawnSync('bash', [path.join(ROOT, 'scripts/night/fatwa-check.sh'), '--dry-run'], { env: s.env, encoding: 'utf8' })
      expect(r.status, r.stderr).toBe(0)
      expect(r.stdout).toMatch(/\[dry\] p03 \(ar\).*fatwa:binbaz:2587/)
      expect(r.stdout).toMatch(/\[dry\] p06 \(en\).*fatwa:binbaz:2587/)
      expect(r.stdout).toMatch(/\[dry\] b02 \(ar\).*no fatwa number/)
      expect(s.calls()).toBe('')
    } finally {
      s.done()
    }
  })
  it('refuses the live link and any other host', () => {
    for (const u of ['https://i-muslim.alkhammashtalal.workers.dev', 'https://example.com'])
      expect(spawnSync('bash', [path.join(ROOT, 'scripts/night/fatwa-check.sh'), '--dry-run', u]).status, u).toBe(2)
  })
})

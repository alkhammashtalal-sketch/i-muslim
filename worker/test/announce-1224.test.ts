// scripts/announce.mjs, the Supreme Court's announcement on the app's server (QUEUE 24 Dec 2026 23:42 item 8): which dates
// it takes and when, that nothing is written before the live file, the app's words and the confirmation have passed, that
// the live file is read after it, and the way back. No network, no Cloudflare: what reaches outside is given by the test.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain script, no types
import { args, changed, run, SERVERS } from '../../scripts/announce.mjs'
// @ts-expect-error a plain script, no types
import { announcement, check, WHICH } from '../../scripts/announce/rule.mjs'

const at = (riyadh: string) => new Date(`${riyadh}:00+03:00`)
const RAMADAN = '1448-09-01'
const FITR = '1448-10-01'

describe('the dates of the three announcements of 1448', () => {
  it('knows each evening and each day, from this December on', () => {
    const now = at('2026-12-25T00:10')
    expect(announcement('ramadan', now)).toMatchObject({ key: RAMADAN, evening: '2027-02-06', calendar: '2027-02-08', next: '2027-02-09' })
    expect(announcement('fitr', now)).toMatchObject({ key: FITR, evening: '2027-03-08', calendar: '2027-03-09', next: '2027-03-10' })
    expect(announcement('adha', now)).toMatchObject({ key: '1448-12-10', evening: '2027-05-06', calendar: '2027-05-16', next: '2027-05-17' })
  })

  it('keeps to the same announcement through its own night, the day itself and three days after it, then goes to next year’s', () => {
    for (const t of ['2027-03-08T23:50', '2027-03-09T04:00', '2027-03-12T23:00']) expect(announcement('fitr', at(t)).key, t).toBe(FITR)
    expect(announcement('fitr', at('2027-03-13T00:10')).key).toBe('1449-10-01')
  })

  it('takes the calendar’s day or the next, and no other', () => {
    const night = at('2027-03-08T18:40')
    expect(check('fitr', '2027-03-09', night).ok).toBe(true)
    expect(check('fitr', '2027-03-10', night).ok).toBe(true)
    for (const d of ['2027-03-08', '2027-03-11', '2026-03-09', '2027-04-09']) expect(check('fitr', d, night), d).toMatchObject({ ok: false, why: expect.stringContaining('التقويم') })
    for (const d of ['2027-02-30', '9-3-2027', '', undefined]) expect(check('fitr', d, night).ok, String(d)).toBe(false)
    expect(check('mawlid', '2027-03-09', night).ok).toBe(false)
  })

  it('takes none before the evening the crescent is looked for', () => {
    expect(check('fitr', '2027-03-09', at('2027-03-07T22:00'))).toMatchObject({ ok: false, early: true })
    expect(check('fitr', '2027-03-09', at('2027-03-08T16:59'))).toMatchObject({ ok: false, early: true })
    expect(check('fitr', '2027-03-09', at('2027-03-08T17:00')).ok).toBe(true)
    // the Eid of the sacrifice is announced ten days before it
    expect(check('adha', '2027-05-17', at('2027-05-06T19:00')).ok).toBe(true)
    expect(check('adha', '2027-05-17', at('2027-05-05T19:00')).ok).toBe(false)
  })

  it('knows Ramadan and the two Eids alone', () => {
    expect(Object.keys(WHICH)).toEqual(['ramadan', 'fitr', 'adha'])
  })
})

/** One run with everything outside it given: the live file, the answer to the question, what the writing does. */
async function tool(list: string[], o: { now?: string; announced?: Record<string, string> | null; typed?: string | null; writes?: boolean; lands?: boolean; says?: () => string } = {}) {
  const lines: string[] = []
  const wrote: { env: string; value: Record<string, string> }[] = []
  const reads: string[] = []
  let live: Record<string, string> | null | undefined = o.announced === undefined ? {} : o.announced
  const code = await run(list, {
    now: at(o.now ?? '2027-03-08T18:40'),
    print: (s: string) => lines.push(s),
    wait: async () => {},
    live: async (url: string) => (reads.push(url), { offset: 0, ...(live ? { announced: live } : {}) }),
    say: async ({ file, date }: { file: { announced: Record<string, string> }; date: string }) => o.says?.() ?? `SAYS ${date} ${JSON.stringify(file.announced)}`,
    ask: async () => (o.typed === undefined ? '2027-03-09' : o.typed),
    write: async (env: string, value: Record<string, string>) => {
      if (o.writes === false) return { ok: false, text: 'REFUSE: next is frozen (FREEZE_NEXT)' }
      wrote.push({ env, value })
      if (o.lands !== false) live = value
      return { ok: true, text: '' }
    },
  })
  return { code, out: lines.join('\n'), wrote, reads }
}

describe('the tool', () => {
  it('shows, asks, writes and reads the live file, in that order', async () => {
    const r = await tool(['fitr', '2027-03-09'], { announced: { [RAMADAN]: '2027-02-08' } })
    expect(r.code).toBe(0)
    // what was announced before stays, and nothing else goes with it
    expect(r.wrote).toEqual([{ env: 'next', value: { [RAMADAN]: '2027-02-08', [FITR]: '2027-03-09' } }])
    expect(r.out).toMatch(/في التقويم[\s\S]*على الخادم الآن: لا إعلان[\s\S]*SAYS 2027-03-09[\s\S]*كُتب[\s\S]*✓ الملف الحي يقول[\s\S]*undo fitr/)
    expect(r.reads).toEqual([SERVERS.next, SERVERS.next])
  })

  it('writes nothing without the date typed again', async () => {
    for (const typed of ['', 'نعم', '2027-03-10', null]) {
      const r = await tool(['fitr', '2027-03-09'], { typed })
      expect([r.code, r.wrote.length], String(typed)).toEqual([1, 0])
    }
    // the workflow's own confirmation, given beforehand, is held to the same
    expect((await tool(['fitr', '2027-03-09', '--confirm', '2027-03-10'])).wrote).toEqual([])
    expect((await tool(['fitr', '2027-03-09', '--confirm', ''])).wrote).toEqual([])
    expect((await tool(['fitr', '2027-03-09', '--confirm', '2027-03-09'], { typed: null })).wrote).toHaveLength(1)
  })

  it('writes nothing for another date, before the evening, on a server that does not know the announcement, or when the app’s words cannot be shown', async () => {
    expect(await tool(['fitr', '2027-03-11'])).toMatchObject({ code: 1, wrote: [], reads: [] })
    expect(await tool(['fitr', '2027-03-09'], { now: '2027-03-08T12:00' })).toMatchObject({ code: 1, wrote: [], reads: [] })
    expect(await tool(['fitr', '2027-03-09'], { announced: null })).toMatchObject({ code: 1, wrote: [] })
    const broken = await tool(['fitr', '2027-03-09'], {
      says: () => {
        throw new Error('no module')
      },
    })
    expect(broken).toMatchObject({ code: 1, wrote: [] })
  })

  it('shows everything on any day with --show, and writes nothing', async () => {
    const r = await tool(['fitr', '2027-03-10', '--show'], { now: '2026-12-25T00:10' })
    expect(r).toMatchObject({ code: 0, wrote: [] })
    expect(r.out).toContain('SAYS 2027-03-10')
    // but not for a date the rule refuses
    expect((await tool(['fitr', '2027-03-12', '--show'], { now: '2026-12-25T00:10' })).code).toBe(1)
  })

  it('takes an announcement back, and it alone', async () => {
    const both = { [RAMADAN]: '2027-02-08', [FITR]: '2027-03-09' }
    const r = await tool(['undo', 'fitr'], { announced: both, now: '2027-03-08T21:00' })
    expect(r.code).toBe(0)
    expect(r.wrote).toEqual([{ env: 'next', value: { [RAMADAN]: '2027-02-08' } }])
    expect(await tool(['undo', 'fitr'], { announced: both, typed: '2027-03-10' })).toMatchObject({ code: 1, wrote: [] })
    expect(await tool(['undo', 'fitr'])).toMatchObject({ code: 1, wrote: [] })
  })

  it('changes nothing when the server says it already', async () => {
    expect(await tool(['fitr', '2027-03-09'], { announced: { [FITR]: '2027-03-09' } })).toMatchObject({ code: 0, wrote: [] })
  })

  it('says what the guard said when it refuses, and says when the live file does not follow', async () => {
    const frozen = await tool(['fitr', '2027-03-09'], { writes: false })
    expect(frozen.code).toBe(1)
    expect(frozen.out).toContain('FREEZE_NEXT')
    const late = await tool(['fitr', '2027-03-09'], { lands: false })
    expect(late).toMatchObject({ code: 1, wrote: [{ env: 'next' }] })
    expect(late.out).toMatch(/لم يتغير بعد دقيقتين[\s\S]*undo fitr/)
  })

  it('reaches the two servers it names and no other, the frozen live one never', async () => {
    expect(SERVERS).toEqual({ next: 'https://i-muslim-next.alkhammashtalal.workers.dev', v11: 'https://i-muslim-v11.alkhammashtalal.workers.dev' })
    expect((await tool(['fitr', '2027-03-09', '--env', 'v11'])).wrote[0].env).toBe('v11')
    for (const bad of [['fitr', '2027-03-09', '--env', 'live'], ['fitr', '2027-03-09', '--env'], ['fitr', '2027-03-09', '--yes'], ['fitr'], [], ['undo'], ['fitr', '2027-03-09', 'x']]) expect(await tool(bad), bad.join(' ')).toMatchObject({ code: 2, wrote: [], reads: [] })
  })

  it('keeps the announcements in the order of their days', () => {
    expect(Object.keys(changed({ [FITR]: 'b' }, RAMADAN, 'a'))).toEqual([RAMADAN, FITR])
    expect(args(['fitr', '--show', '2027-03-09'])).toMatchObject({ words: ['fitr', '2027-03-09'], show: true })
  })
})

describe('the way from a phone (.github/workflows/announce.yml)', () => {
  const yml = fs.readFileSync(path.resolve(import.meta.dirname, '../../.github/workflows/announce.yml'), 'utf8')
  const script = yml
    .slice(yml.indexOf('        run: |\n') + '        run: |\n'.length)
    .split('\n')
    .map((l) => l.slice(10))
    .join('\n')
  /** The step's own shell, the tool replaced by one that prints what it was given. */
  const step = (env: Record<string, string>) => {
    const r = spawnSync('bash', ['-e', '-c', `node() { shift; printf '[%s]' "$@"; }\n${script}`], { env: { PATH: process.env.PATH!, CLOUDFLARE_API_TOKEN: '', ...env }, encoding: 'utf8' })
    return { code: r.status, out: r.stdout, err: r.stderr }
  }

  it('runs by hand alone, reads the code alone, and holds no key', () => {
    expect(yml).toMatch(/^on:\n {2}workflow_dispatch:\n/m)
    expect(yml).not.toMatch(/^ {2}(push|pull_request|pull_request_target|schedule|issue_comment|repository_dispatch):/m)
    expect(yml).toMatch(/^permissions:\n {2}contents: read\n/m)
    // nothing typed is written into a command
    expect(script).not.toContain('${{')
    for (const u of yml.match(/uses: \S+/g)!) expect(u).toMatch(/@[0-9a-f]{40}$/)
  })

  it('shows without a key, stops before the tool when it would write without one, and passes the confirmation on', () => {
    expect(step({ WHICH: 'fitr', DATE: '2027-03-09', AGAIN: '' })).toMatchObject({ code: 0, out: '[fitr][2027-03-09][--show]' })
    expect(step({ WHICH: 'fitr', DATE: '2027-03-09', AGAIN: '2027-03-09' })).toMatchObject({ code: 1, out: '' })
    expect(step({ WHICH: 'fitr', DATE: '2027-03-09', AGAIN: '2027-03-09', CLOUDFLARE_API_TOKEN: 'x' }).out).toBe('[fitr][2027-03-09][--confirm][2027-03-09]')
    expect(step({ WHICH: 'undo fitr', DATE: '2027-03-09', AGAIN: '2027-03-09', CLOUDFLARE_API_TOKEN: 'x' }).out).toBe('[undo][fitr][--confirm][2027-03-09]')
    // a date that is a command stays a word
    expect(step({ WHICH: 'fitr', DATE: '$(touch /tmp/x); 1', AGAIN: '' }).out).toBe('[fitr][$(touch /tmp/x); 1][--show]')
  })
})

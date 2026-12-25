import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
// @ts-expect-error: a plain .mjs script
import { branchStateOk, hashesIn, isDone, run, SAFEGUARDS, tables } from '../../scripts/release-gate.mjs'

// add-on 0072-add287 §3: the merge check before every build (scripts/release-gate.mjs), on a temporary git repository.
const SCRIPT = path.resolve(import.meta.dirname, '../../scripts/release-gate.mjs')
let dir = ''
// A git variable of the shell's own (GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE) would turn every command here, the gate's
// too, to that repository.
for (const k of Object.keys(process.env)) if (k.startsWith('GIT_')) delete process.env[k]
const g = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const write = (f: string, s: string) => {
  fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true })
  fs.writeFileSync(path.join(dir, f), s)
}
const commit = (f: string, s: string, msg: string) => {
  write(f, s)
  g('add', f)
  g('commit', '-q', '-m', msg)
  return g('rev-parse', '--short=9', 'HEAD')
}
const topics = () => path.join(dir, 'relay/w1/topics')
const cli = (...a: string[]) => spawnSync('node', [SCRIPT, ...a], { cwd: dir, encoding: 'utf8' })

const h: Record<string, string> = {}
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-gate-'))
  g('init', '-q', '-b', 'main')
  g('config', 'user.email', 'gate@example.invalid')
  g('config', 'user.name', 'gate test')
  g('config', 'commit.gpgsign', 'false')
  // the release-safety safeguards (CLAUDE.md §15) in the base, so this file tests the merge check alone
  for (const s of SAFEGUARDS as { file: string; needs: string[] }[]) {
    const prev = fs.existsSync(path.join(dir, s.file)) ? fs.readFileSync(path.join(dir, s.file), 'utf8') : ''
    write(s.file, `${prev}${s.needs.join('\n')}\n`)
    g('add', s.file)
  }
  h.base = commit('a.txt', 'a\n', 'base')
  g('branch', 'release')
  // merged: its tip is an ancestor of the release
  g('switch', '-q', '-c', 'merged')
  h.merged = commit('m.txt', 'm\n', 'merged work')
  g('switch', '-q', 'release')
  g('merge', '-q', '--ff-only', 'merged')
  // picked: the same patch on the release by cherry-pick (git cherry «-»)
  g('switch', '-q', '-c', 'picked', h.base)
  h.picked = commit('p.txt', 'p\n', 'picked work')
  g('switch', '-q', 'release')
  g('cherry-pick', h.picked)
  h.releaseTip = g('rev-parse', '--short=9', 'HEAD')
  // lost: approved work in no form in the release
  g('switch', '-q', '-c', 'lost', h.base)
  h.lost1 = commit('l.txt', 'l\n', 'lost approved work')
  h.lost2 = commit('l.txt', 'l2\n', 'lost second commit')
  // three more with unique commits, for the states
  for (const b of ['wip', 'later', 'replaced', 'replacedBad', 'undecided']) {
    g('switch', '-q', '-c', b, h.base)
    h[b] = commit(`${b}.txt`, `${b}\n`, `${b} work`)
  }
  g('switch', '-q', 'release')
}, 120_000) // some thirty git commands: under a loaded machine more than the default hook time
afterAll(() => {
  if (dir) fs.rmSync(dir, { recursive: true, force: true })
})

describe('parsing', () => {
  it('tables with their header and rows; escaped bars stay in a cell', () => {
    const t = tables('x\n| البند | الحالة | الدليل |\n|---|:--|---|\n| 1 | تم | `abc1234` |\n| 2 \\| ب | جارٍ | — |\n\nafter\n')
    expect(t).toHaveLength(1)
    expect(t[0].head).toEqual(['البند', 'الحالة', 'الدليل'])
    expect(t[0].rows.map((r: { cells: string[] }) => r.cells[0])).toEqual(['1', '2 | ب'])
    expect(t[0].rows[0].line).toBe(4)
  })
  it('«تم» alone or with a note; not other words that start with it', () => {
    for (const s of ['تم', '**تم**', 'تم (البناء 41)', 'تم، بلقطات', 'تم في كل بناء']) expect(isDone(s), s).toBe(true)
    for (const s of ['تمت مراجعته جزئيًا', 'جارٍ', 'باقٍ', 'مؤجل بقرار طلال', 'ينتظر جهاز طلال', '']) expect(isDone(s), s).toBe(false)
  })
  it('hashes: in code marks any hex run of 7–40; bare only with a digit and a letter', () => {
    expect(hashesIn('`b1d2251bf`، و207571bb4 داخل release-134')).toEqual(['b1d2251bf', '207571bb4'])
    expect(hashesIn('القرار 4430443 و defaced و e2e/hisn-1.3.spec.ts')).toEqual([])
    expect(hashesIn('`1234567`')).toEqual(['1234567'])
  })
  it('branch states', () => {
    expect(branchStateOk('قيد العمل').ok).toBe(true)
    expect(branchStateOk('مؤجل بقرار طلال').ok).toBe(true)
    expect(branchStateOk('ليس التطبيق').ok).toBe(true)
    expect(branchStateOk('حل محله abc1234')).toEqual({ ok: true, needs: 'abc1234' })
    expect(branchStateOk('يحتاج قرارًا').ok).toBe(false)
    expect(branchStateOk('أرشيف').ok).toBe(false)
  })
})

describe('on a repository', { timeout: 60_000 }, () => {
  it('(a) lists only branches with commits the release has in no form, with count and subjects', () => {
    const r = run('release', { cwd: dir, topics: topics() })
    const names = r.branches.map((b: { branch: string }) => b.branch).sort()
    expect(names).toEqual(['later', 'lost', 'replaced', 'replacedBad', 'undecided', 'wip'])
    const lost = r.branches.find((b: { branch: string }) => b.branch === 'lost')
    expect(lost.count).toBe(2)
    expect(lost.commits.map((c: { subject: string }) => c.subject)).toEqual(['lost approved work', 'lost second commit'])
    expect(r.topicsFound).toBe(false)
    expect(r.done).toEqual([])
  })
  it('(c) without branches.md every such branch fails; the CLI exits 1 and prints them', () => {
    const r = run('release', { cwd: dir, topics: topics() })
    expect(r.failures.filter((f: { kind: string }) => f.kind === 'branch')).toHaveLength(6)
    const c = cli('release', '--topics', topics())
    expect(c.status).toBe(1)
    expect(c.stdout).toMatch(/lost {2}\+2/)
    expect(c.stdout).toMatch(/lost approved work/)
    expect(c.stdout).toMatch(/FAIL/)
  })
  it('(c) the states that let a branch wait, and the ones that do not', () => {
    write(
      'relay/w1/topics/branches.md',
      [
        '# الفروع',
        '| الفرع | الحالة | ملاحظة |',
        '|---|---|---|',
        '| wip | قيد العمل | |',
        '| later | مؤجل بقرار | طلال |',
        `| replaced | حل محله ${h.merged} | |`,
        `| replacedBad | حل محله ${h.lost1} | not in the release |`,
        '| undecided | يحتاج قرارًا | |',
        '',
      ].join('\n'),
    )
    const r = run('release', { cwd: dir, topics: topics() })
    const failed = r.failures.map((f: { branch?: string }) => f.branch).sort()
    expect(failed).toEqual(['lost', 'replacedBad', 'undecided'])
  })
  it('(b) «تم» rows: an ancestor passes; a commit not in the release, an unknown one, or none fails', () => {
    write('relay/w1/topics/branches.md', ['| الفرع | الحالة |', '|---|---|', ...['lost', 'wip', 'later', 'replacedBad', 'undecided'].map((b) => `| ${b} | قيد العمل |`), `| replaced | حل محله ${h.merged} |`, ''].join('\n'))
    write(
      'relay/w1/topics/ask.md',
      [
        '# «اسأل»',
        '| البند | الحالة | الدليل |',
        '|---|---|---|',
        `| 1 | تم | \`${h.merged}\` و\`${h.releaseTip.slice(0, 7)}\` في الإصدار |`,
        `| 2 | تم | \`${h.lost1}\` |`,
        '| 3 | تم | `deadbee` |',
        '| 4 | تم | e2e فقط |',
        `| 5 | جارٍ | \`${h.lost2}\` |`,
        '',
      ].join('\n'),
    )
    const r = run('release', { cwd: dir, topics: topics() })
    expect(r.done.map((d: { ok: boolean }) => d.ok)).toEqual([true, false, false, false])
    const why = r.failures.map((f: { where?: string; why: string }) => `${f.where} ${f.why}`)
    expect(why).toEqual(['ask.md:5 not in release', 'ask.md:6 no such commit', 'ask.md:7 «تم» with no commit in its evidence'])
    // the picked commit's own hash is on another branch, not the release's line: as evidence it fails
    write('relay/w1/topics/ask.md', ['| البند | الحالة | الدليل |', '|---|---|---|', `| 1 | تم | \`${h.picked}\` |`, ''].join('\n'))
    expect(run('release', { cwd: dir, topics: topics() }).failures.map((f: { why: string }) => f.why)).toEqual(['not in release'])
  })
  it('passes when every branch waits by a listed state and every «تم» is in the release; the default topics folder is the main checkout\'s', () => {
    write('relay/w1/topics/ask.md', ['| البند | الحالة | الدليل |', '|---|---|---|', `| 1 | تم | \`${h.merged}\` |`, `| 2 | تم | \`${h.releaseTip}\` |`, ''].join('\n'))
    const r = run('release', { cwd: dir })
    expect(fs.realpathSync(r.topicsDir)).toBe(fs.realpathSync(topics()))
    expect(r.failures).toEqual([])
    expect(cli('release').status).toBe(0)
    // from a worktree, relay/ (outside git) is still read from the main checkout
    const wt = path.join(dir, '.wt')
    g('worktree', 'add', '-q', '--detach', wt, 'release')
    const fromWt = spawnSync('node', [SCRIPT, 'release'], { cwd: wt, encoding: 'utf8' })
    expect(fromWt.stdout).toMatch(/PASS/)
    expect(fromWt.status).toBe(0)
  })
  it('a usage error or an unknown release exits 2', () => {
    expect(cli().status).toBe(2)
    expect(cli('no-such-branch').status).toBe(2)
  })
})

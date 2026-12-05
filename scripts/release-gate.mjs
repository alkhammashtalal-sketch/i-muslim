#!/usr/bin/env node
// The merge check before every build (add-on 0072-add287 §3, Talal 5 Dec 2026 09:51–09:53): build 40 left out
// approved work that sat on rel-1.3.2 and r132-* because 1.3.2 was cut from another branch. This gate fails the build
// when approved work is not in the release branch:
//   (a) every local branch with commits `git cherry` marks «+» (in the release in no form, not even as another patch) is
//       listed with its count and subjects;
//   (b) every table row in relay/w1/topics/*.md whose status is «تم» has each commit hash of its evidence column as an
//       ancestor of the release branch (a missing or unknown commit fails);
//   (c) a branch with unique commits must be listed in relay/w1/topics/branches.md with a state that lets it wait:
//       «قيد العمل» or «مؤجل بقرار» (Talal's two), «ليس التطبيق» (the site, the docs line, store or server work that
//       never enters the app's build), or «حل محله <hash>» where <hash> is an ancestor of the release (the work went in
//       by other commits; the gate checks that hash). Any other state, or none, fails.
// Usage: node scripts/release-gate.mjs <release-branch> [--topics <dir>] [--json]
//   --topics: default relay/w1/topics of the main checkout (relay/ lives outside git, in the main folder only, so a
//   worktree finds it through git's common directory).
// Exit 0 when nothing fails, 1 when something does, 2 on a usage error. Unit test: worker/test/release-gate-287.test.ts.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd()
const gitOk = (cwd, ...args) => {
  try {
    execFileSync('git', args, { cwd, stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

/** Markdown cell text without emphasis, code marks and links' targets. */
const plain = (s) =>
  s
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]/g, '')
    .trim()

/** The cells of a table row («| a | b |»), or null for a line that is not one. Escaped bars stay in their cell. */
export function cells(line) {
  const t = line.trim()
  if (!t.startsWith('|')) return null
  const body = t.replace(/^\|/, '').replace(/\|$/, '')
  return body.split(/(?<!\\)\|/).map((c) => c.replace(/\\\|/g, '|').trim())
}
const isRule = (cs) => cs.every((c) => /^:?-{2,}:?$/.test(c.replace(/\s/g, '')))

/** Every table in a Markdown text: its header cells and its rows (with their line numbers). */
export function tables(text) {
  const out = []
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const head = cells(lines[i])
    const rule = i + 1 < lines.length ? cells(lines[i + 1]) : null
    if (!head || !rule || !isRule(rule)) continue
    const rows = []
    let j = i + 2
    for (; j < lines.length; j++) {
      const cs = cells(lines[j])
      if (!cs) break
      rows.push({ line: j + 1, cells: cs })
    }
    out.push({ head: head.map(plain), rows })
    i = j - 1
  }
  return out
}

/** «تم» as a status: the word alone, or followed by a note («تم (…)», «تم، …»); never «تمت مراجعته جزئيًا» etc. */
export const isDone = (status) => /^تم(?=$|[\s،,.:;(\-–—])/.test(plain(status))

/** Commit-like hashes in a cell: 7–40 hex digits in code marks; as a bare word only with both a digit and a letter
 *  (so «decision 443» or a word like «defaced» is never taken for one). */
export function hashesIn(cell) {
  const found = new Set()
  for (const m of cell.matchAll(/`([0-9a-f]{7,40})`/g)) found.add(m[1])
  for (const m of cell.matchAll(/(?<![0-9A-Za-z_/.-])([0-9a-f]{7,40})(?![0-9A-Za-z_/-])/g)) if (/[a-f]/.test(m[1]) && /\d/.test(m[1])) found.add(m[1])
  return [...found]
}

const STATUS_HEAD = /^(الحالة|status|state)$/i
const EVIDENCE_HEAD = /^(الدليل|evidence)/i
const BRANCH_HEAD = /^(الفرع|branch)$/i

/** The states that let a branch with unique commits wait (see the header). */
export function branchStateOk(state) {
  const s = plain(state)
  if (/قيد العمل|مؤجل بقرار|ليس التطبيق/.test(s)) return { ok: true }
  const m = s.match(/حل محله\s*:?\s*([0-9a-f]{7,40})/)
  if (m) return { ok: true, needs: m[1] }
  return { ok: false }
}

export function run(release, { cwd = process.cwd(), topics } = {}) {
  const top = git(cwd, 'rev-parse', '--show-toplevel')
  if (!gitOk(top, 'rev-parse', '--verify', '--quiet', `${release}^{commit}`)) throw new Error(`no such branch or commit: ${release}`)
  const common = path.resolve(top, git(top, 'rev-parse', '--git-common-dir'))
  const topicsDir = topics ? path.resolve(cwd, topics) : path.join(path.dirname(common), 'relay', 'w1', 'topics')
  const isAncestor = (h) => gitOk(top, 'merge-base', '--is-ancestor', h, release)
  const isCommit = (h) => gitOk(top, 'rev-parse', '--verify', '--quiet', `${h}^{commit}`)
  const releaseSha = git(top, 'rev-parse', `${release}^{commit}`)

  // (a) branches with commits the release has in no form
  const subjectsInRelease = new Map()
  for (const l of git(top, 'log', '--format=%h %s', release).split('\n')) {
    const k = l.indexOf(' ')
    if (k > 0 && !subjectsInRelease.has(l.slice(k + 1))) subjectsInRelease.set(l.slice(k + 1), l.slice(0, k))
  }
  const branches = []
  for (const b of git(top, 'for-each-ref', 'refs/heads', '--format=%(refname:short)').split('\n').filter(Boolean)) {
    const sha = git(top, 'rev-parse', b)
    if (sha === releaseSha || isAncestor(sha)) continue
    const unique = git(top, 'cherry', '-v', release, b)
      .split('\n')
      .filter((l) => l.startsWith('+ '))
      .map((l) => {
        const [, h, ...s] = l.split(' ')
        const subject = s.join(' ')
        return { hash: h.slice(0, 9), subject, sameSubjectIn: subjectsInRelease.get(subject) ?? null }
      })
    if (unique.length) branches.push({ branch: b, count: unique.length, last: git(top, 'log', '-1', '--format=%cs', b), commits: unique })
  }

  // the branch list
  const listFile = path.join(topicsDir, 'branches.md')
  const listed = new Map()
  if (fs.existsSync(listFile)) {
    for (const t of tables(fs.readFileSync(listFile, 'utf8'))) {
      const bi = t.head.findIndex((h) => BRANCH_HEAD.test(h))
      const si = t.head.findIndex((h) => STATUS_HEAD.test(h))
      if (bi < 0 || si < 0) continue
      for (const r of t.rows) {
        const name = plain(r.cells[bi] ?? '')
        if (name) listed.set(name, { state: plain(r.cells[si] ?? ''), note: plain(r.cells.slice(si + 1).join(' ')) })
      }
    }
  }
  const failures = []
  for (const b of branches) {
    const l = listed.get(b.branch)
    b.state = l?.state ?? null
    if (!l) {
      failures.push({ kind: 'branch', branch: b.branch, why: 'unique commits, not in branches.md' })
      continue
    }
    const st = branchStateOk(l.state)
    if (!st.ok) failures.push({ kind: 'branch', branch: b.branch, why: `state «${l.state}» does not let it wait` })
    else if (st.needs && !(isCommit(st.needs) && isAncestor(st.needs)))
      failures.push({ kind: 'branch', branch: b.branch, why: `«حل محله ${st.needs}»: that commit is not in ${release}` })
  }

  // (b) «تم» rows of the topic files
  const done = []
  const topicFiles = fs.existsSync(topicsDir)
    ? fs
        .readdirSync(topicsDir)
        .filter((f) => f.endsWith('.md') && f !== 'branches.md')
        .sort()
    : []
  for (const f of topicFiles) {
    const text = fs.readFileSync(path.join(topicsDir, f), 'utf8')
    for (const t of tables(text)) {
      const si = t.head.findIndex((h) => STATUS_HEAD.test(h))
      const ei = t.head.findIndex((h) => EVIDENCE_HEAD.test(h))
      if (si < 0) continue
      for (const r of t.rows) {
        if (!isDone(r.cells[si] ?? '')) continue
        const ev = ei >= 0 ? (r.cells[ei] ?? '') : r.cells.join(' ')
        const hashes = hashesIn(ev)
        const where = `${f}:${r.line}`
        if (!hashes.length) {
          failures.push({ kind: 'done', where, why: '«تم» with no commit in its evidence' })
          done.push({ where, hashes, ok: false })
          continue
        }
        let ok = true
        for (const h of hashes) {
          if (!isCommit(h)) (ok = false), failures.push({ kind: 'done', where, hash: h, why: 'no such commit' })
          else if (!isAncestor(h)) (ok = false), failures.push({ kind: 'done', where, hash: h, why: `not in ${release}` })
        }
        done.push({ where, hashes, ok })
      }
    }
  }
  return { release, releaseSha: releaseSha.slice(0, 9), topicsDir, topicsFound: fs.existsSync(topicsDir), listFound: fs.existsSync(listFile), branches, done, failures }
}

export function report(r) {
  const out = []
  out.push(`release-gate: ${r.release} (${r.releaseSha})`)
  out.push(`topics: ${r.topicsFound ? r.topicsDir : `${r.topicsDir} (absent: no «تم» rows to check)`}`)
  out.push('')
  out.push(`(a) branches with commits not in ${r.release} in any form: ${r.branches.length}`)
  for (const b of r.branches) {
    out.push(`  ${b.branch}  +${b.count}  last ${b.last}  state: ${b.state ?? '— (not listed)'}`)
    for (const c of b.commits) out.push(`      ${c.hash} ${c.subject.slice(0, 150)}${c.sameSubjectIn ? `  [same subject in release: ${c.sameSubjectIn}]` : ''}`)
  }
  out.push('')
  out.push(`(b) «تم» rows checked: ${r.done.length}, failing: ${r.done.filter((d) => !d.ok).length}`)
  out.push('')
  out.push(`(c) failures: ${r.failures.length}`)
  for (const f of r.failures) out.push(`  ${f.kind === 'branch' ? f.branch : f.where}${f.hash ? ` ${f.hash}` : ''}: ${f.why}`)
  out.push('')
  out.push(r.failures.length ? 'FAIL: the build waits until each line above is merged or marked.' : 'PASS')
  return out.join('\n')
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)
if (isMain) {
  const args = process.argv.slice(2)
  const ti = args.indexOf('--topics')
  const topics = ti >= 0 ? args[ti + 1] : undefined
  const json = args.includes('--json')
  const release = args.filter((a, i) => !a.startsWith('--') && (ti < 0 || i !== ti + 1))[0]
  if (!release) {
    console.error('usage: node scripts/release-gate.mjs <release-branch> [--topics <dir>] [--json]')
    process.exit(2)
  }
  let r
  try {
    r = run(release, { topics })
  } catch (e) {
    console.error(`release-gate: ${e.message}`)
    process.exit(2)
  }
  console.log(json ? JSON.stringify(r, null, 1) : report(r))
  process.exit(r.failures.length ? 1 : 0)
}

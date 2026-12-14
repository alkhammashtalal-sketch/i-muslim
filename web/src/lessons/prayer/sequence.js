// The prayers' order, checked (relay/w1/topics/lessons-premium.md, add-on 07:05 «فحص تسلسل الصلوات (اختبار دائم)», and
// add-on 16:55 «جلسة الاستراحة»): every prayer of a set, alone or as imam (seq) and behind an imam (follower), rakah by
// rakah, by the figure's posture at each step. A port of the review's checker
// (relay/w1/0072-review-queue/design-audit/lessons/prayer-sequence-check.py), with the same report line per prayer and
// mode and the same problems, and the resting sit's rule added. Run with every web build
// (scripts/lessons/prayer-sequence-check.mjs) and on our server's set before it is taken (prayers.js mergeSets): any
// problem stops the build or leaves the bundled set.
//
// Each rakah (the steps with r = 1..rakat): the opening takbir first in the first rakah and never again; a bowing, the
// rising from it, then exactly two prostrations with a sitting between them; after the second prostration: in the last
// rakah the last tashahhud (tawarruk in a prayer of three or four) and the salam at its end, in the second of a longer
// prayer the first tashahhud, in any other no tashahhud or salam; the eclipse prayer two bowings in each rakah. The
// resting sit (16:55): only straight after the second prostration of an odd rakah that is not the last, and the next
// step the standing of the next rakah.

const STAND = new Set(['stand', 'stand3'])
const SITTING_END = new Set(['tashahhud', 'tawarruk', 'taslim'])
const TASLIM = new Set(['taslim', 'taslim_tw'])
export const ISTIRAHA = 'istiraha'

/** The figure's posture at a step: the prayer's own (it.pose), else its step's (the approved data's, then the set's). */
function poseOf(it, base, own) {
  if (it.pose) return it.pose
  const b = base[it.k] ?? own[it.k] ?? {}
  return b.pose ?? null
}
const isIstiraha = (it, ps) => it.k === ISTIRAHA || ps === ISTIRAHA

/** { report, problems } for a set ({ prayers, steps? }) over the approved lesson's data ({ steps }). */
export function checkSequences(set, data) {
  const base = Object.fromEntries((data?.steps ?? []).map((s) => [s.key, s]))
  const own = Object.fromEntries((Array.isArray(set?.steps) ? set.steps : []).filter((s) => s && typeof s === 'object').map((s) => [s.key, s]))
  const report = []
  const problems = []
  for (const p of Array.isArray(set?.prayers) ? set.prayers : []) {
    if (!p || typeof p !== 'object') {
      problems.push('a prayer that is not an object')
      continue
    }
    for (const mode of ['seq', 'follower']) {
      const seq = p[mode]
      if (!Array.isArray(seq) || (mode === 'follower' && !seq.length)) continue
      const n = p.rakat
      const at = `${p.id}/${mode}`
      if (seq.some((it) => !it || typeof it !== 'object')) {
        problems.push(`${at}: a step that is not an object`)
        continue
      }
      const rows = seq.map((it) => ({ r: it.r, k: it.k, ps: poseOf(it, base, own) }))
      const byr = new Map()
      for (const x of rows) if (Number.isInteger(x.r) && x.r >= 1) (byr.get(x.r) ?? byr.set(x.r, []).get(x.r)).push(x)
      report.push(`${String(p.id).padEnd(10)} ${mode.padEnd(8)} rakat=${n}: ${[...byr].map(([r, v]) => `${r}:${v.map((x) => x.ps || '?').join(',')}`).join(' | ')}`)
      if (n === 0) {
        // a prayer with no rakahs (the funeral prayer, the missed prayer's page): no resting sit either
        rows.forEach((x) => isIstiraha(x, x.ps) && problems.push(`${at}: a resting sit in a prayer with no rakahs`))
        continue
      }
      const rs = [...byr.keys()]
      if (rs.join(',') !== Array.from({ length: n }, (_, i) => i + 1).join(',')) problems.push(`${at}: rakahs [${rs}] != 1..${n}`)
      for (const [r, v] of byr) {
        const ps = v.map((x) => x.ps)
        const nsuj = ps.filter((x) => x === 'sujud').length
        if (nsuj !== 2) problems.push(`${at} r${r}: ${nsuj} sujud`)
        const i1 = ps.indexOf('sujud')
        const i2 = i1 < 0 ? -1 : ps.indexOf('sujud', i1 + 1)
        if (i2 >= 0) {
          if (!ps.slice(i1 + 1, i2).includes('sit')) problems.push(`${at} r${r}: no sitting between the two sujud`)
          if (!ps.slice(0, i1).includes('ruku')) problems.push(`${at} r${r}: no ruku before sujud`)
          if (!ps.slice(0, i1).includes('itidal')) problems.push(`${at} r${r}: no itidal before sujud`)
          const tail = ps.slice(i2 + 1)
          const last = r === n
          const firstTash = r === 2 && n > 2
          if (last) {
            const want = n > 2 ? 'tawarruk' : 'tashahhud'
            if (!tail.includes(want)) problems.push(`${at} r${r}: last sitting ${want} missing after 2nd sujud (tail=${tail})`)
            if (!tail.length || !TASLIM.has(tail[tail.length - 1])) problems.push(`${at} r${r}: does not end with taslim (tail=${tail})`)
          } else if (firstTash) {
            if (!tail.includes('tashahhud')) problems.push(`${at} r${r}: first tashahhud missing (tail=${tail})`)
          } else if (tail.some((x) => SITTING_END.has(x))) problems.push(`${at} r${r}: unexpected sitting ${tail}`)
        }
        if (r === 1 && ps[0] !== 'takbir') problems.push(`${at} r1 starts with ${ps[0]}`)
        if (r > 1 && ps.includes('takbir')) problems.push(`${at} r${r}: opening takbir repeated`)
        if (p.id === 'kusuf' && ps.filter((x) => x === 'ruku').length !== 2) problems.push(`${at} r${r}: kusuf ruku count ${ps.filter((x) => x === 'ruku').length}`)
      }
      // the resting sit (add-on 16:55): only straight after the second prostration of an odd rakah that is not the last,
      // in its own posture, and then the standing of the next rakah
      rows.forEach((x, i) => {
        if (!isIstiraha(x, x.ps)) return
        const where = `${at} step ${i + 1} (r${x.r})`
        if (x.k !== ISTIRAHA || x.ps !== ISTIRAHA) problems.push(`${where}: the resting sit is step ${ISTIRAHA} in pose ${ISTIRAHA} (k=${x.k}, pose=${x.ps})`)
        if (!Number.isInteger(x.r) || x.r < 1 || x.r % 2 !== 1 || x.r >= n) return problems.push(`${where}: a resting sit outside an odd rakah that is not the last`)
        const prev = rows[i - 1]
        const twoBefore = rows.slice(0, i).filter((y) => y.r === x.r && y.ps === 'sujud').length
        if (!prev || prev.r !== x.r || prev.ps !== 'sujud' || twoBefore !== 2) problems.push(`${where}: not straight after the second sujud`)
        const next = rows[i + 1]
        if (!next || next.r !== x.r + 1 || !STAND.has(next.ps)) problems.push(`${where}: not followed by the standing of rakah ${x.r + 1} (next=${next ? `${next.k}:${next.ps}@r${next.r}` : 'none'})`)
      })
    }
  }
  return { report, problems }
}

/** The problems alone: an empty list when every prayer's order holds. */
export const sequenceErrors = (set, data) => checkSequences(set, data).problems

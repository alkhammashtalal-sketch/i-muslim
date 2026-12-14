// The prayers' order as a permanent check (relay/w1/topics/lessons-premium.md, add-on 07:05 «فحص تسلسل الصلوات (اختبار
// دائم)»), and the resting sit (add-on 16:55 «جلسة الاستراحة»: light, then the rising). Held here:
//   - web/src/lessons/prayer/sequence.js is the review's checker (design-audit/lessons/prayer-sequence-check.py): the
//     same report line for every prayer and mode, and 0 problems on the bundled data, alone/imam and follower;
//   - a set with a missing second prostration, or a resting sit out of its place, fails it; the build script fails on
//     it (exit 1); our server's set with such a prayer is refused by mergeSets and the bundled set kept;
//   - the build runs it before tsc in each of web's three builds;
//   - the resting sit: its own pose (900 ms to the sitting, 400 ms held, 1500 ms up to the standing), every other step's
//     pose as on ramadan-148; Ibn Baz 6988's sentence at its «what to do», cut from his live page.
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkSequences, sequenceErrors } from '../../web/src/lessons/prayer/sequence.js'
import { buildSteps, mergeSets, resolveRef } from '../../web/src/lessons/prayer/prayers.js'
import { ISTIRAHA_MS, POSES } from '../../web/src/lessons/prayer/companion.js'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const json = (f: string) => {
  const { _generated: _g, ...j } = JSON.parse(read(f))
  return j
}
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex')
type Item = { k: string; r: number | null; pose?: string; notes?: { at: string; topic?: string; refs: string[] }[] }
type Prayer = { id: string; batch?: number; rakat: number; seq: Item[]; follower?: Item[] }
type Set = { v: 1; batch?: number; words: Record<string, unknown>; steps: { key: string }[]; hadith?: Record<string, unknown>; prayers: Prayer[] }
const data = json('web/src/lessons/prayer-data.json')
const batch1 = json('web/src/lessons/prayer/prayers-batch-1.json') as Set
const batch2 = json('web/src/lessons/prayer/prayers-batch-2.json') as Set
const merged = (): Set => ({ v: 1, batch: 2, words: { ...batch2.words, ...batch1.words }, steps: [...batch1.steps, ...batch2.steps], hadith: { ...(batch2.hadith ?? {}) }, prayers: structuredClone([...batch1.prayers, ...batch2.prayers]) })
const clone = <T>(x: T): T => structuredClone(x)
const SENTENCE = 'وليس فيها ذكر ولا دعاء، بل جلسة خفيفة ثم ينهض إلى الثانية وإلى الرابعة.'

describe('the order of every prayer (add-on 07:05)', () => {
  it('0 problems on the bundled sets: batch 1, and batch 2 over it, alone/imam and behind an imam', () => {
    const one = checkSequences(batch1, data)
    const all = checkSequences(merged(), data)
    expect(one.problems).toEqual([])
    expect(all.problems).toEqual([])
    // 5 prayers × 2 ways, and the 13 of batch 2 (alone or as imam; the Eid and Jumu'a behind one, as written)
    expect(one.report).toHaveLength(10)
    expect(all.report).toHaveLength(23)
  })

  it('the port is the review’s checker: its report line for line (on ramadan-148’s data, where the resting sit was «sit»)', () => {
    const rep = [...checkSequences(batch1, data).report, ...checkSequences({ ...merged(), prayers: batch2.prayers }, data).report]
    // sha256 of prayer-sequence-check.py's report on ramadan-148 (77cb07770), its 23 lines joined by \n
    expect(sha(rep.map((l) => l.replaceAll('istiraha', 'sit')).join('\n'))).toBe('41c17a8531ad21a4cc72a3a719e414036b44af97620bfe276427912a2e3fe549')
  })

  const fajr = () => clone(batch1.prayers.find((p) => p.id === 'fajr')!)
  const dhuhr = () => clone(batch1.prayers.find((p) => p.id === 'dhuhr')!)
  const errs = (p: Prayer) => sequenceErrors({ ...merged(), prayers: [p] }, data)
  const drop = (seq: Item[], k: string, r: number) => seq.splice(seq.findIndex((x) => x.k === k && x.r === r), 1)

  it('a missing second prostration fails it (Talal 07:03: «مفروض في سجود ثاني عشان أتشهد»)', () => {
    const p = fajr()
    drop(p.seq, 'sujud2', 2)
    expect(errs(p)).toContain('fajr/seq r2: 1 sujud')
    const q = dhuhr()
    drop(q.follower!, 'sujud2', 1)
    expect(errs(q)).toEqual(expect.arrayContaining(['dhuhr/follower r1: 1 sujud', expect.stringMatching(/^dhuhr\/follower step \d+ \(r1\): not straight after the second sujud$/)]))
    // the sitting between the two prostrations, and the bowing, also hold the order
    const s = fajr()
    drop(s.seq, 'jalsa', 1)
    expect(errs(s)).toContain('fajr/seq r1: no sitting between the two sujud')
    const t = dhuhr()
    drop(t.seq, 'ruku', 3)
    expect(errs(t)).toContain('dhuhr/seq r3: no ruku before sujud')
  })

  it('the resting sit after the last rakah fails it (add-on 16:55)', () => {
    const p = fajr()
    const [ist] = p.seq.splice(p.seq.findIndex((x) => x.k === 'istiraha'), 1)
    p.seq.splice(p.seq.findIndex((x) => x.k === 'taslim') + 1, 0, { ...ist, r: 2 })
    expect(errs(p).some((e) => /^fajr\/seq step \d+ \(r2\): a resting sit outside an odd rakah that is not the last$/.test(e))).toBe(true)
  })

  it('the resting sit elsewhere fails it: after an even rakah, before the second prostration, in the sitting’s pose, not followed by the standing', () => {
    // after the second rakah of Dhuhr, in place of nothing (before its first tashahhud)
    const a = dhuhr()
    const i = a.seq.findIndex((x) => x.k === 'tashahhud' && x.r === 2)
    a.seq.splice(i, 0, { ...a.seq.find((x) => x.k === 'istiraha')!, r: 2 })
    expect(errs(a).some((e) => /\(r2\): a resting sit outside an odd rakah/.test(e))).toBe(true)
    // between the two prostrations of the first rakah
    const b = fajr()
    const [ist] = b.seq.splice(b.seq.findIndex((x) => x.k === 'istiraha'), 1)
    b.seq.splice(b.seq.findIndex((x) => x.k === 'sujud2' && x.r === 1), 0, ist)
    expect(errs(b).some((e) => /not straight after the second sujud/.test(e))).toBe(true)
    // with the sitting's pose (the figure would settle in it)
    const c = fajr()
    c.seq.find((x) => x.k === 'istiraha')!.pose = 'sit'
    expect(errs(c).some((e) => /the resting sit is step istiraha in pose istiraha \(k=istiraha, pose=sit\)/.test(e))).toBe(true)
    // its next step not the standing of the next rakah
    const d = fajr()
    const n = d.seq.findIndex((x) => x.k === 'istiraha') + 1
    d.seq[n] = { ...d.seq[n], pose: 'sit' }
    expect(errs(d).some((e) => /not followed by the standing of rakah 2/.test(e))).toBe(true)
  })

  it('our server’s set: a prayer out of order is refused and the bundled set kept; the same prayer in order is taken', () => {
    const bundled = mergeSets(batch1, batch2, data)
    expect(bundled).not.toBe(batch1) // batch 2 taken, as the app takes it (lesson-prayer.tsx)
    const extra = (p: Prayer) => ({ v: 1, batch: 3, words: {}, prayers: [{ ...p, id: 'test_seq', batch: 3 }] })
    const good = fajr()
    expect(mergeSets(bundled, extra(good), data)).not.toBe(bundled)
    const broken = fajr()
    drop(broken.seq, 'sujud2', 2)
    expect(mergeSets(bundled, extra(broken), data)).toBe(bundled)
    // a newer definition of a bundled prayer with the resting sit after its last rakah: refused, the bundled Fajr stays
    const moved = fajr()
    const [ist] = moved.seq.splice(moved.seq.findIndex((x) => x.k === 'istiraha'), 1)
    moved.seq.splice(moved.seq.findIndex((x) => x.k === 'taslim') + 1, 0, { ...ist, r: 2 })
    expect(mergeSets(bundled, { v: 1, batch: 3, words: {}, prayers: [{ ...moved, batch: 3 }] }, data)).toBe(bundled)
  })

  it('the build script: 0 problems on the bundled files (exit 0); a set with a missing prostration stops it (exit 1)', () => {
    const out = execFileSync('node', ['scripts/lessons/prayer-sequence-check.mjs'], { cwd: ROOT, encoding: 'utf8' })
    expect(out).toContain('prayer-sequence-check: 18 prayers, 23 sequences (alone/imam and follower), 0 problems')
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seq-'))
    const b1 = clone(batch1)
    drop(b1.prayers.find((p) => p.id === 'isha')!.follower!, 'sujud2', 4)
    fs.writeFileSync(path.join(dir, 'b1.json'), JSON.stringify(b1))
    let code = 0
    let err = ''
    try {
      execFileSync('node', ['scripts/lessons/prayer-sequence-check.mjs', path.join(dir, 'b1.json'), 'web/src/lessons/prayer/prayers-batch-2.json', 'web/src/lessons/prayer-data.json'], { cwd: ROOT, stdio: 'pipe' })
    } catch (e) {
      code = (e as { status: number }).status
      err = String((e as { stderr: Buffer }).stderr)
    }
    fs.rmSync(dir, { recursive: true })
    expect(code).toBe(1)
    expect(err).toContain('isha/follower r4: 1 sujud')
  })

  it('every web build runs it before tsc, and fails with it', () => {
    const pkg = JSON.parse(read('web/package.json')) as { scripts: Record<string, string> }
    for (const k of ['build', 'build:native', 'build:native:android']) expect(pkg.scripts[k], k).toContain('&& node ../scripts/lessons/prayer-sequence-check.mjs && tsc -b &&')
    // and the generators refuse to write a set out of order
    expect(read('scripts/lessons/prayers.mjs')).toContain('const errs = [...validate(set, data), ...sequenceErrors(set, data)]')
    expect(read('scripts/lessons/prayers-2.mjs')).toContain('const errs = [...validate(merged, data), ...sequenceErrors(merged, data)]')
  })
})

describe('the resting sit (add-on 16:55)', () => {
  const ALL = [...data.steps, ...batch1.steps, ...batch2.steps]
  const set = merged()
  const each = function* () {
    for (const p of set.prayers) for (const mode of ['solo', 'follower'] as const) {
      if (mode === 'follower' && !p.follower?.length) continue
      yield { p, mode, steps: buildSteps(p as never, set as never, ALL, mode) as unknown as { key: string; pose: string; notes: { at: string; topic: unknown; texts: Record<string, unknown>[] }[]; at: Item }[] }
    }
  }

  it('its pose: from the prostration to the sitting in 900 ms, held 400 ms, then up to the standing in 1500 ms', () => {
    expect(ISTIRAHA_MS).toEqual({ sit: 900, hold: 400, rise: 1500 })
    // still or with reduced motion: the sitting itself
    expect(POSES.istiraha).toEqual(POSES.sit)
    const src = read('web/src/lessons/prayer/companion.js')
    expect(src).toContain("if (name === 'istiraha') {\n      go(POSES.sit, ISTIRAHA_MS.sit)\n      seq = [{ pose: POSES.stand, dur: ISTIRAHA_MS.rise, hold: ISTIRAHA_MS.hold }]")
    // the others as they were: 1.5 s, the rising's two parts, the salam's keyframes
    expect(src).toContain('    go(target, 1500)\n  }')
    expect(src).toContain("seq = [{ pose: POSES[name], dur: 1300, hold: 700 }]")
    expect(src).toContain('seq = [{ pose: right, dur: 1300, hold: 300 }, { pose: left, dur: 2200, hold: 1300 }, { pose: base, dur: 1500, hold: 1300 }]')
  })

  it('every resting sit uses it, the sitting between the prostrations stays «sit», and every other step’s pose is as on ramadan-148', () => {
    const lines: string[] = []
    let n = 0
    for (const { p, mode, steps } of each()) {
      for (const s of steps) {
        if (s.key === 'istiraha') {
          expect(s.pose, `${p.id} ${mode}`).toBe('istiraha')
          n++
        }
        if (s.key === 'jalsa') expect(s.pose, `${p.id} ${mode}`).toBe('sit')
      }
      lines.push(`${p.id}/${mode}: ${steps.map((s) => `${s.key}:${s.pose}`).join(' ')}`)
    }
    expect(n).toBe(26)
    // sha256 of the same lines from ramadan-148's two batches (77cb07770), where the resting sit was «sit»
    expect(sha(lines.join('\n').replaceAll('istiraha:istiraha', 'istiraha:sit'))).toBe('5f3a36a703fab9b2565d109cb82e45e433c9a7590de11db4ff664e422b20ac19')
    // the approved lesson's data untouched (its own step keeps «sit»; the prayers set the pose)
    expect((data.steps as { key: string; pose: string }[]).find((s) => s.key === 'istiraha')!.pose).toBe('sit')
  })

  it('Ibn Baz 6988 at its «what to do»: the sentence as cut from his page, with its link, under «من كلام ابن باز»', () => {
    let n = 0
    for (const { p, mode, steps } of each()) {
      for (const s of steps.filter((x) => x.key === 'istiraha')) {
        const at = s.notes.filter((x) => x.at === 'do')
        expect(at, `${p.id} ${mode}`).toHaveLength(1)
        expect(at[0].topic).toBeNull()
        const r = at[0].texts[0]
        expect([r.src, r.id, r.start, r.end, r.text]).toEqual(['binbaz', '6988', 512, 583, SENTENCE])
        expect(String(r.url)).toMatch(/^https:\/\/binbaz\.org\.sa\/fatwas\/6988\//)
        n++
      }
    }
    expect(n).toBe(26)
    const node = resolveRef('pm_texts/bb/istiraha_light#6988', batch1.steps) as Record<string, unknown>
    expect(sha(String(node.text))).toBe('a018386b922afa64e38764ed571428cb1ebb7755efa5664f1c7b74ec651bfc83')
    expect(Buffer.byteLength(String(node.text))).toBe(128)
  })

  const BB = path.join(process.env.LESSONS_RELAY ?? path.join(ROOT, 'relay/w1'), '0072-prayers/batch-1/fix/sources/binbaz')
  it.skipIf(!fs.existsSync(path.join(BB, '6988.txt')))('the sentence is the saved live page’s own bytes, once: [918, 1046) of 6988.txt, [22654, 22782) of its HTML', () => {
    const txt = fs.readFileSync(path.join(BB, '6988.txt'))
    const html = fs.readFileSync(path.join(BB, 'html/6988.html'))
    const want = Buffer.from(SENTENCE, 'utf8')
    expect(txt.subarray(918, 1046).equals(want)).toBe(true)
    expect(txt.indexOf(want, 919)).toBe(-1)
    expect(html.subarray(22654, 22782).equals(want)).toBe(true)
    expect(html.indexOf(want, 22655)).toBe(-1)
    const meta = JSON.parse(fs.readFileSync(path.join(BB, 'index.json'), 'utf8'))['6988']
    expect([meta.http, meta.own_page, meta.title]).toEqual(['200', true, 'هل جلسة الاستراحة مستحبة؟'])
  })
})

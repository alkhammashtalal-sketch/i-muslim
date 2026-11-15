// The segment-by-segment wording check over saved readings (add-ons 0072-add175 §١, 0072-add176 §٢):
//   node scripts/adhan/check_segments.ts <dir of *.segments.json> [--json <out>] [--md <out>]
// Each file's kind (Fajr, one of the four, an opening clip) is said here by its name, not guessed from its words.
import fs from 'node:fs'
import path from 'node:path'
import { checkSegments, LABEL_TEXT, type SegmentKind, type SegmentReading } from './wording.ts'

export const KINDS: Record<string, SegmentKind> = {
  'doha-fajr': 'fajr',
  'doha-dhuhr': 'other',
  'doha-asr': 'other',
  'doha-maghrib': 'other',
  'doha-isha': 'other',
  'doha-short': 'clip2',
  'doha-fajr-short': 'clip2',
  egypt: 'other',
  'egypt-short': 'clip1',
}

const [dir, ...rest] = process.argv.slice(2)
const out: Record<string, unknown>[] = []
const md: string[] = []
const txt = (ls: string[]) => ls.map((l) => LABEL_TEXT[l as keyof typeof LABEL_TEXT]).join(' + ')
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.segments.json')).sort()) {
  const t = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as { file: string; model: string; segments: SegmentReading[] }
  const kind = KINDS[t.file]
  if (!kind) {
    console.log(`${t.file}: no kind said for this file; skipped`)
    continue
  }
  const c = checkSegments(t.segments, kind)
  out.push({ file: t.file, model: t.model, kind, verdict: c.verdict, reasons: c.reasons, rows: c.rows.map((r, i) => ({ ...r, t0: t.segments[i].t0, t04: t.segments[i].t04 })) })
  console.log(`${t.file.padEnd(16)} ${kind.padEnd(6)} ${c.verdict}  (${c.rows.filter((r) => r.result === 'match').length}/${c.rows.length} segments match)`)
  for (const r of c.reasons) console.log(`${''.padEnd(18)}- ${r}`)
  md.push(`\n#### ${t.file} (${kind}): ${c.verdict}\n`, '| # | من (ث) | إلى (ث) | النص T=0 | النص T=0.4 | الجملة المتوقعة | النتيجة |', '| --- | --- | --- | --- | --- | --- | --- |')
  c.rows.forEach((r, i) => md.push(`| ${i + 1} | ${r.start} | ${r.end} | ${t.segments[i].t0 || '—'} | ${t.segments[i].t04 || '—'} | ${txt(r.expected)} | ${r.result}${r.why.length ? ` (${r.why.join('; ')})` : ''} |`))
}
const j = rest.indexOf('--json')
if (j >= 0) fs.writeFileSync(rest[j + 1], JSON.stringify({ labels: LABEL_TEXT, files: out }, null, 1) + '\n')
const m = rest.indexOf('--md')
if (m >= 0) fs.writeFileSync(rest[m + 1], md.join('\n') + '\n')

// The wording check over every saved transcript (add-on 0072-add163 §٣.5):
//   cd worker && npx vite-node ../scripts/adhan/check.ts <transcripts dir> [--json <out>]
// Which prayer each file is said to be comes from its source page (FILES below); the verdicts are wording.ts's.
import fs from 'node:fs'
import path from 'node:path'
import { checkAdhan, checkClip, LABEL_TEXT, type Stretch, type Word } from './wording'

/** Each recording as its page names it: a Fajr adhan, one of the four, or not said. */
export const FILES: Record<string, 'fajr' | 'other' | 'unknown' | 'clip' | 'clip1'> = {
  'doha-short': 'clip',
  'egypt-short': 'clip1',
  'doha-fajr': 'fajr',
  'doha-dhuhr': 'other',
  'doha-asr': 'other',
  'doha-maghrib': 'other',
  'doha-isha': 'other',
  'fouad-fajr': 'fajr',
  'fouad-1': 'unknown',
  'fouad-2': 'unknown',
  harak: 'unknown',
  'wm-ramadan-1': 'unknown',
  'wm-ramadan-2': 'unknown',
  'wm-azan': 'unknown',
}

const [dir, ...rest] = process.argv.slice(2)
// The breath stretches (scripts/adhan/pauses.py), when saved beside the transcripts.
const pausesFile = path.join(dir, 'pauses.json.txt')
const pauses = (fs.existsSync(pausesFile) ? JSON.parse(fs.readFileSync(pausesFile, 'utf8')) : {}) as Record<string, { stretches: Stretch[] }>
const out: Record<string, unknown>[] = []
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
  const t = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as { file: string; words: Word[]; text: string }
  const prayer = FILES[t.file] ?? 'unknown'
  const c = prayer === 'clip' ? checkClip(t.words) : prayer === 'clip1' ? checkClip(t.words, 1) : checkAdhan(t.words, prayer, pauses[t.file]?.stretches)
  const pass = f.endsWith('.breaths.json') ? 'breaths' : 'whole'
  out.push({ file: t.file, pass, prayer, verdict: c.verdict, fajr: c.fajr, reasons: c.reasons, noise: c.noise, got: c.got.join(' '), leading: c.reading.leading.join(' '), noise: c.reading.noise.join(' '), trailing: c.reading.trailing.join(' '), phrases: c.reading.phrases })
  console.log(`${(t.file + (pass === 'breaths' ? '·b' : '')).padEnd(14)} ${c.verdict.padEnd(10)} ${c.fajr ? 'fajr ' : '     '} ${c.got.join(' ')}`)
  for (const r of c.reasons) console.log(`${''.padEnd(16)}- ${r}`)
  for (const r of c.noise) console.log(`${''.padEnd(16)}~ ${r}`)
  if (c.reading.leading.length) console.log(`${''.padEnd(16)}  before: ${c.reading.leading.join(' ')}`)
  if (c.reading.noise.length) console.log(`${''.padEnd(16)}  unread: ${c.reading.noise.join(' ')}`)
  if (c.reading.trailing.length) console.log(`${''.padEnd(16)}  after: ${c.reading.trailing.join(' ')}`)
  if (rest.includes('--verbose')) for (const p of c.reading.phrases) console.log(`${''.padEnd(18)}${p.label.padEnd(4)} ${p.score.toFixed(2)} ${p.start ?? ''}–${p.end ?? ''} ${p.text}`)
}
const j = rest.indexOf('--json')
if (j >= 0) fs.writeFileSync(rest[j + 1], JSON.stringify({ labels: LABEL_TEXT, files: out }, null, 1) + '\n')

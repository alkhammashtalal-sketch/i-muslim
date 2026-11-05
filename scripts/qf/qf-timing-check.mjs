// The timing check that dropped the ten reciters (scripts/ingest/recitation-timing.mjs: as many timed ayat as D1, start
// < end, starts increasing, no negative gap), run on Quran Foundation's timings (add-on 0072-add71 §1). Through our
// worker only (it holds the keys; worker/src/qf-extras.ts runs the same four checks on each sura): BASE is a worker
// with QF_EXTRAS on, a local `npm run dev` in worker/ with the keys in its secrets, or next once the flag is on.
//   BASE=https://i-muslim-next.alkhammashtalal.workers.dev node scripts/qf/qf-timing-check.mjs [--write]
// Prints, for each of the ten and for «المعلّم» (config `muallim`): QF's matching reciter (id and name) or why none,
// then 114/114 or the failing suras. QF_IDS=12 checks only those ids (here al-Husary's Muallim).
// --write puts the ids that pass all 114 in worker/src/config/qf-extras.json `passed` (and each matched id in `qf`),
// for window 1 to review and commit; nothing else is written, and nothing of QF's content is kept.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const BASE = process.env.BASE
if (!BASE || !/^https?:\/\//.test(BASE) || /\/\/i-muslim\.alkhammashtalal\.workers\.dev/.test(BASE)) {
  console.error('BASE: a local worker or next (never the live link, CLAUDE.md §13)')
  process.exit(2)
}
const CFG = path.join(ROOT, 'worker/src/config/qf-extras.json')
const cfg = JSON.parse(fs.readFileSync(CFG, 'utf8'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// The reciters as the worker resolves them: /api/qf/reciters lists only those already passed, so the check asks each
// candidate's suras directly; the worker answers 404 for an id that is not one of the ten.
async function get(p) {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`${BASE}${p}`).catch(() => null)
    if (r && r.status !== 429 && r.status < 500) return { status: r.status, body: await r.json().catch(() => null) }
    if (attempt >= 3) return { status: r?.status ?? 0, body: null }
    await sleep(3000 * attempt)
  }
}
const ex = await get('/api/qf/extras')
if (ex.status !== 200) {
  console.error(`/api/qf/extras answered ${ex.status}: QF_EXTRAS is off or the keys are missing there`)
  process.exit(1)
}
// The ten as the worker matched them in QF's list (by `qf` when set, else by name): ids and names, printed for review.
const list = await get('/api/qf/reciters')
const candidates = list.body?.candidates ?? []
for (const c of cfg.reciters) {
  const hit = candidates.find((x) => x.mp3quran === c.mp3quran)
  console.log(`${c.ar} (mp3quran ${c.mp3quran}): ${hit ? `QF ${hit.qf} «${hit.name}»` : 'no single Hafs murattal match in QF\'s chapter reciters'}`)
}
// Al-Husary's teaching recitation for «المعلّم» (config `muallim`), as the worker found it in QF's list (its id with
// the style Muallim), checked the same way.
const muallim = list.body?.muallimCandidate ?? null
console.log(`المعلّم (config muallim, QF ${cfg.muallim?.qf ?? '—'}): ${muallim ? `QF ${muallim.qf} «${muallim.name}»` : 'not in QF\'s chapter reciters with the style Muallim'}`)
const ids = process.env.QF_IDS ? process.env.QF_IDS.split(',').map(Number) : [...candidates.map((x) => x.qf), ...(muallim ? [muallim.qf] : [])]
if (!ids.length) {
  console.error('None of the ten matched in QF\'s list')
  process.exit(1)
}
const passed = []
const origins = new Set()
for (const id of ids) {
  const failed = []
  for (let s = 1; s <= 114; s++) {
    const r = await get(`/api/qf/recitation/${id}/${s}`)
    if (r.status === 200) origins.add(new URL(r.body.audio).origin)
    else failed.push(`${s}: ${r.body?.error ?? r.status}${r.body?.problems ? ` (${r.body.problems[0]})` : ''}`)
    if (r.status === 404 && s === 1) break
    await sleep(500) // two requests a second at most
  }
  const name = id === muallim?.qf ? cfg.muallim.ar : (cfg.reciters.find((x) => x.mp3quran === candidates.find((c) => c.qf === id)?.mp3quran)?.ar ?? `QF ${id}`)
  console.log(`${name} (QF ${id}): ${failed.length ? `out, ${failed.length} sura(s) fail: ${failed.slice(0, 3).join('; ')}` : 'passes 114/114'}`)
  if (!failed.length) passed.push(id)
}
console.log(`passed: ${passed.join(', ') || 'none'}; audio origins: ${[...origins].join(', ')}`)
if (process.argv.includes('--write')) {
  // With QF_IDS, only those ids were checked: the others keep what an earlier run wrote.
  cfg.passed = process.env.QF_IDS ? [...new Set([...cfg.passed.filter((x) => !ids.includes(x)), ...passed])].sort((a, b) => a - b) : passed
  for (const c of cfg.reciters) c.qf = candidates.find((x) => x.mp3quran === c.mp3quran)?.qf ?? c.qf
  fs.writeFileSync(CFG, JSON.stringify(cfg, null, 2) + '\n')
  console.log('written to worker/src/config/qf-extras.json')
}

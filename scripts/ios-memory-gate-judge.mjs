// The verdict of the memory gate (scripts/ios-memory-gate.sh) on one device from its runs (the coordinator's review of
// 20 Dec: the web content process's peak at launch moves by about 40 MB from run to run, so it is judged by the median of
// the runs; the page's layers, the measure that told the old grid apart, stay strict on every run).
//   node scripts/ios-memory-gate-judge.mjs <device dir> <device name> <web content cap MB> <layer cap MB>
// reads <device dir>/run<N>/{app.log,mem.tsv}, writes <device dir>/gate.json and prints one line; exit 1 on a fail.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** One run's numbers, from the app's log (SKYPROBE and LAYERS marks) and the footprint samples (t, pid, name, MB). */
export function readRun(log, memTsv) {
  const marks = log
    .split('\n')
    .filter((l) => l.includes('SKYPROBE '))
    .map((l) => {
      const m = l.slice(l.indexOf('SKYPROBE ') + 9)
      const i = m.indexOf(' ')
      let data = null
      try {
        data = JSON.parse(m.slice(i + 1))
      } catch {}
      return { mark: m.slice(0, i), data }
    })
  const rows = memTsv.trim().split('\n').slice(1).map((l) => l.split('\t'))
  const peak = (re) => Math.max(0, ...rows.filter((r) => re.test(r[2])).map((r) => Number(r[3]) || 0))
  // the page's layers with a picture, counted by the app (AppViewController.swift LayerCount): their peak, in MB
  const lay = log
    .split('\n')
    .filter((l) => l.includes('LAYERS '))
    .map((l) => {
      try {
        return JSON.parse(l.slice(l.indexOf('{')))
      } catch {
        return null
      }
    })
    .filter(Boolean)
  const end = marks.filter((m) => m.mark === 'end').pop()?.data ?? null
  return {
    terminated: (log.match(/WebView process terminated/g) || []).length,
    boots: marks.filter((m) => m.mark === 'boot').length,
    end,
    fail: marks.find((m) => m.mark === 'fail')?.data ?? null,
    peakWebContentMB: peak(/WebContent/),
    peakGpuMB: peak(/GPU/),
    peakAppMB: peak(/^App$/),
    layersCounted: lay.length > 0,
    peakLayerMB: Math.max(0, ...lay.map((x) => x.mb)),
    peakBackedLayers: Math.max(0, ...lay.map((x) => x.backed)),
    over1s: end?.over1s ?? null,
    blankAgain: end?.blankAgain ?? null,
    maxWaitMs: end?.maxWait ?? null,
  }
}

export const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0
}

/** The device's verdict: every run strict on terminations, boots, its end, its layers and its previews; the web
 *  content process by the median of the runs' peaks. */
export function judge(runs, cap, layerCap) {
  const why = []
  runs.forEach((r, i) => {
    const n = `run ${i + 1}: `
    if (r.terminated) why.push(`${n}${r.terminated} terminated`)
    if (r.boots !== 1) why.push(`${n}${r.boots} boots`)
    if (!r.end) why.push(`${n}no end${r.fail ? ' (' + r.fail.why + ')' : ''}`)
    if (!r.layersCounted) why.push(`${n}layers not counted (a debug TEST build counts them)`)
    else if (r.peakLayerMB >= layerCap) why.push(`${n}layers ${r.peakLayerMB} MB ≥ ${layerCap}`)
    if (r.over1s) why.push(`${n}${r.over1s} previews over 1 s`)
    if (r.blankAgain) why.push(`${n}${r.blankAgain} blank again`)
  })
  if (!runs.length) why.push('no run')
  const wc = median(runs.map((r) => r.peakWebContentMB))
  if (wc >= cap) why.push(`web content median ${wc} MB ≥ ${cap}`)
  return { pass: why.length === 0, why, medianWebContentMB: wc, capMB: cap, layerCapMB: layerCap }
}

function main() {
  const [d, dev, cap, layerCap] = process.argv.slice(2)
  const dirs = fs
    .readdirSync(d)
    .filter((f) => /^run\d+$/.test(f))
    .sort((a, b) => Number(a.slice(3)) - Number(b.slice(3)))
  const runs = dirs.map((r) => {
    const read = (f) => (fs.existsSync(path.join(d, r, f)) ? fs.readFileSync(path.join(d, r, f), 'utf8') : '')
    return readRun(read('app.log'), read('mem.tsv') || 't\tpid\tname\tmb\n')
  })
  const v = judge(runs, Number(cap), Number(layerCap))
  const out = { device: dev, ...v, runs }
  fs.writeFileSync(path.join(d, 'gate.json'), JSON.stringify(out, null, 2))
  const each = runs.map((r) => `WebContent ${r.peakWebContentMB} MB, layers ${r.peakLayerMB} MB in ${r.peakBackedLayers}, terminated ${r.terminated}, max wait ${r.maxWaitMs} ms`).join(' | ')
  console.log(`${v.pass ? 'PASS' : 'FAIL'} ${dev}: ${runs.length} runs, median WebContent ${v.medianWebContentMB} MB (cap ${cap}), layers cap ${layerCap} on every run; ${each}${v.why.length ? ' — ' + v.why.join('; ') : ''}`)
  process.exitCode = v.pass ? 0 : 1
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main()

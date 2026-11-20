// The language packs' one-time warm-up, its driver (add-on 0072-add210 §1, decision 143 (1) and (3); the work itself is
// worker/src/anylang/warm.ts). It asks POST /api/admin/anylang-warm one unit at a time, in three phases over the listed
// world languages (shared/world-langs.ts PAID_WORLD, the list's order, without the 16 of add-on 0072-add216 §1), in the order of spending of add-on 0072-add211 §2:
//   ui       phase 1: every language's interface first (the $19 Talal planned), part by part;
//   content  phase 2: then the short content (the salaf sayings, the names' short meanings, the lessons, the adhkar's notes);
//   seal     then each language's pack, which the app downloads (GET /api/anylang/pack).
// Once phases 1 and 2 have run to their end for every listed language, the Worker lets the on-demand long texts spend
// (anylang.json onDemandLong «after_warm»; worker/src/anylang/warm.ts markPassed).
// Resumable and idempotent: run the same command again and it goes on where the last run stopped (what is kept is never
// made again). It stops at the first refusal, and says why:
//   lifetime_cap the layer's lifetime $35 (anylang.json lifetimeUsd: the warm-up and the on-demand routes together) is
//                reached: paid translation has stopped for good; nothing in the layer spends again without Talal's new
//                written word, and the rest is the Claude Code work of add-on 0072-add212 §1;
//   ui_first     phase «content» asked before phase «ui» is passed in every listed language (decision 220 (و): the
//                Worker's row «*»/«ui», read by its key): run «--phase ui» (or all) until it is;
//   daily_cap    the warm-up's share of the layer's daily cap is spent: run it again after 00:00 Riyadh time;
//   monthly_cap  the month's $50 less the reserve for «اسأل» ($40) is reached: wait for the next month, or Talal's word;
// and at the first error. Every answer is appended to data/raw/anylang-warm/<day>.jsonl (outside git), with its cost and
// the D1 rows it read and wrote; the end prints the sums and the Worker's own record of the real cost (--report).
//
// Through scripts/anylang/warm-next.sh, which starts the preview of env next and gives this its URL and one-time token:
//   cd worker && WORKER_URL=http://127.0.0.1:<p> ADMIN_TOKEN=<one-time> npx vite-node ../scripts/anylang/warm.ts
//     [--langs all|xx,yy] [--phase all|ui|content|seal] [--max-usd <this run's ceiling>] [--max-units <n>]
//   ... --report          the real cost so far (the layer's lifetime total and the warm-up's own), what is still uncovered
//                         by language and by phase, and the packs sealed; no model call
//   ... --estimate        the expected cost from the measured tokens (scripts/anylang/cost-estimate.json and
//                         cost-measured.json); no request at all
import fs from 'node:fs'
import path from 'node:path'
import cfg from '../../worker/src/config/anylang.json'
import { withSlots } from '../../worker/src/anylang/content'
import { richMasked, salafArabic, SHORT_ITEMS } from '../../worker/src/anylang/pack'
import { UI_PARTS } from '../../worker/src/anylang/ui'
import { PAID_WORLD } from '../../shared/world-langs'
import est from './cost-estimate.json'
import measured from './cost-measured.json'

const ROOT = path.resolve(import.meta.dirname, '../..')
const argv = process.argv.slice(2)
const arg = (k: string, d?: string) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d)
const flag = (k: string) => argv.includes(k)
const PHASES = ['ui', 'content', 'seal'] as const
type Phase = (typeof PHASES)[number]

const langsArg = arg('--langs', 'all')!
const LANGS = langsArg === 'all' ? PAID_WORLD.map((l) => l.code) : langsArg.split(',').map((s) => s.trim())
for (const c of LANGS) if (!PAID_WORLD.some((l) => l.code === c)) throw new Error(`${c}: not a listed world language of the layer's paid work (an English-interface one has none)`)
const phaseArg = arg('--phase', 'all')!
const RUN_PHASES: Phase[] = phaseArg === 'all' ? [...PHASES] : [phaseArg as Phase]
if (!RUN_PHASES.every((p) => PHASES.includes(p))) throw new Error(`--phase: all, ui, content or seal`)

/** The expected cost, from the tokens measured on the two models (19 November 2026) at the published prices. */
export function estimate(langs: readonly string[]) {
  const P = cfg.prices as Record<string, { input: number; output: number }>
  const usd = (model: string, i: number, o: number) => (i * P[model].input + o * P[model].output) / 1e6
  const T = cfg.translateModel
  const R = cfg.reviewModel
  // the short texts as the models get them (slotted), and their characters
  let chars = 0
  let n = 0
  for (const it of SHORT_ITEMS) {
    const masked = it.kind === 'salaf' ? withSlots(salafArabic(it.id) ?? '', 'salaf')?.masked : richMasked(it.kind, it.id)?.masked
    if (!masked) continue
    chars += masked.length
    n++
  }
  // tokens a character of Arabic costs in each call, from the content measure (two texts, 229 characters), the
  // instructions of each call taken out (about 250 tokens to translate, 150 to review) and paid once a call instead
  const c = measured.content as Record<string, { chars: number; reference: { in: number; out: number }; translate: { in: number; out: number }; review: { in: number; out: number } }>
  const per = (code: string) => {
    const m = c[code]
    return {
      refIn: (m.reference.in - 250) / m.chars,
      refOut: m.reference.out / m.chars,
      trIn: (m.translate.in - 250) / m.chars,
      trOut: m.translate.out / m.chars,
      rvIn: (m.review.in - 150) / m.chars,
      rvOut: m.review.out / m.chars,
    }
  }
  const calls = Math.ceil(n / cfg.warm.contentBatch)
  const contentLang = (code: string) => {
    const r = per(code)
    // the second round for what fails, as for the interface (15%)
    return (usd(T, calls * 250 + chars * r.trIn, chars * r.trOut) + usd(R, calls * 150 + chars * r.rvIn, chars * r.rvOut)) * 1.15
  }
  const refOnce = usd(R, calls * 250 + chars * ((per('wo').refIn + per('km').refIn) / 2), chars * ((per('wo').refOut + per('km').refOut) / 2))
  const ui = est.ui as { latin: number; khmer: number; ethiopic: number }
  let uiUsd = 0
  let contentUsd = 0
  for (const code of langs) {
    const latin = PAID_WORLD.find((l) => l.code === code)?.script === 'Latn'
    uiUsd += latin ? ui.latin : (ui.khmer + ui.ethiopic) / 2
    contentUsd += contentLang(latin ? 'wo' : 'km')
  }
  const total = uiUsd + contentUsd + refOnce
  return {
    languages: langs.length,
    uiParts: UI_PARTS,
    shortTexts: n,
    shortChars: chars,
    ui: round(uiUsd),
    content: round(contentUsd),
    references: round(refOnce),
    total: round(total),
    days: Math.ceil(total / Math.min(cfg.dailyBudgetUsd, cfg.warm.dailyUsd)),
    ceilings: cfg.warm,
    within:
      total <= cfg.lifetimeUsd - cfg.lifetimeMarginUsd
        ? `within the layer's lifetime $${cfg.lifetimeUsd} (what the warm-up leaves is for the on-demand routes)`
        : `above the layer's lifetime $${cfg.lifetimeUsd}: the run stops there (the interface first, then the short content), and the rest is the Claude Code work of add212 §1`,
  }
}
const round = (x: number) => Math.round(x * 100) / 100

async function main() {
  if (flag('--estimate')) {
    console.log(JSON.stringify(estimate(LANGS), null, 1))
    return
  }
  const URL_ = process.env.WORKER_URL
  const TOKEN = process.env.ADMIN_TOKEN
  if (!URL_ || !TOKEN) throw new Error('Set WORKER_URL and ADMIN_TOKEN (the preview’s one-time token; never in a committed file)')
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(URL_)) throw new Error('WORKER_URL must be the local preview (http://127.0.0.1:<port>): next’s public Worker keeps its admin routes closed')
  const post = async (body: unknown) => {
    const r = await fetch(`${URL_}/api/admin/anylang-warm`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(600_000) })
    const j = (await r.json().catch(() => null)) as Record<string, unknown> | null
    if (!r.ok || !j?.ok) throw new Error(`HTTP ${r.status}: ${JSON.stringify(j).slice(0, 400)}`)
    return j
  }
  if (flag('--report')) {
    console.log(JSON.stringify(await post({ report: true }), null, 1))
    return
  }
  // this run's own ceiling; the Worker stops every run at the layer's lifetime cap whatever this says
  const maxUsd = Number(arg('--max-usd', String(cfg.lifetimeUsd)))
  const maxUnits = Number(arg('--max-units', '100000'))
  const day = new Date().toISOString().slice(0, 10)
  const dir = path.join(ROOT, 'data/raw/anylang-warm')
  fs.mkdirSync(dir, { recursive: true })
  const ledger = path.join(dir, `${day}.jsonl`)
  const sum = { usd: 0, calls: 0, tokens_in: 0, tokens_out: 0, rows_read: 0, rows_written: 0, units: 0, made: 0, failed: 0, waiting: 0, skipped: 0 }
  let stop: string | null = null
  const t0 = Date.now()
  outer: for (const phase of RUN_PHASES) {
    for (const lang of LANGS) {
      let at = 0
      for (;;) {
        if (sum.units >= maxUnits) {
          stop = `--max-units ${maxUnits} reached`
          break outer
        }
        if (phase !== 'seal' && sum.usd >= maxUsd) {
          stop = `--max-usd ${maxUsd} reached by this run`
          break outer
        }
        const started = Date.now()
        const j = (await post({ lang, phase, at })) as Record<string, any>
        fs.appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), ...j }) + '\n')
        sum.units++
        sum.usd += j.cost?.usd ?? 0
        sum.calls += j.cost?.calls ?? 0
        sum.tokens_in += j.cost?.tokens_in ?? 0
        sum.tokens_out += j.cost?.tokens_out ?? 0
        sum.rows_read += j.d1?.rows_read ?? 0
        sum.rows_written += j.d1?.rows_written ?? 0
        sum.made += j.made ?? 0
        sum.failed += j.failed ?? 0
        sum.skipped += j.skipped ?? 0
        if (j.did === 'none') sum.waiting += j.waiting ?? 0
        const what = j.did === 'ui' ? `part ${j.part} ${j.made ? 'made' : 'failed'}` : j.did === 'content' ? `${j.made} made, ${j.failed} failed` : j.did === 'seal' ? `sealed ${j.pack?.version} (${j.pack?.bytes} bytes, ${JSON.stringify(j.pack?.counts)})` : j.refused ? `refused: ${j.refused}` : 'nothing left'
        console.log(`${lang} ${phase} @${at}: ${what}  $${(j.cost?.usd ?? 0).toFixed(4)} (run $${sum.usd.toFixed(3)})`)
        if (j.refused) {
          stop = j.refused
          break outer
        }
        if (j.done || j.did === 'seal') break
        at = j.next
        // two requests a second at most (CLAUDE.md §13); the units are slower than that anyway
        const gap = 500 - (Date.now() - started)
        if (gap > 0) await new Promise((r) => setTimeout(r, gap))
      }
    }
  }
  const report = await post({ report: true })
  const NEXT: Record<string, string> = {
    daily_cap: 'the day’s share of the cap is spent: run the same command again after 00:00 Riyadh time',
    ui_first: 'the short content waits until the interface is passed in every listed language (decision 220 (و)): run --phase ui (or all) again; parts the models failed are held six hours, then a later run takes them',
    monthly_cap: 'the month’s budget less the reserve for «اسأل» is reached: wait for the next month, or ask Talal',
    lifetime_cap: 'the layer’s lifetime $35 (anylang.json lifetimeUsd) is reached: paid translation has stopped for good; only Talal’s new written word changes it, and what is left uncovered (--report) is the Claude Code work of add212 §1',
    no_table: 'migrations 0019, 0020 and 0021 are not applied on imuslim-next: they come with the 1.3 deploy',
  }
  console.log(
    JSON.stringify(
      {
        stopped: stop ? (NEXT[stop] ?? stop) : 'done: every phase ran to its end',
        thisRun: { ...sum, usd: Math.round(sum.usd * 10_000) / 10_000, minutes: Math.round((Date.now() - t0) / 600) / 100 },
        realCostSoFar: (report as Record<string, unknown>).lifetime,
        warmUpOwn: (report as Record<string, unknown>).total,
        uncovered: ((report as Record<string, unknown>).uncovered as { byPhase?: unknown } | undefined)?.byPhase,
        packs: ((report as Record<string, unknown>).packs as unknown[] | undefined)?.length ?? 0,
        ledger: path.relative(ROOT, ledger),
        heldForLater: sum.waiting ? `${sum.waiting} parts or texts were held (another request, or the models failed: six hours); a later run takes them` : null,
      },
      null,
      1,
    ),
  )
}

main().catch((e) => {
  console.error(`❌ warm: ${e instanceof Error ? e.message : e}`)
  process.exit(1)
})

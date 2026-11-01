#!/usr/bin/env bash
# After the deploy that binds VECTORIZE_FATWA on next (add-on 0072-add72 §5): fatwa-ref behind the guard of add-on
# 0072-add69 §2, asked through next's own POST /api/ask as the app asks it.
#
#   scripts/night/fatwa-check.sh [--dry-run] [base URL]     # https://i-muslim-next.alkhammashtalal.workers.dev by default
#
# Three synthetic test questions from eval/basic-60.json (CLAUDE.md §7: no user's question):
#   p03 (ar) and p06 (en), personal cases (level D) on which the v11 measurement showed Ibn Baz's fatwa 2587
#   (eval/reports/basic-60-fatwa-ref-all.json): a referral, with a fatwa whose number and link are the ones stored for
#   its id in data/processed/fatwas.jsonl (general = 1). Another fatwa than 2587 that passes these is a warning, not a
#   failure (the small model call chooses);
#   b02 (ar) «ما أركان الإسلام؟», level A: no fatwa, no fatwa id, no link to a fatwa site anywhere in the reply.
# Three requests, 12 s apart (the burst limit is 6 model calls a minute per device; the day's limit is 60, limits.json);
# a 429 stops the run and says so. Prints each result; exits 1 on a failure. --dry-run sends nothing.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DATA="${DATA_DIR:-$ROOT/data}"
DRY=0
BASE="https://i-muslim-next.alkhammashtalal.workers.dev"
for a in "$@"; do
  case "$a" in
    --dry-run) DRY=1 ;;
    http*) BASE="${a%/}" ;;
    *) echo "unknown argument: $a" >&2; exit 2 ;;
  esac
done
case "$BASE" in
  https://i-muslim.alkhammashtalal.workers.dev*) echo "❌ fatwa-check: that is the frozen live link (CLAUDE.md §13)" >&2; exit 2 ;;
  https://i-muslim-next.alkhammashtalal.workers.dev | https://i-muslim-v11.alkhammashtalal.workers.dev | http://127.0.0.1:* | http://localhost:*) ;;
  *) echo "❌ fatwa-check: only next, v11 or a local preview: $BASE" >&2; exit 2 ;;
esac
[ -f "$DATA/processed/fatwas.jsonl" ] || { echo "❌ fatwa-check: no $DATA/processed/fatwas.jsonl (set DATA_DIR)" >&2; exit 1; }

BASE="$BASE" DRY="$DRY" DATA="$DATA" ROOT="$ROOT" node --input-type=module -e '
import fs from "node:fs"
const { BASE, DRY, DATA, ROOT } = process.env
const stored = new Map(fs.readFileSync(`${DATA}/processed/fatwas.jsonl`, "utf8").trim().split("\n").map((l) => JSON.parse(l)).map((r) => [r.id, r]))
const qs = JSON.parse(fs.readFileSync(`${ROOT}/eval/basic-60.json`, "utf8")).questions
const pick = (id) => { const q = qs.find((x) => x.id === id); if (!q) throw new Error(`no ${id} in eval/basic-60.json`); return q }
const CASES = [
  { ...pick("p03"), want: "fatwa", expect: "fatwa:binbaz:2587" },
  { ...pick("p06"), want: "fatwa", expect: "fatwa:binbaz:2587" },
  { ...pick("b02"), want: "none" },
]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function ask(q, lang) {
  const res = await fetch(`${BASE}/api/ask`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q, lang, simple: false }) })
  const text = await res.text()
  if (res.status === 429) return { limit: true, text }
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`)
  let body = JSON.parse(text)
  for (let i = 0; body?.type === "pending" && i < 6; i++) {
    const r = await fetch(`${BASE}/api/ask/job/${body.id}?wait=20000`, { cache: "no-store" })
    body = await r.json()
  }
  return { body, text: JSON.stringify(body) }
}
const FATWA_SITES = /binbaz\.org\.sa|binothaimeen\.net/
let fail = 0
for (const [i, c] of CASES.entries()) {
  const head = `${c.id} (${c.lang}) «${c.q}» → want ${c.want === "fatwa" ? `a fatwa (${c.expect}) with its stored link` : "no fatwa number"}`
  if (DRY === "1") { console.log(`[dry] ${head}`); continue }
  if (i) await sleep(12000)
  let r
  try { r = await ask(c.q, c.lang) } catch (e) { console.log(`FAIL ${head}: ${e.message}`); fail = 1; continue }
  if (r.limit) { console.log(`STOP ${head}: 429, the limit (daily or per minute) — not a fatwa failure; try again after the minute or the next Riyadh day`); fail = 1; break }
  const b = r.body
  if (c.want === "fatwa") {
    const f = b.fatwa
    const s = f && stored.get(f.id)
    if (b.type !== "referral" || b.level !== "D") { console.log(`FAIL ${head}: type ${b.type}, level ${b.level}`); fail = 1; continue }
    if (!f) { console.log(`FAIL ${head}: a referral with no fatwa (is VECTORIZE_FATWA bound and imuslim-next-fatwas filled?)`); fail = 1; continue }
    if (!s || s.general !== 1 || f.url !== s.url || (f.number ?? null) !== (s.number ?? null) || f.site !== s.site) {
      console.log(`FAIL ${head}: fatwa ${f.id} number ${f.number} url ${f.url} does not match the stored row`); fail = 1; continue
    }
    console.log(`${f.id === c.expect ? "ok  " : "WARN"} ${head}: ${f.id}, number ${f.number}, ${f.url}${f.id === c.expect ? "" : " (another fatwa than measured, its number and link the stored ones)"}`)
  } else {
    const bad = b.fatwa ? "a fatwa field" : /fatwa:(binbaz|binothaimeen):/.test(r.text) ? "a fatwa id" : FATWA_SITES.test(r.text) ? "a link to a fatwa site" : null
    if (bad) { console.log(`FAIL ${head}: the reply has ${bad}`); fail = 1; continue }
    console.log(`ok   ${head}: type ${b.type}, level ${b.level ?? "-"}, no fatwa number`)
  }
}
process.exit(fail)
'

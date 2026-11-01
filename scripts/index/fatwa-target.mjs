// The target check of scripts/index/fatwa-index.mjs (add-on 0072-add72 §5), apart so it is tested in-process
// (worker/test/fatwa-next-0072-add72.test.ts). Two targets only:
//   v11  : the v11 Worker itself (https://i-muslim-v11.…), whose VECTORIZE_FATWA is imuslim-v11-fatwas;
//   next : a `scripts/wr.sh dev --remote --env next` preview on this machine (http://127.0.0.1:<port> or localhost),
//          started by scripts/night/fatwa-next.sh, whose VECTORIZE_FATWA must be imuslim-next-fatwas in
//          worker/wrangler.jsonc. Never next's public Worker (its admin routes are closed), never the live link, and
//          never a config where VECTORIZE_FATWA names any other index (the live imuslim-passages above all).

export const NEXT_FATWA_INDEX = 'imuslim-next-fatwas'
export const V11_FATWA_INDEX = 'imuslim-v11-fatwas'

/** JSONC → JSON: removes // and /* *\/ comments outside strings, and trailing commas. */
export function stripJsonc(src) {
  let out = ''
  let inStr = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (inStr) {
      out += c
      if (c === '\\') out += src[++i] ?? ''
      else if (c === '"') inStr = false
      continue
    }
    if (c === '"') { inStr = true; out += c; continue }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; out += '\n'; continue }
    if (c === '/' && src[i + 1] === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i++; continue }
    out += c
  }
  return out.replace(/,(\s*[}\]])/g, '$1')
}

/** The index VECTORIZE_FATWA names in one section of the config (top level, or env.<name>), or null. */
export function fatwaIndexOf(section) {
  const b = (section?.vectorize ?? []).find((v) => v.binding === 'VECTORIZE_FATWA')
  return b ? b.index_name : null
}

/** Throws unless the target is allowed; returns the index the run writes to. `config` is the parsed wrangler.jsonc. */
export function checkTarget({ env, workerUrl, config }) {
  let url
  try {
    url = new URL(workerUrl)
  } catch {
    throw new Error(`WORKER_URL is not a URL: ${workerUrl}`)
  }
  const host = url.hostname
  // Whatever the target, no section may bind VECTORIZE_FATWA outside the two fatwa indexes, and the top level (the frozen
  // live Worker) binds none.
  if (fatwaIndexOf(config)) throw new Error('the top-level (live) config binds VECTORIZE_FATWA: refused')
  for (const [name, sec] of Object.entries(config?.env ?? {})) {
    const idx = fatwaIndexOf(sec)
    if (idx && idx !== NEXT_FATWA_INDEX && idx !== V11_FATWA_INDEX) throw new Error(`env.${name} binds VECTORIZE_FATWA to ${idx}: refused`)
  }
  if (env === 'v11') {
    if (!host.startsWith('i-muslim-v11.')) throw new Error(`Refused: ${host}. Without --env next the fatwas are indexed on env v11 only.`)
    if (fatwaIndexOf(config?.env?.v11) !== V11_FATWA_INDEX) throw new Error(`env.v11 must bind VECTORIZE_FATWA to ${V11_FATWA_INDEX}`)
    return V11_FATWA_INDEX
  }
  if (env === 'next') {
    if (url.protocol !== 'http:' || !(host === '127.0.0.1' || host === 'localhost'))
      throw new Error(`Refused: ${url.origin}. --env next indexes only through a local \`scripts/wr.sh dev --remote --env next\` preview (http://127.0.0.1:<port>).`)
    if (fatwaIndexOf(config?.env?.next) !== NEXT_FATWA_INDEX)
      throw new Error(`env.next in worker/wrangler.jsonc must bind VECTORIZE_FATWA to ${NEXT_FATWA_INDEX} (it binds ${fatwaIndexOf(config?.env?.next) ?? 'none'})`)
    return NEXT_FATWA_INDEX
  }
  throw new Error(`unknown env '${env}' (v11, or next)`)
}

/** The step (e) preview config (scripts/night/fatwa-preview.jsonc): its env.next binds exactly AI, next's D1 (the same id
 *  as worker/wrangler.jsonc env.next) and imuslim-next-fatwas, and nothing else. Throws otherwise. */
export function checkPreview(preview, config) {
  const p = preview?.env?.next
  const n = config?.env?.next
  if (!p) throw new Error('the preview config has no env.next')
  if (preview.vectorize || preview.d1_databases || preview.durable_objects) throw new Error('the preview config binds resources at its top level')
  const vec = p.vectorize ?? []
  if (vec.length !== 1 || vec[0].binding !== 'VECTORIZE_FATWA' || vec[0].index_name !== NEXT_FATWA_INDEX)
    throw new Error(`the preview's env.next must bind only VECTORIZE_FATWA → ${NEXT_FATWA_INDEX}`)
  const db = p.d1_databases ?? []
  const want = (n?.d1_databases ?? []).find((d) => d.binding === 'DB')
  if (db.length !== 1 || db[0].binding !== 'DB' || db[0].database_name !== 'imuslim-next' || !want || db[0].database_id !== want.database_id)
    throw new Error("the preview's env.next must bind only DB → imuslim-next, with env.next's database_id")
  for (const k of ['durable_objects', 'triggers', 'ratelimits', 'routes', 'route', 'services', 'kv_namespaces', 'r2_buckets'])
    if (p[k]) throw new Error(`the preview's env.next must not have ${k}`)
  if (p.name === 'i-muslim-next' || preview.name === 'i-muslim-next' || preview.name === 'i-muslim') throw new Error("the preview must not carry a deployed Worker's name")
  return true
}

export const BATCH = 20
/** bge-m3 on Workers AI: 1,075 neurons per million input tokens ($0.012/M; developers.cloudflare.com/workers-ai/platform/pricing/).
 *  Arabic with its marks takes up to ~1.5 tokens a character (relay/w1 STATUS, reply 0048), and a batch is counted at
 *  its longest text times its size, so the estimate is an upper bound. The question is cut at 2,000 characters as
 *  worker/src/fatwa-index.ts EMBED_MAX does. */
export const NEURONS_PER_M_TOKENS = 1075
export function estimateNeurons(questions, { batch = BATCH, tokensPerChar = 1.5, embedMax = 2000 } = {}) {
  let tokens = 0
  let chars = 0
  for (let i = 0; i < questions.length; i += batch) {
    const lens = questions.slice(i, i + batch).map((q) => Math.min(q.length, embedMax))
    chars += lens.reduce((a, b) => a + b, 0)
    tokens += Math.max(0, ...lens) * lens.length * tokensPerChar
  }
  const requests = Math.ceil(questions.length / batch)
  return { fatwas: questions.length, requests, chars, tokensUpperBound: Math.ceil(tokens), neuronsUpperBound: Math.ceil((tokens / 1e6) * NEURONS_PER_M_TOKENS) }
}

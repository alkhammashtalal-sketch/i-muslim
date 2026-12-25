// The Supreme Court's announcement, written to the app's server in the evening it is made (QUEUE 24 Dec 2026 23:42 item
// 8), once `npm ci` has run in worker/:
//
//   node scripts/announce.mjs <ramadan|fitr|adha> <YYYY-MM-DD>      the day announced: 1 Ramadan, 1 Shawwal, 10 Dhul Hijjah
//   node scripts/announce.mjs <ramadan|fitr|adha> <YYYY-MM-DD> --show    all of it but the writing, on any day
//   node scripts/announce.mjs undo <ramadan|fitr|adha>              takes the announcement back
//   --env v11        the test server in place of the app's (i-muslim-next)
//   --confirm <date> the confirmation given beforehand (.github/workflows/announce.yml), in place of the question
//
// In order: the date's rule (announce/rule.mjs), the live file, what the app will say in Riyadh and in Karachi (the app's own
// functions, announce/say.ts), the date typed again, the writing, and the live file read until it says the same. What is
// written is one value of the Worker, HIJRI_ANNOUNCED, through the guard scripts/wr.sh: no code and no other file is
// deployed, and the value is taken back as quickly. The server lays it over its own file (worker/src/app-files.ts).
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import process from 'node:process'
import readline from 'node:readline/promises'
import { announcement, check, dateText, WHICH } from './announce/rule.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
export const SERVERS = { next: 'https://i-muslim-next.alkhammashtalal.workers.dev', v11: 'https://i-muslim-v11.alkhammashtalal.workers.dev' }
export const SECRET = 'HIJRI_ANNOUNCED'
const USAGE = 'node scripts/announce.mjs <ramadan|fitr|adha> <YYYY-MM-DD> [--show]، أو undo <ramadan|fitr|adha>'

/** The arguments: the words, and the options with a value or without; null for an option it does not know. */
export function args(list) {
  const o = { words: [], env: 'next', show: false, confirm: null }
  for (let i = 0; i < list.length; i++) {
    const a = list[i]
    if (a === '--show') o.show = true
    else if (a === '--env') o.env = list[++i] ?? ''
    else if (a === '--confirm') o.confirm = list[++i] ?? ''
    else if (a.startsWith('-')) return null
    else o.words.push(a)
  }
  return o
}

/** The announcements the server holds, with this one added or taken out: the day announced for each Hijri day. */
export function changed(live, key, date) {
  const next = { ...live }
  if (date) next[key] = date
  else delete next[key]
  return Object.fromEntries(Object.entries(next).sort(([a], [b]) => (a < b ? -1 : 1)))
}
const same = (a, b) => JSON.stringify(changed(a, '', null)) === JSON.stringify(changed(b, '', null))

/** The whole of it. `d`: the clock and what reaches outside (the live file, the app's words, the question, the writing),
 *  so the tests run it with none of them. The exit code: 0 done or shown, 1 nothing done as asked, 2 not understood. */
export async function run(list, d) {
  const stop = (text, code = 1) => (d.print(`✗ ${text}`), code)
  const o = args(list)
  const url = o && SERVERS[o.env]
  const undo = o?.words[0] === 'undo'
  const which = undo ? o.words[1] : o?.words[0]
  if (!url || !WHICH[which] || o.words.length !== 2) return stop(USAGE, 2)
  const date = undo ? null : o.words[1]
  const { ar } = WHICH[which]
  const rule = undo ? { ok: true, of: announcement(which, d.now) } : check(which, date, d.now)
  if (!rule.ok && !(rule.early && o.show)) return stop(rule.why)
  const { of } = rule

  let file
  try {
    file = await d.live(url)
  } catch (e) {
    return stop(`لم أصل إلى الخادم (${e.message})، فلم أكتب شيئًا.`)
  }
  const before = file?.announced
  if (!before || typeof before !== 'object') return stop('الخادم الحي لا يعرف الإعلان بعد: يُنشر خادم 1.4.0 أولًا. لم أكتب شيئًا.')
  if (undo && !before[of.key]) return stop(`لا إعلان مكتوب لـ${ar}.`)
  const after = changed(before, of.key, date)
  const want = date ?? before[of.key]
  d.print(`${ar} ${of.key.slice(0, 4)}`)
  d.print(`  في التقويم: ${dateText(of.calendar)}`)
  d.print(`  على الخادم الآن: ${before[of.key] ? dateText(before[of.key]) : 'لا إعلان'}`)
  d.print(`  بعد الكتابة: ${date ? dateText(date) : 'لا إعلان'}\n`)
  try {
    d.print(await d.say({ which, evening: of.evening, date: want, announced: after }))
  } catch (e) {
    return stop(`لم أستطع عرض ما سيقوله التطبيق، فلم أكتب شيئًا.\n${e.message}`)
  }
  if (o.show) return (d.print('\nعرض فقط: لم أكتب شيئًا.'), 0)
  if (same(before, after)) return (d.print('\nهذا هو المكتوب على الخادم، فلا شيء يُغيَّر.'), 0)

  const typed = o.confirm ?? (await d.ask(`\nللتأكيد اكتب التاريخ ${undo ? 'الذي سيُزال' : 'مرة أخرى'}: `))
  if (typed?.trim() !== want) return stop('التأكيد لا يطابق التاريخ، فلم أكتب شيئًا.')
  const w = await d.write(o.env, after)
  if (!w.ok) return stop(`لم يُكتب شيء. ما قاله الأمر:\n${w.text}`)
  d.print('\nكُتب. أقرأ الملف الحي…')
  const back = `node scripts/announce.mjs undo ${which}${o.env === 'next' ? '' : ` --env ${o.env}`}`
  for (let i = 0; i < 24; i++) {
    await d.wait(i ? 5_000 : 2_000)
    const f = await d.live(url).catch(() => null)
    if (!f?.announced || !same(f.announced, after)) continue
    d.print(`✓ الملف الحي يقول: ${ar} ${date ? dateText(date) : 'بلا إعلان'}. ويصل التطبيق خلال خمس دقائق من فتحه.`)
    if (date) d.print(`للتراجع: ${back}`)
    return 0
  }
  return stop(`كُتب، والملف الحي لم يتغير بعد دقيقتين. افحص ${url}/api/config/hijri، وللتراجع: ${back}`)
}

const real = {
  now: new Date(),
  print: (text) => console.log(text),
  wait: (ms) => new Promise((ok) => setTimeout(ok, ms)),
  /** The live file as the app reads it. */
  async live(url) {
    const r = await fetch(`${url}/api/config/hijri?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(15_000) })
    if (!r.ok) throw new Error(`أجاب ${r.status}`)
    return r.json()
  },
  /** What the app says with these announcements on the server, in Riyadh and in Karachi: each by its own clock. */
  say({ which, evening, date, announced }) {
    const at = (TZ) => {
      const r = spawnSync(path.join(ROOT, 'worker/node_modules/.bin/vite-node'), [path.join(ROOT, 'scripts/announce/say.ts')], {
        cwd: path.join(ROOT, 'worker'),
        env: { ...process.env, TZ },
        input: JSON.stringify({ which, evening, date, announced }),
        encoding: 'utf8',
      })
      if (r.status !== 0) throw new Error((r.stderr || r.error?.message || '').trim().split('\n').slice(0, 4).join('\n'))
      return r.stdout.trimEnd()
    }
    return ['Asia/Riyadh', 'Asia/Karachi'].map(at).join('\n')
  },
  async ask(question) {
    if (!process.stdin.isTTY) return null
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    try {
      return await rl.question(question)
    } finally {
      rl.close()
    }
  },
  /** The value on the Worker, through the guard: it refuses next while FREEZE_NEXT exists. */
  write(env, value) {
    const r = spawnSync('bash', [path.join(ROOT, 'scripts/wr.sh'), 'secret', 'put', SECRET, '--env', env], { cwd: path.join(ROOT, 'worker'), input: JSON.stringify(value), encoding: 'utf8' })
    return { ok: r.status === 0, text: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() }
  },
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(ROOT, 'scripts/announce.mjs')) process.exitCode = await run(process.argv.slice(2), real)

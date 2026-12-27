// The Supreme Court's announcement, written to the app's server in the evening it is made (QUEUE 24 Dec 2026 23:42 item
// 8), once `npm ci` has run in worker/:
//
//   node scripts/announce.mjs <ramadan|fitr|adha> <YYYY-MM-DD>      the day announced: 1 Ramadan, 1 Shawwal, 10 Dhul Hijjah
//   node scripts/announce.mjs <ramadan|fitr|adha> <YYYY-MM-DD> --show    all of it but the writing, on any day
//   node scripts/announce.mjs <fitr|adha> <the Kingdom's day> --zones Asia/Kuwait,Asia/Qatar    other countries whose own
//                    authority announced the same day, added to the Kingdom's announcement once that is written
//   node scripts/announce.mjs undo <ramadan|fitr|adha>              takes the announcement back
//   node scripts/announce.mjs undo <fitr|adha> --zones Asia/Dhaka   takes those countries alone back: the Kingdom's and the others stay
//   --env v11        the test server in place of the app's (i-muslim-next)
//   --confirm <date> the confirmation given beforehand (.github/workflows/announce.yml), in place of the question
//   --early <word>   and the word a day before the calendar's asks for beside the date (announce/rule.mjs EARLY_WORD)
//   --checked <word> and the word asked for where the day leaves a month of 28 or 31 days with one announced before (CHECKED_WORD)
//
// In order: the date's rule (announce/rule.mjs), the live file, what the app will say in Riyadh, in the first of the countries
// added and in Karachi (the app's own functions, announce/say.ts), the date typed again (and for a day
// before the calendar's, or one that does not agree with what was announced before it, its word), the writing, and the live file read until it says the same. What is
// written is one value of the Worker, HIJRI_ANNOUNCED, through the guard scripts/wr.sh: no code and no other file is
// deployed, and the value is taken back as quickly. The server lays it over its own file (worker/src/app-files.ts).
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import process from 'node:process'
import readline from 'node:readline/promises'
import { announcement, check, CHECKED_WORD, dateText, EARLY_WORD, earlyText, knownZone, leftOut, namesOf, oddText, saysChecked, saysEarly, WHICH, zoneText } from './announce/rule.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
export const SERVERS = { next: 'https://i-muslim-next.alkhammashtalal.workers.dev', v11: 'https://i-muslim-v11.alkhammashtalal.workers.dev' }
export const SECRET = 'HIJRI_ANNOUNCED'
const USAGE = 'node scripts/announce.mjs <ramadan|fitr|adha> <YYYY-MM-DD> [--zones Asia/Kuwait,Asia/Qatar] [--show]، أو undo <ramadan|fitr|adha> [--zones Asia/Dhaka]'

/** The arguments: the words, and the options with a value or without; null for an option it does not know. */
export function args(list) {
  const o = { words: [], env: 'next', show: false, confirm: null, early: null, checked: null, zones: null }
  for (let i = 0; i < list.length; i++) {
    const a = list[i]
    if (a === '--show') o.show = true
    else if (a === '--env') o.env = list[++i] ?? ''
    else if (a === '--confirm') o.confirm = list[++i] ?? ''
    else if (a === '--early') o.early = list[++i] ?? ''
    else if (a === '--checked') o.checked = list[++i] ?? ''
    else if (a === '--zones') o.zones = (list[++i] ?? '').split(/[,،\s]+/).filter(Boolean)
    else if (a.startsWith('-')) return null
    else o.words.push(a)
  }
  return o
}

/** The announcements the server holds, with this one added or taken out: for each Hijri day the day announced, or with the other
 *  countries it is announced for, { date, zones }; a day before the calendar's has its mark, `early`. */
export function changed(live, key, said) {
  const next = { ...live }
  if (said) next[key] = said
  else delete next[key]
  return Object.fromEntries(Object.entries(next).sort(([a], [b]) => (a < b ? -1 : 1)))
}
const dayOf = (said) => (typeof said === 'string' ? said : (said?.date ?? null))
const zonesOf = (said) => (Array.isArray(said?.zones) ? said.zones : [])
/** What the command said, without whose account it is: where a key is refused wrangler goes on to the account's name and its owner's
 *  e-mail, and the runs of a public repository are read by anyone. */
export const itsWords = (text) => text.split('Getting User settings')[0].trim()
const same = (a, b) => JSON.stringify(changed(a, '', null)) === JSON.stringify(changed(b, '', null))

/** The whole of it. `d`: the clock and what reaches outside (the live file, the app's words, the question, the writing),
 *  so the tests run it with none of them. The exit code: 0 done or shown, 1 nothing done as asked, 2 not understood. */
export async function run(list, d) {
  const stop = (text, code = 1) => (d.print(`✗ ${text}`), code)
  const o = args(list)
  const url = o && SERVERS[o.env]
  const undo = o?.words[0] === 'undo'
  const which = undo ? o.words[1] : o?.words[0]
  if (!url || !WHICH[which] || o.words.length !== 2 || (o.zones && !o.zones.length)) return stop(USAGE, 2)
  let date = undo ? null : o.words[1]
  const { ar } = WHICH[which]
  if (o.zones && which === 'ramadan') return stop('البلدان للعيدين وحدهما: رمضان يُكتب شهرًا في تقويم المملكة.')
  const strange = (o.zones ?? []).filter((z) => !knownZone(z))
  if (strange.length) return stop(`لا أعرف هذا التوقيت: ${strange.join('، ')}. يُكتب بحروفه هكذا: Asia/Kuwait`)
  // the date first, with nothing asked of the server; an evening that has not come by the calendar is judged once more below, by
  // the first of Ramadan the server holds
  let rule = undo ? { ok: true, of: announcement(which, d.now) } : check(which, date, d.now)
  if (!rule.ok && !rule.early) return stop(rule.why)

  let file
  try {
    file = await d.live(url)
  } catch (e) {
    return stop(`لم أصل إلى الخادم (${e.message})، فلم أكتب شيئًا.`)
  }
  const before = file?.announced
  if (!before || typeof before !== 'object') return stop('الخادم الحي لا يعرف الإعلان بعد: يُنشر خادم 1.4.0 أولًا. لم أكتب شيئًا.')
  const heldOf = (key) => dayOf(before[key])
  if (!undo) rule = check(which, date, d.now, heldOf)
  if (!rule.ok && !(rule.early && o.show)) return stop(rule.why)
  const { of } = rule
  if (undo && !before[of.key]) return stop(`لا إعلان مكتوب لـ${ar}.`)
  const [held, others] = [dayOf(before[of.key]), zonesOf(before[of.key])]
  // a country put by mistake is taken back alone: the day stays the one written
  if (undo && o.zones) {
    const absent = o.zones.filter((z) => !namesOf(z).some((n) => others.includes(n)))
    if (absent.length) return stop(`ليس في المكتوب: ${absent.map(zoneText).join('، ')}. ${others.length ? `والمكتوب مع المملكة: ${others.map(zoneText).join('، ')}` : 'والمكتوب إعلان المملكة وحدها'}.`)
    date = held
  }
  // the countries are added to the Kingdom's announcement of the same day; shown alone, as if that were written
  if (o.zones && !held && !o.show) return stop(`إعلان المملكة لم يُكتب بعد. يُكتب أولًا: node scripts/announce.mjs ${which} ${date}`)
  if (o.zones && held && held !== date) return stop(`المكتوب على الخادم إعلان المملكة ليوم ${dateText(held)}، ولا تُضاف بلدان ليوم غيره. والمكتوب هنا ${dateText(date)}.`)
  // the same day again says nothing new of the countries; another day is the Kingdom's alone, and theirs were of the day before it
  const typedZones = (o.zones ?? []).flatMap(namesOf).filter((z) => z !== 'Asia/Riyadh')
  const zones = undo ? others.filter((z) => !typedZones.includes(z)) : [...new Set([...(held === date ? others : []), ...typedZones])]
  const early = date === of.before
  const after = changed(before, of.key, date && (zones.length || early ? { date, ...(zones.length ? { zones } : {}), ...(early ? { early: true } : {}) } : date))
  const want = date ?? held
  const places = (list) => (list.length ? `، ومعها ${list.map(zoneText).join('، ')}` : '')
  d.print(`${ar} ${of.key.slice(0, 4)}`)
  d.print(`  في التقويم: ${dateText(of.calendar)}`)
  d.print(`  على الخادم الآن: ${held ? dateText(held) + places(others) : 'لا إعلان'}`)
  d.print(`  بعد الكتابة: ${date ? dateText(date) + places(zones) : 'لا إعلان'}`)
  if (date && held && held !== date && others.length) d.print('  البلدان المكتوبة كانت لليوم السابق، فتُزال معه.')
  if (early && !undo) d.print(`  ${earlyText(of, heldOf)}`)
  // (whoever writes it from the phone gives the word beforehand, and reads it here)
  if (early && !undo && o.show) d.print(`  ولكتابته تُكتب مع التاريخ كلمة تأكيده: ${EARLY_WORD}`)
  const odd = undo ? [] : oddText(of, date, heldOf)
  for (const line of odd) d.print(`  ${line}`)
  if (odd.length && o.show) d.print(`  ولكتابته تُكتب مع التاريخ كلمة المراجعة: ${CHECKED_WORD}`)
  for (const c of o.zones ? leftOut(zones) : []) d.print(`  تنبيه: ${c.name} لها توقيتات أخرى لم تُكتب: ${c.zones.join('، ')}`)
  d.print('')
  try {
    d.print(await d.say({ which, evening: of.evening, date: want, announced: after, zone: o.zones?.find((z) => z !== 'Asia/Riyadh') }))
  } catch (e) {
    return stop(`لم أستطع عرض ما سيقوله التطبيق، فلم أكتب شيئًا.\n${e.message}`)
  }
  if (o.show) return (d.print('\nعرض فقط: لم أكتب شيئًا.'), 0)
  if (same(before, after)) return (d.print('\nهذا هو المكتوب على الخادم، فلا شيء يُغيَّر.'), 0)

  const typed = o.confirm ?? (await d.ask(`\nللتأكيد اكتب التاريخ ${date ? 'مرة أخرى' : 'الذي سيُزال'}: `))
  if (typed?.trim() !== want) return stop('التأكيد لا يطابق التاريخ، فلم أكتب شيئًا.')
  // a day before the calendar's: its word too, unless the server holds that day already (countries added to it)
  if (early && !undo && held !== date && !saysEarly(o.confirm === null ? await d.ask(`اليوم قبل يوم التقويم. إن كان هذا نص الإعلان فاكتب: ${EARLY_WORD}\n`) : o.early))
    return stop(`اليوم قبل يوم التقويم، ولم تُكتب كلمة تأكيده («${EARLY_WORD}»)، فلم أكتب شيئًا.`)
  if (odd.length && held !== date && !saysChecked(o.confirm === null ? await d.ask(`الأيام لا تستقيم مع ما كُتب قبله (التنبيه أعلاه). إن راجعت نص الإعلان وكان هذا يومه فاكتب: ${CHECKED_WORD}\n`) : o.checked))
    return stop(`الأيام لا تستقيم مع ما كُتب قبله، ولم تُكتب كلمة المراجعة («${CHECKED_WORD}»)، فلم أكتب شيئًا.`)
  const w = await d.write(o.env, after)
  if (!w.ok) return stop(`لم يُكتب شيء. ما قاله الأمر:\n${w.text}`)
  d.print('\nكُتب. أقرأ الملف الحي…')
  // (after countries were added, the way back is theirs alone)
  const back = `node scripts/announce.mjs undo ${which}${o.zones && !undo ? ` --zones ${o.zones.join(',')}` : ''}${o.env === 'next' ? '' : ` --env ${o.env}`}`
  for (let i = 0; i < 24; i++) {
    await d.wait(i ? 5_000 : 2_000)
    const f = await d.live(url).catch(() => null)
    if (!f?.announced || !same(f.announced, after)) continue
    d.print(`✓ الملف الحي يقول: ${ar} ${date ? dateText(date) + places(zones) : 'بلا إعلان'}. ويصل التطبيق خلال خمس دقائق من فتحه.`)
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
  /** What the app says with these announcements on the server, in Riyadh, in the first country added and in Karachi: each by its own
   *  clock. */
  say({ which, evening, date, announced, zone }) {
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
    return [...new Set(['Asia/Riyadh', ...(zone ? [zone] : []), 'Asia/Karachi'])].map(at).join('\n')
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
    return { ok: r.status === 0, text: [r.stderr, r.stdout].map((x) => itsWords(x ?? '')).filter(Boolean).join('\n') }
  },
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(ROOT, 'scripts/announce.mjs')) process.exitCode = await run(process.argv.slice(2), real)

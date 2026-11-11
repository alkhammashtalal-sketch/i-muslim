// Method 2: how many barriers of the language-barrier audit (scripts/audit/lang-barrier.mjs) the two sets close once
// they are wired into the screens, counted the audit's way (add-on 0072-add160 §أ, §د1).
//
//   node scripts/translate/closes.mjs [--json]
//
// The audit counts, for each language, each grade-and-takhrij line the app shows in Arabic alone: on the hadith page
// (hadith.grade, hadith.takhrij), under each dhikr (adhkar.grade) and each «أذكار المواقف» item (adhkar.mawaqifGrade),
// under each fasting reason (fasting.reasonGrade), on each hadith card (cards.hadithBy) and in the reminders
// (notifications.quote, the grade line of each). A line closes when every Arabic part it shows (the grade, the takhrij)
// has the language's own beside it: HadeethEnc's (human, already counted so) or a row of
// data/method2/grade-takhrij/<lang>.json (machine, marked). A line the grammar left in Arabic (`untranslated`) does
// not close. The salaf card (salaf.card) is today absent from every interface but Arabic (`absent`, not a barrier);
// wired, each of its cards becomes machine. This mirrors the audit's own model of each screen, field by field, and
// is checked against the audit's numbers by worker/test/method2-0072-add160.test.ts.
import fs from 'node:fs'
import { P, appUses, readHadith, salafCards, targetLangs } from './sources.mjs'

const shown = (v) => typeof v === 'string' && v.trim() !== ''

export async function estimate() {
  const langs = (await targetLangs()).map((l) => l.code)
  // the hadith rows as the audit reads them (data/processed/hadith.jsonl and hadith_weak.jsonl)
  const ar = new Map()
  const tr = Object.fromEntries(langs.map((l) => [l, new Map()]))
  const weakIds = new Set()
  const readline = (await import('node:readline')).default
  for (const [file, weak] of [
    ['data/processed/hadith.jsonl', false],
    ['data/processed/hadith_weak.jsonl', true],
  ]) {
    const rl = readline.createInterface({ input: fs.createReadStream(P(file)) })
    for await (const line of rl) {
      if (!line.trim()) continue
      const r = JSON.parse(line)
      const id = String(r.id)
      if (r.lang === 'ar') {
        ar.set(id, { grade: shown(r.grade) ? r.grade : '', attribution: shown(r.attribution) ? r.attribution.trim() : '', cats: (r.categories ?? []).map((c) => String(c?.id ?? c)) })
        if (weak || ['weak', 'mawdu', 'mixed'].includes(r.class)) weakIds.add(id)
      } else if (tr[r.lang]) tr[r.lang].set(id, { text: shown(r.hadeeth), grade: shown(r.grade) ? r.grade : '', attribution: shown(r.attribution) ? r.attribution.trim() : '' })
    }
  }
  const catsSrc = fs.readFileSync(P('web/src/v2/daily/adhkar/adhkar-model.ts'), 'utf8').match(/export const CATS = \[([^\]]*)\]/)
  const CATS = new Set(catsSrc ? catsSrc[1].match(/\d+/g) : [])
  const mawaqif = JSON.parse(fs.readFileSync(P('data/mawaqif.json'), 'utf8'))
  const fasting = JSON.parse(fs.readFileSync(P('data/fasting-days.json'), 'utf8'))
  const reminders = JSON.parse(fs.readFileSync(P('data/reminders.json'), 'utf8'))
  const friday = JSON.parse(fs.readFileSync(P('data/reminder-friday.json'), 'utf8'))
  const out = {}
  for (const l of langs) {
    const f = P('data/method2/grade-takhrij', `${l}.json`)
    const d = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { rows: [] }
    const has = { grade: new Set(d.rows.filter((r) => r.field === 'grade').map((r) => r.ar)), takhrij: new Set(d.rows.filter((r) => r.field === 'takhrij').map((r) => r.ar)) }
    const covered = (field, v) => !shown(v) || has[field].has(v.trim())
    const besideAll = (a, t) => !!t && (shown(a.grade) || shown(a.attribution)) && (!shown(a.grade) || (shown(t.grade) && t.grade.trim() !== a.grade.trim())) && (!shown(a.attribution) || (shown(t.attribution) && t.attribution.trim() !== a.attribution.trim()))
    const c = {}
    const add = (field, now, closes) => {
      c[field] ??= { arabicOnly: 0, closes: 0 }
      if (now) c[field].arabicOnly++
      if (now && closes) c[field].closes++
    }
    for (const [id, a] of ar) {
      const t = tr[l].get(id)
      const showTr = !!t?.text
      // hadith page (the audit: grade human when the row has one; takhrij human when it differs)
      if (a.grade) add('hadith.grade', !(showTr && t.grade), covered('grade', a.grade))
      if (a.attribution) add('hadith.takhrij', !(showTr && t.attribution && t.attribution !== a.attribution), covered('takhrij', a.attribution))
      // the hadith card's «grade · takhrij» line, every non-weak hadith with one
      if (!weakIds.has(id) && (a.grade || a.attribution)) {
        const humanBeside = showTr && besideAll(a, t)
        add('cards.hadithBy', true, humanBeside || ((!a.grade || covered('grade', a.grade) || (showTr && shown(t.grade) && t.grade !== a.grade)) && (!a.attribution || covered('takhrij', a.attribution) || (showTr && shown(t.attribution) && t.attribution !== a.attribution))))
      }
      // the adhkar lists
      if (a.cats.some((x) => CATS.has(x)) && !weakIds.has(id)) {
        // as the audit counts it today: its Arabic rows keep the grade as a flag, so only the takhrij decides «human»
        // (scripts/audit/lang-barrier.mjs, arRows `grade: nonEmpty(…)`); the line closes when both parts have the
        // language's own beside them
        const human = showTr && shown(a.attribution) && shown(t.attribution) && t.attribution.trim() !== a.attribution.trim()
        add('adhkar.grade', !human, (!a.grade || covered('grade', a.grade) || (showTr && shown(t.grade) && t.grade !== a.grade)) && (!a.attribution || covered('takhrij', a.attribution) || (showTr && shown(t.attribution) && t.attribution !== a.attribution)))
      }
    }
    // «أذكار المواقف»
    const mqf = P('data/mawaqif-grades', `${l}.json`)
    const mq = fs.existsSync(mqf) ? JSON.parse(fs.readFileSync(mqf, 'utf8')).rows ?? {} : {}
    for (const s of mawaqif.situations)
      for (const st of s.stages)
        for (const it of st.items) {
          const t = mq[String(it.hadith)]
          add('adhkar.mawaqifGrade', !besideAll(it, t), covered('grade', it.grade ?? '') && covered('takhrij', it.attribution ?? ''))
        }
    // the fasting calendar's reasons
    for (const r of Object.values(fasting.reasons)) add('fasting.reasonGrade', true, covered('grade', r.gradeAr ?? '') && covered('takhrij', r.attributionAr ?? ''))
    // the reminders' grade lines (the three hadiths, and Friday's grade line)
    for (const h of Object.values(reminders.hadiths)) add('notifications.quote', true, covered('grade', h.gradeAr ?? '') && covered('takhrij', h.attributionAr ?? ''))
    add('notifications.quote', true, covered('grade', friday.friday?.gradeAr ?? ''))
    // the salaf card: absent today, machine once wired
    const s2 = P('data/method2/salaf', `${l}.json`)
    c['salaf.card'] = { absent: salafCards().length, closes: fs.existsSync(s2) ? salafCards().length : 0 }
    out[l] = c
  }
  return out
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const e = await estimate()
  if (process.argv.includes('--json')) console.log(JSON.stringify(e, null, 1))
  else {
    let barrier = 0
    let absent = 0
    for (const [l, c] of Object.entries(e)) {
      const b = Object.entries(c).filter(([k]) => k !== 'salaf.card').reduce((a, [, v]) => a + v.closes, 0)
      const now = Object.entries(c).filter(([k]) => k !== 'salaf.card').reduce((a, [, v]) => a + v.arabicOnly, 0)
      barrier += b
      absent += c['salaf.card'].closes
      console.log(`${l}: ${b} of ${now} grade/takhrij barriers close; salaf ${c['salaf.card'].closes} absent → machine`)
    }
    console.log(`total: ${barrier} barriers close; ${absent} absent salaf cards become machine`)
  }
}

// Method 2: the barriers of the language-barrier audit (scripts/audit/lang-barrier.mjs) in the fields the two sets
// serve, counted the audit's way (add-on 0072-add160 §أ, §د1; wired by add-on 0072-add163 §ب).
//
//   node scripts/translate/closes.mjs [--json]
//
// The screens show, beside each Arabic grade and takhrij, HadeethEnc's own wording in the reader's language where its
// row gives it (human), else the method 2 line the independent review passed (machine, marked), else nothing (Arabic
// alone, a barrier). Per language and field: `arabicOnly` and `machine` as the audit counts them now (the reviewed rows
// wired, data/method2/web), and `closes`: how many of those still Arabic alone a draft row would close once it is
// reviewed (data/method2/grade-takhrij, the languages in draft and the new rows). The fields: the hadith page
// (hadith.grade, hadith.takhrij), each dhikr (adhkar.grade) and each «أذكار المواقف» item (adhkar.mawaqifGrade),
// each fasting reason (fasting.reasonGrade), each hadith card (cards.hadithBy), the reminders' grade lines
// (notifications.quote, those lines only); and the salaf card (salaf.card). Checked against the audit's numbers by
// worker/test/method2-0072-add160.test.ts.
import fs from 'node:fs'
import { P, salafCards, targetLangs } from './sources.mjs'

const shown = (v) => typeof v === 'string' && v.trim() !== ''
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))

/** A grade-and-takhrij line as the audit classes it (lang-barrier.mjs lineCls), against a set of method 2 lines. */
function lineCls(ar, tr, m2) {
  const parts = [
    ['grade', ar.grade],
    ['takhrij', ar.attribution],
  ].filter(([, v]) => shown(v))
  if (!parts.length) return null
  let machine = false
  for (const [f, v] of parts) {
    const t = f === 'grade' ? tr?.grade : tr?.attribution
    if (shown(t) && t.trim() !== v.trim()) continue
    if (m2[f].has(v.trim())) machine = true
    else return 'arabicOnly'
  }
  return machine ? 'machine' : 'human'
}

export async function estimate() {
  const langs = (await targetLangs()).map((l) => l.code)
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
      const g = shown(r.grade) && r.grade !== 'None' ? r.grade.trim() : ''
      const a = shown(r.attribution) && r.attribution !== 'None' ? r.attribution.trim() : ''
      if (r.lang === 'ar') {
        ar.set(id, { grade: g, attribution: a, cats: (r.categories ?? []).map((c) => String(c?.id ?? c)) })
        if (weak || ['weak', 'mawdu', 'mixed'].includes(r.class)) weakIds.add(id)
      } else if (tr[r.lang]) tr[r.lang].set(id, { text: shown(r.hadeeth) && r.hadeeth !== 'None', grade: g, attribution: a })
    }
  }
  const catsSrc = fs.readFileSync(P('web/src/v2/daily/adhkar/adhkar-model.ts'), 'utf8').match(/export const CATS = \[([^\]]*)\]/)
  const CATS = new Set(catsSrc ? catsSrc[1].match(/\d+/g) : [])
  const mawaqif = readJson(P('data/mawaqif.json'))
  const fasting = readJson(P('data/fasting-days.json'))
  const reminders = readJson(P('data/reminders.json'))
  const friday = readJson(P('data/reminder-friday.json'))
  const out = {}
  for (const l of langs) {
    const f = P('data/method2/grade-takhrij', `${l}.json`)
    const rows = fs.existsSync(f) ? readJson(f).rows : []
    const set = (keep) => ({ grade: new Set(rows.filter((r) => r.field === 'grade' && keep(r)).map((r) => r.ar)), takhrij: new Set(rows.filter((r) => r.field === 'takhrij' && keep(r)).map((r) => r.ar)) })
    const wired = set((r) => r.status === 'reviewed')
    const all = set(() => true)
    const c = {}
    const add = (field, ar0, t) => {
      const now = lineCls(ar0, t, wired)
      if (!now) return
      c[field] ??= { arabicOnly: 0, machine: 0, closes: 0 }
      if (now === 'machine') c[field].machine++
      if (now === 'arabicOnly') {
        c[field].arabicOnly++
        if (lineCls(ar0, t, all) !== 'arabicOnly') c[field].closes++
      }
    }
    for (const [id, a] of ar) {
      const t = tr[l].get(id)
      const row = t?.text ? t : null
      if (a.grade) add('hadith.grade', { grade: a.grade }, row)
      if (a.attribution) add('hadith.takhrij', { attribution: a.attribution }, row)
      if (!weakIds.has(id) && (a.grade || a.attribution)) add('cards.hadithBy', a, row)
      if (a.cats.some((x) => CATS.has(x)) && !weakIds.has(id)) add('adhkar.grade', a, row)
    }
    const mqf = P('data/mawaqif-grades', `${l}.json`)
    const mq = fs.existsSync(mqf) ? (readJson(mqf).rows ?? {}) : {}
    for (const s of mawaqif.situations) for (const st of s.stages) for (const it of st.items) add('adhkar.mawaqifGrade', it, mq[String(it.hadith)] ?? null)
    for (const r of Object.values(fasting.reasons)) add('fasting.reasonGrade', { grade: r.gradeAr, attribution: r.attributionAr }, null)
    for (const h of Object.values(reminders.hadiths)) add('notifications.quote', { grade: h.gradeAr, attribution: h.attributionAr }, null)
    add('notifications.quote', { grade: friday.friday?.gradeAr }, null)
    // the salaf card: wired where the language's file has it (scripts/translate/build-web.mjs), else absent
    const wf = P('data/method2/web', `${l}.json`)
    const w = fs.existsSync(wf) ? readJson(wf).salaf : null
    const cards = salafCards()
    const wiredCards = w ? cards.filter((x) => w.cards[String(x.n)]).length : 0
    // a card with no reviewed saying is never the day's card in the language (salafOfDayIn, add-on 0072-add177 §2):
    // absent, as the audit counts it, never its Arabic alone
    c['salaf.card'] = { absent: w ? cards.length - wiredCards : cards.length, machine: w ? cards.filter((x) => w.cards[String(x.n)] && !w.cards[String(x.n)].human).length : 0, human: w ? cards.filter((x) => w.cards[String(x.n)]?.human).length : 0, arabicOnly: 0, closes: w ? 0 : cards.length }
    out[l] = c
  }
  return out
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const e = await estimate()
  if (process.argv.includes('--json')) console.log(JSON.stringify(e, null, 1))
  else {
    let left = 0
    let machine = 0
    let closes = 0
    for (const [l, c] of Object.entries(e)) {
      const f = Object.entries(c).filter(([k]) => k !== 'salaf.card')
      const a = f.reduce((x, [, v]) => x + v.arabicOnly, 0)
      const m = f.reduce((x, [, v]) => x + v.machine, 0)
      const cl = f.reduce((x, [, v]) => x + v.closes, 0)
      left += a
      machine += m
      closes += cl
      console.log(`${l}: ${m} grade/takhrij lines machine (wired), ${a} Arabic alone, ${cl} of them close once the drafts are reviewed; salaf ${c['salaf.card'].machine} machine, ${c['salaf.card'].human} human, ${c['salaf.card'].arabicOnly} Arabic alone, ${c['salaf.card'].absent} absent`)
    }
    console.log(`total: ${machine} machine (wired), ${left} Arabic alone, ${closes} close once reviewed`)
  }
}

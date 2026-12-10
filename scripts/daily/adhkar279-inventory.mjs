// Add-on 0072-add279 §6: the inventory of every dhikr the app shows, place by place, with its source, grade, link,
// count, and whether its virtue and its list's time are in (data/adhkar-virtues.json, data/adhkar-times.json). Read
// only; numbers, not adjectives.
//   node scripts/daily/adhkar279-inventory.mjs [--out <file.md>]
// Reads data/*.json (tracked) and data/processed/hadith.jsonl (outside git; PROCESSED_DIR=<dir>) for the categories.
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x) => path.join(ROOT, ...x)
const PROC = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : P('data/processed')
const J = (rel) => JSON.parse(fs.readFileSync(P(rel), 'utf8'))
const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null

const split = J('data/adhkar-split.json')
const hl = new Map(J('data/adhkar-highlights.json').highlights.map((h) => [h.id, h]))
const counts = new Map(J('data/adhkar-counts.json').counts.map((c) => [c.id, c.count]))
const virtues = J('data/adhkar-virtues.json')
const V = new Map(virtues.virtues.map((v) => [v.id, v]))
const times = J('data/adhkar-times.json')
const mawaqif = J('data/mawaqif.json')
const tasbih = J('data/tasbih-after-prayer.json')
const CATS = { 465: 'الصلاة', 313: 'الأدعية المأثورة', 302: 'الأذكار المطلقة', 303: 'المنزل', 306: 'المسجد', 307: 'الشدة', 308: 'الأمور العارضة' }

const rows = new Map()
const byCat = new Map(Object.keys(CATS).map((c) => [c, []]))
for (const f of ['hadith.jsonl', 'hadith-add216.jsonl', 'hadith-add269.jsonl'].map((x) => path.join(PROC, x)).filter((x) => fs.existsSync(x))) {
  const rl = readline.createInterface({ input: fs.createReadStream(f, 'utf8'), crlfDelay: Infinity })
  for await (const line of rl) {
    if (!/"lang": ?"ar"/.test(line)) continue
    const r = JSON.parse(line)
    if (r.lang !== 'ar' || rows.has(r.id)) continue
    rows.set(r.id, { grade: r.grade, cls: r.class, tier: r.tier, attribution: r.attribution, mawquf: !!r.mawquf, cats: (r.categories ?? []).map(String) })
    for (const c of rows.get(r.id).cats) if (byCat.has(c) && ['1', '2', '3'].includes(String(r.tier))) byCat.get(c).push(r.id)
  }
}
const g = (id) => rows.get(id) ?? { grade: '?', cls: '?', attribution: '' }
const link = (id) => `https://hadeethenc.com/ar/browse/hadith/${id}`
const vir = (id) => {
  const v = V.get(id)
  if (!v) return 'لم يُراجع بعد'
  if (v.kind === 'stated') return `في حديثه: «${v.words.join(' … ').slice(0, 60)}»`
  if (v.kind === 'other') return `حديث ${v.other.id} (${v.other.grade}): «${v.other.words[0].slice(0, 50)}…»`
  return `لم يُذكر له في هذا الحديث فضل خاص + الدليل العام ${virtues.general.id}`
}
const lines = []
const L = (s = '') => lines.push(s)
const n = { lists: 0, cats: 0, mawaqif: 0, virtues: { stated: 0, other: 0, none: 0, todo: 0 } }

L('# جرد الأذكار — الملحق 0072-add279 §6')
L()
L(`بُني بـ \`node scripts/daily/adhkar279-inventory.mjs\` في ${new Date().toISOString().slice(0, 10)}. الحالة: الفضائل «${virtues.status}»، والأوقات «${times.status}».`)
L()
L('## 1. القوائم الثلاث (صفحة الأذكار، والويدجت، وتذكير الصباح والمساء يفتحها)')
for (const part of ['morning', 'evening', 'night']) {
  const t = times.lists[part]
  L()
  L(`### ${{ morning: 'أذكار الصباح', evening: 'أذكار المساء', night: 'أذكار الليل' }[part]} — الوقت: ${t ? `${t.say.length} نصوص (${t.say.map((x) => (x.source === 'binbaz' ? `ابن باز ${x.fatwa}` : `الموسوعة ${x.hadith}`)).join('، ')})${t.differ ? '، وفيه أكثر من قول' : ''}` : 'لا مصدر'}`)
  L()
  L('| الحديث | الدرجة | المخرّج | العدد | الحالة | الفضل | الرابط |')
  L('|---|---|---|---|---|---|---|')
  for (const x of split.items.filter((y) => y.parts.includes(part))) {
    const r = g(x.id)
    n.lists++
    const st = x.proposed ? `مقترح (${x.proposed})` : x.quran ? 'قراءة قرآن' : (hl.get(x.id)?.segments?.length ? 'نص' : 'بلا تظليل')
    L(`| ${x.id} | ${r.grade} | ${r.attribution} | ${counts.get(x.id) ?? '—'} | ${st} | ${vir(x.id)} | ${link(x.id)} |`)
  }
}
for (const v of virtues.virtues) n.virtues[v.kind]++
L()
L('## 2. الأقسام الأخرى في صفحة الأذكار (فئات الموسوعة، الصحيح والحسن)')
for (const [c, name] of Object.entries(CATS)) {
  const ids = [...new Set(byCat.get(c))].sort((a, b) => Number(a) - Number(b))
  n.cats += ids.length
  const withHl = ids.filter((id) => hl.get(id)?.segments?.length).length
  const withCount = ids.filter((id) => counts.has(id)).length
  const done = ids.filter((id) => V.has(id)).length
  L()
  L(`### ${name} (${c}): ${ids.length} حديثًا، ${withHl} بمقاطع مظللة، ${withCount} بعدد، ${done} بفضل مراجع`)
  L()
  L(ids.map((id) => `${id} (${g(id).grade})`).join('، '))
  n.virtues.todo += ids.length - done
}
L()
L('## 3. أذكار المواقف (data/mawaqif.json) — في صفحة الأذكار («المواقف» وأقسامها) والويدجت')
L()
L('| الموقف | العناصر | قول | فعل | قرآن | أحاديث | بفضل مراجع | الدرجات |')
L('|---|---|---|---|---|---|---|---|')
for (const s of mawaqif.situations) {
  const items = s.stages.flatMap((st) => st.items)
  const ids = [...new Set(items.map((it) => it.hadith))]
  n.mawaqif += items.length
  const k = (kind) => items.filter((it) => it.kind === kind).length
  const grades = [...new Set(items.map((it) => it.grade))].join('، ')
  L(`| ${s.name.ar} (${s.id}) | ${items.length} | ${k('say')} | ${k('action')} | ${k('quran')} | ${ids.join('، ')} | ${ids.filter((id) => V.has(id)).length} | ${grades} |`)
}
L()
L('## 4. أماكن أخرى')
L()
L(`- المسبحة «بعد الصلاة»: الحديث ${tasbih.id} (${g(tasbih.id).grade})، ${tasbih.steps.length} خطوات بعددها من نصه.`)
L('- تذكير أذكار الصباح والمساء (الإعدادات): عنوان ونص من الواجهة، يفتح القائمة؛ لا نص ذكر فيه (لم يُغيَّر، الملحق 0072-add280 يعمل عليه).')
L('- الكروت: لا تحمل نص ذكر (لا شيء من الأذكار في web/src/v2/cards).')
L('- الويدجت: القوائم الثلاث (من صفحة الأذكار نفسها) ثم المواقف (من data/mawaqif.json نفسه)؛ واللمس يفتح الذكر في التطبيق بفضله.')
L()
L('## 5. الأعداد')
L()
L(`- في القوائم الثلاث: ${n.lists} موضعًا (${split.items.length} حديثًا؛ منها ${split.items.filter((x) => x.proposed).length} مقترحة).`)
L(`- الفضل: ${n.virtues.stated} ثابت في حديثه، ${n.virtues.other} من حديث آخر، ${n.virtues.none} «لم يُذكر له في هذا الحديث فضل خاص» بالدليل العام؛ والباقي بلا مراجعة بعد: ${n.virtues.todo} حديثًا في الأقسام الأخرى، و${mawaqif.situations.flatMap((s) => s.stages.flatMap((st) => st.items)).filter((it) => !V.has(it.hadith)).length} عنصرًا في المواقف.`)
L(`- الأقسام الأخرى: ${n.cats} حديثًا. المواقف: ${mawaqif.situations.length} موقفًا، ${n.mawaqif} عنصرًا.`)
const text = `${lines.join('\n')}\n`
if (out) fs.writeFileSync(out, text)
else process.stdout.write(text)

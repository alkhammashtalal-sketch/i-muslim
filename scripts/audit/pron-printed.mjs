// Decision 410 question 3: how near the rule's pronunciations are to the printed ones, per script, before and after the
// fix. Two measures, both mechanical:
//   words   of the distinct words the rule writes in a script (the Names, the adhkar, the sky's names), the share found
//           letter for letter in that script's printed corpus: Hisn al-Muslim's editions on IslamHouse (the readings
//           they print in the reader's letters: Thai, Japanese, Russian, Amharic, Bengali, Uzbek, ...; the Latin ones
//           of data/hisn-pron) and HadeethEnc's translations in the language (data/processed/hadith.jsonl), where the
//           translators write the dhikr's words in their letters. Spaced scripts compare whole words; Thai, Japanese
//           and Chinese, which do not space words, a word inside the text.
//   phrases the phrases HadeethEnc's own translators wrote (scripts/mawaqif/say-compare.py NATIVE, verbatim), each
//           set beside the rule's spelling of the same vowelled Arabic, letter by letter (difflib's ratio, as there).
// Nothing here is shown in the app.
//   node scripts/audit/pron-printed.mjs [--json <f>]     (needs data/raw and data/processed)
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'
import { allItems } from './pron-faults.mjs'
import { phrases, spell } from '../mawaqif/say-auto.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const RAW = path.join(ROOT, 'data/raw/staging-1.3/islamhouse-hisn')
const PROCESSED = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')

/** Each script's printed sources: the Hisn editions' text files, and HadeethEnc's language. */
const PRINTED = {
  Latn: { hisn: [], hde: 'en', pron: true },
  Cyrl: { hisn: ['ru/ru_Dua_iz_korana_i_sunny.docx.txt', 'ru/risala_ru-hisnul_muslim.pdf.txt'], hde: 'ru' },
  CyrlUz: { hisn: ['uz/uz_Musulmonning_qorgoni.docx.txt'], hde: 'uz' },
  Deva: { hisn: ['hi/risala_hi_hisnul-muslim_4.0.pdf.ocrm.txt'], hde: 'hi' },
  Beng: { hisn: ['bn/risala_bn_hisn_almuslim.pdf.ocrm.txt'], hde: 'bn' },
  Taml: { hisn: ['ta/ta_hisn_almuslim2.pdf.ocrm.txt'], hde: 'ta' },
  Mlym: { hisn: ['ml/ml_Muslim_bastion.doc.txt'], hde: 'ml' },
  Thai: { hisn: ['th/th_hisnu_muslim.docx.txt'], hde: 'th', unspaced: true },
  Ethi: { hisn: ['am/risala_am_hisnulmuslim.pdf.txt', 'am/am_Hisn_Almuslim.pdf.txt'], hde: 'am' },
  Kana: { hisn: ['ja/ja_Hisn_Almuslim.pdf.txt', 'ja/ja-hisn-78.pdf.txt'], hde: 'ja', unspaced: true },
  Hani: { hisn: ['zh/risala_zh-hisnul_muslim.pdf.txt'], hde: 'zh', unspaced: true },
}
// HadeethEnc's printed phrases (say-compare.py NATIVE, verbatim) and the same words in Arabic with their marks
const NATIVE = [
  ['Deva', 'सुबहान अल्लाह', 'سُبْحَانَ اللَّهِ'],
  ['Deva', 'अल-हम्दु लिल्लाह', 'الْحَمْدُ لِلَّهِ'],
  ['Deva', 'ला इलाहा इल्लल्लाह', 'لَا إِلَهَ إِلَّا اللَّهُ'],
  ['Deva', 'अल्लाहु अकबर', 'اللَّهُ أَكْبَرُ'],
  ['Deva', 'सुबहानल्लाह', 'سُبْحَانَ اللَّهِ'],
  ['Beng', 'সুবহানাল্লাহ', 'سُبْحَانَ اللَّهِ'],
  ['Beng', 'আল হামদু লিল্লাহ', 'الْحَمْدُ لِلَّهِ'],
  ['Beng', 'আল্লাহু আকবার', 'اللَّهُ أَكْبَرُ'],
  ['Beng', 'ইয়া যাল জালালি ওয়াল-ইকরাম', 'يَا ذَا الْجَلَالِ وَالْإِكْرَامِ'],
  ['Beng', 'লা-ইলা-হা ইল্লাল্লাহু অহদাহু লা শারীকালাহু লাহুল মুলকু অলাহুল হামদু অহুয়া আলা কুলি শায়ইন ক্বাদীর', 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ'],
  ['Cyrl', 'Йа За-ль-джаляли ва-ль-икрам', 'يَا ذَا الْجَلَالِ وَالْإِكْرَامِ'],
  ['Cyrl', 'Астагфиру-Ллаха', 'أَسْتَغْفِرُ اللَّهَ'],
  ['Cyrl', 'Субхана-Ллах', 'سُبْحَانَ اللَّهِ'],
  ['Cyrl', 'Аль-хамду ли-Ллях', 'الْحَمْدُ لِلَّهِ'],
  ['Cyrl', 'Ля иляха илля-Ллах', 'لَا إِلَهَ إِلَّا اللَّهُ'],
  ['Cyrl', 'Аллаху акбар', 'اللَّهُ أَكْبَرُ'],
  ['Cyrl', 'Ля иляха илля-Ллаху вахда-ху ля шарика ля-ху. Ля-ху-ль-мульку, ва ля-ху-ль-хамду, ва хува ‘аля кулли шай’ин кадир', 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ'],
]

const norm = (t) => t.normalize('NFC').toLowerCase().replace(/[\s\-‐‘’'`.,!؛،:;«»"()\[\]{}?়‌‍ʿʾ·・]/g, '')
const wordsOf = (t) => t.normalize('NFC').toLowerCase().split(/[\s\-‐·・.,!؛،:;«»"()\[\]{}?/]+/).map(norm).filter((w) => [...w].length >= 3)

/** HadeethEnc's texts in each language the scripts need (title, text, explanation, hints), read in one pass. */
let HDE = null
async function hdeText(lang) {
  if (!HDE) {
    HDE = {}
    const want = new Set(Object.values(PRINTED).map((p) => p.hde))
    const f = path.join(PROCESSED, 'hadith.jsonl')
    if (fs.existsSync(f)) {
      const rl = readline.createInterface({ input: fs.createReadStream(f) })
      for await (const line of rl) {
        const m = line.match(/^\{"lang":"([a-z]+)"/)
        if (!m || !want.has(m[1])) continue
        const r = JSON.parse(line)
        for (const k of ['title', 'hadeeth', 'explanation', 'hints']) {
          const v = r[k]
          if (typeof v === 'string') (HDE[r.lang] ??= []).push(v)
          else if (Array.isArray(v)) (HDE[r.lang] ??= []).push(v.join(' '))
        }
      }
    }
  }
  return (HDE[lang] ?? []).join('\n')
}

async function corpus(script) {
  const p = PRINTED[script]
  let text = p.hisn.map((f) => path.join(RAW, f)).filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n')
  if (p.pron) for (const f of fs.readdirSync(path.join(ROOT, 'data/hisn-pron'))) text += '\n' + Object.values(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/hisn-pron', f), 'utf8')).rows).map((r) => r.text).join('\n')
  text += '\n' + (await hdeText(p.hde))
  return { text: p.unspaced ? norm(text) : null, words: p.unspaced ? null : new Set(wordsOf(text)) }
}

function ratio(a, b) {
  // difflib.SequenceMatcher's ratio by the longest common subsequence of characters (2·M / (|a|+|b|))
  const A = [...a], B = [...b]
  const D = Array.from({ length: A.length + 1 }, () => new Array(B.length + 1).fill(0))
  for (let i = 1; i <= A.length; i++) for (let j = 1; j <= B.length; j++) D[i][j] = A[i - 1] === B[j - 1] ? D[i - 1][j - 1] + 1 : Math.max(D[i - 1][j], D[i][j - 1])
  return A.length + B.length ? (2 * D[A.length][B.length]) / (A.length + B.length) : 1
}

export async function score() {
  const items = await allItems()
  const out = {}
  for (const script of Object.keys(PRINTED)) {
    const c = await corpus(script)
    const words = new Set(items.filter((x) => x.script === script).flatMap((x) => wordsOf(x.spelt)))
    let found = 0
    for (const w of words) if (c.words ? c.words.has(w) : c.text.includes(w)) found++
    out[script] = { words: words.size, found, rate: words.size ? +(found / words.size).toFixed(3) : null }
  }
  for (const [sc, ref, ar] of NATIVE) {
    const r = phrases(ar)
    const got = spell(r.phrases, sc)
    const o = out[sc]
    ;(o.native ??= []).push({ ref, got, ratio: +ratio(norm(got), norm(ref)).toFixed(3) })
  }
  for (const o of Object.values(out)) if (o.native) o.nativeMean = +(o.native.reduce((a, x) => a + x.ratio, 0) / o.native.length).toFixed(3)
  return out
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const out = await score()
  for (const [sc, o] of Object.entries(out)) console.log(`${sc}\twords ${o.found}/${o.words} = ${o.rate}${o.nativeMean != null ? `\tphrases ${o.nativeMean} (${o.native.length})` : ''}`)
  const j = process.argv.indexOf('--json')
  if (j > 0) fs.writeFileSync(process.argv[j + 1], JSON.stringify(out, null, 1) + '\n')
}

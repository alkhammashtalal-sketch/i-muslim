// Decision 410 question 3 (Talal, 1 Dec 02:37: «صلحها في كل شيء، يعني لا تخلي لغة متوقفة في نقطة معينة»): the faults of
// a pronunciation spelt by rule, found by reading each spelling back as its script's readers do
// (scripts/audit/pron-faults.mjs), are gone from every place and every script, and each script's old fault is still
// caught: the spelling the old rules wrote (from 6777aea28's data) fails, the one rule set's (shared/pron-schemes.ts)
// passes.
import { describe, expect, it } from 'vitest'
import { faultsOf, formFaults, run } from '../../scripts/audit/pron-faults.mjs'
import { SCHEMES } from '../../shared/pron-schemes'
import { phrases } from '../../scripts/mawaqif/say-auto.mjs'

const classes = (ph: string, spelt: string, script: string) => faultsOf(ph, spelt, script).map((f: { cls: string }) => f.cls)

// [script, form, the old rules' spelling, the fault it has]
const OLD: [string, string, string, string][] = [
  ['Deva', 'allāhumma', 'अल्लाहुम्म', 'vowelLost'], // Hindi drops a word's last bare a
  ['Deva', 'al-muqtadir', 'अल-मुक़तदिर', 'inherent'], // the Names had no virama inside a word
  ['Beng', 'al-ʾakram', 'আল-আকরাম', 'inherent'], // nor the hasanta
  ['Beng', 'yunaqqā', 'ইুনাক্কা', 'other'], // a vowel sign on the vowel letter
  ['Taml', 'allāhumma', 'அல்லாஹும', 'gemination'], // the doubled m before the last vowel, once
  ['Taml', 'al-muʾmin', 'அல்-முமின்', 'glottal'], // the hamza unwritten (Tamil Muslim books: the aytham)
  ['Mlym', 'allāhumma', 'അല്ലാഹുമ', 'gemination'],
  ['Mlym', 'al-muʾmin', 'അൽ-മുമിൻ', 'glottal'], // «മുഅ്മിൻ»
  ['Thai', 'mašriq', 'มัช์ริก', 'silenced'], // the thanthakhat silences a letter that is said
  ['Thai', 'al-witr', 'อัล-วิตร', 'inherent'], // the second closing consonant read with a vowel
  ['Thai', 'allāhumma', 'อัลลาฮุมะ', 'gemination'],
  ['Ethi', 'al-jabbār', 'አል-ጀባር', 'gemination'], // the Amharic Hisn al-Muslim prints «አልላሁምመ»
  ['Kana', 'musaʿʿir', 'ムサッイル', 'other'], // «ッ» before a vowel kana
  ['Cyrl', 'al-ʾaʿlā', 'Аль-Ала', 'glottal'], // HadeethEnc's Russian writes ‘ for ʿayn («‘аля»)
  ['CyrlUz', 'al-bāriʾ', 'Ал-Бори', 'glottal'],
  ['Latn', 'naṭḥ', 'Nath', 'other'], // t before ḥ read as th
]

describe('decision 410: the pronunciation faults, in every script', () => {
  for (const [script, ph, old, cls] of OLD)
    it(`${script}: «${old}» (${ph}) is caught (${cls}), the rule set's «${SCHEMES[script](ph)}» is not`, () => {
      expect(classes(ph, old, script)).toContain(cls)
      expect(classes(ph, SCHEMES[script](ph), script)).toEqual([])
    })

  it('the form: no word starts with a lone article or two consonants; the article before a sun letter is assimilated', () => {
    // the old rule: «bayna l-mašriq» (a lone «l-» that Thai, Devanagari, Japanese read with a vowel), «wrḥamnī», «al-nār»
    expect(formFaults('bayna l-mašriq').map((f: { cls: string }) => f.cls)).toContain('startCluster')
    expect(formFaults('al-nār').map((f: { cls: string }) => f.cls)).toContain('article')
    expect(phrases('بَيْنَ الْمَشْرِقِ وَالْمَغْرِبِ').phrases).toEqual(['baynal-mašriqi wal-maġrib'])
    expect(phrases('اللَّهُمَّ اغْفِرْ لِي').phrases).toEqual(['allāhummaġfir lī'])
    expect(phrases('فِي السَّمَاءِ').phrases).toEqual(['fis-samāʾ'])
    expect(phrases('وارْحَمْنِي').phrases).toEqual(['warḥamnī'])
    expect(phrases('مِنَ النارِ').phrases).toEqual(['minan-nār'])
  })

  it('the Name keeps the glossaries’ own spellings alone (Thai, Japanese, Chinese, Uzbek, Amharic)', () => {
    expect(SCHEMES.Thai('allāh')).toBe('อัลลอฮ์')
    expect(SCHEMES.Kana('allāh')).toBe('アッラー')
    expect(SCHEMES.Hani('allāh')).toBe('安拉')
    expect(SCHEMES.CyrlUz('allāh')).toBe('Аллоҳ')
    expect(SCHEMES.Ethi('allāh')).toBe('አላህ')
    // and the Thai lām of the Name heavy after a and u, light after i, as Hisn al-Muslim's Thai prints it
    expect(SCHEMES.Thai('subḥānallāh')).toBe('สุบหานัลลอฮฺ')
    expect(SCHEMES.Thai('bismillāh')).toBe('บิสมิลลาฮฺ')
  })

  it('every stored and rule-made pronunciation of the app (the Names, the adhkar, the sky) has no fault', async () => {
    const { faults, items } = await run()
    expect(items).toBeGreaterThan(7000)
    expect(faults.slice(0, 10)).toEqual([])
  }, 120_000)
})

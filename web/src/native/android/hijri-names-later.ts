// Made by web/scripts/android-hijri-names.mjs --later from CLDR 48.0 (ICU 78.3, Node 24.21.0): the Umm al-Qura
// month names (long and short) and the era of the later built languages (shared/langs.ts), as CLDR writes them for the
// iPhone and the browsers, keyed by the locale's first subtag; Central Kurdish as Iraqi Arabic and Pashto as Dari, and
// none for a language whose CLDR months are numbers (the script's header). Read by hijri.ts with hijri-names.ts.
export const HIJRI_NAMES_LATER: Record<string, { long: string[]; short: string[]; era: string }> = {
  fa: {
    long: ['محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذیقعده', 'ذیحجه'],
    short: ['محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذیقعده', 'ذیحجه'],
    era: 'ه‍.ق.',
  },
  ru: {
    long: ['мухаррам', 'сафар', 'раби-уль-авваль', 'раби-уль-ахир', 'джумад-уль-авваль', 'джумад-уль-ахир', 'раджаб', 'шаабан', 'рамадан', 'шавваль', 'зуль-каада', 'зуль-хиджжа'],
    short: ['мух.', 'саф.', 'раб. I', 'раб. II', 'джум. I', 'джум. II', 'радж.', 'шааб.', 'рам.', 'шав.', 'зуль-к.', 'зуль-х.'],
    era: 'AH',
  },
  sw: {
    long: ['Muharram', 'Safar', 'Rabiʻ I', 'Rabiʻ II', 'Jumada I', 'Jumada II', 'Rajab', 'Shaʻban', 'Ramadan', 'Shawwal', 'Dhuʻl-Qiʻdah', 'Dhuʻl-Hijjah'],
    short: ['Muh.', 'Saf.', 'Rab. I', 'Rab. II', 'Jum. I', 'Jum. II', 'Raj.', 'Sha.', 'Ram.', 'Shaw.', 'Dhuʻl-Q.', 'Dhuʻl-H.'],
    era: 'AH',
  },
  ha: {
    long: ['Muharram', 'Safar', 'Rabiʻ I', 'Rabiʻ II', 'Jumada I', 'Jumada II', 'Rajab', 'Shaʼaban', 'Ramadan', 'Shawwal', 'Dhuʻl-Qiʻdah', 'Dhuʻl-Hijjah'],
    short: ['Muh.', 'Saf.', 'Rab. I', 'Rab. II', 'Jum. I', 'Jum. II', 'Raj.', 'Sha.', 'Ram.', 'Shaw.', 'Dhuʻl-Q.', 'Dhuʻl-H.'],
    era: 'AH',
  },
  de: {
    long: ['Muharram', 'Safar', 'Rabiʻ I', 'Rabiʻ II', 'Dschumada I', 'Dschumada II', 'Radschab', 'Shaʻban', 'Ramadan', 'Shawwal', 'Dhu l-qaʿda', 'Dhu l-Hiddscha'],
    short: ['Muh.', 'Saf.', 'Rab. I', 'Rab. II', 'Jum. I', 'Jum. II', 'Raj.', 'Sha.', 'Ram.', 'Shaw.', 'Dhuʻl-Q.', 'Dhuʻl-H.'],
    era: 'AH',
  },
  ps: {
    long: ['محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذیقعده', 'ذیحجه'],
    short: ['محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذیقعده', 'ذیحجه'],
    era: 'ه‍.ق.',
  },
  uz: {
    long: ['Muharram', 'Safar', 'Rabiʻ I', 'Rabiʻ II', 'Jumada I', 'Jumada II', 'Rajab', 'Shaʻban', 'Ramadan', 'Shawwal', 'Dhuʻl-Qiʻdah', 'Dhuʻl-Hijjah'],
    short: ['Muh.', 'Saf.', 'Rab. I', 'Rab. II', 'Jum. I', 'Jum. II', 'Raj.', 'Sha.', 'Ram.', 'Shaw.', 'Dhuʻl-Q.', 'Dhuʻl-H.'],
    era: 'AH',
  },
  bs: {
    long: ['muharem', 'safer', 'rabiʻ i', 'rabiʻ ii', 'džumade i', 'džumade ii', 'redžeb', 'Shaʻban', 'ramazan', 'ševal', 'zul-kade', 'zul-hidže'],
    short: ['muh.', 'saf.', 'Rab. I', 'rab. ii', 'džum. i', 'džum. ii', 'redž.', 'ša.', 'ram.', 'še.', 'zul-k.', 'zul-h.'],
    era: 'AH',
  },
  so: {
    long: ['Muxarram', 'Safar', 'Rabic al-awwal', 'Rabic al-thani', 'Jumada al-awwal', 'jumada al-thani', 'Rajab', 'Shacban', 'Ramadan', 'Shawwal', 'Dul al-qacda', 'Dul xijjah'],
    short: ['Mux.', 'Saf.', 'Rab. I', 'Rab. II', 'Jum. I', 'Jum. II', 'Raj.', 'Sha.', 'Ram.', 'Shaw.', 'Dul’-Qicda.', 'Dhuʻl-H.'],
    era: 'AH',
  },
  am: {
    long: ['ሙሀረም', 'ሳፈር', 'ረቢዑል አወል', 'ረቢዑል አኺር', 'ጀማደል አወል', 'ጀማደል አኺር', 'ረጀብ', 'ሻእባን', 'ረመዳን', 'ሸዋል', 'ዙልቂዳህ', 'ዙልሂጃህ'],
    short: ['Muh.', 'Saf.', 'Rab. I', 'Rab. II', 'Jum. I', 'Jum. II', 'Raj.', 'Sha.', 'Ram.', 'Shaw.', 'Dhuʻl-Q.', 'Dhuʻl-H.'],
    era: '',
  },
  yo: {
    long: ['Muharram', 'Safar', 'Rabiʻ I', 'Rabiʻ II', 'Jumada I', 'Jumada II', 'Rajab', 'Shaʻban', 'Ramadan', 'Shawwal', 'Dhuʻl-Qiʻdah', 'Dhuʻl-Hijjah'],
    short: ['Muh.', 'Saf.', 'Rab. I', 'Rab. II', 'Jum. I', 'Jum. II', 'Raj.', 'Sha.', 'Ram.', 'Shaw.', 'Dhuʻl-Q.', 'Dhuʻl-H.'],
    era: 'AH',
  },
  fil: {
    long: ['Muharram', 'Safar', 'Rabiʻ I', 'Rabiʻ II', 'Jumada I', 'Jumada II', 'Rajab', 'Shaʻban', 'Ramadan', 'Shawwal', 'Dhuʻl-Qiʻdah', 'Dhuʻl-Hijjah'],
    short: ['Muh.', 'Saf.', 'Rab. I', 'Rab. II', 'Jum. I', 'Jum. II', 'Raj.', 'Sha.', 'Ram.', 'Shaw.', 'Dhuʻl-Q.', 'Dhuʻl-H.'],
    era: 'AH',
  },
  ta: {
    long: ['முஹர்ரம்', 'சஃபர்', 'ரபி 1', 'ரபி 2', 'ஜுமதா 1', 'ஜுமதா 2', 'ரஜப்', 'ஷஃபான்', 'ரமலான்', 'ஷவ்வால்', 'துல் கஃதா', 'துல் ஹிஜ்ஜா'],
    short: ['முஹ.', 'சஃப.', 'ரபி 1', 'ரபி 2', 'ஜும. 1', 'ஜும. 2', 'ரஜ.', 'ஷஃ.', 'ரம.', 'ஷவ்.', 'துல் கஃ.', 'துல் ஹிஜ்.'],
    era: 'AH',
  },
  ml: {
    long: ['മുഹറം', 'സഫർ', 'റബീഹുൽ അവ്വൽ', 'റബീഹുൽ ആഖിർ', 'ജമാദുൽ അവ്വൽ', 'ജമാദുൽ ആഖിർ', 'റജബ്', 'ശഹബാൻ', 'റമളാൻ', 'ശവ്വാൽ', 'ദുൽ ഖഹദ്', 'ദുൽ ഹിജ്ജ'],
    short: ['മുഹ.', 'സഫ.', 'റബീഹുൽ അവ്വ.', 'റബീഹുൽ ആഖി.', 'ജമാദുൽ അവ്വ.', 'ജമാദുൽ ആഖി.', 'റജ.', 'ശഹബാ.', 'റമദാ.', 'ശവ്വാ.', 'ദുൽ ഖഹ.', 'ദുൽ ഹി.'],
    era: 'ഹിജറ',
  },
  ckb: {
    long: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
    short: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
    era: 'هـ',
  },
  th: {
    long: ['มุฮะร์รอม', 'ซอฟาร์', 'รอบี I', 'รอบี II', 'จุมาดา I', 'จุมาดา II', 'รอจับ', 'ชะอะบาน', 'รอมะดอน', 'เชาวัล', 'ซุลกิอฺดะฮฺ', 'ซุลหิจญะฮฺ'],
    short: ['มุฮัร.', 'เศาะ.', 'รอบี I', 'รอบี II', 'จุมาดา I', 'จุมาดา II', 'เราะ.', 'ชะอ์.', 'เราะมะ.', 'เชาว.', 'ซุลกิอฺ.', 'ซุลหิจ.'],
    era: 'ฮ.ศ.',
  },
  vi: {
    long: ['Muharram', 'Safar', 'Rabiʻ I', 'Rabiʻ II', 'Jumada I', 'Jumada II', 'Rajab', 'Shaʻban', 'Ramadan', 'Shawwal', 'Dhuʻl-Qiʻdah', 'Dhuʻl-Hijjah'],
    short: ['Muh.', 'Saf.', 'Rab. I', 'Rab. II', 'Jum. I', 'Jum. II', 'Raj.', 'Sha.', 'Ram.', 'Shaw.', 'Dhuʻl-Q.', 'Dhuʻl-H.'],
    era: 'AH',
  },
  pt: {
    long: ['Muharram', 'Safar', 'Rabiʻ I', 'Rabiʻ II', 'Jumada I', 'Jumada II', 'Rajab', 'Shaʻban', 'Ramadan', 'Shawwal', 'Dhuʻl-Qiʻdah', 'Dhuʻl-Hijjah'],
    short: ['Muh.', 'Saf.', 'Rab. I', 'Rab. II', 'Jum. I', 'Jum. II', 'Raj.', 'Sha.', 'Ram.', 'Shaw.', 'Dhuʻl-Q.', 'Dhuʻl-H.'],
    era: 'AH',
  },
  it: {
    long: ['Muharram', 'Safar', 'Rabiʻ I', 'Rabiʻ II', 'Jumada I', 'Jumada II', 'Rajab', 'Shaʻban', 'Ramadan', 'Shawwal', 'Dhuʻl-Qiʻdah', 'Dhuʻl-Hijjah'],
    short: ['Muh.', 'Saf.', 'Rab. I', 'Rab. II', 'Jum. I', 'Jum. II', 'Raj.', 'Sha.', 'Ram.', 'Shaw.', 'Dhuʻl-Q.', 'Dhuʻl-H.'],
    era: 'AH',
  },
  az: {
    long: ['Məhərrəm', 'Səfər', 'Rəbiüləvvəl', 'Rəbiülaxır', 'Cəmadiyələvvəl', 'Cəmadiyəlaxır', 'Rəcəb', 'Şaban', 'Ramazan', 'Şəvval', 'Zilqədə', 'Zilhiccə'],
    short: ['Məh.', 'Səf.', 'Rəb. I', 'Rəb. II', 'Cəm. I', 'Cəm. II', 'Rəc.', 'Şab.', 'Ram.', 'Şəv.', 'Zilq.', 'Zilh.'],
    era: 'AH',
  },
}

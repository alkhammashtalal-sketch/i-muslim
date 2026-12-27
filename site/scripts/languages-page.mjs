// The site's languages page (add-on 0072-add181 §6: «قائمة اللغات في التطبيق والموقع تُظهر درجة كل لغة»), in Arabic
// and English, from shared/world-langs.json: every language a reader may choose, by its tier, as the app's picker
// shows it (the 32, by their count alone: their words are not reviewed by people, the coordinator, 25 Dec 14:03; then «كاملة», «القرآن والأساسيات», «أي لغة» for the languages that passed the model
// quality test). Static files of the site Worker (prepared here; deployed only with the site, by window 1).
//   node site/scripts/languages-page.mjs     (after a change of shared/world-langs.json; worker/test/site-277.test.ts
//                                             fails until the two pages are the ones it writes)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(import.meta.dirname, '../..')
const W = JSON.parse(fs.readFileSync(path.join(ROOT, 'shared/world-langs.json'), 'utf8'))
const listed = W.langs.filter((l) => l.listed && l.code !== 'ar')
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const TIERS = ['reviewed', 'A', 'B', 'C']
const T = {
  ar: {
    title: 'اللغات — مسلم',
    h1: 'اللغات',
    lead: 'كل لغة في «مسلم» بدرجتها كما هي. نص الآية والحديث لا يُترجم آليًا أبدًا: يظهر بالعربية، ومعه ترجمة بشرية بلغتك أو بلغة مساندة تختارها.',
    tier: { reviewed: '', A: 'كاملة', B: 'القرآن والأساسيات', C: 'أي لغة' },
    about: {
      reviewed: 'الواجهة والمحتوى بهذه اللغات، والترجمة الآلية موسومة في مكانها.',
      A: 'القرآن والأحاديث وشرحها بترجمة بشرية، والواجهة بترجمة آلية.',
      B: 'معاني القرآن بترجمة بشرية، والباقي بترجمة آلية.',
      C: 'الواجهة والشروح بترجمة آلية، والآية والحديث بالعربية بجانب ترجمة بشرية بلغة مساندة.',
    },
    // «لغة واحدة», «لغتان», «٣ لغات», «١١ لغة»
    count: (n) => (n === 1 ? 'لغة واحدة' : n === 2 ? 'لغتان' : `${n.toLocaleString('ar-u-nu-arab')} ${new Intl.PluralRules('ar').select(n) === 'few' ? 'لغات' : 'لغة'}`),
    // the first sentence of the app's «عن التطبيق» on its languages, word for word (web/src/i18n/ar.ts aboutLanguages;
    // worker/test/ar-strings-1225.test.ts compares them): every language a reader may choose, Arabic with them
    total: (n) => `واجهة التطبيق بـ${T.ar.count(n + 1)}: العربية والإنجليزية بمراجعة بشرية، والباقي ترجمة آلية، وما لم يُترجم منه بعد يظهر بالإنجليزية.`,
    home: 'الرئيسية',
    privacy: 'سياسة الخصوصية',
    support: 'الدعم',
    pages: 'صفحات الموقع',
    other: 'English',
    name: (l) => l.ar,
  },
  en: {
    title: 'Languages — Muslim',
    h1: 'Languages',
    lead: 'Every language of Muslim, with its level as it is. The text of an ayah or a hadith is never machine translated: it shows in Arabic, with a human translation in your language or in a support language you choose.',
    tier: { reviewed: '', A: 'Complete', B: 'Quran and essentials', C: 'Any language' },
    about: {
      reviewed: 'The interface and the content are in these languages, and machine translation is marked where it stands.',
      A: 'The Quran and the hadiths with their explanation in human translation; the interface by machine translation.',
      B: 'The meanings of the Quran in human translation; the rest by machine translation.',
      C: 'The interface and the explanations by machine translation; the ayah and the hadith in Arabic beside a human translation in a support language.',
    },
    count: (n) => `${n.toLocaleString('en')} ${n === 1 ? 'language' : 'languages'}`,
    total: (n) => `The interface is in ${T.en.count(n + 1)}: Arabic and English are reviewed by people, the others are machine translations, and what is not translated yet shows in English.`,
    home: 'Home',
    privacy: 'Privacy policy',
    support: 'Support',
    pages: 'Site pages',
    other: 'العربية',
    name: (l) => l.english,
  },
}

function page(lang) {
  const t = T[lang]
  const base = lang === 'ar' ? '' : '/en'
  const groups = TIERS.map((tier) => {
    const rows = listed.filter((l) => l.tier === tier)
    if (!rows.length) return ''
    // The Arabic page writes no Latin letters (CLAUDE.md §8, worker/test/site.test.ts): a language written in Latin letters
    // by its Arabic name alone there, and no code; the English page by its own name, its English name and its code.
    const latin = (s) => /[A-Za-z\u00C0-\u024F]/.test(s)
    const items = rows
      .map((l) =>
        lang === 'ar'
          ? `        <li>${latin(l.native) ? '' : `<span class="lg-native" lang="${esc(l.tag)}" dir="${l.dir}">${esc(l.native)}</span>`}<span class="lg-name">${esc(l.ar)}</span></li>`
          : `        <li><span class="lg-native" lang="${esc(l.tag)}" dir="${l.dir}">${esc(l.native)}</span><span class="lg-name">${esc(t.name(l))}</span><span class="lg-code">${esc(l.code)}</span></li>`,
      )
      .join('\n')
    return `    <section class="lg-tier" aria-labelledby="t-${tier}">
      <h2 id="t-${tier}">${t.tier[tier] ? `<span class="lg-badge lg-${tier}">${esc(t.tier[tier])}</span> ` : ''}<span class="lg-count">${esc(t.count(rows.length))}</span></h2>
      <p class="lg-about">${esc(t.about[tier])}</p>
      <ul class="lg-list">
${items}
      </ul>
    </section>`
  })
  return `<!doctype html>
<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(t.title)}</title>
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#f6f4ef">
<meta name="referrer" content="no-referrer">
<link rel="icon" href="/assets/icon-192.png?v=0072-add88" type="image/png">
<link rel="stylesheet" href="/assets/site.css">
</head>
<body>
<div class="wrap">
  <header class="top">
    ${lang === 'ar' ? '<a class="brand" href="/"><img src="/assets/icon-192.png" width="36" height="36" alt=""><span class="wordmark">مسلم</span></a>' : '<a class="brand" href="/en/"><img src="/assets/icon-192.png" width="36" height="36" alt=""><span class="wordmark" lang="ar" aria-hidden="true">مسلم</span><span class="sr-only">Muslim</span></a>'}
    <a class="lang" href="${lang === 'ar' ? '/en/languages' : '/languages'}" lang="${lang === 'ar' ? 'en' : 'ar'}" hreflang="${lang === 'ar' ? 'en' : 'ar'}">${esc(t.other)}</a>
  </header>
  <main>
    <h1>${esc(t.h1)}</h1>
    <p class="lead">${esc(t.lead)}</p>
    <p class="lg-total">${esc(t.total(listed.length))}</p>
${groups.filter(Boolean).join('\n')}
  </main>
  <footer class="foot">
    <nav aria-label="${esc(t.pages)}">
      <ul>
        <li><a href="${base}/">${esc(t.home)}</a></li>
        <li><a href="${base}/privacy">${esc(t.privacy)}</a></li>
        <li><a href="${base}/support">${esc(t.support)}</a></li>
        <li><a href="${base}/languages" aria-current="page">${esc(t.h1)}</a></li>
      </ul>
    </nav>
  </footer>
</div>
</body>
</html>
`
}

/** The two pages by their path in site/public. */
export const languagesPages = () => ({ 'languages.html': page('ar'), 'en/languages.html': page('en') })

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [f, html] of Object.entries(languagesPages())) fs.writeFileSync(path.join(ROOT, 'site/public', f), html)
  console.log(`languages pages: ${listed.length} languages besides Arabic (${TIERS.map((t) => `${t} ${listed.filter((l) => l.tier === t).length}`).join(', ')})`)
}

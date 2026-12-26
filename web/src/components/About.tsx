import { lazy } from 'react'
import { ADHAN_CREDIT, ALERT_TEXT } from '../native/alert-strings'
import { ADHAN_SOURCES, ADHAN_TEXT } from '../native/adhan-strings'
import { MUEZZIN_CREDITS, muezzinName } from '../native/muezzins'
import { levelLabel, machineUi, useI18n } from '../i18n'
import { isNative } from '../native/platform'
import { fmt, numFmt } from '../quran/format'
import { LEVELS } from '../trust/level-strings'
import { InStyle } from '../v2/in-style'
import { CONTENT_COUNTS, hasMukhtasar, uiName } from '../v2/lang/served'
import { countSepOf } from '../i18n/digits'
import { sitePage } from '../v2/site/links'
import { SITE_LINKS } from '../v2/site/strings'
import { SOURCES_UI } from '../v2/sources/strings'
import { showWelcome } from '../v2/welcome/seen'
import { WELCOME } from '../v2/welcome/strings'
import { versionText } from '../v2/update/version-text'
import { OurPromise } from '../trust/OurPromise'
import { ABOUT, ABOUT_FEATURES } from './about-strings'
import './about.css'

// «عن التطبيق» as the store's app shows it (reply 0042): no team, no AI-tools disclosure, no source-code link and no
// judges' link (those were the challenge's); the privacy line points to the site's policy; the content languages are
// counted from data/served-langs.json (the meanings, al-Mukhtasar and the hadiths, reply 0043-add3); the version is the build's (__APP_VERSION__, web/package.json).
// Reply 0072 §10: «ما في التطبيق» names only what works (./about-strings.ts); the phone app's part (widgets, alerts, the
// Quran inside the app) shows in the iOS/Android app only; a content language without al-Mukhtasar is told so; the
// eight machine-translated languages carry the badge «ترجمة آلية» under the title, as the app marks them elsewhere.

// The same page in «حبر» (theme/about/AboutInk.tsx; rest-ink.md «عن التطبيق والمصادر»), in a build with VITE_THEME_INK=on only:
// this page's own content, handed to its drawing there; in any other build it is null (v2/in-style.tsx).
const AboutInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../theme/about/AboutInk')) : null

export function About() {
  const { t, lang, content } = useI18n()
  const a = ABOUT[lang]
  const features = ABOUT_FEATURES.filter((k) => k !== 'app' || isNative())
  const noMukhtasar = content !== 'ar' && !hasMukhtasar(content)
  // «٣٠ لغة», «٩ لغات», "30 languages": the count with its noun by the language's plural rules (reply 0043-add3).
  const plural = new Intl.PluralRules(lang)
  const count = (n: number) => fmt(t.langCount[plural.select(n) as keyof typeof t.langCount] ?? t.langCount.other, { n: numFmt(lang)(n) })
  const page = (
    <main id="main" className="page" tabIndex={-1}>
      <h1>{t.aboutTitle}</h1>
      {machineUi(lang) && (
        <p className="about-mt">
          <span className="badge badge-mt">{t.badgeMT}</span>
        </p>
      )}
      <p className="about-lead">{a.lead}</p>

      <section aria-labelledby="about-features-h">
        <h2 id="about-features-h">{a.featuresTitle}</h2>
        <dl className="about-features" data-testid="about-features">
          {features.map((k) => (
            <div key={k} data-feature={k}>
              <dt>{a.features[k].name}</dt>
              <dd>{a.features[k].text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2>{t.howTitle}</h2>
        <ol>
          <li>{t.how1}</li>
          <li>{t.how2}</li>
          <li>{t.how3}</li>
          <li>{t.how4}</li>
          <li>{t.how5}</li>
        </ol>
      </section>

      <section>
        <h2>{t.levelsTitle}</h2>
        <ul className="levels">
          {(
            [
              ['A', t.levelADesc],
              ['B', t.levelBDesc],
              ['C', t.levelCDesc],
              ['D', t.levelDDesc],
            ] as const
          ).map(([l, d]) => (
            <li key={l}>
              <span className="badge badge-level">{levelLabel(t, l)}</span>
              <span>{d}</span>
            </li>
          ))}
        </ul>
        <p>{LEVELS[lang].aboutAB}</p>
      </section>

      <section>
        <h2>{t.notMuftiTitle}</h2>
        <p>{t.notMuftiBody}</p>
      </section>

      <section>
        <h2>{t.language}</h2>
        <p>
          {fmt(t.aboutLanguages, { m: count(CONTENT_COUNTS.meanings), x: count(CONTENT_COUNTS.mukhtasar), h: count(CONTENT_COUNTS.hadith) })}
          {noMukhtasar && ` ${fmt(a.mukhtasarNotHere, { name: uiName(content, lang) })}`}
        </p>
      </section>

      {/* «وعدنا» (add-on 0072-add174 §1, idea #1), before the privacy paragraph and its policy link. */}
      <OurPromise lang={lang} place="about" />

      <section>
        <h2>{t.privacyTitle}</h2>
        <p>{t.privacyBody}</p>
        <p>
          <a className="text-link" href={sitePage('privacy', lang)} target="_blank" rel="noopener noreferrer">
            {SITE_LINKS[lang].privacy}
            <span className="sr-only"> ({SITE_LINKS[lang].opensOutside})</span>
          </a>
        </p>
      </section>

      <section>
        <h2>{t.licensesTitle}</h2>
        <p>{fmt(t.licensesBody, { sources: SOURCES_UI[lang].title })}</p>
        {/* The adhan's source (add-on 0072-add24 §1; licenses/adhan-doha.md): its name, link and mark on their own line. */}
        <p data-testid="about-adhan">{(ALERT_TEXT[lang] ?? ALERT_TEXT.ar).adhanCredit}</p>
        <p dir="ltr" lang="en">
          <a className="text-link" href={ADHAN_CREDIT.url} target="_blank" rel="noopener noreferrer">
            {ADHAN_CREDIT.name}
          </a>
          {` · ${ADHAN_CREDIT.mark}`}
        </p>
        {/* «لكل صلاة صوتها» (add-on 0072-add163 §٣.4): each other recording by its place, then its page's own title. */}
        <p data-testid="about-adhan-sources">{(ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar).sources}</p>
        {ADHAN_SOURCES.map((x) => (
          <p key={x.place}>
            <span>{(ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar).places[x.place]}: </span>
            <span dir="ltr" lang="en">
              <a className="text-link" href={x.url} target="_blank" rel="noopener noreferrer">
                {x.name}
              </a>
              {` · ${x.mark}`}
            </span>
          </p>
        ))}
        {/* The Two Holy Mosques' muezzins (decision 425): by name and mosque, with the pages their recordings came from. */}
        <p data-testid="about-adhan-permission">{(ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar).sourcesPermission}</p>
        {MUEZZIN_CREDITS.map((x) => (
          <p key={x.key} className="about-pages">
            <span>{`${muezzinName(x.key, lang)} (${(ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar).mosques[x.mosque]}): `}</span>
            <span dir="ltr" lang="en">
              {x.pages.map((u, n) => (
                <span key={u}>
                  {n > 0 && countSepOf(lang)}
                  {/* An address has no spaces: it breaks anywhere, or it is wider than the phone and the page moves sideways. */}
                  <a className="text-link" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }} href={u} target="_blank" rel="noopener noreferrer">
                    {u.replace('https://', '')}
                  </a>
                </span>
              ))}
            </span>
          </p>
        ))}
      </section>

      {/* The welcome page again (0048-add2 §4): it shows on the first run only. */}
      <p>
        <button type="button" className="text-link" onClick={showWelcome} data-testid="about-welcome">
          {WELCOME[lang].again}
        </button>
      </p>

      <p className="small">{fmt(t.versionLine, { v: versionText(__APP_VERSION__, lang) })}</p>
    </main>
  )
  return AboutInk ? <InStyle ink={<AboutInk title={t.about}>{page.props.children}</AboutInk>} ornate={page} /> : page
}

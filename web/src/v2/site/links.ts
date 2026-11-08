// The privacy and support pages (reply 0033 §ج; add-on 0033-add1 §5): the static-assets Worker i-muslim-site (site/),
// Arabic at /privacy and /support, English at /en/privacy and /en/support. The settings link the privacy policy in the
// interface language (Apple guideline 5.1.1): Arabic to the Arabic page, a language with its own policy page to that
// page (add-on 0072-add158 §3.4: the other eight of CLAUDE.md §4, as machine translation), every other language to the
// English one. Support has its page in Arabic and English only.
import type { Lang } from '../../../../shared/api'

export const SITE_ORIGIN = 'https://i-muslim-site.alkhammashtalal.workers.dev'

export type SitePage = 'privacy' | 'support'

/** The languages besides Arabic with their own policy page at site/public/<lang>/privacy.html. */
export const PRIVACY_PAGE_LANGS: readonly string[] = ['en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']

const prefix = (page: SitePage, lang: string): string => {
  if (lang === 'ar') return ''
  if (page === 'privacy' && PRIVACY_PAGE_LANGS.includes(lang)) return `/${lang}`
  return '/en'
}

export const sitePage = (page: SitePage, lang: Lang | string): string => `${SITE_ORIGIN}${prefix(page, lang)}/${page}`

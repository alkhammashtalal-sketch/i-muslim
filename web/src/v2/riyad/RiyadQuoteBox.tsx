// A hadith of Riyad al-Salihin in an answer (decision 420 §5; worker/src/ask.ts quoteOf, `riyad`): under its text, the
// HadeethEnc's attribution of the same hadith where it has one (never the editor's footnotes), and the hadith in the book (/today/riyad/<bab>/<n>), where its chapter,
// its translation by people and its cards are. No «بسّط لي» on a hadith (reply 0048).
import type { Quote } from '../../../../shared/api'
import { useI18n } from '../../i18n'
import { openToday } from '../daily/Screen'
import { riyadHadithPath } from './riyad-model'
import { RIYAD } from './strings-riyad'

export function RiyadQuoteBox({ q }: { q: Quote }) {
  const { lang } = useI18n()
  const r = q.riyad
  if (!r) return null
  const to = riyadHadithPath(r.bab, r.n)
  return (
    <div className="hd-ans" data-riyad={r.n}>
      {r.attribution && (
        <p className="small" lang="ar" dir="rtl">
          {r.attribution}
        </p>
      )}
      <a
        className="text-link hd-ans-page"
        href={to}
        onClick={(e) => {
          e.preventDefault()
          openToday(to)
        }}
      >
        {RIYAD[lang].title}
      </a>
    </div>
  )
}

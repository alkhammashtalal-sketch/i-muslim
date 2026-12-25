import { QF_RECITATION_CREDIT } from './qf-strings'
import { useI18n } from '../i18n'
import { fmt } from './format'
import { SHOW_RECITER_NAME, recitationSite, reciterLabel, useReciter } from './recitation'
import { RECITATION } from './recitation-strings'

// The sura's «استمع» with its options was here (ListenBar); it is the reading screen's player and the rows of its «…»
// now (read/ReaderParts.tsx; approved by Talal 24 December 11:36).

/** «التلاوة بصوت {القارئ} · موقع إم بي ثري قرآن», linked: wherever a recitation can be heard. */
export function RecitationCredit({ className = 'text-link' }: { className?: string }) {
  const { lang } = useI18n()
  const t = RECITATION[lang]
  const r = useReciter()
  // A Quran Foundation reciter (add-on 0072-add71 §1): his name, then «Quran Foundation» as its own link.
  if (r.qf)
    return (
      <span className="small" data-testid="qf-recitation-credit">
        {fmt(QF_RECITATION_CREDIT[lang], { name: reciterLabel(r, lang) })}{' '}
        <a className={className} href="https://quran.foundation" target="_blank" rel="noopener noreferrer" lang="en" dir="ltr">
          Quran Foundation
        </a>
      </span>
    )
  return (
    <a className={className} href={recitationSite} target="_blank" rel="noopener noreferrer">
      {SHOW_RECITER_NAME ? fmt(t.creditNamed, { name: reciterLabel(r, lang) }) : t.credit}
    </a>
  )
}

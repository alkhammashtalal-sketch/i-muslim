// A list of hadiths read in a language other than Arabic (add-on 0072-add177 §2, Talal 15 November 20:44): the hadiths
// the reader can understand in the language first (HadeethEnc's own translation, or our reviewed «معناه»), then the
// others under an honest heading in the reader's language, «أحاديث بنصها العربي، لم تُترجم بعد إلى لغتك (N)», folded
// until pressed. Nothing is left out, and the two are never mixed. In Arabic the list is as it was.
import { useId, useState, type ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { fill } from '../daily/format'
import { numFmt } from '../../quran/format'
import { HADITH } from './strings'

/** The items in their order, the understood ones apart from the others (each keeps its own order). */
export function splitTranslated<T>(items: readonly T[], understood: (x: T) => boolean): { translated: T[]; untranslated: T[] } {
  const translated: T[] = []
  const untranslated: T[] = []
  for (const x of items) (understood(x) ? translated : untranslated).push(x)
  return { translated, untranslated }
}

/** The heading and the folded list of the hadiths with no translation in the reader's language. */
export function UntranslatedFold({ n, children }: { n: number; children: ReactNode }) {
  const { lang } = useI18n()
  const [open, setOpen] = useState(false)
  const id = useId()
  if (!n) return null
  return (
    <div className="hd-untr" data-testid="hadith-untranslated">
      <button type="button" className="hd-untr-head" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <span>{fill(HADITH[lang].untranslatedFold, { n: numFmt(lang)(n) })}</span>
        <svg className="hd-untr-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
          <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />
        </svg>
      </button>
      <div id={id} hidden={!open}>
        {children}
      </div>
    </div>
  )
}

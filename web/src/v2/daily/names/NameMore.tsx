// «اقرأ المزيد» under «اسم من أسماء الله» (Talal 1 Dec 10:33, item 2(3)): the card stays short, and this button opens
// the sheet with the full paragraph and its source (NameMoreSheet.tsx, a chunk of its own read when it opens, so the
// first screen carries the button alone, in the card's own «أكمل القراءة» look: no style sheet of its own on the first
// screen, whose sheets are fixed, styles/boot-css-*.ts).
import { lazy, Suspense, useState } from 'react'
import { useI18n } from '../../../i18n'
import { LIB } from '../../../library/strings-library'

const NameMoreSheet = lazy(() => import('./NameMoreSheet'))
const FILES = import.meta.glob('../../../../../data/processed/names-more/[a-z][a-z].json')
/** Whether a language has anything for the sheet (the file exists in this build). */
export const hasNamesMore = (lang: string) => !!FILES[`../../../../../data/processed/names-more/${lang}.json`]

export function NameMore({ n, name }: { n: number; name: string }) {
  const { lang, content } = useI18n()
  const [open, setOpen] = useState(false)
  if (!hasNamesMore('ar') && !hasNamesMore(content)) return null
  return (
    <>
      <div className="nc-more-wrap">
        <button type="button" className="nc-more" aria-haspopup="dialog" onClick={() => setOpen(true)} data-testid="name-more-read">
          {LIB[lang].more}
        </button>
      </div>
      {open && (
        <Suspense fallback={null}>
          <NameMoreSheet n={n} name={name} open={open} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  )
}
